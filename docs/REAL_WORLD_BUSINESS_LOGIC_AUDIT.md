# VaaniBandhu — Real-World Business Logic, Financial Integrity & Human Experience Audit

Date: 8 December 2026
Branch: `codex/voice-first-workflow`

## 1. Financial Invariants Enforced

1. **No Sub-Minute `pending` `₹0.00` Wage Allocations:**
   - [attendance-wages.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts#L109-L118): When `clock_out_attendance` records `ds.workingMinutes === 0` (e.g., an accidental clock-in/out under 1 minute), `calc` is nulled so the allocation is marked `needs_review` with `earned_paise = NULL` and explicit reason `'Sub-minute session (under 1 minute); requires supervisor review.'`.
   - In `verify_attendance` ([attendance-wages.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts#L96)), `revised > 0` is required before creating an `approved` `vb.wages` payable entry, preventing `₹0.00` wage rows.
2. **Strict Payment Isolation (`listAllocations`):**
   - [leave-wages.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/leave-wages.ts#L14): `listAllocations` only inherits `pay.paid_recorded_paise` from `vb.wages` when `a.state = 'approved' AND pay.id IS NOT NULL AND pay.attendance_id IS NOT DISTINCT FROM a.attendance_id`. Unapproved (`pending`, `needs_review`, `rejected`) or attendance-scoped allocations never inherit payments from historical period statements.
3. **Wage Management UI Clarity:**
   - [AllocationPanel.tsx](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/AllocationPanel.tsx#L17):
     - Displays compact `Statement #XXXXXXXX` identifiers (full UUID in `title` attribute) instead of raw UUID strings.
     - Formats `evidence.attendance[].verification` cleanly (`Pending review` / `Verified`) and surfaces `adjustment_reason` / `evidence.reason` directly on the card.
     - Labels negative balances (`earned < paid`) explicitly as `Overpayment` (localized across EN/HI/BN/TA in [approval-copy.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/approval-copy.ts)) with positive magnitude rather than raw negative `-₹...` balances.
     - Shows an inline disabled-button explanation (`Enter a reason above to enable action buttons.`) on cards whose `Approve` / `Reject` / `Refresh wage evidence` buttons require a reason.
   - [WagesScreen.tsx](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/workspace/WagesScreen.tsx#L24): Applies the same `Overpayment` label if any statement or summary has `paid > earned`.

## 2. Verification & Regression Results

- **TypeScript & Production Build:** `npm run typecheck` and `npm run build` passed (`0` errors).
- **Secret Scan:** `npm run security:scan` scanned `556` files with `0` findings.
- **Vitest (`13` suites, `--no-file-parallelism`, `VB_AUDIT_ISOLATED=true`):** **`13 passed (13)`, `87 passed (87)`, `0 failed, 0 skipped`**, including new [financial-integrity.vitest.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/tests/financial-integrity.vitest.ts) (`4/4` tests covering 8h, 5h40m `₹566.67`, 1m `₹1.67`, overtime `₹1,009.38`, sub-minute clock-out, payment-bleed prevention, concurrent verification lock, break subtraction, cross-site overlap, and rejection).
- **Playwright Browser Verification:**
  - [security-access-control.spec.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/tests/browser/security-access-control.spec.ts): `1 passed (19.3s)`.
  - Live Wage Management inspection (`contractor` and `Bijoy` accounts on `http://127.0.0.1:5173/#wages`): Verified `-₹848.23` is gone, reconciled statements `#5DD73597` and `#77266623` show clear `Rejected` status and reasons, disabled-action hint is visible, and Bijoy's Dec 3 historical statement (`₹1,009.38` earned, `₹850.00` paid, `₹159.38` balance) is intact across both English and Bengali views.
- **Reconciliation Details:** See [WAGE_FINANCIAL_RECONCILIATION.md](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/docs/WAGE_FINANCIAL_RECONCILIATION.md).
