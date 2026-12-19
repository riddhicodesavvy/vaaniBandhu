# Keploy Docker integration report

Verified on 30 November 2026. **Actual Docker recording and six complete replay runs passed (including the expanded P1 image). No Keploy root certificate is installed in either Windows Root store; their thumbprint inventories are unchanged.**

## Results

| Verification | Actual result |
| --- | --- |
| Keploy CLI | Existing signed Windows CLI 3.9.28, orchestrating Docker containers |
| API exercise | 17/17 checks passed during both recording exercises |
| Recorded test cases | 29 across two test sets: 11 mutation cases, then 18 cases including GET/auth boundaries and health |
| First complete comparison | 0/29 passed because of client-dependent rate headers; all statuses and response bodies matched |
| Final replay, test-run-2 | 29/29 passed; 0 failures |
| Repeat replay, test-run-3 | 29/29 passed; 0 failures |
| Provider container during replay | Stopped; Keploy served recorded external HTTP dependencies |
| Consumed mocks in each successful run | 15 in the first set, 19 in the second |
| Database idempotency | Seven business-table counts and digests identical before/after replay |
| PostgreSQL TLS | Verified connection, restricted `vb_runtime` application role |
| Independent fixture HTTPS check | Trusted fixture CA accepted; unknown CA rejected |
| Final-image replay, test-run-4 | 29/29 passed; 0 failures |
| Expanded P1 final replay, test-run-7 | 29/29 passed; 0 failures; all 29 accepted case fingerprints unchanged |
| Artifact privacy | 47 YAML/JSON files scanned after final replay; 0 findings |
| Windows trust | CurrentUser and LocalMachine Root stores read successfully; 0 matching Keploy roots; exact thumbprint sets unchanged |
| Existing n8n resources | Container ID, image, start time, networks and mounted volume unchanged |
| Image inspection | No application credentials or runtime-generated certificates/private keys found outside dependency packages; no secret image environment values |

Machine evidence is local and ignored: `artifacts/p1/docker/{replay-summary.json,privacy-scan.json,rate-policy-proof.json,tls-proof.json,image-security.json,business-before.json,business-after.json,trust-verification-after.json,n8n-before.json,n8n-after.json}`. Actual Keploy reports remain under `artifacts/p1/docker/recordings/keploy/reports/`. This report is not a claim of production readiness.

## Environment and commands

The root `Dockerfile` builds a testing application image. `.dockerignore` is an allowlist: local `.env`, `.secrets`, service-account files, recordings and host dependencies are excluded. No build args supply credentials. Application source runs as the unprivileged Node user.

`infra/keploy/compose.test.yaml` owns only fictional dependencies: PostgreSQL 17, mock provider HTTP servers and runtime fixture TLS generation. A separate `compose.capture.yaml` owns the application while Keploy injects its agent. This prevents Keploy's capture-project lifecycle from stopping fixture dependencies. Both use the dedicated `vaanibandhu-keploy-bridge`; n8n is not attached. No hosted database is mounted or contacted by these containers.

From the repository root in PowerShell 7:

```powershell
npm run keploy:setup
npm run keploy:record
npm run keploy:replay
```

These commands reuse the existing CLI at `artifacts/p1/tools/keploy-native.exe` and Docker Desktop. They monitor for unexpected Windows certificate-install operations and stop the operation rather than request approval. The retired `tests/keploy` native harness entrypoints now refuse execution. No Docker prune, volume deletion or destructive cleanup command was run.

Setup is additive. Named volumes retain fictional database fixtures. PostgreSQL has no published host port, requires TLS for network clients and uses passwordless fixture-only trust on this dedicated test network. This is a local test arrangement, not deployment configuration. The app is published only at `127.0.0.1:3131` during testing.

## TLS and privacy

Keploy injects its per-run CA into the app container. The startup script combines that public CA with the fixture database CA in a private, user-owned temporary directory. Node and PostgreSQL keep verification enabled. The Keploy CA private key is not baked into the image or copied into application storage. The separate fictional upstream CA is generated at runtime, with its signing key restricted to the TLS initializer's tmpfs; only public CA and service-specific server keys persist in dedicated test volumes. No Windows trust-store write or TLS-verification bypass is used.

Private emulator sessions are generated inside the seed container and stored only in its private runtime volume. Incoming requests carry non-secret fictional actor names. The app inserts an emulator session after network capture and passes it through the actual Firebase Admin SDK verification path. No Firebase JWT is sent in recorded incoming traffic. Provider adapters use public fictional placeholders that are removed before outbound fixture requests. No real provider key, private user record or database password enters recordings.

`scan-keploy.mjs` removes sensitive HTTP header fields and checks known local secret values, token/key signatures and private-key material without printing them. It rejects unexpected PostgreSQL captures. Replay and report uploads are explicitly disabled; no private recording upload was authorized. The signed-in free CLI still contacts its account service and reports usage counts, as observed in logs. Its generic NEXT footer claims registry upload, but no per-set cloud config was generated and upload-disabling flags were supplied; that footer is not upload evidence. The account service's internal handling cannot be independently audited here.

## Coverage and limits

| Integration | What was exercised |
| --- | --- |
| Firebase | Missing/invalid/disabled credentials, real Admin SDK emulator verification and real membership/tenant authorization; not live Firebase signing infrastructure |
| Supabase operations | Actual application SQL, migrations, RLS and idempotency against isolated TLS PostgreSQL; not hosted Supabase REST, Storage or managed-service availability |
| Groq | Production conversation routing with deterministic mocked tool response and actual scoped worker reads |
| Crustdata / Olostep | Typed adapters, real usage/cache code, fictional discovery/research HTTP calls replayed from Keploy; malicious website instruction remained inert |
| Tasks / groups | Previously confirmed fictional assignments replay their stored outcome without creating duplicates |
| Availability / attendance | Confirmed fictional periods and self-report outcomes replay idempotently |
| Wages | Exact 85,500 paise earned and 35,500 paise recorded balance from fixture inputs |
| Procurement | Scoped internal draft, approval, worker denial and repeated confirmation; no external order |
| Hospital | Simulated incident deduplication and hospital receipt; transport/arrival remain unknown |

Fixtures first perform real domain mutations during setup, then record their idempotent HTTP replays. Before/after business digests prove duplicate prevention. Fresh mutation behavior and adversarial authorization are separately tested by Vitest. PostgreSQL port 5432 is explicitly passed through to the isolated fixture database; this suite is therefore not a database-free replay. External fixtures use HTTP only within the testing bridge. The independent HTTPS test proves strict fixture trust/rejection, but this run does not claim recorded live-provider HTTPS interception coverage.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Initial failures were retained: duplicate migration-ledger insertion, non-UUID fixture request IDs, `--no-deps` suppressing Keploy's injected agent, a shared-log read conflict, duplicate `/tmp` mounts, temporary-directory ownership and rate-header differences. No failed or empty run is counted as successful.

Sarvam live synthesis is now globally gated by `SARVAM_SYNTHESIS_ENABLED=true`; the local setting and Docker settings are false. The existing key remains private. A dedicated test verifies that even a configured key cannot cause a provider call while disabled. Telegram outbound remains disabled. No production number, supplier contact, purchase, payment, paid billing or deployment was performed.

References: [official Windows Docker instructions](https://keploy.io/docs/installation/windows-installation/), [official Docker TLS instructions](https://keploy.io/docs/running-keploy/docker-tls/), [configuration reference](https://keploy.io/docs/running-keploy/configuration-file/).

## Feature-freeze replay

30 November 2026: test-run-8 passed 29/29 (sets 11 + 18), all accepted case files unchanged. Privacy scan: 49 files, 0 findings. 232 recorded/replayed rate policies retain identical limits/windows. Windows Root thumbprints unchanged, no matching Keploy root; n8n resources preserved. Docker-only constraints and real isolated TLS PostgreSQL passthrough remain unchanged.
