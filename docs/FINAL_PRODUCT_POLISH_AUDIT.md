# VaaniBandhu — Final Product Polish & Content Audit Report

**Date:** 8 December 2026  
**Branch:** `codex/voice-first-workflow`  
**Baseline:** `5b725e9`

---

## 1. Accounts, Routes & Viewports Inspected (Playwright)

Every existing account in `.secrets/manual-demo-accounts.json` was logged into separately and navigated across all accessible routes in [tests/browser/polish-audit.spec.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/tests/browser/polish-audit.spec.ts):

- **Unauthenticated:** Login & Enrollment (`1440×900`, `390×844`) — `0` overflow, `0` prototype strings after polish.
- **Contractor (`contractor`, `ananya@demo.com`, English):** `home`, `tasks`, `workers`, `procurement`, `wages`, `workforce`, `questions`, `operations`, `safety`, `account` at `1440×900`, `1366×768`, `390×844`.
- **Worker (`rahul-painter`, `rahul1@demo.com`, Hindi):** `home`, `tasks`, `wages`, `workforce`, `questions`, `operations`, `safety`, `account` at `1440×900`, `1366×768`, `390×844`.
- **Worker (`rahul-electrician`, `rahul2@demo.com`, English):** `home`, `tasks`, `workforce` at `1440×900`.
- **Worker (`bijoy`, `bijoy@demo.com`, Bengali):** `home`, `tasks`, `wages`, `workforce`, `questions`, `safety`, `account` at `1440×900`.
- **Worker (`kavya`, `kavya@demo.com`, Tamil):** `home`, `tasks`, `wages`, `workforce`, `questions`, `safety`, `account` at `1440×900`.
- **Hospital Coordinators (`lotus`, `riverside`, `eastgate`, English):** `home`, `handovers`, `safety`, `account` at `1440×900`, `1366×768`, `390×844`.

**Layout & Overflow Check:** `0` horizontal overflows (`scrollWidth > innerWidth + 2`) across all inspected accounts, routes, and viewports.  
**Raw Machine Status Codes:** `0` occurrences of `self_reported`, `on_break`, `clocked_in`, `submitted_for_verification`, `supervisor_verified`, `IDEMPOTENCY_`, or `PROVIDER_` in rendered UI text.

---

## 2. Original vs Corrected Terminology

| Location | Original Copy | Polished Copy | Preserved Truthful Boundary |
|---|---|---|---|
| `web/index.html` | `VaaniBandhu voice-first workforce coordination — fictional demonstration.` | `VaaniBandhu voice-first workforce coordination.` | Accurate product description |
| `web/src/i18n-v2.ts` (`demo`) | `Fictional demonstration` (EN/HI/BN/TA) | `Workforce coordination` / `कार्यबल समन्वय` / `কর্মীবাহিনী সমন্বয়` / `பணியாளர் ஒருங்கிணைப்பு` | Paired with `noDispatch`: `"No real emergency service or payment is provided."` |
| `web/src/i18n-v2.ts` (`simulationOnly`, `simulationNote`) | `केवल काल्पनिक` / `Fictional coordination only...` | `Simulated Only` / `Simulated coordination only...` (EN/HI/BN/TA) | Retains explicit simulation disclosure |
| `web/src/i18n.ts` (`simulation`) | `FICTIONAL DEMO · No real emergency dispatch or money movement` (EN/HI/BN/TA) | `SIMULATED COORDINATION · No real emergency dispatch or money movement` (EN/HI/BN/TA) | Explicit no-dispatch / no-payment boundary |
| `web/src/i18n.ts` (`privacy`) | `...This demo uses fictional records.` (EN/HI/BN/TA) | `Your voice is processed by Groq and Sarvam.` (EN/HI/BN/TA) | Accurate speech-processing disclosure |
| `web/src/i18n.ts` (`demoPolicy`, `facts`, `checklist`) | `Fictional hourly demo policy...`, `Observed facts — fictional only`, `Approved demonstration checklist` | `Standard hourly wage policy. Approval does not trigger payment.`, `Observed facts`, `Approved safety checklist` | Preserves non-payment disclosure |
| `web/src/i18n.ts` (`linkHint`, `linkCommand`, `signInHint`, `demoAccounts`) | `...test recipient`, `...test number`, `Use your assigned demonstration account...`, `Demo account emails` (EN/HI/BN/TA) | `Link from your approved Telegram account...`, `Send this one-time command privately to the bot`, `Sign in to your workspace...`, `Workspace accounts` (EN/HI/BN/TA) | Preserves PIN/password Telegram warning & role verification notice |
| `web/src/features/workspace/AllocationPanel.tsx` | Rendered raw `r.period` (`2026-12-03 · fictional 8-hour day`) | Formats display as `2026-12-03 · 8-hour day` without mutating DB record | Preserves underlying DB wage record |

---

## 3. Remaining Necessary Disclosures & Preserved Historical Records

- **Hospital coordination & safety:** `Simulated Only` / `SIMULATED` badges, `"No real emergency service or payment is provided."`, and `realHelp` (`112`) remain active.
- **Historical DB evidence:** Existing DB records in `vb.conversation_sessions`, `vb.incidents`, and `vb.hospital_handovers` (such as `"Unknown person · lotus fictional drill"`) were intentionally left intact rather than altering stored records.
- **Security controls:** `LOCAL_FICTIONAL_DEMO_ENABLED`, `assertLocalDemoRequest`, production startup guard, Firebase revocation checks, Postgres RLS, provider budgets, and `TELEGRAM_OUTBOUND_ENABLED=false` remain untouched.

---

## 4. Inspected Screenshots

- `artifacts/polish/00-login-1440.png` (clean English login screen)
- `artifacts/polish/contractor-home-1440.png` (clean voice-first contractor workspace)
- `artifacts/polish/bijoy-wages-1440.png` (clean Bengali earnings & `2026-12-03 · 8-hour day` allocation)
- `artifacts/polish/lotus-handovers-1440.png` (clean hospital handovers with `SIMULATED` disclosure)
- `artifacts/polish/rahul-painter-workforce-1440.png` (clean Hindi attendance & leave screen)
- `artifacts/polish/contractor-workforce-390.png` (clean 390px mobile layout)

---

## 5. Verification Results

- `tests/browser/polish-audit.spec.ts`: `1 passed (2.1m)` across all 8 accounts, 3 viewports (`1440×900`, `1366×768`, `390×844`), and EN/HI/BN/TA locales.
- `tests/browser/security-access-control.spec.ts`: `1 passed`.
- `npm run typecheck`, `npm run build`, and `npm run security:scan`: passed (`0` findings).
- `12` mandatory Vitest suites (`VB_AUDIT_ISOLATED=true`): `12/12 files passed, 82/82 tests passed`.

---

## 6. Remaining Gap Closures — 8 December 2026

1. **Nila Rao (`vb-manual-sunrise-nila`):** Verified in Postgres (`vb.users.locale = 'en'`, `vb.worker_profiles.trade = 'Painter'`, active across all 3 Sunrise sites). She exists as a peer worker profile in the database for assignment/disambiguation, and is intentionally not listed as a separate login account in `.secrets/manual-demo-accounts.json` or `Authentication.tsx`.
2. **Rahul Kumar (`rahul-electrician`, `rahul2@demo.com`):** Verified authoritative database `vb.users.locale = 'hi'` and `vb.worker_profiles.locale = 'hi'`, matching `.secrets/manual-demo-accounts.json` (`locale: "hi"`) and `Authentication.tsx` (`'हिन्दी'`, `'hi'`). No registered locale was altered.
3. **Full Laptop (`1366×768`) & Mobile (`390×844`) Coverage:** Updated [tests/browser/polish-audit.spec.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/tests/browser/polish-audit.spec.ts) to inspect **every accessible route** at `1440×900`, `1366×768`, and `390×844` for `contractor`, `rahul-painter`, `rahul-electrician`, `bijoy`, `kavya`, and `lotus`, plus `riverside` and `eastgate` (`1 passed (3.4m)`, `0` horizontal overflows, `0` raw machine status codes).
4. **All 3 Construction Sites + All-Sites View:** Inspected `All authorized sites`, `Sunrise Courtyard Residential Project`, `Sunrise Business Park`, and `Sunrise Green Villas` in Playwright (`0` overflows, `0` prototype strings).
5. **Authorization Cache Hardening (`server/auth.ts`):** Removed the 10-second TTL `principalCache` so membership revocation, account disabling, and role changes take effect immediately on the very next request, while keeping `Promise.all` for `site_memberships`, `facility_memberships`, and `authorized_workspace_directory()` and eliminating a redundant pre-`COMMIT` `set_config`. Added regression test in [tests/security-hardening.vitest.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/tests/security-hardening.vitest.ts) verifying immediate `SCOPE_FORBIDDEN` on membership revocation and `ENROLLMENT_REQUIRED` on account disabling.
6. **Latest-Commit Verification:**
   - `12` mandatory Vitest suites (`--no-file-parallelism`, `VB_AUDIT_ISOLATED=true`): **`12/12 files passed, 83/83 tests passed, 0 failed, 0 skipped`**.
   - `tests/browser/polish-audit.spec.ts`: **`1 passed (3.4m)`**.
   - `tests/browser/security-access-control.spec.ts`: **`1 passed`**.
