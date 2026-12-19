# Security verification — fictional local P0

This document records implemented controls and limitations. It is not a claim of production certification.

Firebase email/password tokens are verified server-side with revocation checks. Global identity comes from Firebase UID; active organization/site/facility membership determines role and scope. Client scope selectors cannot grant membership. Generated passwords and service credentials remain in ignored local files. The production dependency audit found zero advisories; the development tree has 13 moderate advisories in Firebase CLI dependencies and their transitive packages, with no high/critical findings at the recorded check. No forced breaking upgrade was applied.

The application uses a private `vb` schema and a restricted non-superuser, non-BYPASSRLS runtime role. Application tables use enabled and forced RLS. Runtime authorization context is transaction-local. Private security-definer functions have pinned search paths, explicit authorization predicates, minimal return values, and revoked PUBLIC/anon/authenticated execution. Supabase advisors reported no issues at warning/error level after the search-path and RLS initialization fixes. The linked main branch is labelled production by Supabase; its use here is explicitly fictional development, not an isolated preview environment.

Business writes and successful HTTP idempotency responses commit atomically. Key reuse with a different canonical payload is rejected. Concurrent confirmations serialize without duplicate business execution. Every model write is an unexecuted typed preview until explicit confirmation. Unknown tools/fields, foreign records, stale versions, cancelled/expired drafts and wrong roles fail closed. Current task revisions invalidate clearance; comprehension and supervisor approval remain independent and auditable.

The existing webhook validates HMAC-SHA256 over raw request bytes, rejects invalid signatures, durably deduplicates events, and acknowledges only after receipt commit. The bridge preserves provider event keys in Postgres. Unlinked senders cannot execute business actions. Account linking uses a random, expiring, hashed challenge obtained after recent sign-in; reuse cannot link another sender. Subsequent messages resolve current membership again. Sensitive wage reads also require recent authentication. Link challenge expiry is capped by the original authentication deadline, so linking cannot extend sensitive access.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Connection-reset regression tests terminate only a uniquely named, owned test connection and verify that the process survives and the pool reconnects. Interrupted transactions require retry using their original idempotency key; no statement-level automatic write retry is performed.

The API and web preview bind loopback; the public tunnel exposes only the signed webhook. n8n's existing editor remains local. Its workflow export contains credential references only; its narrow automation header secret is encrypted in n8n and stored only in ignored local configuration. Secret scanning covers local environment secrets, internal automation keys and generated demo account passwords; findings never print secret values.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
