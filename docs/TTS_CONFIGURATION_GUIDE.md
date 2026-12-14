# TTS configuration and later manual activation

1 December 2026. **All new behavior is untested. All live speech remains disabled.** Do not interpret these instructions as evidence of synthesis or delivery. No credentials appear in this guide. The latest Sarvam key was already replaced locally and was preserved through this implementation; no live key verification was attempted.

## Server-side variables

| Variable | Prepared value/default | Meaning |
| --- | --- | --- |
| SARVAM_API_KEY | Private existing value | Latest supplied key; never public/VITE |
| SARVAM_TTS_MODEL | Existing value unchanged; code default bulbul:v4-flash | Existing Bulbul model; existing locale/persona map in infra/voice-config.ts unchanged |
| SARVAM_SYNTHESIS_ENABLED | false | Existing synthesis-consent gate; mandatory for both server providers and browser speech |
| TTS_LIVE_CALLS_ENABLED | false | Additional mandatory global speech switch |
| TTS_PRIMARY_PROVIDER | sarvam | Fixed implemented primary; unknown provider configurations yield text |
| TTS_FALLBACK_PROVIDER | browser | Browser speech when available and authorized, otherwise verified text; the deferred local prototype is blocked in hosted/production runtimes |
| INDIC_PARLER_ENABLED | false | Additional explicit secondary-service/inference gate |
| INDIC_PARLER_BASE_URL | http://127.0.0.1:8200 | Private allowlisted service address; optional trusted Docker hostname indic-parler on port 8200; redirects/other hosts refused |
| INDIC_PARLER_AUTH_TOKEN | Generated privately | Must match .secrets/indic-parler/service-token; minimum 32 characters; service sees no other application keys |
| INDIC_PARLER_MODEL | ai4bharat/indic-parler-tts | Requested model; cached manifest must match |
| INDIC_PARLER_REVISION | main | Used only for an explicit download; choose a reviewed HF commit for reproducibility |
| INDIC_PARLER_DEVICE | auto | CPU unless CUDA available; GPU compose override explicitly selects cuda:0 |
| INDIC_PARLER_CPU_THREADS | 4 | CPU thread bound, 1–32 |
| INDIC_PARLER_QUEUE_SIZE | 2 | Waiting jobs, 1–8, in addition to one active inference job |
| INDIC_PARLER_REQUEST_TIMEOUT_SECONDS | 35 | Service deadline, 1–120 seconds; includes queued time; partial generation discarded |
| TTS_BROWSER_FALLBACK_ENABLED | true | Preference only; ineffective while either global speech gate is false; requires a matching local browser voice |
| TTS_SPEECH_POLICY_SECRET | Generated privately | HMAC key for short-lived PWA readback tickets; never exposed in public configuration |
| TTS_SARVAM_TIMEOUT_MS | 10000 | Per primary chunk deadline, bounded by total budget |
| TTS_INDIC_TIMEOUT_MS | 25000 | Per secondary chunk deadline, bounded by total budget |
| TTS_TOTAL_TIMEOUT_MS | 45000 | Whole synthesis budget; maximum configurable 70000; existing voice client timeout is 90000 including other work |
| TTS_CIRCUIT_FAILURE_THRESHOLD | 3 | Repeated eligible errors before opening, 1–10 |
| TTS_CIRCUIT_COOLDOWN_MS | 60000 | Transient-error cooldown, 1000–86400000 ms |
| TTS_QUOTA_COOLDOWN_MS | 3600000 | Credit-exhaustion cooldown, same bounds |
| TTS_MAX_TEXT_CHARACTERS | 12000 | Over-limit speech remains full text; configurable up to 24000 |
| TTS_CHUNK_CHARACTERS | 400 | Grapheme-safe chunk target, 100–1000; maximum 32 chunks; service currently accepts at most 400 characters, so keep <=400 when using Indic |
| TTS_FFMPEG_PATH | ffmpeg | Trusted local executable for assembled WAV→Opus conversion; must be installed/configured later on the Node host |

Container-only variables: `INDIC_PARLER_AUTH_TOKEN_FILE=/run/secrets/tts_auth`, `HF_HOME=/cache`, `HF_HUB_OFFLINE=1`, `TRANSFORMERS_OFFLINE=1`, `HF_HUB_DISABLE_TELEMETRY=1`. The token file is mounted as a Docker secret. The downloader alone reads `/run/secrets/hf_read_token`; it requires `INDIC_PARLER_DOWNLOAD_AUTHORIZED=true`, set only by the explicit download operator command. Build argument `TORCH_INDEX_URL` selects CPU versus cu124 wheels. None of these settings start or download a model by themselves.

Test-only `VB_ALLOW_LIVE_TTS_TESTS=true` is an additional opt-in for the pre-existing live channel-format test; it is absent/false by default. Do not set it for ordinary human testing or a future routine mocked suite.

## When you choose to activate speech manually

No flags were activated during implementation. To try only Sarvam later:

1. Inspect the complete response text first. Keep Telegram outbound disabled. Confirm your available credit budget in the provider account without running an app probe.
2. Set these two local .env values to true: `SARVAM_SYNTHESIS_ENABLED`, `TTS_LIVE_CALLS_ENABLED`. Leave `INDIC_PARLER_ENABLED=false` until the backup is prepared. Browser fallback remains conditional on local voice support and a signed current response.
3. If renewing credits/fixing authentication after a circuit opened, explicitly reset it:

   ```powershell
   npm run tts:circuit -- --status
   npm run tts:circuit -- --confirm-renewed
   ```

   These commands only inspect/reset local state, not the account balance or network. An active primary lock causes reset refusal. For a proven orphan, stop owned API/worker first, then add `--recover-orphan` to the reset command; recovery refuses a live owner PID. Do not remove arbitrary directories or root certificates.

4. Restart the owned API/worker to load the new configuration:

   ```powershell
   powershell -NoProfile -File scripts/restart-app-local.ps1
   ```

5. Reload the PWA so its public configuration refreshes. Request one short fictional readback manually, then inspect/listen to actual results. This consumes credits only after your activation and action; no test was run here. Repeat with English/Hindi/Bengali/Tamil and record completeness, pronunciation, stop/repeat, unavailable-voice and quota behavior. Do not treat fallback text as successful Sarvam audio.

For automatic local-model backup, first follow INDIC_PARLER_TTS_SETUP.md to explicitly build/download/cache. Then also set `INDIC_PARLER_ENABLED=true`, start the private service with the acknowledged-resource script and restart the API. The same original two gates remain mandatory. A 402/open circuit now routes synthesis to the enabled private service without reissuing the business action. CPU inference may exceed the budget; in that case complete text is the valid fallback.

After manual checks, set `SARVAM_SYNTHESIS_ENABLED=false`, `TTS_LIVE_CALLS_ENABLED=false`, `INDIC_PARLER_ENABLED=false`, restart owned services, reload the PWA and stop only the TTS container. Do not change `TELEGRAM_OUTBOUND_ENABLED=false`.

## Current local application and accounts

The existing application address is http://localhost:5173 and API health address is http://localhost:3100/api/health. They were verified in the preceding credential task, **not re-probed during this no-testing implementation**. The Node backend was not restarted here, so it needs a manual restart to load this change, even while keeping speech disabled.

Existing Sunrise logins are unchanged: ananya@demo.com (contractor), rahul1@demo.com (Painter), rahul2@demo.com (Electrician), bijoy@demo.com (Mason), kavya@demo.com (Carpenter), and lotus/riverside/eastgate@demo.com (simulated hospitals). Open ignored `.secrets/MANUAL_DEMO_LOGINS.txt` privately for passwords; do not put them in documentation or commits. Public/production demo-account restrictions remain.
