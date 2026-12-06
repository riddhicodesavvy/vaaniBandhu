# VaaniBandhu — Final Functional Audit Report

Date: 2026-12-06  
Branch: `codex/voice-first-workflow`  
Baseline checkpoint: `c09ac9f` / `a41a297` / `defa9d3`  

## 1. Runtime & Provider Budget Findings

- **Frontend / Backend**: Vite (`http://127.0.0.1:5173`, HTTP `200`) proxies `/api` to Node API (`http://127.0.0.1:3100`, `/api/health` HTTP `200`, `simulationOnly: true`).
- **Speech Recognition Failure Root Cause**:
  - `artifacts/app/api.log` recorded `HTTP 401` (`invalid_api_key`, `STT_AUTH_ERROR`) from Groq `/openai/v1/audio/transcriptions`.
  - The running backend process (started `19:23:03`) held the prior `GROQ_API_KEY` in memory after `.env` was updated. A non-generating check against `GET https://api.groq.com/openai/v1/models` with `.env` returned `HTTP 200`. Restarted the backend process on port `3100` so the active key is loaded.
  - Updated [media.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/media.ts) so `STT_AUTH_ERROR`, `STT_RATE_LIMITED`, `STT_TIMEOUT`, and `STT_UNAVAILABLE` return distinct actionable error messages instead of collapsing into `"Speech recognition failed. Try again or type."`.
- **Provider Budget Ledger** (`04ff608e-8c00-4ec4-827c-87945f1a70aa.json`, expires `2026-12-07T13:12:45.122Z`, not reset):
  - `groq_chat`: `3/80` used (`77` calls / `92,400` output units remaining)
  - `groq_transcription`: `23/64` used (`41` calls / `1,814.26s` remaining)
  - `sarvam`: `44/200` used (`156` calls / `69,884` chars remaining)

## 2. Confirmed Defects, Root Causes & Systemic Solutions

1. **Attendance Query Returning Tasks (`"Which workers are present today?"`)**:
   - **Root Cause**: `operationalQuestion()` and `operationalRead()` in [voice-queries.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice-queries.ts) only matched literal `attendance`, causing `"Which workers are present today?"` to fall through to `taskReadAnswer`.
   - **Solution**: Routed attendance/presence/clocked-in/on-break/working-now queries across English, Hindi, Bengali, and Tamil directly to today's scoped attendance records (`working`, `on_break`, `submitted_for_verification`, `verified`, `needs_correction`/`rejected`), returning a concise human summary with worker names and session states.
2. **Missing Hourly Wage Agreements (`"Saved rate: Pending configuration or review."`)**:
   - **Root Cause**: `vb.worker_wage_agreements` had `0` rows.
   - **Solution**: Applied migration [20261206150000_standard_hourly_wage_agreements.sql](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/supabase/migrations/20261206150000_standard_hourly_wage_agreements.sql) configuring `₹100/hour` (`10000` paise, `effective_date = 2026-12-01`) for all active workers lacking an agreement (`16` agreements active), and updated [enrollment.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/enrollment.ts) to attach the default agreement on worker approval without overwriting historical wages. Integer arithmetic verified: `8h` = `80000` paise (`₹800.00`); `8h - 2h20m = 5h40m` (`340 min`) = `56667` paise (`₹566.67`).
3. **Attendance Approve / Adjust / Reject Failures & Confirmation Text**:
   - **Root Cause**: `AttendancePanel.tsx` omitted `row.site_id` when calling `w.stage('verify_attendance', ...)` under `All authorized sites`; `attendance-wages.ts` rejected valid `"unrecorded"`/`"left early"`/`"off site"` reasons or legacy un-snapshotted rows; and `voice-confirmation.ts` formatted `"Attendance for ... is self_reported"` on `verify_attendance`.
   - **Solution**: Passed `row.site_id` from [AttendancePanel.tsx](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/AttendancePanel.tsx), disabled `Confirm` in [VoiceWorkspace.tsx](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/voice/VoiceWorkspace.tsx) while `/voice/bind` is in flight, returned committed `wageAllocation` and worker `display_name` from [attendance-wages.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts), and updated [voice-confirmation.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice-confirmation.ts) to state verified/adjusted duration and payable ₹ amount (while preserving `UNSUPPORTED_ADJUSTMENT` for vague reasons like `"no work"`).
4. **Contractor `Apply for leave` Control**:
   - **Root Cause**: [LeavePanel.tsx](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/LeavePanel.tsx) rendered `<button className="primary" onClick={speak}><Mic/>{c.apply}</button>` unconditionally for both workers and contractors.
   - **Solution**: Gated the button to `p.role === 'worker'` alongside the existing backend `WORKER_REQUIRED` guard in [leave-wages.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/leave-wages.ts).
5. **Worker Questions Investigation**:
   - **Root Cause**: `vb.clarification_requests` returned `9` records via `listClarifications(c)`, whereas task-scoped voice questions (`mode: 'message'`) are persisted separately in `vb.task_messages` (`TaskActivity`).
6. **Procurement Context Leakage**:
   - **Root Cause**: Switching from `#home` to `#procurement` kept `VoiceWorkspace` mounted with the previous attendance turns, reply, and result cards.
   - **Solution**: Added `clearContext()` in [useVoice.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/voice/useVoice.ts) invoked on procurement transitions in [App.tsx](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/App.tsx), and guarded unrelated pending drafts on the procurement screen in [VoiceWorkspace.tsx](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/voice/VoiceWorkspace.tsx).
7. **Header Language Lock & Fictional Terminology Cleanup**:
   - **Root Cause**: [App.tsx](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/App.tsx) rendered `English · Locked` in `.header-controls`, and [voice.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice.ts) / [channel-content.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/channel-content.ts) prefixed ordinary wage/task text with `"Fictional"`.
   - **Solution**: Removed `.locked-language` from the header while retaining backend locale enforcement, and cleaned ordinary copy while preserving `SIMULATED ONLY` notices on hospital handovers and safety training.

## 3. Remaining Genuine Limitations

- Live human microphone speech recognition in browser (post backend restart with the new `GROQ_API_KEY`) was not tested with a real microphone in this automated session; `GET /v1/models` verified the new key returns HTTP `200`, and `41/64` STT calls remain in the active ledger (`04ff608e-8c00-4ec4-827c-87945f1a70aa.json`) for operator testing.
- Detailed performance numbers are recorded in [PERFORMANCE_AUDIT.md](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/docs/PERFORMANCE_AUDIT.md).

