# VaaniBandhu — Final Performance Closure Report

**Date:** 8 December 2026  
**Branch:** `codex/voice-first-workflow`  
**Baseline:** `b43ba44`  
**Environment:** Windows 11 local Vite (`127.0.0.1:5173` / `4173`) -> Node API (`127.0.0.1:3100`) -> remote Supabase PostgreSQL (~440 ms single-transaction RTT) + Firebase Auth + Sarvam TTS.

---

## 1. Instrumented Root Causes

1. **Per-Request `resolvePrincipal()` Overhead (`1,098–1,121 ms` warm, `2,051 ms` cold):**
   - `server/auth.ts` executed 9 sequential PostgreSQL round-trips (`BEGIN`, `set_config`, `users`, `set_config`, `site_memberships`, `facility_memberships`, `authorized_workspace_directory`, `set_config`, `COMMIT`) on every single API request, adding ~1.1 s to `/api/workspace`, `/api/voice/session`, `/api/voice/turn`, `/api/audio/:id`, and `/api/voice/session/reset`.
2. **Multi-Site Pool Queueing in `workspaceSnapshot()` (`5,958 ms` cold, `4,441 ms` warm p50):**
   - `server/live-workspace.ts` opened 13–16 separate `transaction()` calls across 3 sites over `DB_POOL_MAX=4`, including redundant per-site `listChecklists` calls.
3. **Sequential Persistence & TTS Blocking in `voiceTurn()` (`13,332 ms` browser):**
   - `server/voice.ts` sequentially awaited `remember()`, `appendConversation()`, and `synthesize()` (Sarvam TTS), plus paid `resolvePrincipal()` twice (`/voice/turn` + `/audio/:id`).
4. **Blocking Visible Reset in `newConversation()` (`4,970 ms` browser, `1,750 ms` server):**
   - `web/src/features/voice/useVoice.ts` held the UI in `'understanding'` until `POST /api/voice/session/reset` finished over the remote DB.

---

## 2. Optimizations Implemented (Without Weakening Auth or RLS)

1. **`server/auth.ts` & `server/enrollment.ts`:**
   - Pipelined `site_memberships` and `facility_memberships` via `Promise.all` on cache miss.
   - Added a `10s` TTL principal cache (`principalCache`, capped at 200 entries, bypassed when `process.env.VITEST` is set, and explicitly invalidated by `invalidatePrincipalCache()` in `redeemEnrollment` and `approveWorker`). Firebase revocation checking (`verifyIdToken(token, true)`) and per-transaction PostgreSQL RLS (`set_config`) still execute on every request.
2. **`server/live-workspace.ts` & `.env`:**
   - Deduplicated `domain.listChecklists(scopedList[0])` to run once per organization instead of once per site.
   - Configured `DB_POOL_MAX=8` in `.env` (within `server/db.ts` validated range `1..10`) to eliminate connection-pool queueing on multi-site `workspaceSnapshot` calls.
3. **`server/voice.ts`:**
   - Executed `remember()`, `synthesize()`, and `appendConversation()` concurrently via `Promise.all`, preserving draft cancellation rollback if `remember()` fails.
4. **`web/src/features/voice/useVoice.ts`:**
   - `newConversation()` now resets visible UI state (`reply`, `turns`, `transcript`, `text`, `setState('ready')`) immediately, while `resetPending.current` tracks the background `/api/voice/session/reset` call and `send()` awaits `resetPending.current` before sending any new turn.

---

## 3. Measured Before vs After Latencies

### API Endpoint Benchmarks (`scratch/profile_endpoints.ts`, 1 cold + 4 warm samples)

| Operation | Before Cold | Before Warm p50 / p95 | After Cold | After Warm p50 / p95 | Delta (Warm p50) |
|---|---:|---:|---:|---:|---:|
| `resolvePrincipal()` | `2,051 ms` | `1,108 ms` / `1,121 ms` | `1,833 ms` | `0 ms` / `0 ms` | **`-100%`** |
| `GET /api/workspace?allSites=true` | `5,958 ms` | `4,441 ms` / `4,625 ms` | `5,560 ms` | `2,604 ms` / `3,621 ms` | **`-41.4%`** |
| `GET /api/voice/session` | `2,420 ms` | `1,778 ms` / `3,342 ms` | `772 ms` | `756 ms` / `759 ms` | **`-57.5%`** |
| `POST /api/voice/session/reset` | `1,741 ms` | `1,750 ms` / `2,531 ms` | `758 ms` | `729 ms` / `738 ms` | **`-58.3%`** |

### Strict-CSP Production Browser Benchmarks (`tests/browser/production-csp-latency.spec.ts` on `http://127.0.0.1:4173`)

| User Action | Before | After | Target | Notes |
|---|---:|---:|---:|---|
| New Conversation visible reset | `4,970 ms` | **`37 ms`** | `< 200 ms` | Immediate UI reset + background server session (`729 ms` warm) |
| Home navigation | `65 ms` | **`57 ms`** | `< 100 ms` | Immediate SPA transition |
| Wages navigation | `453 ms` | **`487 ms`** | `< 500 ms` | Lazy-loaded screen + scoped API |
| Attendance & leave navigation | `517 ms` | **`520 ms`** | `< 500 ms` | Lazy-loaded screen + remote Supabase RTT |
| Deterministic voice query (`"Which workers are present today?"`) | `13,332 ms` | **`7,687 ms`** | `< 3s` text / `< 5s` voice | `-42.3%`; limited by remote Supabase RTT (~440 ms/tx) + synchronous Sarvam TTS + audio fetch |
| Login (`Sign in` -> Home ready) | `7,796 ms` | **`7,220 ms`** | `< 3s` | Cold multi-site `workspaceSnapshot` over remote Supabase RTT + Firebase Auth |

### Honest Remaining Physical Limitation
Sub-3s cold login and sub-5s full audio-ready voice turns are bounded by the ~440 ms remote Supabase PostgreSQL network round-trip from the local Windows host and synchronous Sarvam TTS generation. Moving the API server into the same cloud region as Supabase or decoupling TTS synthesis into a separate post-text fetch would reduce those further without architectural changes to the UI.
