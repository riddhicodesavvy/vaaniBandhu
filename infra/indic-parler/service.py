"""Private offline Indic Parler service. Importing this module never loads weights."""
import asyncio
import contextlib
import hashlib
import hmac
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import threading
import time
from contextlib import asynccontextmanager
from dataclasses import dataclass

from fastapi import FastAPI, Header, HTTPException, Request, Response, Depends
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal


def integer(name, default, minimum, maximum):
    value = int(os.environ.get(name, default))
    if not minimum <= value <= maximum:
        raise RuntimeError("Invalid bounded TTS configuration")
    return value


SPEAKERS = {"en": "Mary", "hi": "Divya", "bn": "Aditi", "ta": "Jaya"}


class Synthesis(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=400)
    locale: Literal["en", "hi", "bn", "ta"]
    format: Literal["wav", "opus"] = "wav"


@dataclass
class Job:
    payload: Synthesis
    future: asyncio.Future
    cancelled: threading.Event
    deadline: float


class Runtime:
    def __init__(self):
        self.model = self.tokenizer = self.description_tokenizer = None
        self.queue = asyncio.Queue(maxsize=integer("INDIC_PARLER_QUEUE_SIZE", 2, 1, 8))
        self.worker = None
        self.busy = False

    def load(self):
        # Startup is explicit, offline and not an inference/warm-up operation.
        import torch
        from parler_tts import ParlerTTSForConditionalGeneration
        from transformers import AutoTokenizer
        manifest = json.loads(Path("/cache/vaanibandhu-model.json").read_text())
        requested = os.environ.get("INDIC_PARLER_MODEL", "ai4bharat/indic-parler-tts")
        if manifest["model"] != requested:
            raise RuntimeError("Cached model differs from requested model")
        model_path = manifest["model_path"]
        device = os.environ.get("INDIC_PARLER_DEVICE", "auto")
        device = ("cuda:0" if torch.cuda.is_available() else "cpu") if device == "auto" else device
        if device not in ("cpu", "cuda", "cuda:0") or device.startswith("cuda") and not torch.cuda.is_available():
            raise RuntimeError("Requested inference device unavailable")
        torch.set_num_threads(integer("INDIC_PARLER_CPU_THREADS", 4, 1, 32))
        self.device = device
        # FP32 by default on both devices: no unvalidated precision/quality reduction.
        self.model = ParlerTTSForConditionalGeneration.from_pretrained(
            model_path, local_files_only=True, use_safetensors=True,
        ).to(device).eval()
        self.tokenizer = AutoTokenizer.from_pretrained(model_path, local_files_only=True)
        self.description_tokenizer = AutoTokenizer.from_pretrained(
            manifest["description_path"], local_files_only=True,
        )

    def generate(self, job):
        import numpy as np
        import soundfile as sf
        import torch
        from transformers import StoppingCriteria, StoppingCriteriaList
        stopped = {"value": False}

        class Bound(StoppingCriteria):
            def __call__(self, input_ids, scores, **kwargs):
                stop = job.cancelled.is_set() or time.monotonic() >= job.deadline or input_ids.shape[-1] >= 4095
                stopped["value"] |= stop
                return stop

        speaker = SPEAKERS[job.payload.locale]
        description = f"{speaker} speaks at a natural, clear pace. Very clear audio, a close recording with no background noise."
        caption = self.description_tokenizer(description, return_tensors="pt").to(self.device)
        prompt = self.tokenizer(job.payload.text, return_tensors="pt", truncation=False).to(self.device)
        if prompt.input_ids.shape[-1] > 384:
            raise ValueError("text_too_long")
        with torch.inference_mode():
            generated = self.model.generate(
                input_ids=caption.input_ids, attention_mask=caption.attention_mask,
                prompt_input_ids=prompt.input_ids, prompt_attention_mask=prompt.attention_mask,
                stopping_criteria=StoppingCriteriaList([Bound()]), max_new_tokens=4096,
            )
        if stopped["value"] or job.cancelled.is_set() or time.monotonic() >= job.deadline:
            raise TimeoutError("incomplete_generation_discarded")
        audio = generated.detach().float().cpu().numpy().squeeze()
        rate = self.model.config.sampling_rate
        if audio.ndim != 1 or not len(audio) or len(audio) / rate > 60 or not np.isfinite(audio).all() or np.max(np.abs(audio)) < 1e-5:
            raise ValueError("invalid_audio")
        wav = io.BytesIO()
        sf.write(wav, audio, rate, format="WAV", subtype="PCM_16")
        content = wav.getvalue()
        if job.payload.format == "opus":
            # No network media reads, no metadata and no public file-serving endpoint.
            with tempfile.TemporaryDirectory(prefix="vb-tts-") as directory:
                source, target = Path(directory) / "speech.wav", Path(directory) / "speech.ogg"
                source.write_bytes(content)
                subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(source),
                                "-map_metadata", "-1", "-vn", "-ac", "1", "-ar", "48000",
                                "-c:a", "libopus", "-b:a", "64k", str(target)],
                               check=True, capture_output=True, timeout=max(0.1, job.deadline - time.monotonic()))
                content = target.read_bytes()
        if len(content) > 16 * 1024 * 1024:
            raise ValueError("audio_too_large")
        return content

    async def run(self):
        while True:
            job = await self.queue.get()
            try:
                if job.cancelled.is_set() or time.monotonic() >= job.deadline:
                    if not job.future.done():
                        job.future.set_exception(TimeoutError())
                    continue
                self.busy = True
                try:
                    # The sole worker retains its slot until the actual model call finishes,
                    # even when a disconnected HTTP client has already cancelled its future.
                    content = await asyncio.to_thread(self.generate, job)
                    if not job.future.done():
                        job.future.set_result(content)
                except Exception as error:
                    if not job.future.done():
                        job.future.set_exception(error)
            finally:
                self.busy = False
                self.queue.task_done()


runtime = Runtime()


def authenticate(authorization: str = Header(default="")):
    secret_file = os.environ.get("INDIC_PARLER_AUTH_TOKEN_FILE", "/run/secrets/tts_auth")
    secret = Path(secret_file).read_text().strip()
    if len(secret) < 32 or not hmac.compare_digest(authorization, "Bearer " + secret):
        raise HTTPException(401, detail="unauthorized")


@asynccontextmanager
async def lifespan(app):
    if os.environ.get("INDIC_PARLER_ENABLED") != "true" or os.environ.get("TTS_LIVE_CALLS_ENABLED") != "true" or os.environ.get("SARVAM_SYNTHESIS_ENABLED") != "true":
        raise RuntimeError("Explicit live synthesis activation required; model was not loaded")
    secret = Path(os.environ.get("INDIC_PARLER_AUTH_TOKEN_FILE", "/run/secrets/tts_auth")).read_text().strip()
    if len(secret) < 32:
        raise RuntimeError("Private service authentication must be configured before model loading")
    # Every runtime HF access must be satisfied by the previously downloaded cache.
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    await asyncio.to_thread(runtime.load)
    runtime.worker = asyncio.create_task(runtime.run())
    try:
        yield
    finally:
        runtime.worker.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await runtime.worker


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def bounded_http(request: Request, call_next):
    # Bound the actual body, including chunked requests, before JSON validation.
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > 8192:
            return Response(status_code=413)
    request._body = bytes(body)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/healthz", dependencies=[Depends(authenticate)])
async def health():
    return {"ready": runtime.model is not None, "busy": runtime.busy, "queued": runtime.queue.qsize()}


@app.post("/v1/synthesize", dependencies=[Depends(authenticate)])
async def synthesize(payload: Synthesis, request: Request):
    if not payload.text.strip():
        raise HTTPException(422, detail="empty_text")
    if runtime.model is None:
        raise HTTPException(503, detail="not_ready")
    timeout = integer("INDIC_PARLER_REQUEST_TIMEOUT_SECONDS", 35, 1, 120)
    future = asyncio.get_running_loop().create_future()
    job = Job(payload, future, threading.Event(), time.monotonic() + timeout)
    try:
        runtime.queue.put_nowait(job)
    except asyncio.QueueFull:
        raise HTTPException(429, detail="queue_full", headers={"Retry-After": "5"})
    try:
        while not future.done():
            if await request.is_disconnected():
                raise asyncio.CancelledError()
            if time.monotonic() >= job.deadline:
                raise TimeoutError()
            await asyncio.wait([future], timeout=0.25)
        content = future.result()
        return Response(content, media_type="audio/wav" if payload.format == "wav" else "audio/ogg",
                        headers={"Cache-Control": "no-store", "X-Audio-SHA256": hashlib.sha256(content).hexdigest()})
    except asyncio.CancelledError:
        job.cancelled.set()
        future.cancel()
        raise
    except TimeoutError:
        job.cancelled.set()
        future.cancel()
        raise HTTPException(504, detail="inference_timeout")
    except Exception:
        raise HTTPException(503, detail="synthesis_unavailable")
