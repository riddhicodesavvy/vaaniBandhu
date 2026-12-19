# Real-Time Synchronization & Cross-Tab Coherence Report

## 1. Architecture & Database Trigger Behavior
- **Notification Trigger Channel**: PostgreSQL triggers (`vb.notify_committed_change()`) fire `pg_notify('vb_changed', '')` across `12` core tables (`20261205043258`) plus `10` extended P0/P1 tables (`completion_photos`, `attendance`, `wage_disputes`, `wages`, `materials`, `procurements`, `handover_transfers`, `incident_people`, `safety_clearances`, `safety_assessments` via `20261205060000_deterministic_scope_and_live_triggers.sql`).
- **Empirical Supabase `LISTEN vb_changed` Check**: `runtimeConnection()` connects via `port 5432` (session-compatible endpoint on `db.kqbfsbnuvmjahnrrkexf.supabase.co`), and an isolated `NOTIFY vb_changed, 'probe'` check received the notification in `< 1s` (`true`).
- **SSE Query Optimization (`server/live-workspace.ts` + `web/src/hooks/useWorkspace.ts`)**:
  - Client error handler (`client.on('error', ...)`) is registered before `await client.connect()`, preventing unhandled `ECONNRESET` API crashes.
  - When `LISTEN vb_changed` is connected (`listener !== null`), the fallback sweep runs every `10,000ms` instead of `1,500ms` (reducing idle fingerprint polling overhead by `~6.6x`, while preserving `1,500ms` fallback polling if `LISTEN` disconnects and instant push wakeup on `NOTIFY vb_changed`).
  - SSE `ready` initializes `lastCursor` without triggering a duplicate initial `/api/workspace` reload; reconnect `ready` triggers `/api/workspace` only when the fingerprint cursor changed.
- **Immediate Confirmed Detail Update (`web/src/hooks/useWorkspace.ts` + `WorkspaceScreens.tsx`)**:
  - `confirm()` immediately applies returned `{ record }` (`recordType === 'task'`) into `w.data.tasks` and increments `liveRevision` before background `load(true)` completes.
  - `WorkspaceScreens.tsx` tracks `listedSignature` (`version:cancelled:assignment states & versions`) so assignment-only transitions (`acknowledge_task`, `start_task`, `submit_completion`, `verify_completion`) update `selectedTask` immediately without stale `Acknowledge` flicker.

## 2. Authentication & Tab Isolation (`same-context-tabs.spec.ts`)
- **Single-Context Two-Tab Firebase Verification**: Verified in Playwright using **one shared `BrowserContext`** with `Page A` (`Ananya` contractor) and `Page B` (`Rahul Sharma` worker) via Firebase `browserSessionPersistence` (`sessionStorage` per tab):
  - `Page A` retained Ananya's contractor JWT, role, and site selector while `Page B` independently authenticated as Rahul (`sessionStorage` `firebase:authUser:*` keys distinct).
  - Reloading either tab preserved its own independent session (`Ananya` on `Page A`, `Rahul` on `Page B`).
  - Logging out on `Page B` cleared `Page B`'s session keys and showed Sign In while `Page A` remained authenticated across `.reload()`.

## 3. Live Dual-Tab Sync Latency & Security (`closure-live-journey.spec.ts` + `audit-real-sync.spec.ts`)
- **14-Step Live DB Journey (`artifacts/audit/live-journey-evidence.json`)**:
  - Task ID: `fc74466b-4b51-493b-9167-794288d00238`, Assignment ID: `1a58f50c-23aa-49ac-bd0e-37bc606c431b`, Final Revision: `2`, Final State: `completed` (archived cleanly after post-API-restart persistence check).
  - Measured Cross-Tab Live Sync Timings (no page reload):
    - Create → Worker dashboard visible: `4,151 ms`
    - Acknowledge → Contractor detail updated: `6,916 ms`
    - Instruction Revision (v2) → Worker detail updated: `5,476 ms`
    - Submit Completion → Contractor Verify button visible: `7,647 ms`
  - **Persistence**: Verified `GET /api/tasks/fc74466b-4b51-493b-9167-794288d00238` returned `version: 2`, `assignments[0].state === 'completed'` after worker reload, logout/re-login, and API server restart.
- **SSE Idle Efficiency & Auth Boundaries (`Workstream 8`)**:
  - Over `5s` idle after `Live updates connected`, `GET /api/workspace` reload count was `<= 1` (no reload storm).
  - Unauthenticated `GET /api/live/workspace` returns `401 AUTH_REQUIRED`.
  - Cross-tenant `GET /api/live/workspace` (`X-Organization-Id: 00000000-0000-4000-a000-000000000999`) returns `403 SCOPE_FORBIDDEN`.
