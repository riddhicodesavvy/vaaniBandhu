# Pending TTS verification

Permanent-demo decision (3 December 2026): Sarvam remains primary, browser speech is the configured PWA fallback, then text. Indic Parler is inactive and deferred. Its Python, Docker, model, download and hardware checks below are future optional work, not tasks to execute during this freeze. Preserve all live gates off until separate manual activation.


## Verification update — 3 December 2026

The initial NOT EXECUTED status below is historical. The user requested completion of remaining work; bounded local checks were run with mocked synthesis providers. Both TypeScript checks and the Vite build passed. `tests/tts-failover.vitest.ts` and `tests/tts-browser-policy.vitest.ts` passed 12/12; `tests/p0-speech-length.vitest.ts` passed 1/1. The source secret scan passed with 337 files and zero findings. The build retains the existing ProcurementScreen static/dynamic import warning.

`python -m unittest discover -s infra/indic-parler/tests -p test_service.py` could not start: Python resolves to an inaccessible Windows app alias. No Python assertion ran. No dependencies were installed, model downloaded, provider called, synthesis gate enabled or live audio generated. All other cases below remain pending; these 13 tests do not establish the entire matrix, device acceptance or current broad regression. See `REMAINING_WORK.md`.

1 December 2026. **NOT EXECUTED.** No new pass counts, acceptance decision, audio sample or benchmark exists for this implementation. Do not run the following until the user authorizes testing after manual feedback. No live provider calls or model downloads are authorized by this checklist.

Prepared future files:

- `tests/tts-failover.vitest.ts`: disabled gates, quota/circuit persistence, 429/5xx, configuration latch, invalid audio/timeout and exact multilingual chunk reconstruction, all using synthetic HTTP/audio fixtures.
- `tests/tts-browser-policy.vitest.ts`: disabled tickets, text/scope tampering, task revision change and consumed preview, with mocked database reads.
- `infra/indic-parler/tests/test_service.py`: authentication, locale/body schema and queue capacity, without loading a model.
- Existing `tests/p0-speech-length.vitest.ts` now uses the new over-limit boundary and both gates; the invalid-audio case in `tests/p0-audit.vitest.ts` uses a separate mocked circuit instead of polluting runtime circuit state. Existing live channel TTS test requires a third explicit test-only opt-in. These adaptations are unrun and are not new evidence that F01–F15 passed.

| Area | Future checks / required expected result |
| --- | --- |
| Disabled behavior | Either master gate false: zero Sarvam/Indic calls, no model load, browser speech ineffective, no timers/probes. Secondary true must not bypass older gate |
| Primary success | Short/long four-language speech, exact full content, current Bulbul settings, complete playable WAV; single valid Opus path |
| Switching | Exactly one primary attempt per chunk; 402 immediate open; 429/500/503/network/timeout/invalid/empty/silent/oversized audio → secondary; no mutation or STT/LLM rerun |
| Authentication/configuration | 400/401/403/missing key distinct code, no raw key/body/error trace; no repeated primary calls until explicit reset |
| Circuit | Threshold, cooldown boundary, shared API/worker primary lock, concurrent half-open requests, process restart persistence, active/orphan reset refusal/recovery; disabled state never probes |
| Chunking | Punctuation, combining marks, Bengali/Tamil/Hindi, emoji, very long single grapheme; concatenated source equals original; all-or-text on timeout/limit/incompatible PCM format, no partial spoken instruction |
| Service security | Missing/wrong token, extra fields, chunked oversized body, queue saturation, redirect/host rejection, no credential forwarding, localhost publication only, blocked runtime network, offline missing-cache refusal |
| Service lifecycle | Model/tokenizers loaded once, zero warm-up inference; CPU and actual CUDA separately; no new model per request; one active generation; queued time, disconnect, cooperative stop and no released slot while a timed-out thread still runs |
| Audio quality | Real generated speech in all four languages, full safety statements, correct recommended speaker, natural sample rate, no clipping/corruption/noise. Listening tests, not file headers, establish acoustic usability |
| Opus | Backend ffmpeg availability, deterministic full WAV assembly, actual decoded Ogg Opus compatibility/size, private temp cleanup on success/failure/timeout. No real Telegram send in this phase |
| Asset privacy | Scoped audio retrieval, expiry, changed/cancelled task denied; asset insertion only after complete audio; cleanup; no secret/photo forwarding |
| Browser fallback | Matching local voice only; missing SpeechSynthesis/voice, voiceschanged timing, autoplay rejection, valid audio but failed playback; exact ticket text/locale/scope/expiry/current revision; no cached fallback on 401/403/expired/stale audio |
| Conversation | Sequential chunks, hands-free resumes only at end, repeat, stop, cancel, typing during speech, scope/logout/unmount cancellation; delayed responses cannot restart old playback |
| Business reliability | Confirm a fictional action once, make synthesis fail/retry/fall back; one audit/idempotency mutation only; no duplicate assignment/payment/handover or consent derived from silence |
| Regression | Appropriate pre-existing P0/P1 auth, scopes, revisions, monetary calculations, local-demo guard and 29 unchanged Keploy files after explicit testing authorization. No assumed pass from previous reports |
| Operations | Device RAM/VRAM/disk peaks, CPU/GPU latency, cold cache/load, container restart/orphan lock, offline behavior, private token rotation, source/build/recording privacy and Windows trust preservation |

Dependency installation, TypeScript checks/build, Python import/runtime compatibility, Docker configuration/build, model access and exact audio behavior remain pending. Initial implementation used source/documentation inspection only. Keep the P1 conditional local-demo decision; this change does not grant full acceptance or deployment readiness.

After the user's manual feedback, agree a bounded test plan. Routine automated tests should mock HTTP/model dependencies and keep all live keys/providers disabled. Any later actual synthesis/model inference/download/benchmark needs the user's separate activation and resource acknowledgment. No scheduled background tests were created.
