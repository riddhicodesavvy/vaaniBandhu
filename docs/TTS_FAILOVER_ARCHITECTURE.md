# TTS failover implementation — pending verification

Permanent-demo decision (3 December 2026): the active configuration is Sarvam → supported authorized browser speech → text. Indic Parler remains implemented but inactive; no installation/download/runtime is authorized. Selected mocked verification is recorded in PERMANENT_DEMO_VERIFICATION.md. The architecture below describes the prior optional two-server-provider implementation.


1 December 2026. Implementation only. **No new functionality is claimed tested.** No provider calls, model downloads, inference, container builds/startups, compile/build checks, integration suites, Playwright or Keploy runs were performed for this change. Live switches remain false. The previously supplied Sarvam key is retained privately; it was not verified.

## Selection and safety

The synthesis boundary is `server/media.ts`; it still returns a private `audioRef` or null. Groq Whisper STT, Groq conversational extraction and business-action execution remain in their existing modules. TTS never calls the action-confirmation pipeline, retries a mutation or requests another conversational turn.

Both `SARVAM_SYNTHESIS_ENABLED=true` and `TTS_LIVE_CALLS_ENABLED=true` are required for any server synthesis or browser speech. The older flag remains a mandatory consent gate for the secondary provider as well. With either false there are no synthesis HTTP calls, model inference calls or automatic health probes. `INDIC_PARLER_ENABLED` is a further opt-in, not a bypass.

Order after explicit activation:

1. Sarvam Bulbul, preserving the existing model/default, language and voice map.
2. Private Indic Parler service when enabled and the primary failed or its circuit is open/busy.
3. PWA browser speech, only when allowed, a matching local language voice exists and a current signed speech ticket is authorized.
4. Complete visible text. Telegram never uses a browser fallback.

The new engine makes no automatic retry of a failed provider request. It discards all primary chunks if the complete response cannot be assembled, then attempts the entire utterance with the secondary within the remaining deadline. It does not mix voices/sample formats from two providers into one utterance. Busy synthesis is bounded and may yield text rather than block business processing indefinitely.

| Primary failure | Behavior |
| --- | --- |
| HTTP 402 | Immediate persisted quota circuit; direct secondary until cooldown/reset |
| HTTP 429 or 5xx | Secondary for this request; open circuit after configured repeated failures |
| Network/timeout | Same eligible-failure handling, bounded by request/total deadlines |
| Missing, silent, oversized, malformed or incomplete audio container | Discard response; secondary; repeated failure circuit |
| Missing key, 400/401/403/404 and other non-retryable responses | Distinct safe configuration diagnostic; circuit requires explicit administrator reset; secondary remains eligible |
| Secondary unavailable/queue full/timed out/disabled | No fake audio reference; browser/text fallback |

Circuit state is an atomic private local JSON file at `artifacts/private-audio/tts-circuit.json`. A directory lock serializes primary calls across the local API and worker; a crashed owner's lock fails safely toward fallback, requiring operator recovery. There is no polling/probe timer. After cooldown, the next authorized synthesis request can try the primary; configuration failures remain latched until reset. `scripts/reset-tts-circuit.mjs` resets state locally without contacting a provider or enabling flags. No public administrator endpoint was added.

## Audio and playback

The server splits full text at grapheme-safe boundaries, preferring punctuation/whitespace. Default chunks are 400 UTF-16 units, at most 32 chunks and 12,000 text units. If limits/deadlines are exceeded, the entire visible text remains; no shortened audio is presented as a full instruction. PCM WAV chunks must have identical formats and are joined without resampling. A single Sarvam Opus result retains its native path; a single Indic chunk can use container-side Opus conversion. Multi-chunk Opus output uses local backend ffmpeg after complete WAV assembly. Backend ffmpeg is a later prerequisite for that path, not installed here.

The cumulative audio budget is 16 MB across all chunks. Only completely assembled/validated audio is written to the existing private directory and existing scoped `vb.audio_assets` table. Authenticated retrieval, expiry, current-task revision checks and worker cleanup remain; old owned conversion temporary directories join the 24-hour cleanup path. No database migration or public audio bucket was introduced.

PWA fallback uses the exact existing response, never another `/voice/turn`. A short-lived HMAC ticket binds text hash, language, actor and active scope, task revisions and any pending preview. `/api/voice/speech/authorize` is authenticated, read-only and checks expiry/current membership/revisions/preview state. Failed/expired/stale private audio retrieval stays text-only; it cannot bypass authorization by using cached browser speech. Tickets are rechecked on browser repeat. Browser utterances are sequential, stop/cancel/scope change cancels them, and hands-free recording waits for the last chunk. An unavailable local voice leaves full text.

## Files

| Area | Created/modified files |
| --- | --- |
| Server adapter/circuit/audio validation | `server/tts/engine.ts`, `server/tts/audio.ts`, `server/media.ts` |
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
| PWA playback | `web/src/features/voice/browser-speech.ts`, `useVoice.ts`, `VoiceConversation.tsx`, `web/src/hooks/useWorkspace.ts`, `web/src/types/index.ts`, `web/src/App.tsx` |
| Private Python service | `infra/indic-parler/service.py`, `download.py`, `requirements.txt`, `Dockerfile`, `.dockerignore`, `compose.yaml`, `compose.gpu.yaml` |
| Operator commands/configuration | `scripts/start-indic-parler.ps1`, `scripts/reset-tts-circuit.mjs`, `package.json`, `.env.example`; ignored `.env` and `.secrets/indic-parler/service-token` |
| Adapted pre-existing future checks | `tests/p0-audit.vitest.ts`, `tests/p0-speech-length.vitest.ts`, `tests/channel.vitest.ts` |
| Future checks | `tests/tts-failover.vitest.ts`, `tests/tts-browser-policy.vitest.ts`, `infra/indic-parler/tests/test_service.py` |
| Guides | This document, `INDIC_PARLER_TTS_SETUP.md`, `TTS_CONFIGURATION_GUIDE.md`, `TTS_PENDING_TEST_CASES.md` |

Existing demo credentials/identities/records, Firebase/Supabase configuration, Groq/Sponsor integrations, n8n, Keploy cases, Telegram gateway and outbound restrictions were not intentionally modified. No Azure/Cyberwave/Bitsbee/P2 or deployment work was added. The backend has not been restarted to load this implementation; see manual activation instructions.
