# VaaniBandhu — Phase 0 Infrastructure Setup Report

## Application verification update — 29 November 2026

This section supersedes the older pending notes below. Seven fictional demo accounts were seeded with generated local-only passwords. Actual Firebase email/password sign-in, ID-token verification with revocation checking, and application membership resolution have passed. The Firebase infrastructure probe now passes all six checks. Supabase, Groq, Sarvam, Telegram credential discovery and n8n configuration probes retain timestamped evidence in `artifacts/infrastructure-results.json`; provider connectivity does not prove the entire P0 workflow.

The application schema, restricted runtime connection, transactional idempotency, clearance guards, receipt processing and leased outbox are implemented through additive migrations. Supabase advisors report no warning/error findings. The actual n8n workflow was imported and published locally, and its isolated lease probe passed with zero external sends. API, worker and PWA run on separate loopback services; existing webhook credentials and inbox remain preserved.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## n8n owner setup completed — 28 November 2026

n8n public settings now confirm first-owner setup is complete, and the service health endpoint returns HTTP 200. The public Telegram webhook remains healthy with signature validation ready. Firebase end-to-end user ID-token verification is the only remaining Phase 0 test input: FIREBASE_TEST_ID_TOKEN is still empty. No account details or token values were printed. This supersedes earlier notes describing n8n owner setup as pending.


## Real inbound Telegram delivery verified — 28 November 2026

The local signed-event inbox contains one real inbound Telegram message, received at 14:20:44 IST, and one separate synthetic test message. Public webhook health returned HTTP 200 with signature validation ready. No sender information or message text was displayed. No outbound reply was sent. Redacted receipt counts are recorded in artifacts/telegram/inbound-verification.json.

Remaining observed setup gaps: n8n is healthy but its public setup flag confirms the first owner account has not yet been created; Firebase end-to-end ID-token verification remains untested because FIREBASE_TEST_ID_TOKEN is absent. This supersedes earlier notes stating real inbound delivery was untested.


Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).


## Latest webhook, Telegram and Sarvam verification — 28 November 2026

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Sarvam AI is GREEN: all four language samples were synthesized, structurally validated and loaded by Windows SoundPlayer. No paid service, production number, outbound Telegram message or other application feature was enabled. These results supersede earlier notes below describing those credentials, audio generation or webhook infrastructure as missing.


## Latest Firebase server verification — 28 November 2026

The supplied service-account JSON matches vaanibandhu-b9bb1. It was moved to the Git-ignored .secrets/firebase-service-account.json file and GOOGLE_APPLICATION_CREDENTIALS was configured in .env. Private-key contents were not printed or copied into source. Google OAuth credential exchange passed, and Firebase Admin Auth read permission was confirmed using a random nonexistent UID (expected user-not-found response). All five available Firebase checks passed, including public configuration and email/password availability.

Overall Firebase status remains YELLOW solely because verification of an actual user ID token has not been tested; FIREBASE_TEST_ID_TOKEN is absent. No users, Firestore database, SMS requests or billing changes were created. These results supersede earlier Firebase notes below describing server credentials as missing.


## Latest Supabase verification — 28 November 2026

**GREEN: all five current checks passed.** The local CLI link matches kqbfsbnuvmjahnrrkexf; the project endpoint enforces authentication; the publishable key returns HTTP 200 from the gateway health endpoint; the server secret key returns HTTP 200 from the REST schema endpoint; and PostgreSQL SELECT 1 succeeds in a read-only transaction with TLS certificate verification enabled. No Supabase credentials required by these checks are missing. CLI browser authentication and official agent-skill installation were completed earlier. The project-specific read-only MCP connection was also previously authenticated and verified through discovery. A separate SUPABASE_ACCESS_TOKEN environment value is optional when using the authorized CLI login. These results supersede initial setup notes below that describe Supabase credentials or linking as pending. No records or schema were changed.


Prepared Saturday, 28 November 2026 at 1:39:04 pm IST. Test timestamps below are UTC. This is a partial readiness assessment, not a claim that every integration is operational.

## Scope and status

GREEN means the requested live probes for that service passed. YELLOW means local setup or a subset of probes passed but credentials, owner setup, or end-to-end verification remain. RED means an attempted required check failed. An authenticated MCP tool list proves MCP access; it does not prove database queries, Graph asset permissions, or application credentials work.

| Service | Status | Configuration | Authentication | Live/local checks |
| --- | --- | --- | --- | --- |
| Supabase | GREEN | prepared locally | provided API key accepted | 5/5 passed |
| Firebase Authentication | YELLOW | prepared locally | public API and server service-account authentication verified | 5/5 passed |
| n8n Community Edition | GREEN | prepared locally | owner setup completed; login not exercised | 4/4 passed |
| Groq | GREEN | prepared locally | API key accepted | 3/3 passed |
| Sarvam AI | GREEN | prepared locally | API key accepted | 4/4 passed |
| Telegram Cloud API | GREEN | prepared locally | token, permissions and assets verified | 3/3 passed |
| Supabase MCP | GREEN | Existing project only; read-only; database tools only | OAuth completed | Authenticated tool discovery |
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Application development has not started. The future stack is React/TypeScript/Vite/PWA, Node.js/TypeScript/Express, Firebase Authentication, Supabase PostgreSQL, Groq, Sarvam Bulbul, Telegram Cloud API, and n8n. Target languages: English, Hindi, Bengali, Tamil. No application tables, users, Firestore database, production number, payment setup, message sends, or business verification were created.

## Environment and local tools

- Existing environment variables were preserved. Missing names were added to the ignored root .env; .env.example contains only empty placeholders.
- Known public project IDs, URLs, test-number IDs, and Graph version v25.0 were configured. Secrets were not invented. The webhook verification token and n8n encryption key were generated with 32 cryptographically random bytes each.
- Node 22.16.0 is the system runtime. Node 24.22.3 is installed locally because the current Firebase modules require Node >=24.12.0. npm scripts select the local Node binary; use Node 24 for direct CLI work. .nvmrc and .node-version declare 24.
- Supabase CLI 3.4.0 and Firebase CLI 15.37.0 installed locally. Supabase init completed and generated supabase/config.jsonc. No local Supabase database was started. CLI linking was not attempted because SUPABASE_ACCESS_TOKEN is empty; no false project-link marker was written.
- Official skills installed for Codex: supabase, supabase-postgres-best-practices, firebase-basics, firebase-auth-basics. Source repositories: [Supabase](https://github.com/supabase/agent-skills) and [Firebase](https://github.com/firebase/agent-skills). They become available on the next turn. Python was unavailable, so the vendors' documented skills installer was used.

## Actual verification evidence

### Supabase

Checked: 2026-11-28T08:08:46.118Z.

| Check | Result | HTTP/error | Latency |
| --- | --- | --- | --- |
| local CLI project link | PASS | — | — |
| project endpoint reaches authentication boundary (not a database test) | PASS | 401 | 308 ms |
| SUPABASE_PUBLISHABLE_KEY gateway health request | PASS | 200 | 421 ms |
| SUPABASE_SECRET_KEY REST schema request | PASS | 200 | 763 ms |
| PostgreSQL SELECT 1 in read-only transaction | PASS | — | — |

Missing credentials or test inputs: none for these checks.

### Firebase Authentication

Checked: 2026-11-28T07:15:10.259Z.

| Check | Result | HTTP/error | Latency |
| --- | --- | --- | --- |
| public ID-token certificate endpoint (not project authentication) | PASS | 200 | 136 ms |
| Firebase client SDK initialization (local only) | PASS | — | — |
| email/password provider responds to nonexistent .invalid account (no user created) | PASS | 400 | 358 ms |

Missing credentials or test inputs: `GOOGLE_APPLICATION_CREDENTIALS OR FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY`, `FIREBASE_TEST_ID_TOKEN (end-to-end token verification)`.

### n8n Community Edition

Checked: 2026-11-28T07:12:44.952Z.

| Check | Result | HTTP/error | Latency |
| --- | --- | --- | --- |
| Docker engine | PASS | — | — |
| Compose validation | PASS | — | — |
| local n8n health | PASS | 200 | 31 ms |

Missing credentials or test inputs: none for these checks.

### Groq

Checked: 2026-11-28T08:08:46.116Z.

| Check | Result | HTTP/error | Latency |
| --- | --- | --- | --- |
| authenticated model discovery | PASS | 200 | 983 ms |
| LLM function-call generation (tool is never executed) | PASS | 200 | 467 ms |
| Whisper transcription of local synthetic speech | PASS | 200 | 241 ms |

Missing credentials or test inputs: none for these checks.

### Sarvam AI

Checked: 2026-11-28T08:08:46.116Z.

| Check | Result | HTTP/error | Latency |
| --- | --- | --- | --- |
| No authenticated test possible | NOT RUN | Missing credentials | — |

Missing credentials or test inputs: `SARVAM_API_KEY`.

### Telegram Cloud API

Checked: 2026-11-28T08:08:46.116Z.

| Check | Result | HTTP/error | Latency |
| --- | --- | --- | --- |
| No authenticated test possible | NOT RUN | Missing credentials | — |

Missing credentials or test inputs: `TELEGRAM_ACCESS_TOKEN`, `TELEGRAM_APP_SECRET`.

## Supabase configuration and remaining work

Project: kqbfsbnuvmjahnrrkexf; URL: https://kqbfsbnuvmjahnrrkexf.supabase.co. This intentionally differs from the unrelated pre-existing global Supabase MCP registration, which was preserved.

The project MCP URL includes project_ref, read_only=true, and features=database. Discovered tools: list_tables, execute_sql, list_migrations, list_extensions. OAuth completed and discovery succeeded. OAuth used the provider's default read scopes; the configured server resource and tool set are restricted to this project's database. No SQL, migrations, table creation, or record writes were performed.

Populate SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, DATABASE_URL and a scoped SUPABASE_ACCESS_TOKEN in .env. Then run npm run supabase:link and npm run infra:verify. The link command uses --skip-pooler and does not change schema. Its documented required scoped permission is project_admin_read; projects_read/branch access may also be required for the target. Use only this project's scope. Set SUPABASE_DB_PASSWORD only if the CLI explicitly needs it. DATABASE_URL must come from the existing project's connection settings; do not guess its host/password. PostgreSQL verification is limited to BEGIN READ ONLY; SELECT 1; ROLLBACK with TLS certificate validation.

Firebase remains the identity provider. Before future browser-to-Supabase access, register this Firebase project in Supabase third-party Authentication and design RLS around verified Firebase identities. That remote integration is not configured or verified in Phase 0. See [Supabase Firebase integration](https://supabase.com/docs/guides/auth/third-party/firebase-auth).

## Firebase configuration and remaining work

Project: vaanibandhu-b9bb1. Firebase CLI OAuth completed. Initial web-app discovery returned zero apps; VaaniBandhu Web was registered. SDK configuration was fetched through the official Firebase MCP server and only empty public fields in .env were populated. The reusable setup script now reuses that app.

Setup evidence: PASS list existing web apps via official Firebase MCP; PASS public client configuration saved only in .env; PASS deploy email/password provider configuration only.

firebase.json configures emailPassword only. Authentication configuration deployment succeeded; a nonexistent reserved .invalid email/password sign-in probe verified provider availability without creating a user. Phone configuration is deferred to test numbers or the Auth emulator; no real SMS was initiated, billing linked, SMS region policy overwritten, or Firestore provisioned.

infra/firebase-admin.ts prepares server verification with project matching and revocation checking. Supply either GOOGLE_APPLICATION_CREDENTIALS pointing to a local service-account JSON (prefer .secrets/), or FIREBASE_CLIENT_EMAIL plus FIREBASE_PRIVATE_KEY. Use least-privileged server credentials. A valid existing FIREBASE_TEST_ID_TOKEN is needed for a full token-verification test; no user was created to obtain one. Public certificate retrieval alone does not verify server credentials. GOOGLE_OAUTH_ACCESS_TOKEN is optional for extra administrative inspection; it is not a replacement for server identity credentials.

For later phone testing, use Firebase Console Authentication test phone numbers and fictional verification codes or the Auth emulator. Keep real SMS disabled. [Firebase phone-auth billing and limits](https://firebase.google.com/docs/auth/faq-and-troubleshooting), [ID token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens).

## Groq models and limitations

The supplied key authenticated successfully. Active tool-capable models found by intersecting the live model list with the official tool-support table: `openai/gpt-oss-20b`, `openai/gpt-oss-120b`, `openai/gpt-oss-safeguard-20b`, `qwen/qwen3.8-27b`. One harmless function-call generation was tested; no function was executed. Selected LLM: openai/gpt-oss-20b. Initial llama-3.3-70b-versatile returned HTTP 404 for this account and was replaced rather than treated as available.

Whisper models discovered: whisper-large-v3, whisper-large-v3-turbo. whisper-large-v3-turbo transcribed a 4.91-second, non-sensitive Windows-generated sample and matched expected words. Local source: artifacts/audio/groq-test.wav. No personal audio was uploaded.

The documented free-tier audio upload ceiling is 25 MB (developer tier 100 MB); audio under 10 seconds is accounted as a minimum 10-second request. Audio is downsampled to 16 kHz mono; only the first track is transcribed. Model availability and RPM/TPM/audio limits depend on account/model. Handle HTTP 429 and Retry-After in future development; no quota or billing setting was changed. [Groq speech limits](https://console.groq.com/docs/speech-to-text), [tool support](https://console.groq.com/docs/tool-use/overview), [rate limits](https://console.groq.com/docs/rate-limits).

## Sarvam AI: prepared, not verified

Official sarvamai JavaScript SDK installed. Selected current model: bulbul:v4-flash. The verifier prepares one short WAV sample for en-IN, hi-IN, bn-IN and ta-IN at 24 kHz, saving under artifacts/audio/. It checks RIFF/WAVE chunks, PCM encoding, data length and duration and records each request's latency. SARVAM_API_KEY is empty, so no synthesis request was sent and no four-language audio output or playback success is claimed.

After supplying a key backed by existing free credits, run npm run infra:verify -- --only=sarvam. Do not top up or enable paid services. Current REST documentation supports all four language codes, up to 2,500 characters per request, and WAV/MP3/Opus outputs; Opus requires an explicitly compatible sample rate such as 24 kHz. Free credits are account-specific and were not inspected. [Sarvam TTS reference](https://docs.sarvam.ai/api-reference/text-to-speech/convert), [pricing and credits](https://docs.sarvam.ai/api/getting-started/pricing).

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## Telegram: MCP connected, application credentials missing

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Populate TELEGRAM_ACCESS_TOKEN with the existing system-user token and TELEGRAM_APP_SECRET. The verifier will check token validity, app binding, expiry and telegram_business_management/telegram_business_messaging permissions, then read the supplied phone number and its business-account membership. These Graph checks did not run because credentials are absent. MCP authorization is separate from the application's system-user token.

Webhook registration is deferred until deployment. Future requirements: a public HTTPS callback, GET verification of hub.mode/hub.verify_token with hub.challenge returned only on a match, POST signature validation of the raw body using HMAC-SHA256 and TELEGRAM_APP_SECRET against X-Hub-Signature-256, messages subscription, prompt 200 acknowledgement, and idempotent event processing. Use TELEGRAM_VERIFY_TOKEN only for verification, never as an access token. No callback URL was invented or registered.

## n8n free fallback

Docker Desktop 29.6.1 was installed and its Linux engine was started. n8n Community Edition 2.49.8 was pulled and launched; Compose configuration validation, Docker-engine access and GET /healthz passed. The container reported healthy. Open http://localhost:5678 to create the first owner account. Owner login is not verified, so overall status remains YELLOW.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## Security findings and validation

- .env, credential JSON patterns, private-key files, node_modules, local artifacts and generated Supabase state are Git-ignored. No secrets were added to source or report. .env.example has empty values only. No VITE_ server-secret variables were introduced.
- Credential scan checked tracked and unignored files against local secret values and credential signatures: zero findings. Staged scan: zero staged files, therefore zero findings; nothing was staged, committed or pushed. Re-run npm run security:scan and node scripts/scan-secrets.mjs --staged before any future commit.
- TypeScript no-emit check passed for infrastructure helpers. npm package versions and the lockfile are pinned. Compatible audit fixes were applied; unused aggregate Firebase/Firestore client dependencies were removed in favor of App/Auth modules. No database provisioning accompanied SDK installation.
- Latest full npm audit: 13 findings (13 moderate, 0 high, 0 critical). Runtime-only audit: 0 findings. Remaining findings are in development tooling, principally Firebase CLI dependency chains. They remain unresolved; do not force old major SDK/CLI downgrades just to silence the audit. Recheck before deployment.
- Windows shell execution of a standalone speech-sample PowerShell file was denied by local policy. The sample was created through a direct Windows PowerShell invocation; no policy was changed. No local test audio or secret-bearing artifact is tracked.

## Free-tier boundaries and manual completion

No paid tier, SMS service, payment method, subscription or top-up was enabled. Small authorized Groq probes consumed the account's normal API quota; account billing tier was not inspected. Supabase plan/project quotas and Sarvam free-credit balance remain unverified because the relevant credentials are missing. n8n Community Edition runs without a paid license, using local machine resources; Cloud Pro activation remains outside this setup.

1. Populate missing Supabase credentials in .env; link and run the read-only REST/PostgreSQL probes.
2. Supply Firebase server credentials and, if available, an existing valid user ID token. Run the server token-verification test. Keep phone testing fictional/emulated until real SMS is explicitly authorized.
3. Supply SARVAM_API_KEY using available free credits; generate, decode and inspect all four audio files and record latency. Listening review and Telegram encoding conversion remain pending.
4. Supply the Telegram system-user access token and app secret; run token/permission/test-asset checks. Leave webhook registration deferred until deployment.
5. Create the local n8n owner account. The healthy free fallback is already running; Cloud payment verification is not blocking it.

Verification is stopped at Phase 0. Do not create application features or schema until the finalized PRD and TRD are provided.

## Completing the Firebase user-token test

Use an existing email/password test user, or add one in the project Authentication Users console. In the interactive project terminal run npm run firebase:test-signin. The helper hides both inputs, signs in using in-memory Firebase client persistence, and verifies the returned ID token using Firebase Admin with revocation checking. It saves only the short-lived ID token in ignored .env; passwords and refresh tokens are not saved or printed. It creates no users automatically and sends no SMS. Then run npm run infra:verify -- --only=firebase. Successful credentials, provider and user-token checks mark Firebase GREEN. The token expires normally; rerun the helper if another live test is needed after expiry. The helper was syntax-checked and its help command verified; a real user sign-in remains pending.
