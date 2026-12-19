# Deployment preparation — no deployment performed

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Before an authorized deployment, provision a stable HTTPS origin and persistent worker runtime, configure `APP_ORIGIN`, serve the built PWA, route `/api` to the private API, and keep raw webhook bytes intact for HMAC verification. Keep n8n's editor private. Preserve PostgreSQL TLS certificate verification and use the restricted runtime connection for the API/worker. Do not expose `.env`, `.secrets`, receipts, generated audio, logs, admin credentials, or source maps containing private configuration.

Retain durable inbox/outbox storage across restarts. Local private audio files require persistent storage or a separately designed private object-store adapter; the current local disk implementation is not suitable for arbitrary serverless replicas. Configure process supervision and health checks, restrictive CSP/security headers for the chosen production origin, secret management, monitored backups and restore validation before making production claims.

Use the additive application migration runner and its own ledger. The linked main Supabase project contains fictional development data but is labelled `production` by the CLI; use an explicitly approved isolated environment before handling real users. Configure Firebase authorized domains for the chosen origin. Keep role assignment and membership approval on the server.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Do not deploy until `P0_ACCEPTANCE_REPORT.md` is genuinely GREEN and the user authorizes the concrete deployment. P1 sponsor integrations and P2 virtual training are not production prerequisites and remain gated by their approved roadmap.
