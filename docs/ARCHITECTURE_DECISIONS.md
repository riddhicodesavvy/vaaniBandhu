# VaaniBandhu architecture decisions

Approved 28 November 2026. This repository's numbered documents are authoritative. The supplied duplicate user-flow attachment is intentionally not imported. Existing infrastructure reports are evidence snapshots, not application-completion claims.

## ADR-001 — Global identity and scoped authority

`users` is global with a globally unique Firebase UID. Organization memberships establish organization access; site/facility memberships establish narrower authority. Contractor, worker and hospital profiles are organization/site/facility scoped. API and service policy revalidate memberships; transaction-local context and a restricted database runtime enforce RLS independently. Client organization/site selectors never establish permission. Scoped foreign keys enforce consistent organization ownership. Global identity never implies global data access.

## ADR-002 — Persistent HTTP idempotency

`idempotency_records` stores UUID, organization, actor, operation, key, canonical typed payload hash, processing status, HTTP status, response JSON, creation and expiration. Unique scope is organization/actor/operation/key. Authorization is checked before replay. Same payload/completed record replays its exact response; changed payload returns 409. Concurrent attempts serialize through the unique constraint and row lock; a bounded lock timeout returns a retryable conflict.

Reservation, business mutation, version history, pending-action consumption, audit, outbox and successful response commit in one SQL transaction. External I/O is outside it. Crash-before-commit rolls everything back, allowing retry. Crash-after-commit replays the response. Deterministic business rejection may be recorded as rejected without business effects; authentication failures are not cached. Retention is 24 hours by default and cleanup is a scoped maintenance operation. Exactly-once logical mutation is limited to the retained idempotency contract, not an unlimited provider guarantee.

## ADR-003 — Exclusive outbox ownership and uncertain outcomes

Each outbox record has organization, event key, unique dispatch UUID, lease owner, fencing token, lease expiration, attempt count, next retry, provider message ID, last safe error and dispatch status. Claim eligible rows atomically using row locks with SKIP LOCKED. n8n and direct fallback share that backend contract and scoped service authentication; neither has an independent send route.

Transitions are pending/retry → claimed → sending → sent or confirmed failure or uncertain. Persist sending before provider I/O. Expired claimed-but-unsent work may be reclaimed with a new fencing token. Expired sending becomes uncertain, never automatic retry. Confirmed transient rejection uses capped exponential backoff and maximum attempts; permanent rejection becomes dead-letter. Unknown acceptance (including a crash after remote acceptance before local success recording) is reconciled using provider IDs/status when available, otherwise reviewed. Stale owners cannot finish a newer lease. No exactly-once external-delivery claim is made.

## ADR-004 — Independent version-bound safety clearance

Clearance records bind organization, task assignment, immutable task revision, approved immutable checklist version, authorized supervisor, status, approval timestamp, revocation timestamp and reason. Comprehension assessments are separate records and never confer physical safety approval.

High-risk start/resume requires current matching clearance and current supervisor authority. Relevant task/checklist revisions revoke affected approvals atomically, preserve history and pause affected active work until reapproval. Reapproval creates a new record. Authorization tests cover stale revisions, wrong-site approval and withdrawn supervisor membership.

## ADR-005 — P0 identity and fictional demo accounts

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## ADR-006 — Preserve working infrastructure during implementation

Keep the active webhook path and signature behavior, local secrets, MCP connections, Supabase project and n8n instance. Add the application API/PWA without replacing the running local webhook listener. Bridge the existing SQLite transport inbox into a durable Postgres processing inbox with unique provider keys, leases and restart-safe progress. SQLite remains a local transport ledger, not an authoritative application database. No application records live in Firestore or n8n.

Use additive reviewed migrations in a dedicated application schema after read-only inspection of the confirmed linked development project. Never reset/drop existing schemas or overwrite existing records. Runtime and migration credentials are separate. Outbound Telegram is disabled until concrete recipient/content authorization; UI displays queued/blocked/uncertain states honestly. All hospital coordination is explicitly simulated.

## ADR-007 — Gate-driven priorities

P0 includes the complete contractor → worker → contractor workflow, simulated incident → assigned hospital → acknowledgement, channel parity, four-language provider adapters, manual fallbacks, transaction/retry/security tests and real database/UI synchronization. Essential n8n integration and baseline qualification/conflict checks remain P0.

Only after P0 is actually GREEN: group voice assignment; enhanced availability/conflict detection; voice wage disputes; expanded n8n automation; Keploy regression; quantitative multilingual evaluation. Remaining sponsor integrations follow the prioritized subset. P2 is optional; prefer isolated Cyberwave virtual training. Deadline targets do not weaken gates.
