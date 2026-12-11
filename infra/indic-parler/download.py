"""Explicit offline-cache preparation only. No model construction or inference."""
import json
import os
from pathlib import Path
from huggingface_hub import snapshot_download

if os.environ.get("INDIC_PARLER_DOWNLOAD_AUTHORIZED") != "true":
    raise SystemExit("Download requires explicit operator authorization")
model = os.environ.get("INDIC_PARLER_MODEL", "ai4bharat/indic-parler-tts")
if model != "ai4bharat/indic-parler-tts":
    raise SystemExit("Unexpected model; review licensing and configuration first")
token_file = Path("/run/secrets/hf_read_token")
token = token_file.read_text().strip() if token_file.exists() else None
model_path = snapshot_download(model, revision=os.environ.get("INDIC_PARLER_REVISION", "main"),
                               cache_dir="/cache/hub", token=token,
                               ignore_patterns=["*.bin", "*.pt", "*.pth", "*.ckpt"])
config = json.loads((Path(model_path) / "config.json").read_text())
description_id = config.get("text_encoder", {}).get("_name_or_path")
if not description_id:
    raise SystemExit("Model config does not identify the description tokenizer; inspect it manually")
description_path = snapshot_download(description_id, cache_dir="/cache/hub", token=token,
                                    allow_patterns=["*tokenizer*", "*.model", "*vocab*", "merges.txt", "config.json", "special_tokens_map.json", "added_tokens.json"])
Path("/cache/vaanibandhu-model.json").write_text(json.dumps({"model": model, "model_path": model_path,
                                                           "description_path": description_path,
                                                           "revision": Path(model_path).name}))
print("Model and both tokenizers cached. No inference performed. Runtime remains separately disabled.")
