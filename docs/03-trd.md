# Technical requirements document
## Architecture
React/TypeScript/Vite/Tailwind/Lucide PWA; Node.js 24/TypeScript/Express API; Firebase Auth identity; Supabase PostgreSQL primary state; Groq whisper-large-v3-turbo + openai/gpt-oss-20b (verified in prior report, recheck availability); Sarvam Bulbul (configured model reported bulbul:v4-flash; verify current account); official Telegram Bot API; n8n Community Edition Docker; Zod, Vitest, Playwright, Keploy. No Firestore. Preserve existing infrastructure files and lockfile, adapt monorepo only if helpful; no destructive reset.

```mermaid
flowchart TD
  PWA --> API
  TG[Telegram private chats] --> Poll[Durable long polling]
  Poll --> Inbox[Durable inbox]
  Inbox --> Voice[Conversation orchestrator]
  API --> Voice
  Voice --> STT[Groq STT and LLM]
  Voice --> Policy[Schema and policy gate]
  Policy --> Domain[Domain services]
  Domain --> DB[(Supabase PostgreSQL)]
  Domain --> Outbox[Transactional outbox]
  Outbox --> N8N[n8n or direct dispatcher]
  N8N --> WA
  Voice --> TTS[Sarvam TTS]
  TTS --> Outbox
  Firebase --> API
  DB --> API
```

## Design decisions
- Backend is sole authority for writes; Firebase ID token verified with Admin SDK, role/site membership fetched from DB. Browser reads initially through API, not privileged Supabase credentials. Polling/SSE with authorization is acceptable P0; Supabase Realtime only after Firebase third-party Auth + RLS tests. Server secret keys never reach client.
- Telegram webhook validates raw signature before parsing; persists unique event/inbox before returning 200. Async processing survives restarts; use durable queue via Postgres with leases and bounded retries. No synchronous long LLM call in webhook.
- Task mutation and audit/outbox written in one DB transaction. Dispatch failures never roll back committed task; expose status. Use SQL RPC/transactions or server PostgreSQL driver with least privilege.
- n8n orchestrates notifications; never becomes authoritative database or permission engine. Signed internal requests, scoped service identity, replay protection. Local Docker not reachable from hosted Vercel by localhost; use local end-to-end demo via tunnel or approved reachable deployment; document actual topology.
- Use explicit API/provider adapters and feature flags; external data is untrusted. Offline queue P2 only for safe routine actions, never report emergency as sent offline.

## API contract (proposed)
All authenticated endpoints use server-resolved principal; JSON errors {code,message,requestId,retryable}. List endpoints paginate, use filters and authorized scoping. Mutation requests use Idempotency-Key and expected version where applicable.
| Method/path | Operation |
|---|---|
| GET /api/me | Role/site/language |
| POST /api/enrollment/redeem | One-time enrollment; role predetermined |
| POST /api/voice/turn | Audio or text, session ID, locale; returns reply, pending action, optional audio reference |
| POST /api/actions/:id/confirm | Confirm matching action/version; atomically consume |
| POST /api/actions/:id/cancel | Cancel pending draft |
| GET /api/workers | Authorized directory lookup |
| GET/POST /api/tasks | List/create via domain policy |
| PATCH /api/tasks/:id | Revision with expected version |
| POST /api/tasks/:id/events | Valid state transition |
| GET/POST /api/clarifications | Task/incident linked questions and responses |
| GET /api/wages | Authorized earnings |
| POST /api/wages/:id/disputes | P1 dispute |
| GET/POST /api/incidents | Report and scoped list |
| POST /api/handovers/:id/events | Hospital response transitions |
| GET /api/notifications | Delivery/ack history |
| Telegram getUpdates | Durable polling; no public webhook route |
| GET /api/health | Minimal health, no secrets |

## Voice response envelope
{sessionId, turnId, replyText, locale, audioUrl?, actionStatus, pendingAction?, recordRefs[], warnings[]}. actionStatus = read_only / needs_clarification / awaiting_confirmation / committed / failed / queued. Only committed backend result may say an action succeeded. Audio URLs scoped/short-lived; no secrets in URLs. Validate structured outputs and cap retries.

## Deployment
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## Binding implementation contracts
See ARCHITECTURE_DECISIONS.md ADR-001 through ADR-007. Backend principal = verified Firebase UID resolved to global user plus verified organization and site/facility membership. Client scope selectors never establish authorization. Every scoped database transaction uses a restricted runtime role and transaction-local verified context; migrations alone use the existing administrative connection.

Persistent idempotency uniqueness is (organization_id, actor_id, operation, idempotency_key). Canonical typed payload hash must match on replay; mismatch is 409. Commit successful business mutation, pending-action consumption, version history, audit, outbox and response atomically. No provider network call occurs inside that transaction. Crash-before-commit rolls back reservation and mutation; crash-after-commit replays the durable result.

Outbox claims use atomic row locking, lease owner, fencing token and expiration. n8n and direct fallback call the same claim/transition contract. A claim becomes sending before network I/O. Expired sending leases become uncertain, not retryable; expired unsent claims may be reclaimed. Only confirmed transient rejection uses bounded exponential backoff. Preserve provider ID, last safe error and unique dispatch ID.

Safety clearances bind assignment ID, immutable task revision ID and immutable approved checklist version. Relevant revision/checklist changes revoke affected records atomically; active affected work is paused pending reapproval. Only currently authorized site supervisors may approve. Historical clearances remain immutable evidence apart from explicit revocation fields.

P0 identity uses Firebase email/password. SQL is additive in a dedicated application schema; inspect existing records and confirm linked project before migrations. Keep the existing webhook route and active tunnel operational while adding the main API/PWA on separate ports. Migrate inbox processing to Postgres through a resumable bridge; keep the current SQLite transport receipt ledger to avoid losing accepted events during cutover.
