# VaaniBandhu

Multilingual workforce coordination with real Firebase identity, private Supabase PostgreSQL storage, a React PWA, Groq speech/conversational tools, Sarvam speech and durable Telegram long polling. Construction, wages and hospital records are fictional. No public webhook or tunnel is required. See `TELEGRAM_MIGRATION_REPORT.md` and `docs/TELEGRAM_DEMO_GUIDE.md` for the current channel and linking instructions.

## Permanent local demonstration

Sunrise Constructions · Sunrise Courtyard Residential Project · Chennai, Tamil Nadu, India. Eight existing identities: Ananya; Rahul Sharma (Painter); Rahul Kumar (Electrician); Bijoy (Mason); Kavya (Carpenter); Lotus Care Hospital; Riverside Medical Centre; Eastgate Clinic.

Use the existing ignored .env, private account/checkpoint files and installed project-local Node 24. Ordinary startup does not seed or reset anything.

```powershell
npm run demo:seed
npm run demo:manual:start
```

Open [VaaniBandhu](http://localhost:5173/). API: 127.0.0.1:3100; existing n8n: 127.0.0.1:5678. Telegram bot: https://t.me/VaaniBandhubot. Login presets fill email/language only. Passwords are in ignored `.secrets/PERMANENT_DEMO_ACCOUNTS.md`. Copy privately with `npm.cmd run demo:copy-password -- contractor` (or rahul-painter, rahul-electrician, bijoy, kavya, lotus, riverside, eastgate). Clear the clipboard afterward.

Seed is idempotent and preserves manual changes. For fresh scenarios/dates explicitly run:

```powershell
npm.cmd run demo:reset -- --confirm "Sunrise Constructions"
```

Use npm.cmd on Windows for flag forwarding. Reset keeps the same identities/site and all historical records, and creates a fresh scoped scenario run. Keep `.secrets/permanent-demo/` in private backups; it contains the current run and presentation archive manifest. No destructive global cleanup or Firebase deletion is used.

- [Environment and reset contract](docs/PERMANENT_DEMO_ENVIRONMENT.md)
- [Manual testing guide: all eight accounts](docs/MANUAL_DEMO_TESTING_GUIDE.md)
- [Feature coverage matrix](docs/PERMANENT_DEMO_FEATURE_MATRIX.md)
- [Current verification and limitations](docs/PERMANENT_DEMO_VERIFICATION.md)
- [Public account guide](docs/DEMO_ACCOUNT_GUIDE.md)

## Provider configuration and bounded demo

Sarvam Bulbul is primary; supported authorized browser speech is the PWA fallback, followed by complete text. The configured key is preserved; bounded live acceptance results are documented in the workflow report. The checked-in example keeps live speech off; the local demo uses the separately authorized durable budget documented in work1.md. Indic Parler remains an inactive optional implementation: no dependencies, model download or runtime startup is required. BazaarLink is an optional inference backup; its real generation check currently returns HTTP 402 and automatic failover stays off. No P2 is introduced.

Groq, Firebase, Supabase, Crustdata, Olostep, n8n, Keploy and Telegram infrastructure remain. Live research/voice can consume credits. Seed/reset never call paid providers. Telegram outbound stays off, P1 n8n schedules stay inactive; the pre-existing active P0 dispatcher is preserved, and existing accepted Keploy cases remain unchanged. Do not start a public tunnel or enable external messaging merely to test startup.

## Verification

```powershell
npm run build
npm run security:scan
npm run demo:verify
npm run demo:inventory
```

Demo verification performs read-only scoped database checks; it does not transmit passwords to Firebase or test providers. Inventory writes a private account/organization inventory. Broad historical suites can perform real sign-ins or live provider calls; inspect their gates first. Current mocked checks and historical evidence are distinguished in the verification report.

Restricted runtime credentials, forced RLS, exact preview/version/hash confirmation, persistent idempotency, immutable histories and fenced outbox claims remain. Comprehension never grants supervisor clearance. Predictable demo identities are denied outside opted-in direct localhost development. Local manual testing is supported; human multilingual/device acceptance, Telegram parity and production operations remain open. The local Git checkpoint is documented separately; no push or deployment is implied.

## Voice-first workflow correction

- [Implementation and verification report](docs/VOICE_FIRST_WORKFLOW_REPORT.md)
- [A–Z acceptance matrix](docs/VOICE_FIRST_ACCEPTANCE_MATRIX.md)
- [Conversation and recording policy](docs/CONVERSATION_RETENTION.md)

Start locally with Node 24 using npm run app:local. Open http://127.0.0.1:5173/. Paid-provider gates and Telegram delivery require their separate authorization; starting the app does not grant it.

## Central voice workspace reset

The current interface uses one persistent central conversation for all roles. Registered account languages are locked. See [work1.md](work1.md), the [runtime handover](docs/FINAL_VOICE_RUNTIME_REPORT.md) and the [candidate screen catalogue](docs/FINAL_SCREEN_CATALOGUE.md). The catalogue awaits operator approval.
