# VaaniBandhu — Final Regression Closure & Demo Readiness Report

**Date:** 8 December 2026  
**Branch:** `codex/voice-first-workflow`  
**Baseline:** `2351653`  
**Application URLs:** Frontend `http://127.0.0.1:5173` (HTTP `200`) · API `http://127.0.0.1:3100/api/health` (HTTP `200`, `simulationOnly: true`)

---

## 1. Root Causes & Applied Corrections for Failed/Skipped Tests

1. **`tests/conversation-isolation.vitest.ts` (`2` failures resolved -> `12/12` passed):**
   - `supplierTurn('Please buy some scaffolding tomorrow', memory)` falsely returned `true` because `Object.keys(deliveryTiming(text)).length > 0` matched any utterance containing `tomorrow`. Removed that broad fallback in [server/procurement-voice.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/procurement-voice.ts#L16-L22) and normalized `o'clock` + `deliveryTiming` inside `procurementDateAnswer(text)` while keeping `remainder.length === 0`.
   - Hindi/Bengali/Tamil attendance reads (`आज कौन से कर्मचारी उपस्थित हैं?`, `আজ কোন কর্মীরা উপস্থিত আছে?`, `இன்று எந்த தொழிலாளர்கள் வந்திருக்கிறார்கள்?`) hit `groq()` under offline test mode because `latestTurn()` in [server/conversation-context.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/conversation-context.ts#L17-L23) missed `কোন`/`எந்த` in `read` and `வந்திருக்கிற` in `attendance`. Added those tokens so multilingual attendance reads stay deterministic without LLM calls.
2. **`tests/procurement-execution-p0.vitest.ts` (`2` failures resolved -> `11/11` passed):**
   - `"Tomorrow 12 o'clock in the afternoon."` failed `procurementDateAnswer`, fell out to `groq()`, and matched `"in the afternoon"` as `location: "the afternoon"` in `procurementWords`. Added negative lookahead `in(?!\s+(?:the\s+)?(?:morning|afternoon|evening|night)\b)` in [server/procurement-voice.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/procurement-voice.ts#L15) and switched `supplierVoice` to `deliveryTiming(text, p.timezone)`.
   - Repeated `"yes"` after `FAILED` fell into `confirmSpoken` (`Review the action before saying yes`), and repeated `"search for the suppliers"` after `RESULTS` re-invoked providers. Preserved `operationKey`, `lastResult`, `lastReplyText`, and `phase === 'FAILED' | 'RESULTS'` replay protection in [server/procurement-voice.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/procurement-voice.ts#L34-L55).
3. **Date/Time Boundary Alignment (`tests/date-time-boundaries.vitest.ts`, `2/2` passed):**
   - Fixed `deliveryTiming()` in [server/procurement-state.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/procurement-state.ts#L15-L22) to preserve `deliveryWindow: 'afternoon'` when `"in the afternoon"` is normalized to `"pm"`, and verified IST midnight, month-end (`2026-11-30` -> `2026-12-01`), and year-end (`2026-12-31` -> `2027-01-01`) boundaries plus EN/HI/BN/TA confirmations.
4. **Restored Skipped Suite (`tests/attendance-leave-closure.vitest.ts`, `4/4` passed):**
   - Executed with `VB_AUDIT_ISOLATED=true` and `fetch` blocked (`No provider calls permitted`), verifying task cancellation, clock-in/out + wage allocation + supervisor adjust/reject + RLS, today-only wage filtering, and Hindi 3-day leave extraction/approval.

---

## 2. Production CSP, Container Isolation & Latency Evidence

- **Production Build Strict CSP (`tests/browser/production-csp-latency.spec.ts` against `http://127.0.0.1:4173`):**
  - `1 passed (28.2s)` with **`0` `securitypolicyviolation` or console CSP errors** under `vite.config.ts` `previewHeaders` (`script-src 'self'; style-src 'self'`).
- **Observed Browser Latencies (`PROD_CSP_LATENCY`):**
  - Login: `7,796 ms`
  - Attendance & leave navigation: `517 ms`
  - Wages navigation: `453 ms`
  - Home navigation: `65 ms`
  - Voice deterministic query (`Which workers are present today?`): `13,332 ms`
  - New conversation: `4,970 ms`
- **Container & Dependency Isolation:**
  - [Dockerfile](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/Dockerfile#L5) updated to `npm ci --omit=dev --ignore-scripts --no-audit --no-fund`, excluding `firebase-tools` (`14` dev-only npm advisories) from the production container image.
  - `.dockerignore` already excludes `infra/indic-parler` (`31` unused Python advisories) from the Docker build context.
  - `npm audit --omit=dev`: **`0` vulnerabilities**.

---

## 3. Final Verification Summary

- **Vitest (`12` suites, `VB_AUDIT_ISOLATED=true`):** **`12 passed (12)`, `82 passed (82)`, `0 failed, 0 skipped`** (`security-hardening`, `date-time-boundaries`, `api`, `data-scope`, `provider-budget`, `telegram-linking`, `local-demo-guard`, `attendance-leave-closure`, `attendance-wage-agreements`, `conversation-isolation`, `procurement-execution-p0`, `held-out-generalization`).
- **Playwright Browser Tests:** `tests/browser/production-csp-latency.spec.ts` (`1 passed`), `tests/browser/security-access-control.spec.ts` (`1 passed`), `tests/browser/procurement-closure.spec.ts` (`1 passed` prior to final doc update).
- **TypeScript, Build & Secrets:** `npm run typecheck`, `npm run build`, and `npm run security:scan` (`0` findings) passed.
- **Remaining External Blockers / Unverified Human Items:**
  - Human physical-device microphone acceptance across EN/HI/BN/TA accents and live Telegram outbound delivery (`TELEGRAM_OUTBOUND_ENABLED=false`) remain outside automated tests.
  - Production deployment requires switching off `LOCAL_FICTIONAL_DEMO_ENABLED` per [PRODUCTION_DEPLOYMENT_CHECKLIST.md](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/docs/PRODUCTION_DEPLOYMENT_CHECKLIST.md).
