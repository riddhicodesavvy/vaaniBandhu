# VaaniBandhu — Comprehensive Adversarial Engineering Audit

## 1. Executive Summary & Audit Verdict

- **Audit Scope**: Full-stack P0/P1 adversarial engineering audit across React/TypeScript PWA (`web/src/`), Node/Express API (`server/`), PostgreSQL + RLS migrations (`supabase/migrations/`), background workers (`server/worker.ts`, `server/telegram.ts`), real-time SSE (`server/live-workspace.ts`), conversational pipeline (`server/voice.ts`, `infra/voice-config.ts`), n8n/Docker/Keploy infrastructure (`infra/`), and automated/browser verification.
- **Repository Baseline**: Branch `main` (uncommitted workspace at audit baseline), Node.js `v24.22.3` (`node_modules/node/bin/node.exe`), Supabase remote Postgres (`APP_DATABASE_URL` as restricted `vb_runtime` + `DATABASE_URL` for migrations), Firebase Auth, Docker n8n (`127.0.0.1:5678`), Docker Keploy mock/DB containers.
- **Release Gate Verdict**: **YELLOW (Conditional Demo-Ready with Controlled Speech & Polling Only; NOT Live-Provider Production Ready)**.
  - **Passed & Verified Post-Fix (E1–E4)**: TypeScript compilation, Vite production build, secret scan (`0` findings across `382` files), `npm run demo:verify` (all `8` permanent demo accounts & `Sunrise` multi-site org), `20` offline/mocked unit/conversation suites (`331 passed, 1 intentional skipped`), real PostgreSQL DB invariant suite (`3/3 passed`: shift-backed `23514` clearance gate, revision revocation, rework, concurrent allocation lock `EXISTING_TASK_CONFLICT`, cross-site `getTaskAcrossSites`, `handover_event` state machine guards), and real Chromium multi-context Playwright verification (`3/3` in `tests/browser/audit-real-sync.spec.ts` proving SSE cross-tab sync, multi-site selector, Web Speech fallback invocation, mobile `320/390/768/1366` zero-overflow, and zero console/page/5xx errors).
  - **Honest Blockers Keeping Gate at YELLOW**:
    1. Live cost-incurring external providers remain intentionally gated OFF (`SARVAM_SYNTHESIS_ENABLED=false`, `TTS_LIVE_CALLS_ENABLED=false`, `TELEGRAM_OUTBOUND_ENABLED=false`, `TELEGRAM_AI_ENABLED=false`), so live Sarvam audio streaming, live Groq model accuracy outside mocked fixtures, live Crustdata/Olostep network discovery, and live Telegram outbound delivery remain **E0/E6 unverified** in this run.
    2. Pre-existing legacy P0/P1 DB suites (`tests/domain.vitest.ts`, `tests/coordination.vitest.ts`, `tests/p0-audit.vitest.ts`, `tests/p0-race-audit.vitest.ts`, `tests/p0-conversation-audit.vitest.ts`, `tests/p1-workforce.vitest.ts`, `tests/p1-remaining.vitest.ts`, `tests/p1-group-extension.vitest.ts`) fail against strict P1 shift enforcement (`AVAILABILITY_UNKNOWN` when tests schedule far-future tasks without `create_shift`) and renamed error codes (`SKILL_MISMATCH` vs `QUALIFICATION_MISMATCH`, `OUTSIDE_WORK_SHIFT` vs `OUTSIDE_SHIFT`), and `tests/browser/acceptance-remediation.spec.ts` test #1 waits on deprecated `/api/tasks` boot fetch replaced by `/api/workspace`.
    3. Docker Keploy container image (`vaanibandhu-keploy-app:local`) reflects pre-audit code and was not rebuilt/re-recorded post-edit (static checks & rate-policy parity passed: `232` rate policies match, `49` files clean).

---

## 2. Systemic Anti-Patterns & Recurring Root-Cause Patterns Found

Rather than isolated bugs, the human-observed failures stemmed from five recurring architectural patterns:

1. **Multi-Turn Slot & Context Attrition in `server/voice.ts`**:
   - Correction detection (`correction = intent?.kind === 'correction' || contextualSchedule(...) || delegated && pendingActionId`) caused `pureContextual` and `pureDelegated` fast-paths (`!correction`) to become dead code after a preview was staged or during schedule follow-ups.
   - Clarification/correction turns (`Actually, make it white.`) overwrote `memory.proposal` without preserving previously resolved `workerQuery`, `siteQuery`, and `selectionMode`, losing worker identity before site confirmation.
   - `explicitYes`, `explicitCancel`, `delegatedSelection`, `supplierTurn`, `resolveSchedule`, and `group_assignment` used narrow English/Rahul-centric regexes that dropped natural paraphrases (`"Yes, assign it."`, `"Discard that"`, `"Pick an available electrician"`, `"next Saturday"`, `"2026-12-08T14:30"`, `"Bijoy and Kavya together"`).

2. **Non-Deterministic Default Scoping & Unsynced Cross-Site Lookups**:
   - `server/auth.ts` queried `vb.site_memberships` without deterministic `ORDER BY`, causing `Sunrise Business Park` to displace `Sunrise Courtyard` after multi-site seeding (breaking `npm run demo:verify`). Fixed in both `20261205060000_deterministic_scope_and_live_triggers.sql` (`vb.authorized_workspace_directory()`) and `server/auth.ts`.
   - Clicking a task from `"All authorized sites"` opened `GET /api/tasks/:id` without a site context or ran `draftAction`/`voiceTurn` under a different site; remediated via `getTaskAcrossSites` (`server/domain.ts`), optional `X-Site-Id` resolution (`server/api.ts`), and forwarding `payload.taskId` site lookup (`web/src/hooks/useWorkspace.ts`).
   - Cross-site Telegram linking hid an active link on another site behind `"Not linked"`, fixed via `linkedOtherSite` inspection and org-wide active link revocation (`server/telegram-linking.ts`, `web/src/features/account/AccountScreen.tsx`).

3. **Silent Browser Speech & Client Error Swallowing**:
   - `web/src/features/voice/useVoice.ts` assigned non-native voice objects directly to `SpeechSynthesisUtterance.voice` without checking `voice instanceof SpeechSynthesisVoice`, throwing a WebIDL `TypeError` caught by `catch { textOnly(); }` and muting speech even when `/api/voice/read` and `/api/voice/speech/authorize` returned `200 OK`!
   - `SpeechSynthesisUtterance` also lacked an active ref (`utteranceRef`), risking Chromium GC truncation on multi-chunk utterances.
   - Empty `<=44`-byte audio blobs were uploaded to `/api/voice/transcribe` (HTTP 413) instead of failing fast client-side; non-confirmation fetches lacked `AbortController` cleanup on close/scope change; `useWorkspace.run()` dropped `ApiError.message` (`errorDetails`), showing generic errors instead of specific `EXISTING_TASK_CONFLICT` / `AVAILABILITY_UNKNOWN` reasons.

4. **Incomplete Real-Time Trigger Coverage & PG Listener Crash Vector**:
   - `server/live-workspace.ts` attached `pg.Client` `error` handlers *after* `await client.connect()`, allowing an `ECONNRESET` during connection setup to crash Node (`api.log` lines 6–23 reproduced this!). Fixed by attaching `client.on('error', ...)` prior to `connect()`.
   - `live_change_hint()` DB triggers existed on core task tables (`20261205043258`) but omitted P0/P1 tables (`completion_photos`, `attendance`, `wage_disputes`, `wages`, `materials`, `procurements`, `handover_transfers`, `incident_people`, `safety_clearances`, `safety_assessments`); added via migration `20261205060000_deterministic_scope_and_live_triggers.sql` and included in `workspaceFingerprint`.

5. **P0→P1 Test Drift**:
   - Adding strict worker-shift validation (`20261205043258`), `SKILL_MISMATCH`/`OUTSIDE_WORK_SHIFT` codes, and consolidated `/api/workspace` boot loading left older P0/early-P1 test suites failing because their test fixtures omit shift setup or assert deprecated codes/endpoints.

---

## 3. Repository Baseline Architecture Map

- **Frontend (`web/src/`)**: Hash-routed React 19 SPA (`App.tsx`, `useNavigation.ts`, `useWorkspace.ts`, `workspace-stream.ts`). Screens: `Authentication`, `ContractorHome`, `WorkerHome`, `HospitalHome`, `WorkspaceScreens` (tasks, detail, workers, attention, wages, questions, safety), `OperationsScreen`, `WorkforceScreen`, `ProcurementScreen`, `AccountScreen`, `VoiceConversation`.
- **Backend API (`server/main.ts`, `server/api.ts`)**: Express 5 HTTP API on `127.0.0.1:3100` behind Vite proxy (`5173`), Firebase JWT verification (`auth.ts`, `infra/firebase-admin.ts`), PostgreSQL transaction/RLS wrapper (`db.ts`, `vb_runtime`), idempotency store (`idempotency.ts`), domain engine (`domain.ts`, `p1-operations.ts`, `workforce-p1.ts`, `procurement.ts`, `safety.ts`), conversational AI (`voice.ts`, `voice-*.ts`, `worker-*.ts`), TTS/ASR (`media.ts`, `tts/engine.ts`, `tts/browser-policy.ts`), SSE stream (`live-workspace.ts`), Telegram channel (`telegram*.ts`), durable outbox worker (`worker.ts`, `outbox.ts`), n8n webhook dispatcher (`automation.ts`).
- **Database (`supabase/migrations/`)**: `21` SQL migrations applied cleanly through `20261205060000_deterministic_scope_and_live_triggers.sql`. Enforces RLS across tenant tables under `vb_runtime`.

