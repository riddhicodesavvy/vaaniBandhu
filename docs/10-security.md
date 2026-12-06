# Security, privacy and safety
## Threat model and controls
| Threat | Required control |
|---|---|
| Role impersonation | Firebase token verification, server membership lookup, deny by default |
| Cross-site data access | Tenant-scoped SQL and RLS tests; no client secret key |
| Phone takeover/shared device | Secure enrollment/link challenge, revoke/relink, recent auth for sensitive reads |
| PIN guessing | Strong hashing (Argon2id or approved equivalent), rate limits/lockout, no PIN in chat/logs, secure reset |
| Webhook forgery/replay | Raw-body HMAC, expected asset IDs, dedupe, bounded payload/rate |
| LLM prompt injection | Strict allowlist, schema validation, policy gates, no arbitrary SQL/HTTP |
| Wrong worker or task | Candidate resolution, explicit confirmation bound to payload/version |
| Duplicate writes | Idempotency keys, transactions and optimistic locking |
| Credential leakage | Ignored .env/.secrets, rotate exposed values, sanitized .env.example, precommit scan, no secrets in client/logs |
| Audio/media abuse | Type/size/duration limits, private storage, signed short-lived links, no arbitrary URL downloads |
| Sensitive data leakage | Minimal hospital alerts, separate clinical/wage scopes, audit redaction |
| False emergency claims | Persistent simulation labels, no real dispatch or invented vitals, immediate real-help shortcut |
| Unsafe instructions | Approved safety templates, human clearance, teach-back not certification |
| External API injection | Treat retrieved data as untrusted; cite evidence; no autonomous purchase |
| Service failure | Manual PWA fallback, bounded retry and honest status |

## Data handling
Synthetic demo identities only. Collect minimum fields. Audio retention default ephemeral after transcription unless explicitly needed and consented; define configurable retention and deletion policy before launch. Never log raw voice, PIN, access token or medical details. Audit append-only for app roles, redacted snapshots; authorized retention policy separate. Privacy notice explains external STT/LLM/TTS processing. No production medical, wage or worker data until legal/privacy review. Emergency shortcut must remain usable independently of AI; no claim that app replaces emergency services. Use India emergency number 112 as a call shortcut where appropriate, user initiates actual call; demo never dials automatically.

## Release checks
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## Binding isolation, retry and safety tests
Global users have globally unique Firebase UIDs. API membership checks, service policy and database RLS independently deny cross-tenant/site/facility access. All scoped foreign keys preserve tenant consistency. Runtime database access uses a restricted role; a successful test as postgres does not establish RLS correctness.

Idempotency hashes are canonical typed payloads; uniqueness covers organization, actor, operation and key. Authorization is rechecked before replaying protected responses. Reservation, mutation and successful response share one transaction. Cross-tenant replays cannot reveal another organization's result.

Outbox claims require scoped service identity and an unexpired lease/fencing token; reject stale completion and cross-organization dispatch. Treat timeouts after sending as uncertain. Redact provider errors; no credential or clinical/wage body in logs.

Supervisor clearance is independent of teach-back, binds immutable task/checklist revisions, and is revoked by relevant revisions. Former supervisors cannot approve after losing membership. Historical approvals/revocations are retained. P0 mobile/PIN is deferred; use email/password demo accounts with generated passwords kept only in ignored local credential files.
