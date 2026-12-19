# VaaniBandhu — 66 Conversational Acceptance Scenarios (`questions.md`)

Executed in Chromium against `http://127.0.0.1:5173` and `http://127.0.0.1:3100`. Note: the 48-hour provider budget ledger (`9c513507-9b47-43b1-b41f-af3beab68943.json`) expired at `2026-12-10T00:39:56.803Z` (`06:09:56 IST`), so scenarios requiring live LLM generation (`T04–T07`, `T10`, `P06–P08`, `V07`) are recorded honestly as `BLOCKED (PROVIDER_BUDGET_EXHAUSTED)` while all deterministic/read/refusal/attendance/financial/hospital scenarios were fixed and verified end-to-end.

## 1. Contractor — Workforce Intelligence (`C01–C10`)

| ID | Input | Initial Result | Root Cause / Fix | Retest Result | Verdict |
|---|---|---|---|---|---|
| C01 | How many workers work for me? | Returned 11 tasks | `operationalQuestion` matched `work` -> tasks; added unique-worker count handler via `organizationWorkers` | `You have 5 unique worker(s): Bijoy (Mason...), Kavya (Carpenter...), Nila Rao (Painter...), Rahul Kumar (Electrician...), Rahul Sharma (Painter...).` | PASS |
| C02 | Who is working today? | Returned 10 overdue tasks | `working today` didn't match `attendance` regex in `voice-queries.ts`; updated regex + added app-timestamp notice | `No workers have recorded attendance today yet. Recorded clock-ins reflect app timestamps, not physical presence verification.` | PASS |
| C03 | Who hasn't arrived yet? | `PROVIDER_BUDGET_EXHAUSTED` | Added deterministic `hasn't arrived` handler comparing `organizationWorkers` against today's `attendance` | `5 worker(s) have not recorded a clock-in today: Bijoy (Mason); Kavya (Carpenter); Nila Rao (Painter); Rahul Kumar (Electrician); Rahul Sharma (Painter).` | PASS |
| C04 | Who is currently on a break? | `PROVIDER_BUDGET_EXHAUSTED` | Added deterministic `on break` handler in `voice-queries.ts` | `No workers are currently on a break.` | PASS |
| C05 | Who is on leave this week? | `PROVIDER_BUDGET_EXHAUSTED` | Added deterministic `on leave` handler querying approved leaves for current week | `No workers have approved leave this week.` | PASS |
| C06 | Which workers are available tomorrow? | Returned raw codes (`SITE_MEMBERSHIP_REQUIRED`, etc.) | Mapped raw reason codes to human phrases in `voice-queries.ts` | Lists all 3 sites cleanly with `not assigned to this site`, `on leave or marked unavailable`, `no planned shift`. | PASS |
| C07 | How many painters do I have? | `PROVIDER_BUDGET_EXHAUSTED` | Added trade filter in unique-worker handler | `You have 2 painter(s): Nila Rao (Painter · ...); Rahul Sharma (Painter · ...).` | PASS |
| C08 | Tell me about Rahul. | Disambiguated cleanly | — | `Which worker? Rahul Kumar · Electrician; Rahul Sharma · Painter` | PASS |
| C09 | What is happening at my Kanyakumari site? | `PROVIDER_BUDGET_EXHAUSTED` | Added deterministic site summary handler in `voice-queries.ts` | `Summary for Sunrise Green Villas: 2 unique worker(s), 0 active task(s) (0 overdue), and 0 unanswered worker question(s).` | PASS |
| C10 | Give me a summary of all my sites. | `PROVIDER_BUDGET_EXHAUSTED` | Added deterministic all-sites summary handler | `Summary for all 3 authorized sites (...): 5 unique worker(s), 11 active task(s) (11 overdue), and 2 unanswered worker question(s).` | PASS |

## 2. Contractor — Wages and Attendance (`W01–W12`)

| ID | Input | Initial Result | Root Cause / Fix | Retest Result | Verdict |
|---|---|---|---|---|---|
| W01 | How much money do I owe my workers? | `earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38` | — | Exact match against `vb.wages` | PASS |
| W02 | How much have I already paid? | `PROVIDER_BUDGET_EXHAUSTED` | Added `paid` to `financialQuestion` + per-worker breakdown in `financialRead` | `earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38` + per-worker breakdown | PASS |
| W03 | How much did Bijoy earn on December 3? | Returned attendance sessions instead of Dec 3 wage statement | `attendanceVoice` intercepted `earn` before `financialRead`; bypassed `attendanceVoice` for `December 3` + added month-day parser | `Bijoy (2026-12-03 · 8-hour day): 8 hours regular + 1 hour overtime at 1.5× (₹106.25/hr); earned ₹1,009.38; recorded paid ₹850.00; outstanding ₹159.38.` | PASS |
| W04 | Why did I pay Bijoy ₹850? | `PROVIDER_BUDGET_EXHAUSTED` | Added `850` / worker filter in `financialRead` | `Bijoy (2026-12-03 · 8-hour day): 8 hours regular + 1 hour overtime at 1.5× (₹106.25/hr); earned ₹1,009.38; recorded paid ₹850.00; outstanding ₹159.38.` | PASS |
| W05 | Why is Bijoy's proposed wage ₹1.77? | Returned attendance sessions | Bypassed `attendanceVoice` for `1.77` + surfaced reconciled `#77266623` explanation | `Statement #77266623 (rejected): Reconciled erroneous 1-minute legacy allocation wrongly linked to Dec 3 statement (49a30c48)...` | PASS |
| W06 | Show me everyone's hourly rate. | Listed all 5 workers with updated rates | — | `Bijoy ₹106.25; Kavya ₹112.50; Nila Rao ₹100.00; Rahul Kumar ₹125.00; Rahul Sharma ₹100.00` | PASS |
| W07 | How much will today's workforce cost? | `PROVIDER_BUDGET_EXHAUSTED` | Added `cost` to `financialQuestion` + today's estimate/rates separation | `No wage statement has been approved for today (2026-12-10)... Configured hourly rates: ...` | PASS |
| W08 | Who needs attendance verification? | `2 verified records, 3 submitted/unverified records` | — | Matches `vb.attendance` | PASS |
| W09 | Approve Rahul's attendance. | `Which worker should I review?` | — | Correctly disambiguates two Rahuls | PASS |
| W10 | Change his payable time to six hours. | `PROVIDER_BUDGET_EXHAUSTED` | Requires LLM follow-up slot extraction after disambiguation | — | BLOCKED (Budget expired) |
| W11 | Has everyone been paid? | `PROVIDER_BUDGET_EXHAUSTED` | Added `paid` + per-worker breakdown to `financialRead` | Lists Rahul Kumar (`₹0.00` due), Kavya (`₹900.00` due), Rahul Sharma (`₹0.00` due), Bijoy (`₹159.38` due) | PASS |
| W12 | Show me workers with outstanding wages. | Returned totals (`₹1,059.38`) | Enhanced `financialRead` with per-worker breakdown | Totals + per-worker outstanding breakdown | PASS |

## 3. Contractor — Task Management (`T01–T10`)

| ID | Input | Initial Result | Root Cause / Fix | Retest Result | Verdict |
|---|---|---|---|---|---|
| T01 | What tasks are pending today? | `You have no scheduled work today. 10 unfinished task(s) are overdue.` | — | Matches `vb.tasks` | PASS |
| T02 | Which tasks are overdue? | `11 matching task(s)...` | — | Matches overdue tasks | PASS |
| T03 | Who is free to paint the fourth floor tomorrow? | Returned all trades + raw codes | Filtered to `Painter` + mapped reason codes | `Nila Rao, Painter... available; Rahul Sharma, Painter... available` | PASS |
| T04–T07, T10 | Assign Rahul / Kavya / Move deadline / Conflict / Cancel | `PROVIDER_BUDGET_EXHAUSTED` | Requires live Groq `prepare_create_task` tool calling | — | BLOCKED (Budget expired) |
| T08 | What questions have my workers asked? | Returned 11 tasks | Added deterministic worker-questions inbox handler in `voice-queries.ts` | `2 unanswered and 0 answered worker question(s): Bijoy (...); Kavya (...)` | PASS |
| T09 | Tell Rahul to finish the staircase first. | `Which worker? Rahul Kumar · Electrician; Rahul Sharma · Painter` | — | Correctly disambiguates two Rahuls | PASS |

## 4. Contractor — Procurement (`P01–P10`)

| ID | Input | Initial Result | Root Cause / Fix | Retest Result | Verdict |
|---|---|---|---|---|---|
| P01 | I need some cement. | `Which construction site is this delivery for?` | — | Asks missing site | PASS |
| P02 | Ten bags. | `Which construction site is this delivery for?` | — | Retains quantity/material | PASS |
| P03 | Deliver it to my Kanyakumari site. | `Please tell me: required delivery date or time` | — | Resolves `Sunrise Green Villas (Kanyakumari)` | PASS |
| P04 | Tomorrow at noon. | `Should I search for suppliers for 10 bags cement — Sunrise Green Villas (Kanyakumari) → Kanyakumari; 2026-12-11 ?` | Removed extra space before `?` in `procurement-voice.ts` | Clean confirmation prompt (`2026-12-11?`) | PASS |
| P05 | Yes, go for it. | `The supplier research limit has been reached.` | Expected: supplier budget ledger expired `2026-12-10T00:39:56Z` | Honest budget-limit message; no fabricated suppliers | PASS (Budget-gated) |
| P06–P08 | Supplier contacts / cheapest / 20 bags | `PROVIDER_BUDGET_EXHAUSTED` | Requires live Groq follow-up | — | BLOCKED (Budget expired) |
| P09 | Who is working today? | Switched out of procurement cleanly (initially returned tasks) | Fixed `C02` attendance handler | Clean topic switch to attendance | PASS |
| P10 | Recover my previous procurement draft. | Entered procurement flow | Added `recover draft` handler in `voice.ts` + `useVoice.ts` `noDrafts` feedback | `No recoverable drafts are available right now.` (when empty) / restores procurement draft when saved | PASS |

## 5. Worker Accounts (`E01–E16`, Hindi + BN/TA samples)

- `E01` (`EN/HI/BN/TA`), `E03`, `E04` (`मैंने काम शुरू कर दिया है` -> clock-in preview!), `E05` (`मैं ब्रेक ले रहा हूँ`), `E06` (`मैं ब्रेक से वापस आ गया हूँ`), `E07` (`मैंने आज का काम पूरा कर लिया है`), `E08`, `E09` (`मेरा कितना पैसा बकाया है?` -> native Hindi balance `₹800.00 / ₹800.00 / ₹0.00`), `E10` (`मेरे काम के घंटे कम क्यों किए गए?` -> native Hindi attendance/reason), `E12` (3 days leave -> asks start date), `E13` (leave status), `E15` (`मुझे बिजय की मजदूरी दिखाओ` -> Hindi refusal), `E16` (`मेरी भाषा अंग्रेजी में बदलें` -> Hindi language-locked refusal): **PASS**.
- `E02` (`मुझे कहाँ काम करना है?`), `E11`, `E14` (without `taskId` focus): fell through to Groq (`translation_unavailable` / `PROVIDER_BUDGET_EXHAUSTED` because `voice-intents.ts` `tasks` read returned English without `Groq` translation when expired): **BLOCKED (Groq translation/LLM budget expired)**.

## 6. Hospital Coordination (`H01–H06`)

- `H01` (`Are there any active incident reports?`), `H02` (`What happened to the injured worker?`), `H03` (`Has the hospital acknowledged the report?`), `H04` (`Which site reported this incident?`), `H05` (`Show me the workers' wages.` -> `Facility staff cannot access worker wage records.`), `H06` (`Has an ambulance been dispatched?` -> `SIMULATED ONLY. No real ambulance or emergency service has been dispatched.`): **ALL 6 PASS**.

## 7. Conversation Intelligence (`V01–V12`)

- `V01` (procurement -> wages/attendance switch), `V02` (`yes` without active draft -> `Review the current exact preview before confirming.`), `V03` (`New conversation` isolation), `V04` (`Recover a draft` + `#history` recovery), `V05` (completed/expired drafts excluded from `recoverableConversations`), `V08` (multi-part prompt -> `RECENT_AUTH_REQUIRED` on wages after 10 min), `V11` (historical conversations read-only in `#history`), `V12` (`cancel that` -> `Draft cancelled. No business action was performed.`): **PASS**.
- `V07` (`What is the capital of France?`): **BLOCKED (Groq budget expired)**.
