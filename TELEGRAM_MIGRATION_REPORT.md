# Telegram migration and cleanup report

4 December 2026. Telegram replaces the retired messaging channel. The application remains a local fictional demonstration; live voice testing has not been authorized or performed.

## Current result

| Item | Actual result |
| --- | --- |
| Bot verification | PASS — official `getMe` returned bot ID `9116991002`, username `VaaniBandhubot`, `is_bot=true` |
| Bot URL | [https://t.me/VaaniBandhubot](https://t.me/VaaniBandhubot) |
| PWA | [http://localhost:5173](http://localhost:5173), HTTP 200 |
| API | [http://localhost:3100/api/health](http://localhost:3100/api/health), HTTP 200 |
| Bot configuration | Name, description, about and all seven commands saved and read back through the official API |
| Webhook | Empty Telegram webhook URL; no public callback or tunnel required |
| Polling | Running; leased durable database cursor and update deduplication verified |
| Ananya | **Linked through a genuine incoming Telegram Start message**, processed `done` |
| Kavya | Pending her manual ownership message; user plans to return in about an hour, so generate a fresh code then |
| Paid AI / outbound | Disabled; approved outbox UUID list empty |
| Live voice delivery / human translation acceptance | NOT TESTED |

Ananya's stored private Telegram user/chat ID is `1344636063`, bound to permanent user `5c7377a9-ea69-4f4e-a102-d3b8b600ea5b`, Firebase UID `vb-manual-sunrise-contractor`, English. The genuine update was processed and consent recorded at **07:43:34 IST**. The link is in the correct permanent Sunrise organization/site. Telegram user IDs are not phone numbers; this bot does not obtain a phone number merely from a private Start message.

## Actual bot configuration

- Display name: **VaaniBandhu**.
- Description: **Multilingual voice-first workforce coordination assistant.**
- About: **Speak in your language. Coordinate work without language barriers.**
- Registered and implemented commands: `/start`, `/link`, `/help`, `/tasks`, `/language`, `/status`, `/unlink`.

`/start CODE` and `/link CODE` consume a fresh PWA challenge only in a genuine private chat. Public help explains linking; protected commands require a linked identity. `/language` updates the linked user's preference; `/status` reports its actual scope; `/unlink` revokes only its scoped Telegram binding and audits it. `/tasks` uses authorized shared reads/translation when live processing is enabled and remains deferred in linking-only mode. No command sends a reply while outbound is disabled. Unlinked onboarding replies are also suppressed during exact-job test mode.

Evidence: `artifacts/telegram/bot-verification.json`. The official API documentation is [Telegram Bot API](https://core.telegram.org/bots/api).

## Migration implementation

New `server/telegram-api.ts`, `telegram.ts`, `telegram-linking.ts` and `telegram-delivery.ts` replace the transport adapters. Reusable content/jobs now live in `server/channel-content.ts` and `server/channel-jobs.ts`. Existing Groq transcription/conversation/translation, Sarvam synthesis, FFmpeg Opus conversion, task confirmation, authorization, source provenance and private audio expiry remain shared.

The worker uses `getUpdates` with positive long-poll timeouts. A bot-specific leased cursor prevents competing pollers; received updates and next offset are committed atomically before the next API acknowledgement. Unique bot/update keys prevent duplicate insertion. Leased update processing preserves computed results before reply enqueue, limits retries and defers work/audio while AI is disabled. Telegram network errors are sanitized so token-bearing URLs do not enter logs.

New additive migration `20261204014332_telegram_channel.sql` creates separate Telegram link challenges, links, updates and polling cursors with forced RLS, restricted grants and private service policies. It adds an outbox `transport` discriminator. **Existing rows default to `legacy` and cannot be consumed by Telegram dispatch.** New task assignment/message jobs use `telegram`; internal P1/n8n notifications remain separate.

Account linking requires real recent Firebase authentication in the signed-in PWA, an exact current contractor/worker site membership and a random short-lived code. Only the hash is stored in the challenge table. The real Telegram private sender/chat must match, and the challenge must be unexpired and unused. Existing sender/user links cannot be overwritten. Disabled/revoked Firebase access and changed membership are rejected. Both link and unlink operations append audit events; original account identities are never reassigned.

The PWA Account screen now generates Telegram commands/private Start links and displays current Telegram link status. Original UI layout/design and all non-channel operations remain. Task-message conversations expose prepared recipient-language translation/provenance and Telegram dispatch status alongside the original messages.

## Communication coverage

| Capability | Implementation / verification |
| --- | --- |
| Contractor voice task preparation | Existing Groq Whisper and typed conversational tools retained; no live provider call made |
| Duplicate worker names | Existing deterministic resolution preserved; Rahul ambiguity mocked |
| Explicit confirmation | Existing exact preview, actor/session/hash/version and idempotency controls retained |
| Individual/group assignments | Existing authorized task/group mutations; separate durable recipient/revision jobs; mocked individual/group enqueue |
| Translated assignment voice notifications | Recipient language read from authorized identity; shared translation/TTS/Opus pipeline; mocked native `sendVoice` |
| Worker → contractor questions | Explicit forwarding intent, task clarification, original text/source identity, confirmation and English recipient voice job |
| Contractor → worker replies | Exact worker/task selection, ambiguity clarification and recipient-language voice job |
| Acknowledgement and progress | Existing authorized acknowledge/start/pause/blocker/completion flows retained through the shared voice processor and PWA |
| Other supported contractor/worker P0/P1 operations | Existing typed actions, role checks and PWA endpoints preserved |
| PWA synchronization | Shared task/message records plus transport preparation/dispatch metadata |
| TTS failure | Complete translated text fallback through `sendMessage`, only when outbound is authorized |
| Delivery evidence | Telegram server acceptance plus returned chat/message ID; no fabricated delivered/read receipts |

Outbound preparation checks current Firebase identity, membership, exact linked chat and consent, current actor/task/revision/source hash and private audio binding. Checks repeat before send. Native Ogg/Opus uses `sendVoice`; oversized or stale content is blocked. Cached preparation prevents unnecessary repeated translation on a known retryable rejection. Network/ambiguous outcomes are marked uncertain, not automatically re-sent. A Telegram 429 rejection uses bounded outbox retry behavior. Backend/n8n dispatchers share fenced claims and the exact approved UUID filter.

Telegram does not require the retired provider's recipient service-window/template rules. Telegram Bot API does not provide equivalent read/delivered callbacks; human playback must be confirmed by participants. SIP calling is unrelated and was not configured.

## Cleanup completed

- Stopped only the owned old webhook listener, dedicated Cloudflare tunnel and old worker; restarted the owned API/worker for Telegram. No unrelated services or remote Meta assets were deleted.
- Removed both global/project WhatsApp MCP registrations and removed its local managed OAuth credential through supported CLI logout. A cleanup CLI briefly opened an OAuth prompt; it was cancelled with no new authorization, and the temporary registration was removed. No manual OAuth action remains.
- Removed old active transport modules, gateway implementation, obsolete sending/linking/verification scripts and obsolete channel-specific test files. New Telegram tests replace the relevant channel coverage.
- Removed WhatsApp environment variables/credentials from `.env`/example and old private WhatsApp linking/approval/token files. Telegram token is only in ignored `.env`; never in frontend code or this report.
- Removed old active UI/API routes/config fields and replaced them with Telegram account controls and configuration.
- Archived prior transport reports/documentation under `docs/history/` and retired local receipts under ignored `artifacts/history/`. These are historical evidence, not active listeners or links.
- Removed obsolete channel-start commands from package scripts. Local manual startup launches polling, not a public gateway.
- Historical database tables, immutable migrations, prior audit rows and frozen Keploy/Docker evidence retain their original historical labels intentionally. They were not dropped/rewritten to disguise history.

No active app/UI messaging code references the retired provider. Remaining legacy names in historical migrations, frozen replay fixtures and the ledger-integrity checker are audit evidence. One-time migration/cleanup helper scripts were removed after completion.

## Validation actually performed

| Check | Result |
| --- | --- |
| Focused offline mocked suites | **32/32 passed**, five test files |
| TypeScript and web typecheck | PASS |
| Production Vite build | PASS; existing non-blocking ProcurementScreen import warning remains |
| Credential scan | **0 findings** |
| New Telegram tables / RLS | Four isolated tables verified, RLS enabled/forced by migration |
| Polling persistence | Real cursor advances after Ananya's genuine update; update processed `done` |
| Eight permanent demo accounts | All eight passed read-only runtime authorization/scoped-read verification |
| Existing scenario | Seven tasks, four workers, four materials, four wage records, two procurements, three incidents and five scoped handovers preserved |
| Keploy baseline | All 29 accepted case files byte-for-byte unchanged; no replay claimed |
| FFmpeg | Existing isolated installation/Opus conversion retained; no model download |
| Real multilingual voice round trip | NOT TESTED |

Mocks cover all command parsing, private-chat rejection, real-command processing shape, disabled-AI voice deferral, cursor/deduplication behavior, disabled outbound, exact-job gating, token-safe failures, native `sendVoice`, translated-text fallback, source/revision fences, cached retry, unknown-outcome handling, expired/consumed challenges, existing-link protection, Firebase revocation and current membership. Mocked updates were never inserted as real production ownership events.

Evidence is under `artifacts/telegram/`: bot-verification, local-readiness, mocked-results and cleanup metadata. `artifacts/permanent-demo/verification.json` records preserved scoped reads. New migration policies do not replace any existing P0/P1 RLS policies.

## Live gates and credits

```text
TELEGRAM_POLLING_ENABLED=true
TELEGRAM_AI_ENABLED=false
TELEGRAM_OUTBOUND_ENABLED=false
TELEGRAM_APPROVED_OUTBOX_IDS=
```

Actual usage by this migration: **Groq 0, Sarvam 0, Crustdata 0, Olostep 0 calls/credits; bot chat messages sent 0; generated audio 0**. Telegram profile/read APIs and polling, supported Firebase sign-ins/challenge creation, the additive database migration and read-only verification occurred. No paid service was activated. No Indic Parler download, deployment, P2 work or live voice test occurred.

## Remaining manual action

**Only Kavya's genuine Telegram ownership message remains.** Ananya is already linked; do not resend/relink her. The user plans to use Kavya's account in about an hour. Her current code expires at **07:48:01 IST on 4 December 2026**, so it will need a fresh challenge when she is ready. The agent can generate it through the supported stored sign-in; alternatively the signed-in PWA Account → Telegram → Link creates it. No shared password, fabricated event or identity-map edit is needed.

After Kavya sends her new private Start/link command, verify the actual Telegram sender/user ID, permanent scope, Tamil preference and consumed challenge. Do not claim that her Telegram phone number was independently read by the Bot API.

The complete separately authorized English → Tamil → English script and exact command instructions are in [docs/TELEGRAM_DEMO_GUIDE.md](docs/TELEGRAM_DEMO_GUIDE.md). Live provider usage and outbound test jobs require a separate explicit approval. Stop here before live voice testing.
