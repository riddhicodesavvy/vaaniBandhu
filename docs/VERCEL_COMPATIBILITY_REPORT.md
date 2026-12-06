# Vercel compatibility audit

30 November 2026. Read-only architecture/documentation review. **No deployment performed. The current application cannot be moved unchanged into ordinary Vercel Functions.**

| Component | Current implementation | Compatibility / required work before any deployment |
| --- | --- | --- |
| Vite/React | web source, dist output, localhost Vite API proxy | Static frontend is suitable; configure SPA fallback and an approved HTTPS API origin/rewrite. Local dev proxy alone is not a hosted API |
| Express | server/main.ts loopback listener; createApi factory | Node Express is supported, including app.listen. Establish supported entry discovery/configuration for this repo, package runtime dependencies, scope CORS/proxy trust correctly and verify health/auth/routes in preview |
| Database | pg pool max10 per process, restricted vb_runtime; transaction-local RLS context, strict CA | Use a verified Supabase pooler mode/connection budget; per-instance pools multiply with scale. Preserve session context within transactions, TLS and advisory-lock semantics; load-test cold starts/pool exhaustion before approval |
| Firebase Admin | Local service-account file plus env configuration | Node compatible; hosted secret injection needed. Never bundle service-account JSON. Configure authorized frontend domain and verify revocation/tenant boundaries after cold starts |
| Audio ingress | 10 MB multipart cap; ffprobe subprocess/35s validation | Hobby Function default body cap is lower. Reduce ingress or design private direct uploads; verify ffprobe Linux binary/package size and execution compatibility. Do not buy a plan to bypass current constraints |
| Audio playback/storage | Private local artifacts/private-audio, DB expiry/revision binding | Ephemeral Function filesystem cannot provide cross-instance persistence. Private object storage plus scoped retrieval/expiry is needed; large responses require streaming or smaller output |
| Photos | <=2 MB sanitized PNG, private Postgres bytea, authenticated retrieval | Size fits default request cap with bounded overhead; authorization/cache policy must persist. DB storage/backup costs and retention require policy. No public bucket shortcut |
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
| Durable inbound processor | Persistent worker polls local receipt inbox and writes scoped DB | Ordinary request lifetime is insufficient; keep worker on existing persistent host or deliberately adapt an approved daemon/queue architecture |
| Notification outbox | Postgres leases/fencing, retry and internal/Telegram guards | Durable DB state is suitable, but dispatch scheduler/worker must actually run; do not assume response completion runs a perpetual loop |
| n8n | Existing local Docker persistent volume, private automation credential, inactive schedules | Keep existing instance; Vercel cannot call the PC's localhost. Approved authenticated HTTPS connectivity is prerequisite; never expose editor unauthenticated |
| Rate limits | In-memory Express limiters | Per-instance counters reset/multiply; distributed limiter and trusted proxy policy required before public production |
| Environment | .env server-only, public Firebase config only, flags false | Hosted secret mapping and rotation required; VITE variables are public. No local files/passwords in build. Keep restricted service flags false until explicit new authorization |
| Cold starts/timeouts | Node initialization, Admin SDK, TLS pg, ffprobe, sequential provider calls | Measure real cold-start and timeout behavior; reusable small pools, bounded provider work, durable async jobs where needed; no background guarantee from a returned HTTP response |

Current official docs say Express is supported as a Vercel Function and app.listen is accepted. [Express on Vercel](https://vercel.com/docs/frameworks/backend/express). Static Vite hosting is documented separately. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite).

For this no-paid-services scope, the relevant Function limits are Hobby's 300-second maximum with Fluid compute and the default 4.5 MB request/response bodies; streaming is an exception for responses. Larger request-body beta requires Pro/Enterprise performance memory and is outside this authorization. [Function limits](https://vercel.com/docs/functions/limitations).

Vercel now documents long-running Daemons in public beta on all plans, including Hobby, within quotas. Their current beta storage is ephemeral and persistent storage/preview deployments are unsupported; idle processes still consume provisioned-memory quota. This makes a blanket claim that Vercel cannot run workers incorrect, but does not make our SQLite inbox or local audio durable. No daemon/container service was enabled or assumed free indefinitely. [Daemons](https://vercel.com/docs/daemons), [background-worker overview](https://vercel.com/docs/background-workers).

The simplest existing-cost architecture for this demonstration is the current PC: loopback frontend/API/worker/gateway, existing Docker n8n and hosted development Supabase/Firebase. No new paid resource. For a separately approved later hosted demonstration, a static Vercel frontend can be paired with an authenticated HTTPS API on the retained persistent machine, using the existing provider accounts and strict spend caps; a temporary tunnel remains temporary and requires the PC awake. Production requires durable hosting, operational ownership, retention/backups, shared limits and a stable HTTPS endpoint. No always-on free guarantee or production GO is made.

Pooler selection must follow the actual connection mode and driver semantics in the [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres); do not copy or publish connection strings.
