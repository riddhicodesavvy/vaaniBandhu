# VaaniBandhu — Performance Audit Report

Date: 2026-12-06  
Environment: Windows 11 local workspace (`http://127.0.0.1:5173` Vite dev proxy -> `http://127.0.0.1:3100` Node API -> remote Supabase PostgreSQL).

## 1. Initial Bottlenecks Identified

1. **Manual Button Flow Routing Through Voice & TTS (~9–12s total)**:
   - Every button action (`w.stage()` on `WorkforceScreen` / `AttendancePanel` / `LeavePanel`) navigated to `#home`, called `POST /api/voice/session`, called `POST /api/voice/bind` which awaited `synthesize()` (Sarvam TTS), and then Confirm called `POST /api/voice/turn` + `synthesize()` + full `/api/workspace?allSites=true` reload + `/api/workforce` + `/api/wages`.
2. **Double Transaction & Sequential Queries in `workforceData` (p50 = 2,250.6 ms)**:
   - `workforceData` opened two separate `transaction()` calls (`BEGIN` + `set_config` + `COMMIT` each over a ~440 ms remote DB RTT), and `attendanceData()` executed 8 sequential `db.query()` calls (`agreements`, `rows`, `events`, `allocations`, `adjustments`, `now`, `workers`, `wages`).
3. **Sequential Waves in `workspaceSnapshot`**:
   - `workspaceSnapshot()` awaited `listTasks` across sites before launching `listWorkers`, `listClarifications`, `listIncidents`, and `listChecklists`.
4. **Duplicate `/api/workforce` Fetch**:
   - `AttendanceControls` inside `AttendancePanel` mounted its own `useScopedResource('/workforce')` alongside `WorkforceScreen`'s `useScopedResource('/workforce')`.

## 2. Optimizations Applied

- **Button Preview TTS Bypass**: Added `skipAudio: true` on `/api/voice/bind` for button-staged drafts (`draft.confirmationKey` present) in [api.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/api.ts) and [useVoice.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/voice/useVoice.ts), eliminating blocking TTS synthesis during manual review.
- **Confirm Guard**: Disabled the `VoiceWorkspace` Confirm button while `/voice/bind` is in flight (`transcribing`/`understanding`/`executing`/`listening`) in [VoiceWorkspace.tsx](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/voice/VoiceWorkspace.tsx) to prevent `PREVIEW_CHANGED` race failures.
- **Single-Transaction Pipelined `workforceData`**: Consolidated `workforceData` and `attendanceData(p, db)` into one transaction with pipelined `Promise.all` query waves in [workforce-p1.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/workforce-p1.ts) and [attendance-wages.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts).
- **Parallel `workspaceSnapshot` Wave**: Merged `listTasks` with `listWorkers`, `listClarifications`, `listIncidents`, and `listChecklists` into one `Promise.all` in [live-workspace.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/live-workspace.ts).
- **Eliminated Duplicate `/workforce` Fetch**: Passed `existingData` from `AttendancePanel` to `AttendanceControls` and added `revision < 0` skip in [useScopedResource.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/hooks/useScopedResource.ts).
- **Targeted Database Indexes**: Added `attendance_org_site_date_idx` and `task_assignments_task_worker_idx` in [20261206150000_standard_hourly_wage_agreements.sql](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/supabase/migrations/20261206150000_standard_hourly_wage_agreements.sql).
- **HTTP Instrumentation**: Added `Server-Timing: total;dur=...` middleware in [api.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/api.ts).

## 3. Before / After Latency Measurements

| Operation | Before p50 | Before p95 | After p50 | After p95 | Sample count | Remaining bottleneck |
|---|---:|---:|---:|---:|---:|---|
| `GET /api/health` | 5.6 ms | 14.0 ms | 4.7 ms | 7.7 ms | 5 | None (local Node) |
| `GET /` (Vite 5173) | 13.2 ms | 17.0 ms | 10.1 ms | 14.8 ms | 5 | None (local Vite) |
| `db_simple_select` (`SELECT 1` w/ RLS tx) | 439.4 ms | 446.7 ms | 446.9 ms | 448.5 ms | 5 | Remote Supabase network RTT (~440 ms/tx) |
| `workforceData` (DB) | 2,250.6 ms | 2,251.3 ms | 1,613.9 ms | 1,691.1 ms | 3 / 5 | Remote Supabase RTT across 2 query waves + tx |
| `workspaceSnapshot` (`allSites=true`) | unmeasured | unmeasured | 2,210.4 ms | 3,286.7 ms | 3 | Multi-site `allSites` fan-out over remote DB |
| `listTasks` (single site DB) | 1,400.3 ms | 1,409.5 ms | unmeasured | unmeasured | 3 | Remote Supabase RTT |
| `listWorkers` (single site DB) | 588.8 ms | 616.8 ms | unmeasured | unmeasured | 3 | Remote Supabase RTT |
| `listWages` (single site DB) | 551.1 ms | 556.7 ms | unmeasured | unmeasured | 3 | Remote Supabase RTT |
| Concurrency (5 parallel `workforceData`) | unmeasured | unmeasured | 3,220.1 ms total | — | 5 parallel | Remote Supabase pool (`DB_POOL_MAX=4`) |
| Live Groq STT / Sarvam TTS | unmeasured | unmeasured | unmeasured | unmeasured | 0 (no live STT test run after key restart) | Live microphone check pending operator |

## 4. Connection Pool & Scalability Notes

- Runtime pool uses `DB_POOL_MAX=4` (`connectionTimeoutMillis=10000`, `statement_timeout=15000`).
- All 5 concurrent `workforceData` calls completed in `3,220.1 ms` total (~644 ms amortized per call) with zero pool timeouts or errors.
- Note: `node-postgres` emitted a `DeprecationWarning` when pipelining `Promise.all` on a single `PoolClient` (safe in pg v8, will need sequential or separate read-pool handling before `pg@9.0`).

