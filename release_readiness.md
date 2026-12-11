> Historical artifact retained for traceability. Its success claims and spending proposals are superseded by the current evidence in [update1.md](update1.md); they are not current release sign-off or provider authorization.

# VaaniBandhu — Release Readiness Verdict

## Verdict Summary by Area

| Area | Verdict | Evidence |
|---|---|---|
| **Security, RLS, Auth & Secret Hygiene** | **GREEN** | `npm run security:scan`: `570` files, `0` findings. `tests/security-hardening.vitest.ts`, `tests/local-demo-guard.vitest.ts`, and `questions2.md` (`E15`, `E16`, `H05`, `H06`) enforce role/tenant isolation, locked registered language, and simulated-hospital disclosures. |
| **Frontend Build & Multi-Viewport UI** | **GREEN** | `npm run typecheck` and `npm run build` (`4.18s`) pass. `45` Playwright checks across `360×800` to `1920×1080` (`0` overflows, `0` page errors) + direct screenshot inspection (`visual_acceptance.md`). |
| **Financial Integrity & Reconciliation** | **GREEN** | `tests/financial-integrity.vitest.ts` passes; `W01–W08`, `W11–W12` pass with integer-paise arithmetic and dynamic currency/worker matching (no hardcoded `1.77`/`850`). |
| **Frozen Held-Out Generalization (90 scenarios)** | **YELLOW** | `61/90` passed (`67.78%`) against randomized counterfactual Postgres organizations (`generalization_results.json`). Remaining `29` failures are documented in `defect_register.md` (`DEF-009` `22P02` in counterfactual `business_ops`, `DEF-010` `PROVIDER_BUDGET_EXHAUSTED` on unmapped materials/LLM fallback). |
| **Automated Regression Suites** | **YELLOW** | `10/14` core suites passed (`tests/conversation-isolation.vitest.ts` 12/12, `tests/procurement-execution-p0.vitest.ts` 11/11, `tests/usability-corrections.vitest.ts` 3/3, `tests/financial-integrity.vitest.ts`, `tests/security-hardening.vitest.ts`, `tests/date-time-boundaries.vitest.ts`, `tests/local-demo-guard.vitest.ts`, `tests/provider-budget.vitest.ts`, `tests/voice-workflow-corrections.vitest.ts`, `tests/api.vitest.ts`). `4` suites had failures/timeouts: `tests/multilingual.vitest.ts` (6 live-budget-dependent tests), `tests/held-out-generalization.vitest.ts` (2 tests), `tests/domain.vitest.ts` (`S04` timeout, `S07` `null.id`), `tests/attendance-leave-closure.vitest.ts` (`Tests G-O` 30s timeout). |
| **Live External Providers (Groq / Sarvam / Crustdata / Olostep)** | **YELLOW** | New Groq API key verified active (`GET /openai/v1/models` -> `200`, `11` models; `POST /openai/v1/chat/completions` -> `200`). Application `.secrets/` budget ledgers remain expired (`2026-12-10T00:39:56.803Z`) and were not silently bypassed (`provider_usage.md`). |

## Overall Release Recommendation

- **Overall Status**: **YELLOW** — Core security, UI, financial integrity, and deterministic workflows are solid, but full production sign-off requires:
  1. Fixing `DEF-009` (`22P02` in counterfactual `apply_leave` / `attendance_lifecycle`) and `DEF-011` (`held-out-generalization.vitest.ts` #1/#2).
  2. Authorizing the consolidated 48-hour provider budget ledger proposed in `provider_usage.md` if live Groq/Sarvam/Crustdata/Olostep inference is required for the demo.
