# Private Indic Parler service setup

DEFERRED for the permanent demonstration. Do not install dependencies, download weights, build/start the runtime or perform hardware benchmarks. This document is retained only for a future separately authorized integration.


1 December 2026. Prepared, **not built, installed, downloaded, started, inferred or benchmarked**. The dependency stack and actual hardware compatibility remain pending verification.

The requested [AI4Bharat model card](https://huggingface.co/ai4bharat/indic-parler-tts) documents the two-tokenizer inference interface, language detection from input text, and recommended speakers. Defaults here are English Mary, Hindi Divya, Bengali Aditi and Tamil Jaya. Model-card licensing is Apache-2.0; access currently requires accepting the repository gate. Review the gate and redistribution obligations yourself; no terms were accepted automatically.

The [official repository file listing](https://huggingface.co/ai4bharat/indic-parler-tts/tree/main) lists the primary safetensors file at approximately **3.75 GB**. Additional tokenizers, cache, Python/Torch packages and Docker layers need more disk space. Plan at least 10–15 GB free disk for CPU setup; GPU image/runtime layers can need more. These disk and hardware budgets are implementation planning estimates, not measured vendor minimums.

Plan at least 16 GB available host RAM, preferably a 24–32 GB host when the application, n8n and isolated database also run. GPU mode needs compatible NVIDIA drivers, Docker Desktop/WSL2 GPU support and an estimated 8–12 GB VRAM budget; actual peak memory and latency are unverified. CPU is supported in code but may miss the interactive response deadline. No real-time guarantee is made. Default model precision is FP32; no unvalidated quantization or compilation warm-up was added.

## Preparation, only when you choose

1. Read these requirements before downloading/building. Accept the HF model gate in your own account. Put a read-only download token into ignored `.secrets/indic-parler/hf-token` locally; never into a Dockerfile, command argument or tracked file. The existing generated service token is in ignored `.secrets/indic-parler/service-token` and must match `INDIC_PARLER_AUTH_TOKEN` in `.env`.
2. To build dependencies later (does not download model weights or run inference):

   ```powershell
   powershell -NoProfile -File scripts/start-indic-parler.ps1 -Mode build -AcknowledgeResources
   ```

3. To explicitly download the model and both tokenizers, without constructing the model:

   ```powershell
   powershell -NoProfile -File scripts/start-indic-parler.ps1 -Mode download -AcknowledgeResources
   ```

   `download.py` writes the resolved model snapshot and tokenizer paths into the named cache volume manifest. `INDIC_PARLER_REVISION` defaults to main; choose a reviewed HF commit before a reproducible release. Runtime uses that cached snapshot, never refreshes it and never downloads missing files automatically. No paid HF endpoint is used.

4. Only when ready for manual synthesis, follow TTS_CONFIGURATION_GUIDE.md to enable the three required flags. Then:

   ```powershell
   powershell -NoProfile -File scripts/start-indic-parler.ps1 -Mode start -AcknowledgeResources
   ```

   Startup loads cached weights once and reuses the instance. There is no inference warm-up. Missing cache/disabled flags cause startup refusal. The service is not currently running.

5. For GPU, add `-Gpu` consistently to build, download, start and stop commands. This selects a separate CUDA-enabled image; changing the device environment alone cannot convert a CPU Torch wheel into a GPU runtime. CPU and GPU builds pin Torch/torchaudio 2.5.1. The Parler source is pinned to a reviewed upstream commit rather than an invented release tag; [its official setup.py](https://raw.githubusercontent.com/huggingface/parler-tts/d108732cd57788ec86bc857d99a6cabd66663d68/setup.py) requires Transformers 4.46.1. Transitive Git/audio dependencies still require a resolved lock and compatibility review before release. No packages have been installed here.

6. Stop only this service:

   ```powershell
   powershell -NoProfile -File scripts/start-indic-parler.ps1 -Mode stop -AcknowledgeResources
   ```

Never use Docker prune/down/volume deletion against existing infrastructure. This separate `vaanibandhu-tts-private` project, cache volume and networks do not attach to n8n or Keploy.

## Runtime boundaries

One Uvicorn worker, one loaded model and one inference worker; queue has two waiting slots by default. Queue overflow returns 429. Cooperative decoder stopping, total request deadlines and client-disconnect cancellation discard partial output. A worker slot is retained until the actual thread returns, preventing timeout-induced overlapping model calls. A GPU kernel cannot be forcibly interrupted by a Python timeout; this remains an operational limitation, not a proven hard real-time boundary.

The service has no outbound network at runtime, only cached read-only weights, a read-only root filesystem and bounded temporary storage. Host publication is **127.0.0.1:8200 only**, with a mandatory private bearer token for health and synthesis. No permissive CORS or public file route. Text/audio is not logged; no other app credentials are passed to the container. WAV uses the model sample rate and PCM16; optional Opus uses installed ffmpeg. Private durable files and access control stay in the Node backend.

This large persistent service does not belong inside an ordinary Vercel request function. Docker Desktop resource allocation, cold model load, acoustic quality, CPU latency, CUDA availability and dependency compatibility all remain unverified. See TTS_PENDING_TEST_CASES.md; do not treat implementation as acceptance.

The Torch/torchaudio 2.5.1 and torchvision 0.20.1 pairing and CPU/cu124 wheel sources follow the [official PyTorch previous-version instructions](https://pytorch.org/get-started/previous-versions/#v251). This documents the dependency choice; it is not an installation or compatibility test.

## Current release security boundary — 13 December 2026

The optional Indic Parler runtime remains deferred and uninstalled. Eight high/critical Torch/Transformers dependency findings remain; upstream Parler requires Transformers exactly4.46.1, so changing the pin to5.x without porting and verification would be incompatible. Do not build, install, download or enable that stack under this release. The server now refuses its optional fallback in any hosted/production environment even if legacy flags are present. This does not remove those findings from reports or certify the prototype. Sarvam and authorized browser/text fallback remain the intended release path and still require their separate live acceptance/budget gates.
