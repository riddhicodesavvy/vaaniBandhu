# End-to-End Test Verification Matrix

Evidence Tiers:
- **E1**: Static check / Typecheck / Build / Secret Scan / Migration
- **E2**: Automated Unit / Mocked Integration (Vitest with deterministic provider stubs)
- **E3**: Real Database / Isolated Server HTTP Integration (Vitest against live Supabase `vb_runtime` & Firebase Auth)
- **E4**: Real Chromium Browser Multi-Context & Single-Context E2E (Playwright against Vite + Express API + Supabase + Firebase Auth)
- **E5**: Containerized Replay / Sidecar Verification (Docker Keploy + n8n)
- **E6**: Live External Provider Network Execution (Groq / Sarvam / Crustdata / Olostep / Live Telegram Outbound + Human Audio Listening)

---

## Executed Test & Gate Ledger (Final Closure State)

| Check / Suite | Evidence Tier | Result Observed | Exact Notes / Counts / Caveats |
|---|---|---|---|
| `npm run typecheck` | E1 | **PASS** | Ran after final source edit (`tsc --noEmit && tsc -p web/tsconfig.json`). |
| `npm run build` | E1 | **PASS** | Vite production client bundle built cleanly in `1.55s` after final source edit. |
| `npm run security:scan` | E1 | **PASS** | Scanned `398` tracked and unignored files; `0` staged files; `0` findings. |
| `npm run demo:verify` | E3 | **PASS** | Verified all `8` permanent Sunrise accounts, Courtyard primary (`Sunrise Courtyard Residential Project`), `5` workers, `4` materials (`2` low stock), `4` wages, `2` procurements, `3` incidents, `5` handovers, `tasks: 12` (with archived audit drills). |
| **Repaired Legacy DB Suites (8 files)** | E3 | **PASS (51/51)** | With `VB_AUDIT_ISOLATED=true`: `domain` `17/17` (was `9/17`), `coordination` `2/2` (`1/2`), `p0-audit` `11/11` (`9/11`), `p0-race-audit` `2/2` (`0/2`), `p0-conversation-audit` `2/2` (`1/2`), `p1-workforce` `6/6` (`3/6`, `@120s` sequential without 17-way contention), `p1-remaining` `10/10` (`4/10`), `p1-group-extension` `1/1` (`0/1`). |
| **Core / Audit DB Suites (9 files)** | E3 | **PASS (28/28)** | `api` (`9/9`, re-run post-final `live-workspace.ts` edit), `audit-db-invariants` (`3/3`), `multisite-integration` (`3/3`), `outbox` (`4/4`), `connection` (`1/1`), `acceptance-persistence` (`1/1` `@120s` sequential), `p1-procurement` (`4/4`), `p1-history-automation` (`2/2`), `p0-entity-audit` (`1/1`). |
| **Offline Unit & Generalization Suites (22 files)** | E2 | **PASS (349/349, 1 skip)** | `acceptance-remediation` (`26/26`), `held-out-generalization` (`8/8`), `audit-reproduction` (`4/4`), `audit-conversation-fixes` (`3/3`), `multisite-conversation` (`12/12`), `p0-benchmark` (`200/200`), `p1-sponsors` (`27/27`), `p1-live-contract` (`3/3`), `v2-voice` (`10/10`), `tts-failover` (`9/9`), `tts-browser-policy` (`4/4`), `telegram-*` (`32/32`: `delivery` `7`, `linking` `6`, `relay-turn` `2`, `transport` `8`, `voice-content` `9`), `permanent-demo` (`4/4`), `local-demo-guard` (`4/4`), `p0-speech-length` (`1/1`), `synthesis-disabled` (`1/1`), `group-recipient-ui` (`1/1`), `p0-translation-audit` (`1` intentional skip without live Groq). |
| **Playwright E2E Suite (6 targeted files, Chromium `--workers=1`)** | E4 | **PASS (18/18)** | All executed after final code edit: `same-context-tabs.spec.ts` (`1/1`), `acceptance-remediation.spec.ts` (`3/3`), `audit-real-sync.spec.ts` (`3/3`), `closure-live-journey.spec.ts` (`3/3`: 14-step live DB + SSE + post-restart + full audio lifecycle + SSE idle/security), `p0-audit-faults.spec.ts` (`6/6`), `v2-accessibility.spec.ts` (`2/2`). |
| **Docker Keploy Verification** | E5 | **REBUILT & RECONCILED (15/29 pass; 14/29 reconciled)** | Rebuilt `vaanibandhu-keploy-app:local` (`sha256:30104e1339fe92b86fc7dc2814d5433c53305c91612480b97b471092d4264df9`) against unborn/dirty workspace; `14/29` diffs against Nov 30 fixtures explained by added `X-Commit-Observed-At` latency header (`12`) and Painter-only clarification improvement (`2`). `check-keploy-rate-policy.mjs` (`261` policies) and `scan-keploy.mjs` (`53` files, `0` findings) pass. |
| **Other Non-Core E2E / Enrollment Suites** | E0 / E3 / E4 | **NOT RE-RUN** | `enrollment.vitest.ts` (creates Firebase Auth user) and auxiliary UI specs (`multisite-live`, `p0`, `p1-operations`, `p1-photos`, `p1-procurement`, `enrollment`, `p0-audit-ui`, `p0-audit-long-name`, `v2-detail-responsive`, `v2-incident`, `v2-responsive`, `v2-voice-mode`) not executed in this closure pass. |
| **Live External Provider & Outbound Suites (`E6`)** | E6 | **CONFIG-GATED (NOT RUN)** | `voice.vitest.ts`, `multilingual.vitest.ts`, `audio-revision.vitest.ts`, `v2-voice-journeys.spec.ts`, `v2-voice-recovery.spec.ts`, and human loudspeaker verification (`en/hi/bn/ta`) withheld under cost/outbound gates awaiting operator approval of `docs/BOUNDED_ACCEPTANCE_PLAN.md`. |
