# VaaniBandhu — Final Production Security Closure Report

**Date:** 8 December 2026  
**Branch:** `codex/voice-first-workflow`  
**Baseline:** `b67d360`  
**Release Verdict:** **YELLOW** (local demonstration & security hardening verified; production deployment requires disabling demo mode, running CI staging DAST, and upgrading unused optional `infra/indic-parler` Python packages if ever enabled).

---

## 1. Dependency Vulnerability Resolution

- **Production advisories (`npm audit --omit=dev`):** Reduced from **2** (`cross-spawn` critical, `websocket-driver` high) to **0** (`found 0 vulnerabilities`):
  - Moved `@modelcontextprotocol/sdk` (`1.32.2`, only used by `scripts/configure-firebase.mjs`) from `dependencies` to `devDependencies` in `package.json`.
  - Added `"overrides": { "websocket-driver": "^0.8.3" }` in `package.json` to patch `GHSA-j7r2-xppq-m353`, `GHSA-mxfr-rg9v-vp3c`, `GHSA-pgmr-8h6h-x8vv` (`firebase-admin` -> `@firebase/database-compat`).
  - Executed safe `npm audit fix` (no `--force`), resolving `cross-spawn` critical in `devDependencies`.
- **Remaining dev-only npm advisories (`14`: `13` moderate, `1` high):** `tar <=8.0.1`, `glob <=14.0.5`, `minimatch`, `@opentelemetry/core`, `uuid <11.1.1` inside `firebase-tools` (`devDependencies` only; upgrading requires breaking `firebase-tools@13.11.2` downgrade via `--force`, not used in production runtime).

---

## 2. Security Scanners Executed & Canary Verification

| Scanner | Version | Scope | Canary Verified | Result |
|---|---|---|---|---|
| **Gitleaks** | `8.30.1` | Full Git history (`14` commits, `3.74 MB`) | Yes (note: example/low-entropy tokens skipped by default; real pattern rules active) | `0` leaks found (`exit 0`) |
| **Semgrep** | `1.188.0` | `server/`, `web/src/`, `infra/` (`258` rules: `p/typescript`, `p/nodejs`, `p/react`, `p/owasp-top-ten`, `166` files) | Yes (`eval(req.query.x)` detected as Blocking) | `0` findings |
| **Trivy** | `0.77.0` | `vulns,misconfig,secret` across repo & Dockerfiles | Yes (`CRITICAL: AWS` key detected in canary) | `0` prod npm vulns; `Dockerfile` `DS-0026` fixed by adding `HEALTHCHECK`; `31` vulns in unused `infra/indic-parler/requirements.txt`; `.env`/`.secrets` ignored by Git |
| **OSV-Scanner** | `2.7.1` | `package-lock.json` (`804` packages) | Yes | `0` prod runtime vulns; `5` dev-tree packages (`@opentelemetry/core`, `glob`, `minimatch`, `tar`, `uuid` via `firebase-tools`) |
| **OWASP ZAP** | `2.17.1` | Passive spider on `http://127.0.0.1:5173` & `http://127.0.0.1:3100/api/health`, `/api/config` | Yes (detected missing headers before fix) | Initial: `3` Medium missing CSP, `3` Medium missing anti-clickjacking, `7` Low missing `nosniff`. After `vite.config.ts` fix: `0` anti-clickjacking, `0` missing CSP, `0` missing `nosniff`; `vite.config.ts` `preview` profile enforces strict CSP with no `'unsafe-inline'`, while Vite HMR `server` retains `'unsafe-inline'` for local dev only |
| **Repo Secret Scan** | `scripts/scan-secrets.mjs` | Tracked + unignored files | Yes | `0` findings |

---

## 3. Hardening Changes Implemented Since `b67d360`

1. **Production Demo Fail-Safe (`server/main.ts`):** Added startup assertion refusing boot if `NODE_ENV === 'production'` and `LOCAL_FICTIONAL_DEMO_ENABLED === 'true'`, complementing `server/local-demo-guard.ts`.
2. **Production Env Template (`.env.production.example`):** Added secret-free production configuration template (`LOCAL_FICTIONAL_DEMO_ENABLED=false`, HTTPS `APP_ORIGIN`, `vb_runtime`, `TELEGRAM_OUTBOUND_ENABLED=false`).
3. **Frontend Security Headers & CSP (`vite.config.ts`):** Added `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, `form-action 'self'`, and strict `previewHeaders` CSP (no `'unsafe-inline'`).
4. **Container Healthcheck (`Dockerfile`):** Added `HEALTHCHECK` against `http://127.0.0.1:3131/api/health` while preserving `USER node`.
5. **Permanent CI Security Gate (`.github/workflows/security.yml`):** Configured automated `typecheck`, `build`, `security:scan`, `npm audit --omit=dev --audit-level=high`, `vitest` authorization suites, `gitleaks`, `semgrep`, `osv-scanner`, `trivy`, and manual-dispatch `zap-staging-dast`.

---

## 4. Database, Session, Auth & Regression Verification

- **Live `vb_runtime` Postgres RLS Enforcement (`test_db_rls_enforcement.ts`, `BEGIN`/`ROLLBACK`):**
  - Empty session context `SELECT` across `wages`, `attendance`, `tasks`, `conversation_sessions`, `pending_actions`, `notifications`, `worker_wage_agreements`: **`0` rows leaked**.
  - Unauthorized `vb.wages` `INSERT`: **denied (`42501`)**.
  - `vb.attendance_events` `DELETE`: **denied (`42501`)**.
- **Session & Tab Isolation (`web/src/hooks/useWorkspace.ts`):** Confirmed `browserSessionPersistence` (per-tab isolation), `vb.scope.v2:${uid}` keying, `scopeEpoch` / `generation` cancellation of stale in-flight requests, and zero `serviceWorker` registration.
- **Vitest 11-Suite Run (`task-2597`):** **8 files passed (72 tests passed)** — `security-hardening.vitest.ts` (5/5), `api.vitest.ts` (9/9), `data-scope.vitest.ts` (6/6), `provider-budget.vitest.ts` (2/2), `telegram-linking.vitest.ts` (6/6), `local-demo-guard.vitest.ts` (4/4), `attendance-wage-agreements.vitest.ts` (10/10), `held-out-generalization.vitest.ts`; **1 skipped** (`attendance-leave-closure.vitest.ts`, 4 skipped); **2 files failed (4 pre-existing tests)** in `conversation-isolation.vitest.ts` (`2` failures: `groq` disabled under offline test env + `today` boundary) and `procurement-execution-p0.vitest.ts` (`2` failures: `groq` disabled under offline test env + `Review the action before saying yes`).
- **Playwright Browser Security Test (`tests/browser/security-access-control.spec.ts`):** **1 passed (`15.5s`)**.
- **Supporting Deliverables:** [SECURITY_REGRESSION_MATRIX.md](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/docs/SECURITY_REGRESSION_MATRIX.md) and [PRODUCTION_DEPLOYMENT_CHECKLIST.md](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/docs/PRODUCTION_DEPLOYMENT_CHECKLIST.md).

---

## 5. Remaining Blockers & Rationale for YELLOW Verdict

1. `4` pre-existing tests in `conversation-isolation.vitest.ts` and `procurement-execution-p0.vitest.ts` failed in the offline Vitest run (requiring enabled/mocked `groq` or procurement boundary alignment).
2. `infra/indic-parler/requirements.txt` contains `31` Trivy Python advisories (currently disabled via `INDIC_PARLER_ENABLED=false`, must be upgraded before enabling).
3. `14` dev-only npm advisories remain in `firebase-tools` (`0` in production runtime).
4. Authenticated active OWASP ZAP scan (`zap-api-scan.py`) should be run against an isolated staging deployment before production go-live.
