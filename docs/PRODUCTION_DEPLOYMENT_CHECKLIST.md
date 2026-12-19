# VaaniBandhu — Production Deployment Checklist

Complete every item below before deploying VaaniBandhu outside a local loopback demonstration host:

1. **Environment & Demo Fail-Safes**
   - [ ] Start from [.env.production.example](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/.env.production.example).
   - [ ] Set `NODE_ENV=production` and `LOCAL_FICTIONAL_DEMO_ENABLED=false` (verified: `server/main.ts` refuses startup if both `NODE_ENV=production` and `LOCAL_FICTIONAL_DEMO_ENABLED=true`).
   - [ ] Set `APP_ORIGIN` to the exact HTTPS frontend origin (no wildcards).
   - [ ] Provision dedicated production Firebase project & Supabase database (never reuse the local demo project).

2. **Database & RLS**
   - [ ] Connect runtime API only with the restricted `vb_runtime` role (`NOSUPERUSER`, `NOBYPASSRLS`) over TLS (`SUPABASE_SSL_ROOT_CERT`).
   - [ ] Verify all `vb` application tables retain `ENABLE` + `FORCE ROW LEVEL SECURITY` after any new migration.

3. **Dependencies & Container Hardening**
   - [ ] Deploy with `npm ci --omit=dev --ignore-scripts` (`npm audit --omit=dev` verified `0` vulnerabilities).
   - [ ] Keep `Dockerfile` non-root (`USER node`) and `HEALTHCHECK` enabled.
   - [ ] If the optional Python `infra/indic-parler` TTS sidecar is ever enabled, upgrade its pinned `infra/indic-parler/requirements.txt` packages first (`31` Trivy Python advisories reported when unused).

4. **CI / DAST Release Gates**
   - [ ] Enable `.github/workflows/security.yml` in GitHub Actions (`gitleaks`, `semgrep`, `osv-scanner`, `trivy`, `npm audit --omit=dev --audit-level=high`, `vitest`).
   - [ ] Run `zap-staging-dast` (`OWASP ZAP`) against an isolated staging environment (`vars.STAGING_TARGET_URL`) using synthetic test accounts, plus authenticated `zap-api-scan.py` in safe mode (`-S`).
   - [ ] Serve production frontend via HTTPS with HSTS (`Strict-Transport-Security`) and the strict `preview` CSP from `vite.config.ts` (no `'unsafe-inline'`).

5. **External Providers & Outbound Messaging**
   - [ ] Keep `TELEGRAM_OUTBOUND_ENABLED=false` and `TELEGRAM_APPROVED_OUTBOX_IDS=` empty until recipients are individually consent-linked and approved.
   - [ ] Maintain bounded `VB_PROVIDER_BUDGET_ID` / `VB_SUPPLIER_BUDGET_ID` and daily request limits (`CRUSTDATA_DAILY_REQUEST_LIMIT`, `OLOSTEP_DAILY_REQUEST_LIMIT`).
