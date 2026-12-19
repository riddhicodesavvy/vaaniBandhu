# VaaniBandhu — Wage Financial Reconciliation Report

Date: 8 December 2026
Baseline Checkpoint: `53201bf` (`codex/voice-first-workflow`)

## 1. Confirmed Financial Inconsistencies & Root Causes

### Defect A — Bijoy `₹1.77` vs `₹850.00` (`-₹848.23`, `vb.wage_allocations.id = 77266623-bd05-4906-bbb0-e3fdaa8aa028`)
- **Symptom:** The contractor Wage Management page showed a `pending` allocation for Bijoy at Sunrise Courtyard Residential Project with Proposed earnings `₹1.77`, Recorded paid `₹850.00`, and Outstanding `-₹848.23`, contradicting his Dec 3 historical wage statement (`vb.wages.id = 49a30c48-30aa-4dbe-a62c-51c5f3749741`: `₹1,009.38` earned, `₹850.00` paid, `₹159.38` balance).
- **Root Cause:**
  1. Legacy `vb.wage_allocations` row `77266623-bd05-4906-bbb0-e3fdaa8aa028` was created from an orphaned 1-minute `self_reported` Dec 6 fixture (`1 min × ₹106.25/hr = 177 paise = ₹1.77`) while linking `wage_id = 49a30c48-30aa-4dbe-a62c-51c5f3749741` and storing `paid_recorded_paise = 85000` (`₹850.00`) from the Dec 3 period statement.
  2. `listAllocations()` in [leave-wages.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/leave-wages.ts#L14) unconditionally executed `COALESCE(pay.paid_recorded_paise, a.paid_recorded_paise)` via `LEFT JOIN vb.wages pay ON pay.id = a.wage_id`, allowing a historical period statement's `paid_recorded_paise` to bleed onto an unrelated `pending` allocation.

### Defect B — Bijoy Dec 6 `₹0.00` Pending Allocation (`vb.wage_allocations.id = 5dd73597-9206-4f79-83bf-74874e68161a`)
- **Symptom:** A `pending` allocation for `2026-12-06` showed `₹0.00` proposed earnings.
- **Root Cause:** Linked attendance session `vb.attendance.id = 6d0a93ad-d162-44d7-9f4d-a165ad3de42b` lasted 22 seconds (`clock_in_at: 2026-12-06T14:49:51.810Z`, `clock_out_at: 2026-12-06T14:50:14.330Z`, `reported_minutes: 0`). `clock_out_attendance` in [attendance-wages.ts](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts#L109-L116) treated `calc = { earnedPaise: 0 }` as a valid `pending` allocation whenever an agreement existed.

## 2. Database Reconciliation (Audited & Non-Destructive)

Executed under an active Sunrise contractor principal transaction (`vb.guard_wage_approval()` enforced):

1. **`vb.wage_allocations` `77266623-bd05-4906-bbb0-e3fdaa8aa028`**:
   - Updated `state` from `pending` to `rejected`, `paid_recorded_paise = 0`, `wage_id = NULL`, `wage_version = NULL`.
   - Recorded `adjustment_reason`: `"Reconciled erroneous 1-minute legacy allocation wrongly linked to Dec 3 statement (49a30c48). Dec 3 historical statement (₹1,009.38 earned, ₹850.00 paid, ₹159.38 balance) remains intact."`
   - Preserved `previousPaidRecordedPaise: 85000` and `previousWageId: 49a30c48-30aa-4dbe-a62c-51c5f3749741` in `evidence` and appended an audit snapshot to `vb.wage_allocation_events`.
2. **`vb.wage_allocations` `5dd73597-9206-4f79-83bf-74874e68161a` & `vb.attendance` `6d0a93ad-d162-44d7-9f4d-a165ad3de42b`**:
   - Updated allocation `state` to `rejected`, `earned_paise = NULL`, `adjustment_reason`: `"Reconciled accidental 22-second (0 working minutes) attendance session; zero payable wages."`
   - Updated linked attendance `session_state` to `rejected` with matching `review_reason` and appended an audit snapshot to `vb.wage_allocation_events`.
3. **Preserved Historical Statements (`vb.wages`)**:
   - All 8 historical `vb.wages` statements across Sunrise Constructions—including Bijoy's Dec 3 statement (`49a30c48-30aa-4dbe-a62c-51c5f3749741`: `₹1,009.38` earned, `₹850.00` paid, `₹159.38` balance)—remain completely intact.
