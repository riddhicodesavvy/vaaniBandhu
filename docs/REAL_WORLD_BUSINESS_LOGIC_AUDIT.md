# VaaniBandhu — Real-World Business Logic, Financial Integrity & Human Experience Audit

Date: 8 December 2026
Branch: `codex/voice-first-workflow`

## 1. Financial Invariants Enforced

1. **No Sub-Minute `pending` `₹0.00` Wage Allocations:**
   - [attendance-wages.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts#L109-L118): When `clock_out_attendance` records `ds.workingMinutes === 0` (e.g., an accidental clock-in/out under 1 minute), `calc` is nulled so the allocation is marked `needs_review` with `earned_paise = NULL` and explicit reason `'Sub-minute session (under 1 minute); requires supervisor review.'`.
   - In `verify_attendance` ([attendance-wages.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts#L96)), `revised > 0` is required before creating an `approved` `vb.wages` payable entry, preventing `₹0.00` wage rows.
2. **Strict Payment Isolation (`listAllocations` & `attendanceData`):**
   - [leave-wages.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/leave-wages.ts#L14) and [attendance-wages.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts#L136): Only inherit `pay.paid_recorded_paise` from `vb.wages` when `a.state = 'approved' AND pay.id IS NOT NULL AND pay.attendance_id IS NOT DISTINCT FROM a.attendance_id`. Unapproved (`pending`, `needs_review`, `rejected`) or attendance-scoped allocations never inherit payments from historical period statements.
3. **Wage Management UI Clarity:**
   - [AllocationPanel.tsx](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/AllocationPanel.tsx#L17) and [WagesScreen.tsx](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/WagesScreen.tsx#L24): Compact `Statement #XXXXXXXX` IDs, localized `Overpayment` label for negative balances, reconciliation reasons displayed inline, and disabled-button hints.

## 2. Recording-Based Usability & Business Logic Corrections (Areas A–F)

### A. Attendance & Workforce Clarity
- **Root Cause:** `AttendancePanel.tsx` rendered `r.proposed_paise == null ? l.pending` (`"Pending configuration or review"`) even when a wage agreement existed, rendered raw integer `r.pending_verification` (`"Verification: 0"`), and showed `"Recorded time: 0 minutes"` when a worker had not clocked in. Additionally, `attendanceData` in [attendance-wages.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts#L141) compared `String(a.effective_date) <= attendanceDay(p)`, which fails when `pg` returns a JS `Date` (`"Tue Dec ..."` > `"2026-12-08"`).
- **Business Impact:** Contractors saw contradictory "Pending configuration" warnings for workers with valid saved rates and couldn't tell who was working, on break, on leave, or awaiting verification.
- **Systemic Correction:**
  - [attendance-wages.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts#L125-L143): Added `isoDay()` helper, queried active approved leaves, and computed `status_kind` (`not_clocked_in`, `working`, `on_break`, `completed`, `awaiting_verification`, `no_agreement`, `on_leave`, `incomplete_evidence`), `has_attendance`, `clock_in_at`, `clock_out_at`, `break_minutes`, and `payable_minutes`.
  - [attendance-copy.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/services/attendance-copy.ts) & [AttendancePanel.tsx](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/AttendancePanel.tsx): Display localized human-readable statuses (`Not clocked in yet`, `No configured wage agreement`, `On approved leave`, etc.) and clean effective dates without raw `v1`/`v2` suffixes.

### B. Financial Consistency (Effective-Dated Trade Rates)
- **Root Cause:** Seed fixtures gave every worker an identical `v1` `₹100/hr` agreement (`2026-12-01`) regardless of trade, while historical Dec 3 `vb.wages` statements recorded trade-differentiated rates (`Rahul Kumar` Electrician `₹125.00/hr`, `Kavya` Mason `₹112.50/hr`, `Bijoy` Carpenter `₹106.25/hr`).
- **Systemic Correction:** Preserved `v1` historical agreements and recorded effective-dated `v2` agreements via `set_worker_wage_agreement` matching each worker's trade rate (`₹125.00`, `₹112.50`, `₹106.25`).

### C. Questions & Worker Communication
- **Root Cause:** Contractor Questions inbox (`listClarifications` in [domain.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/domain.ts#L305)) queried only `vb.clarification_requests` (`0` rows), omitting worker-initiated `vb.task_messages` (`2` rows) and `vb.wage_disputes` (`2` rows), while [WorkspaceScreens.tsx](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/WorkspaceScreens.tsx#L41) showed generic `"Nothing here yet"` and an ambiguous `"New question"` button.
- **Systemic Correction:** Unified `listClarifications` across `clarification_requests`, worker `task_messages` (with `OriginalRecording` linkage), and `wage_disputes`; updated `RecordForms.tsx` to route replies to the matching workflow (`reply_clarification`, `send_task_message`, `reply_wage_dispute`); renamed contractor button to `"Ask worker for clarification"`; and added localized empty state `"No unanswered worker questions for this site."` in [task-view-copy.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/task-view-copy.ts).

### D. Professional Account Presentation
- **Root Cause:** `vb.organizations.name` held `"Sunrise Constructions · Fictional demonstration"`, truncating to `"Sunrise Constructions · Fictio..."` in the workspace selector, and `AccountScreen.tsx` contained redundant `Operations`/`Workforce` navigation buttons.
- **Systemic Correction:** Updated organization display name in DB (and [verify-permanent-demo.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/scripts/verify-permanent-demo.ts#L29)) to `"Sunrise Constructions"` while retaining sample-data provenance in the profile notice; removed redundant shortcuts from [AccountScreen.tsx](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/account/AccountScreen.tsx).

### E. Task Presentation
- **Root Cause:** Task Detail repeated schedule dates in both `WorkspaceScreens.tsx` and `TaskActivity.tsx`, omitted assigned worker/deadline at top summary, showed raw `Revision N`, and `server/voice.ts` repeated identical titles/instructions and verbose boilerplate.
- **Systemic Correction:** [WorkspaceScreens.tsx](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/WorkspaceScreens.tsx#L37), [TaskActivity.tsx](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/TaskActivity.tsx#L19), and [voice.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/voice.ts#L114) now show concise task summaries with assigned worker, site, work area, start, deadline, status, and non-duplicated instructions.

### F. Telegram Link & Delivery Status Clarity
- **Root Cause:** `AccountScreen.tsx` collapsed `awaiting_link` and outbox states into `"Telegram not linked"` / `"Telegram linked"`.
- **Systemic Correction:** [telegram-linking.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/telegram-linking.ts#L22) now exposes `latestDeliveryState` from `vb.outbox`, and [AccountScreen.tsx](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/account/AccountScreen.tsx) explicitly distinguishes Not linked, Linking requested, Linked, Delivery unavailable, Message queued, and Message delivered without enabling unrestricted outbound messaging.

## 3. Verification & Evidence

- **TypeScript & Production Build:** `npm run typecheck` and `npm run build` passed (`0` errors).
- **Secret Scan:** `npm run security:scan` scanned `557` tracked/unignored files (`0` findings).
- **Vitest (`14` suites, `--no-file-parallelism`, `VB_AUDIT_ISOLATED=true`):** **`14 passed (14)`, `90 passed (90)`, `0 failed, 0 skipped`**, including [financial-integrity.vitest.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/tests/financial-integrity.vitest.ts) (`4/4`) and [usability-corrections.vitest.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/tests/usability-corrections.vitest.ts) (`3/3`).
- **Playwright Browser Verification:**
  - [security-access-control.spec.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/tests/browser/security-access-control.spec.ts): `1 passed`.
  - Live browser inspection across `#account`, `#workforce`, `#questions`, `#wages`, and `#tasks` (`11/11` assertions passed) with screenshots saved under `artifacts/business-audit/`.
- **Reconciliation Details:** See [WAGE_FINANCIAL_RECONCILIATION.md](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/docs/WAGE_FINANCIAL_RECONCILIATION.md).
