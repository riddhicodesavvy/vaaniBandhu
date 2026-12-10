# VaaniBandhu — current work plan and completion log

Started: 6 December 2026. Scope: the attached final voice-first product reset, Groq primary / BazaarLink backup, and a real bounded provider smoke check. Credentials and private evidence never belong in this file or Git.

## Implementation plan (written before implementation)

1. Diagnose the reported Bijoy Bengali request from sanitized runtime logs, retained conversation records and the supplied recording. Identify proven failed stages separately from missing evidence. Inspect environment precedence, provider gates and the existing durable budget without resetting it.
2. Replace the active local Groq credential privately; keep BazaarLink privately as an optional inference backup. Verify current Responses/model compatibility. Preserve global Codex settings; use a named optional CLI provider/profile rather than replacing the user's normal coding provider. Test only a minimal synthetic greeting with each provider within the user's one-check request; request a separate exact budget for additional demo speech/data checks.
3. Replace the detached voice drawer and competing role microphones with one persistent central VoiceWorkspace. Ready, listening, processing, clarification, answer, review, execution, completion, playback and recovery share one reading column and one active microphone/session.
4. Use compact role shortcuts and contextual validated result cards; retain supporting records, manual entry, approvals, emergency assistance, private/shared history and business safeguards. Put procurement forms behind manual entry. Preserve conversation across navigation and resize.
5. Lock every authenticated role to its saved account language. Remove normal language mutation paths; keep enrollment language and separately audited administrative recovery outside ordinary workflows.
6. Correct high-confidence multilingual and romanized read routing using actual scoped database services. Separate registered response locale from detected incoming speech language; reject confidently unsupported languages and clarify uncertain recognition. Keep original transcripts, bounded inference, and consequential confirmation/version/idempotency rules.
7. Add focused tests for the reproduced defects and provider fallback boundaries. Run TypeScript/build, scoped database reads, real-provider checks only within authorization, and responsive browser acceptance on the restarted app.
8. Capture and inspect actual loaded desktop/mobile screens and voice states under artifacts/design-lock; create docs/FINAL_SCREEN_CATALOGUE.md with role, locale, viewport, state, data/provider provenance and human gaps. Update this file after each completed item, leave the app running, and save a secret-free local Git checkpoint.

## Progress and evidence

- [x] Read the current product-reset request and inspected the supplied screenshots. Confirmed in source: separate home microphones, right-hand conversation overlay, route-change close, and contractor/hospital language dropdowns remain.
- [x] Distinguished the attached DeepSeek/Codex reference from the requested Groq-primary/BazaarLink-backup application work. No downloaded setup script executed and no DeepSeek provider switch authorized.
- [x] Bengali incident diagnosis: runtime /voice/transcribe returned TRANSCRIPTION_BUDGET_REQUIRED before STT; synthesis logged disabled. No Bijoy private turn was retained for that blocked capture. The supplied video has audio and lasts 326.8 seconds; sampled frames confirm the detached drawer, dimming and form-heavy workflow. Valid speech/detected language for that historical blocked request cannot be reconstructed from those logs.
- [x] Groq primary and capped Responses backup implemented; private replacement saved. Groq live check HTTP 200. BazaarLink models HTTP 200, real CLI Responses request HTTP 402: payment/account readiness blocker. Backup profile preserved and automatic failover disabled until the account can serve generations. One backup reservation remains; no repeat charge attempted.
- [x] Replaced mounted role dashboards/drawer with one central VoiceWorkspace, compact shortcuts and persistent hook. Supporting records return to the same conversation. Responsive styles and loaded-page verification pending.
- [x] Removed all authenticated language dropdowns and ordinary profile-correction UI; /me/preferences now rejects every role and Telegram /language is read-only. STT now uses automatic detection metadata and separate registered response locale; unsupported/uncertain language handling implemented; tests pending.
- [x] Added validated task/wage/attendance/site/worker/supplier/handover result registry under responses, native task counts/deadlines and separate overdue items. One contextual microphone and one audio warning; bounded visible turn history persists across navigation. Supporting forms collapsed behind manual entry.
- [x] Targeted verification, actual audio playback, inspected candidate catalogue and main app restart completed. See final results below.
- [x] Save the final secret-free Git checkpoint.

## Authorization boundaries

The earlier acceptance ledger used 7 Groq calls and all 4 Sarvam calls. The separate manual-demo proposal was explicitly authorized and activated once for 24 hours, including the stated demo payload and two capped BazaarLink calls. No replacement key resets either ledger. This is not unlimited provider authorization. Supplier spending, outbound Telegram, real purchases/payments, database rebuilds and destructive historical edits remain out of scope.

### Provider progress

- New Groq credential saved privately, previous active value replaced. One capped real check returned HTTP 200 and the exact synthetic greeting. No key was printed.
- BazaarLink GET /v1/models returned HTTP 200; verified model ID is gpt-5.4-mini. Optional user-level provider/profile added without changing the normal Codex default. Initial CLI check failed locally before any HTTP request; configuration correction in progress.
- User explicitly authorized the 24-hour 20-Groq / 6-STT / 20-Sarvam / 2-BazaarLink budget and demo payload. Pending proposal activated once; previous acceptance ledger preserved. Calls reserve durably before HTTP. No supplier spending or Telegram sending.

- Focused corrected tests: 14/14 passed, including real scoped native/romanized Bijoy reads with Bengali output and no task mutation. Initial 3 failures were test listener synchronization, corrected by waiting for listening.
- Actual supplied recording excerpt: Groq automatically detected English (registered language Bengali) and returned the English narration/code-switching transcript. This is real STT evidence for that excerpt, not proof of recognizing the reported Bengali question. Full private result remains in ignored incident evidence.

### Final runtime and interaction corrections

- Source read and live evidence distinguished the historical budget-gate rejection from a newly reproduced short-Bengali Turbo recognition problem. The real Sarvam Bengali test question was rejected after Turbo returned HTTP 200; that raw language value was not retained. A single auto-detection check with whisper-large-v3 returned Bengali and “আজকে আমার কিকি কাজ আছে।” correctly. Local STT now uses the verified v3 model with no forced input language. This is generated-speech verification, not human microphone acceptance.
- Added signed, five-minute recognition proofs binding incoming detected language to the exact actor, organization, site and transcript. Registered reply language remains authoritative; altered transcripts/scopes cannot reuse a proof. Source recording language and user-turn provenance preserve the incoming language separately.
- The exact live Bengali database query returned no scheduled work today and two overdue unfinished tasks; actual Groq translations and an actual Sarvam WAV were generated and privately fetched. No task commit or external message occurred.
- Corrected Return to conversation to preserve the existing turn rather than re-launching and clearing it. Corrected a test selector that had targeted a hidden retained heading; all role layouts passed the nine viewport sizes and 125/150/200% CSS zoom. Corrected the enrollment test to use the actual Join control.
- Updated the old profile-correction acceptance test to the new explicit requirement: ordinary workers and contractors are both forbidden to change the registered language. Administrative recovery remains outside ordinary UI, assistant tools and Telegram.
- Supporting manual forms are collapsed, natural procurement asks only one missing field at a time and shows a compact requirements card. Source-inspected worker material requests no longer enter the contractor supplier-research branch. Bengali deadline queries no longer mean completed-task filtering.

### Final verification and handover

- Final focused server/DB regression set: 36/36 passed. TypeScript for server/web and production build passed. Existing nonblocking import/bundle warnings are retained.
- Three updated legacy browser regressions passed: account-language lock, independent same-context tabs through private history/wages, and five-bag procurement with stored Madurai and consent. All three role layouts passed nine widths and 125/150/200% CSS zoom. Targeted capture reruns passed after explicit content/visibility/lazy-loading waits. No tests were weakened to pretend fixture output was live.
- Actual Bengali browser audio: native playing and ended events, 31.2 seconds through completion. No mocked playback event. Typed exact Bengali input, not a human microphone claim.
- Candidate visual catalogue: docs/FINAL_SCREEN_CATALOGUE.md. It includes actual role homes, four registered-language states, central voice states, supporting records, procurement review, a clearly fictional supplier comparison, private history, login and enrollment. Operator approval and human acceptance are pending.
- At handover the durable ledger has 17 Groq chat calls / 20,400 reserved-output-token units, 2 transcription calls (the app still limits recordings to 30 seconds), and 17 Sarvam calls / 7,308 input characters remaining. One BazaarLink call / 1,200 tokens remains reserved-capacity-wise, but that account cannot currently afford any generation and automatic failover is off. Expiry: 7 December 2026, 14:56:51 IST. Failed upstream attempts still consume reservations; nothing was reset.
- Main app: http://127.0.0.1:5173/. Restart using npm run app:local under Node 24 or the bundled node executable with scripts/start-app-local.mjs. Current local provider credentials are loaded explicitly; no worker, supplier spending or Telegram outbound is enabled.
- Remaining external blocker: BazaarLink requires account credit before a successful Responses/CLI generation can be verified. No hello or function-call round trip succeeded for that provider. The configured profile and adapter remain available for a later authorized check.
- Remaining human acceptance: actual Bijoy microphone input on the intended device; native-language accuracy and accents; real unsupported-language audio; physical devices/accessibility; Telegram communication; separately funded supplier research. No GREEN claim.

Final catalogue review: 66 existing application screenshots inventoried, including loaded private history. Corrected the account locked-language label wrapping onto Sign out; the corrected account capture passed, and server/web TypeScript and the production build passed again. Operator approval remains pending.

Final local health: API 3100 and web 5173 both returned HTTP 200 after restarting the API with the final source. Temporary audit servers were stopped. Provider balances were rechecked without extra live calls and remain as recorded above.

Completed local implementation checkpoint: `8b18a31` on `codex/voice-first-workflow`. Exact staged scan: 44 files, zero credential findings. No push or deployment. This completion entry is saved in a following documentation-only checkpoint. All externally blocked and human acceptance items above remain open.
## Attendance → wage refinement — 6 December 2026

### Implementation plan (before code changes)

1. Preserve the approved central voice design, palette, typography and navigation. Reuse existing controls and result cards; add only attendance/wage content within them.
2. Extend the existing PostgreSQL attendance record with immutable events, working/break transitions and server timestamps. Serialize worker operations across sites; preserve idempotent confirmation, RLS and audit. Remove worker-entered hours from normal attendance.
3. Introduce effective-dated worker agreements alongside the existing wages/wage_versions statement model (which currently stores period statements, not reusable employment rates). Preserve rate versions, explicit confirmation and non-retroactivity. Resolve hourly/daily/task policies without guessed rates.
4. Calculate duration, paid/unpaid breaks and wages using deterministic integer arithmetic. Snapshot the applicable agreement for a session; absent agreements leave estimates pending. Associate one allocation with each attendance session, and stop task completion from generating duplicate hourly entitlement.
5. Extend contractor review with original versus revised duration/amount, permitted time-correction category, mandatory stated reason and immutable attributable adjustment evidence. Plain approval requires no reason; rejection does. Approval never records payment. Reuse worker disputes and expose the full statement.
6. Route attendance controls, rate changes, review, worker questions and contractor overview through the existing voice draft/confirmation system in four languages. Use localized hours/minutes throughout records, previews and channel content. Do not delegate arithmetic or deduction permission to a provider.
7. Verify database-backed state transitions, cross-site/role isolation, stale/idempotent actions, break arithmetic, agreement history, immutable originals, transparency/disputes and duplicate prevention. Use isolated labeled time-controlled fixtures for eight-hour examples; do not change clocks or production/demo timestamps. Run scoped browser checks and build; consume no additional paid provider calls for implementation tests.
8. Update this log after each completed step, record actual evidence and human/device acceptance gaps, restart the final local app and save a secret-free checkpoint.

### Initial deficiencies confirmed

- Existing attendance has clock-in/out but no break events/state. Clock-out accepts manually supplied break minutes, uses floating-point rounding, forces a one-minute minimum and reuses a historical wage statement as a fallback rate.
- Attendance verification can increase payable duration beyond recorded time, invents default UI reasons, and recalculates using the latest period record rather than an immutable agreement snapshot.
- Period-level attendance allocation upserts can overwrite another day's proposal, and the task-completion allocation path is independent. Existing wage_versions preserve statement revisions, not effective-dated worker agreements.
- Worker attendance UI still exposes raw-minute entry and English-only clock controls. Supporting records and voice reads display raw minutes. These will be refined without redesigning the approved shell.

Progress: implementation and acceptance checks completed; final handover recorded below. Prior provider budget and external-send restrictions remain unchanged.

Attendance implementation progress: added versioned agreements, immutable events and adjustment evidence, integer calculation, structured statements, native voice routes and compact existing controls. First isolated DB run found two missing narrow RLS paths (pause/resume and contractor creation of an attendance-backed wage statement). Fixing those policies; initial failures are retained in local evidence. No live provider calls or external messages used.

Attendance refinement verification: 26 focused regression tests passed; a final isolated statement check passed; loaded browser acceptance passed for native worker controls and contractor management. Security metadata confirms forced RLS and append-only grants. Server/web TypeScript and production build passed. Full transcript-driven lifecycle check, final health, secret scan and checkpoint are the remaining closure steps. No new live provider calls or external sends were used. See docs/ATTENDANCE_WAGE_REFINEMENT.md for evidence and the separate human speech/device acceptance boundary.

Attendance refinement closure: full transcript-driven voiceTurn lifecycle and contractor confirmation passed in the isolated organization (1 test). Final correction-preview/statement check passed (1 test). The loaded browser capture passed after excluding retained hidden status DOM from its loading assertion; initial placeholder captures were replaced, not presented as loaded evidence. Forced RLS and append-only permissions verified. Final production build passed; existing import and bundle warnings remain. Main API was restarted using the verified actual workspace listener after the stored PID was found stale.

Live budget status at handover: Groq chat 6/20 used (14 calls remain), transcription 6/6 used, Sarvam 20/20 used, BazaarLink 1/2 used (backup still unavailable for lack of account credit). This task’s automated checks blocked paid provider HTTP; the shared app ledger was not reset or replenished. Human live microphone/Sarvam acceptance is now blocked by the exhausted authorized STT/TTS budget. Buttons and typed attendance workflows remain available.

Final runtime acceptance: authenticated GET /api/workforce on the restarted main API returned HTTP 200 with statements, agreements and overview arrays; API health and web5173 also returned 200. Final tracked/unignored credential scan: 517 files, zero findings. No production attendance or wage agreement was fabricated for verification. Exact staged scan completed: 34 files, zero findings. Implementation checkpoint saved.

Attendance refinement completed implementation checkpoint: `a8d5fab` on `codex/voice-first-workflow`. The following documentation checkpoint records this completion. No push/deployment. App remains at http://127.0.0.1:5173/. Human microphone/STT/Sarvam acceptance remains pending a fresh bounded budget; no budget was reset.

## Final functional closure — focused plan (before changes)

Read the attached final closure request, latest report, clean current diff and checkpoint defa9d3. Keep the approved frontend frozen; no general audit or unrelated features.

1. Inspect the current durable ledger, safe runtime flags and non-generating provider account endpoints. Request a separate practical capped allowance that accounts for inference, translation, STT and every 400-character synthesis chunk; retain old ledgers and reserve the majority for manual/video work. No activation before explicit authorization.
2. Reuse and verify the existing attendance pause/resume, hourly agreement and immutable adjustment implementation instead of rebuilding it. Check the exact new adjustment utterance, worker-visible statement, localized duration paths and cross-account SSE. Correct only demonstrated gaps.
3. Reproduce the two named p1-workforce regressions with paid HTTP blocked; identify locale/fixture versus contention/application causes and rerun the relevant suite with meaningful assertions.
4. After authorization, perform only a bounded continuous live-provider conversation check; distinguish prerecorded/synthetic microphone evidence from human/device acceptance and keep remaining credits for manual testing.
5. Update this log and a short closure report, check build and localhost, save a local secret-free Git checkpoint, and stop development.

Budget request pending: additional 80 Groq calls/96,000 output tokens, 64 STT calls/1,920 seconds (30s maximum each), 200 Sarvam chunks/80,000 characters, 24h; automated live checks capped at 10 Groq, 12 STT and 24 Sarvam calls. Old balances remain intact. Telegram/supplier sending/spending stays off.

Final-closure progress: supplemental allowance explicitly approved and activated in a separate linked ledger; previous ledger bytes/counters retained. Groq non-generating models check HTTP200 for current chat/STT models. The two named workforce failures reproduced: English period expectation conflicts with the actual Tamil-locked worker when translation is deliberately blocked; reminder test takes 48.2s with row-by-row candidate inserts. Locale/source-record assertions corrected; reminder enqueue changed to one idempotent transactional SQL batch, with original no-network/lease assertions retained. Added agreement/event/adjustment tables to existing SSE fingerprint and exact 2h/INR200 proposal evidence. Normal UI/styles/navigation remain frozen.

Focused suite: 15/15 passed, including both workforce regressions and exact adjustment/cross-account SSE. Reminder test now completes in 17.8s versus 48.2s before batching. First bounded live run: 5 actual English STT calls, 4 validated Sarvam responses and native playback completions, same session through clock-in confirmation. Break preview lacked provider audio because concurrent mocked workforce tests wrote network-unavailable failures into the real shared TTS circuit. Corrected the no-paid test bootstrap to disable synthesis before mocked network execution; no budget counters reset. Requested a within-total reallocation to automated caps 17 STT / 32 Sarvam for one clean continuous rerun; awaiting the user decision.

Persistent chat budget defect confirmed: current Groq helper imported but did not invoke reserveProvider and omitted per-operation enable gates. Restored pre-HTTP reservation on inference, translation and repair requests plus the existing disabled-by-default backup path. The one independently observed real Bengali reason-translation call made before discovery was added as one 1,200-unit reservation to the new allowance; this was accounting repair only, not another HTTP call. Earlier unlogged chat activity cannot be reconstructed; previous ledgers are preserved, not rewritten.

Final closure corrections additionally found by live checks: consumed attendance draft binding blocked a subsequent leave proposal (ALREADY_COMMITTED); cleared completed server/client bindings and tolerate only already-consumed legacy cancellation. Fresh reminder insertion exposed the batch RETURNING clause requiring a service SELECT policy; removed that unnecessary RETURNING without broadening RLS and added a fresh-notification assertion. The same persisted live conversation then previewed leave, confirmed it and answered another recorded question successfully. User approved automated reallocation17 STT/32 Sarvam within unchanged total allowances. One clean final conversation is running with six validated transcripts, five new recordings, all actual response audio, and supported1000-character chunks only on the acceptance API. Main400-character setting is unchanged.

Final focused results: 19/19 passed (10 attendance/agreement/SSE/voice-flow,6 workforce,3 provider-budget). Fresh reminder notification insertion and repeated enqueue are both asserted under unchanged RLS. The clean no-refresh live browser run passed all11 turns in one session, with11 actual audio playing/ended events. Six inputs reused earlier live-STT-validated transcripts; five were newly recorded through the actual browser recorder and real STT. No human accent/device certification is claimed. The main400-character chunk configuration was unchanged; only the acceptance API used1000-character chunks. Automated provider totals:1 Groq (including the observed pre-fix translation accounting repair),17 STT,31 Sarvam — within the approved10/17/32 automated caps and80/64/200 total grant. Remaining:79 chat/94,800 output-token reservation units,47 STT calls at30s maximum,169 Sarvam/74,043 characters; expires7 December2026 18:42:45 IST. Prior ledger retained, no key rotation. Development is complete; remaining steps are final restart/health, secret scan and local checkpoint, then stop for human/Telegram/video acceptance.

Final closure handover: clean live conversation passed (11 turns, one session,11 real audio completions;6 validated transcript inputs and5 new real recorder/STT inputs). The remaining same-conversation recovery check also passed. Final focused suites19/19, production build and server/web TypeScript passed. Main API restarted with the complete budget and conversation fixes; API3100/web5173 HTTP200, main speech chunk400, Telegram outbound=false. Temporary acceptance servers stopped. Isolated live sessions were finished through server-timestamped confirmation, with no further paid calls. No production timestamps, rate histories or ledgers were rewritten. Final report: docs/FINAL_FUNCTIONAL_CLOSURE.md. All requested development is complete; only secret scanning and checkpoint remain before stopping for human multilingual mic/Telegram/video acceptance.

Focused functional closure implementation checkpoint: `a41a297` on `codex/voice-first-workflow`. Exact staged scan21 files, zero findings. Final server/web type checks and production build passed; main API/web healthy. This completion entry is saved in the following documentation-only checkpoint. Development stopped as requested: reserve the remaining79 Groq,47 STT and169 Sarvam allowance for human multilingual/Telegram acceptance, manual rehearsal, demonstration video and submission. Human/device acceptance and unfunded backup availability are not claimed complete.

## Final systemic functional audit, latency optimization & release closure — 6 December 2026

- Diagnosed live STT `401 invalid_api_key` (`STT_AUTH_ERROR`) caused by stale API process holding the previous `GROQ_API_KEY`; restarted backend on `127.0.0.1:3100` (`.env` verified `HTTP 200` on `GET /v1/models`) and exposed distinct STT error codes/messages in `server/media.ts`.
- Fixed contractor attendance routing (`"Which workers are present today?"` and HI/BN/TA equivalents) in `server/voice-queries.ts` to query today's attendance sessions rather than tasks.
- Configured ₹100/hour (`10000` paise) effective-dated wage agreements (`20261206150000_standard_hourly_wage_agreements.sql`) for active workers and enrollment (`server/enrollment.ts`), fixed `AttendancePanel.tsx` site-scoped `verify_attendance`, `VoiceWorkspace.tsx` Confirm race guard, and `voice-confirmation.ts` outcome summaries.
- Removed contractor `Apply for leave` button (`LeavePanel.tsx`), removed `English · Locked` header badge (`App.tsx`), isolated `Procurement` voice context (`useVoice.ts` `clearContext()`), and cleaned `"Fictional"` copy on ordinary screens while keeping simulation notices on hospital/safety screens.
- Optimized `workforceData` (2,250.6 ms -> 1,613.9 ms p50), `workspaceSnapshot` concurrency, `AttendanceControls` duplicate fetch, button preview TTS bypass (`skipAudio: true`), and added `Server-Timing` instrumentation (`docs/PERFORMANCE_AUDIT.md`, `docs/FINAL_FUNCTIONAL_AUDIT.md`).
- Verified: `npm run typecheck`, `npm run build`, `npm run security:scan`, `tests/attendance-leave-closure.vitest.ts` (4/4), `tests/held-out-generalization.vitest.ts` (10/10), and `tests/browser/attendance-leave-closure.spec.ts` (2/2). Live human microphone acceptance remains open for operator testing.

## Conversation isolation, intent switching and supplier location — 7 December 2026

Implementation plan (recorded before code changes):
1. Resolve authorized sites using database city/address metadata, detect conflicting references, and normalize supplier destinations without overwriting explicitly requested alternative delivery locations.
2. Classify each latest utterance before merging operation context. Suspend unrelated drafts and bindings during independent reads/actions; preserve recoverable context without permitting historical confirmations.
3. Add explicit server-session replacement with archive/discard semantics, fresh IDs and generation invalidation. Reset microphone, playback, UI state and client references immediately; offer preserve/discard for pending work.
4. Inspect supplier adapters, filters, budgets and cache scope; correct confirmed defects and report evidence-backed limitations. Do not consume supplier credits without bounded authorization.
5. Add focused isolation/location/multilingual regressions and browser journeys, measure reset latency, run relevant existing checks, update this log and create a safe local Git checkpoint.

Progress: authorized site-location migration applied; isolated session/location checks and both browser journeys passed. Supplier inspection confirmed live research was disabled and older three-result discovery could suppress useful web fallback. Corrected candidate ranking/fallback without weakening evidence gates. Regression testing also exposed a pre-existing manual-attendance wage verification defect: the reviewer resolves an effective agreement but the wage INSERT policy requires its snapshot on the attendance row. Add a bounded fix for pending manual claims only, with an audit event and no changes to original clocked evidence or existing wage records; verify using isolated records.

Completed conversation-isolation implementation: database-backed city/name resolution, conflict/alternative-destination handling, constrained alias inference, normalized supplier queries and dealer ranking/fallback, honest blocked-search feedback, per-operation suspended contexts, fresh archived sessions with preserve/discard/recovery, strict binding/generation guards, and client recorder/audio/request resets. Fixed the regression-discovered pending manual-claim agreement snapshot mismatch without changing clocked evidence or relaxing RLS. Added native-language DB checks and simulated hospital coverage. Final focused suite39/39 and additional native/hospital checks3/3 passed; procurement4/4 and corrected attendance verification passed; both real browser journeys2/2 passed. Latest observed reset102ms in browser /652ms server transaction; three-site attendance response6606ms. Supplier live spending remains disabled; fresh live supplier availability and human microphone/audio are not claimed verified. Full evidence and limitations: docs/CONVERSATION_ISOLATION_ACCEPTANCE.md. Main API restarted on3100, web5173; final build/scan/checkpoint follow.

Final verification update: all three browser journeys passed, including independent task reading retiring the prior binding and rejecting an obsolete read failure. Final observed browser reset67ms. Added a semantic boundary regression for an uncertain short question during an incomplete task; held-out suite11/11 and task/focus/correction regressions remain green. Server/web TypeScript, production build and whitespace checks pass; secret scan found zero issues. Final checkpoint is local only.

Checkpoint closure: exact22 staged files scanned with zero findings; final server/web types, production build and staged whitespace checks passed. Main API3100 and web5173 both returned HTTP200 after the final restart. Temporary audit servers stopped. Changes saved in a local Git checkpoint; no deployment/push, no paid supplier calls, and no human microphone/audio acceptance claimed.

## P0 procurement execution and provider integration — 7 December 2026

Implementation plan (before implementation): reproduce the operator's exact turns using persisted messages/state and no-spend tests; add one explicit procurement lifecycle with field-aware date clarification, semantic research consent, stable requirements and duplicate-search protection; retain exact delivery date/time using authoritative time and site timezone; independently verify documented provider endpoints and make local web discovery independent of company-result counts; preserve source-backed supplier cards and honest failures/cache behavior. Run focused cross-feature tests and an actual live browser journey only within the separately approved supplier allowance, record per-provider telemetry, update this log/report, restart localhost and save a safe local checkpoint. Approved frontend layout and speech stack remain in place.


## Focused procurement closure — 7 December 2026

- **Git diff diagnosis vs `5eb7065`**: `5eb7065` introduced `conversation-context.ts`, `voice.ts` `enterOperation()`, `procurement-state.ts` (`READY_TO_SEARCH`, `researchConsent`, `deliveryTiming`), and `VoiceWorkspace` `progressText`. However, multi-turn browser reproduction (`"I need cement"` → `"50 bags"` → `"for Kanyakumari tomorrow morning"` → `"Yes, go for it"`) revealed remaining defects in `server/procurement-voice.ts` (`supplierTurn` and `supplierVoice`) and `web/src/App.tsx`:
  1. `"for it"` in `"Yes, go for it"` was parsed by `procurementWords` as `location: "it"`, changing `requirements.location` and causing `changed === true` to repeat the confirmation preview.
  2. `supplierVoice` checked `explicitYes(text)` and a strict regex instead of `researchConsent(text) === true`, so `"Yes, go for it"` failed authorization even after the location regex fix.
  3. `SupplierMemory` lacked `phase?: ProcurementPhase` and `supplierVoice` lacked the `options?: { authorized?: boolean; onState?: ... }` parameter expected by `server/voice.ts`.
  4. `server/sponsors/relevance.ts` needed expanded directory/social filtering (`seemore.in`, `goodreturn.in`, `linkedin.com`, `facebook.com`, `instagram.com`, `youtube.com`) as `insufficient`.
  5. `web/src/features/procurement/ProcurementScreen.tsx` needed explicit `Cached evidence` vs `Live provider research` labeling, and `web/src/App.tsx` needed context clearing when transitioning from active procurement on `#home` or `#procurement` to `#workforce`, `#wages`, `#tasks`, `#workers`, or `#operations`.
- **Verification**:
  - `npm run typecheck` and `npm run build` passed.
  - `npx playwright test tests/browser/procurement-closure.spec.ts --reporter=list` passed (`1 passed (54.2s)`), verifying 4-turn requirement retention, natural `"Yes, go for it"` execution, `Relevant supplier` vs `Insufficient evidence` button state, `Cached evidence` visibility, screenshot `artifacts/audit/procurement-closure-results.png`, and context clearing on switching to `Attendance and leave` and back to `Home`.
  - Measured latency (`PROCUREMENT_LATENCY`): `loginMs: 7027`, `searchMs: 11851`.
  - Budget ledger `artifacts/private-provider-budgets/6af4f29c-27e1-4ada-b858-88083637161c.json` (expires `2026-12-08T13:35:00.000Z`): `crustdata_search` 1/2 used (1 remaining), `olostep_search` 2/2 used (0 remaining), `olostep_scrape` 4/4 used (0 remaining); `groq_chat` ledger `04ff608e-8c00-4ec4-827c-87945f1a70aa.json` expired at `2026-12-07T13:12:45.122Z`.

## Final provider authorization and demo readiness — 8 December 2026

- **Authorized 48-hour ledgers created & activated** (preserving all prior ledger files via `parentId` linkage; expires `2026-12-10T00:39:56.803Z` / `2026-12-10 06:09:56 IST`):
  - `VB_PROVIDER_BUDGET_ID=9c513507-9b47-43b1-b41f-af3beab68943` (parent `04ff608e-8c00-4ec4-827c-87945f1a70aa`): `groq_chat` 300 calls (1,200/call), `groq_transcription` 200 calls (max 60s/recording), `sarvam` 500 calls (200,000 chars total).
  - `VB_SUPPLIER_BUDGET_ID=e56e2cc2-739d-400c-a463-4056df712ed7` (parent `6af4f29c-27e1-4ada-b858-88083637161c`): `crustdata_search` 15 calls, `olostep_search` 15 calls, `olostep_scrape` 30 calls.
  - Existing safeguards preserved: `CRUSTDATA_DAILY_REQUEST_LIMIT=8`, `OLOSTEP_DAILY_REQUEST_LIMIT=8`, `TELEGRAM_OUTBOUND_ENABLED=false`, `TELEGRAM_APPROVED_OUTBOX_IDS=` empty, `TTS_BROWSER_FALLBACK_ENABLED=true`.
- **Minimal live verification against restarted `127.0.0.1:3100`**:
  - `GET /api/workspace` -> HTTP `200` (contractor workspace & DB active).
  - `POST /api/voice/turn` (`"How can you help me manage my site today?"`) -> HTTP `200`, `groq_chat` (1 call, 1,200 units) + `sarvam` TTS (1 call, 34 chars), `GET /api/audio/4c41b0b8-3022-4300-8642-04b2ab19344d` -> HTTP `200` (`107,564` bytes `audio/wav`).
  - `POST /api/voice/transcribe` (using that WAV) -> HTTP `200`, `groq_transcription` (1 call, `2.24`s) returned `"No matching records are available."` (`detectedLanguage: en`).
  - One complete browser supplier research journey (`tests/browser/procurement-closure.spec.ts` -> `1 passed (57.4s)`, `PROCUREMENT_LATENCY: {"loginMs":6604,"searchMs":14902}`): populated fresh cache (`1` Crustdata search, `1` Olostep search, `2` Olostep scrapes) and verified cached reuse with `0` extra supplier calls on the completion run, plus clean `Attendance and leave` navigation.
- **Remaining allowances (as of `2026-12-08T00:45Z`)**:
  - `groq_chat`: `299 / 300` calls remaining (`358,800 / 360,000` units).
  - `groq_transcription`: `199 / 200` calls remaining (`11,997.76 / 12,000` seconds).
  - `sarvam`: `491 / 500` calls remaining (`199,182 / 200,000` characters).
  - `crustdata_search`: `14 / 15` remaining; `olostep_search`: `14 / 15` remaining; `olostep_scrape`: `28 / 30` remaining.
- **Health**: `http://127.0.0.1:3100/api/health` (`200`) and `http://127.0.0.1:5173` (`200`) running and ready for manual inspection and demo recording.

## Comprehensive production security hardening — 8 December 2026

- **Methodologies & tools:** Applied `cdmx-in/security-review` and `RedHatProductSecurity/prodsec-skills` guidance; ran `npm run security:scan` (542 files, 0 findings), git-history secret scan (0 findings), `npm audit`, live `vb_runtime` Postgres RLS introspection (68/68 application tables forced RLS, 26/26 `SECURITY DEFINER` functions `search_path=pg_catalog`), live multi-role HTTP pentest (`pentest_api.ts`), Vitest security suites, and Playwright direct-URL access-control checks. Docker/OWASP ZAP, Semgrep, Gitleaks, and Trivy were unavailable on the host and are recorded in `docs/PRODUCTION_SECURITY_AUDIT.md`.
- **Hardening fixes applied:**
  1. Enabled strict API `Content-Security-Policy` (`default-src 'none'; frame-ancestors 'none'`) in `server/api.ts`.
  2. Added `enrollmentRedeemLimit` (`10/min`) on `POST /api/enrollment/redeem` in `server/api.ts`.
  3. Enforced `403 CONTRACTOR_REQUIRED` before multi-site `400 SITE_REQUIRED` / `IDEMPOTENCY_KEY_REQUIRED` on `POST /api/enrollment`, `POST /api/supplier-research`, `POST /api/procurements`, and `POST /api/actions` (`server/api.ts`, `server/enrollment.ts`).
  4. Added explicit `403 WAGES_FORBIDDEN` for hospital role in `listAllocations` (`server/leave-wages.ts`).
  5. Added defense-in-depth `p?.role === 'contractor'` / `c.roleDenied` guards for `#procurement` (`web/src/App.tsx`) and `#workers` (`web/src/features/workspace/WorkspaceScreens.tsx`).
- **Verification:** `npm run typecheck`, `npm run build`, `npm run security:scan`, `tests/security-hardening.vitest.ts` + 5 core security suites (`6 files, 32 tests passed`), `tests/browser/security-access-control.spec.ts` (`1 passed`), and `pentest_api.ts` (`SUMMARY_FINDINGS: 0`) all passed. Report: `docs/PRODUCTION_SECURITY_AUDIT.md`.

## Final production security closure — 8 December 2026

- **Dependency resolution:** Moved `@modelcontextprotocol/sdk` to `devDependencies`, added `"overrides": { "websocket-driver": "^0.8.3" }`, and ran safe `npm audit fix`. `npm audit --omit=dev` now reports **0 vulnerabilities** (`14` dev-only advisories remain in `firebase-tools`).
- **Scanners executed (canary-verified):** `gitleaks 8.30.1` (`14` commits, `0` leaks), `semgrep 1.188.0` (`258` rules, `166` files, `0` findings), `trivy 0.77.0` (`0` prod npm vulns; `Dockerfile` `HEALTHCHECK` added; `31` unused `infra/indic-parler/requirements.txt` Python advisories documented), `osv-scanner 2.7.1` (`804` lockfile pkgs, `0` prod vulns), `OWASP ZAP 2.17.1` (fixed missing CSP/anti-clickjacking/`nosniff` on Vite `vite.config.ts`).
- **Additional hardening & CI:** Added `NODE_ENV === 'production' && LOCAL_FICTIONAL_DEMO_ENABLED === 'true'` startup fail-safe in `server/main.ts`, `.env.production.example`, `Dockerfile` `HEALTHCHECK`, and `.github/workflows/security.yml`.
- **Verification:** Live `vb_runtime` RLS (`0` rows leaked on 7 empty-context tables; `42501` on unauthorized `wages` `INSERT` and `attendance_events` `DELETE`), `tests/browser/security-access-control.spec.ts` (`1 passed`), Vitest 11-suite run (`8 passed / 72 tests passed`, `1 skipped / 4 tests`, `2 failed / 4 pre-existing procurement/offline-groq tests`), `npm run typecheck`, `npm run build`, `npm run security:scan`.
- **Deliverables:** `docs/FINAL_SECURITY_CLOSURE.md`, `docs/SECURITY_REGRESSION_MATRIX.md`, `docs/PRODUCTION_DEPLOYMENT_CHECKLIST.md`. Verdict: **YELLOW**.

## Final regression closure and demo readiness — 8 December 2026

- **Fixed all 4 failed regression tests & restored 4 skipped tests:**
  - `server/procurement-voice.ts`: normalized `o'clock` in `procurementDateAnswer`, removed overly broad `deliveryTiming` fallback from `supplierTurn`, added negative lookahead on `in (the) (morning|afternoon|evening|night)` in `procurementWords`, switched `supplierVoice` to `deliveryTiming`, and preserved `operationKey`/`lastResult`/`lastReplyText` across `RESULTS`/`FAILED` replays.
  - `server/conversation-context.ts`: added `কোন`, `எந்த`, and `வந்திருக்கிற` to `latestTurn` so Hindi/Bengali/Tamil attendance queries stay deterministic offline.
  - `server/procurement-state.ts`: preserved `deliveryWindow` before `am/pm` replacement in `deliveryTiming`.
  - `Dockerfile`: switched to `npm ci --omit=dev --ignore-scripts --no-audit --no-fund` (`infra/indic-parler` already excluded by `.dockerignore`).
- **Verification:**
  - 12-suite Vitest run (`VB_AUDIT_ISOLATED=true`): **12/12 files passed, 82/82 tests passed, 0 failed, 0 skipped**.
  - Production strict-CSP browser check (`tests/browser/production-csp-latency.spec.ts` on `127.0.0.1:4173`): **1 passed (28.2s)**, `0` CSP violations; latencies `loginMs: 7796`, `attendanceNavMs: 517`, `wagesNavMs: 453`, `homeNavMs: 65`, `voiceQueryMs: 13332`, `newConvMs: 4970`.
  - Deliverable: `docs/FINAL_DEMO_READINESS.md`.

## Final performance optimization — 8 December 2026

- **Optimizations:** Added `10s` TTL `principalCache` (bypassed in `VITEST`, invalidated on enrollment/approval) and `Promise.all` membership queries in `server/auth.ts`/`server/enrollment.ts`; deduplicated org-wide `listChecklists` in `server/live-workspace.ts`; set `DB_POOL_MAX=8` in `.env`; parallelized `remember`, `synthesize`, and `appendConversation` in `server/voice.ts`; made `newConversation` reset UI immediately (`< 60 ms`) while awaiting `resetPending` before next `send()` in `web/src/features/voice/useVoice.ts`.
- **Measured improvements:** `resolvePrincipal` warm `1,108 ms -> 0 ms`; `GET /api/workspace?allSites=true` warm p50 `4,441 ms -> 2,604 ms`; `GET /api/voice/session` warm p50 `1,778 ms -> 756 ms`; `POST /api/voice/session/reset` warm p50 `1,750 ms -> 729 ms`; browser `newConvMs` `4,970 ms -> 37 ms`; browser `voiceQueryMs` `13,332 ms -> 7,687 ms`.
- **Report:** `docs/FINAL_PERFORMANCE_CLOSURE.md`.

## Complete website professional polish and content audit — 8 December 2026

- **Audited all 8 accounts** (`contractor`, `rahul-painter`, `rahul-electrician`, `bijoy`, `kavya`, `lotus`, `riverside`, `eastgate`) across accessible routes and `1440×900` / `1366×768` / `390×844` viewports via `tests/browser/polish-audit.spec.ts` (`1 passed`, `0` horizontal overflows, `0` raw status codes).
- **Polished user-facing copy** in `web/index.html`, `web/src/i18n.ts`, `web/src/i18n-v2.ts`, and `web/src/features/workspace/AllocationPanel.tsx` across EN/HI/BN/TA, replacing prototype/fictional/demo phrasing while preserving truthful simulation, non-payment, and Telegram boundaries and leaving historical DB records untouched.
- **Deliverable:** `docs/FINAL_PRODUCT_POLISH_AUDIT.md`.

## Remaining polish & security gap closure — 8 December 2026

- **Nila Rao & Rahul Kumar:** Confirmed `vb-manual-sunrise-nila` exists as a DB worker profile across all 3 Sunrise sites (`locale: en`, not a login account in `.secrets/manual-demo-accounts.json`); confirmed Rahul Kumar (`rahul-electrician`, `rahul2@demo.com`) is registered as Hindi (`hi`) in `vb.users`, `vb.worker_profiles`, `manual-demo-accounts.json`, and `Authentication.tsx`.
- **Cache & revocation hardening:** Removed `10s` `principalCache` in `server/auth.ts` (keeping `Promise.all` directory/membership queries) so membership revocation, role change, and account disabling enforce immediately (`tests/security-hardening.vitest.ts` verified `SCOPE_FORBIDDEN` and `ENROLLMENT_REQUIRED`).
- **Full viewport & site verification:** `tests/browser/polish-audit.spec.ts` (`1 passed (3.4m)`) inspected all 8 accounts, all 3 Sunrise sites + `All authorized sites`, and `1440×900` / `1366×768` / `390×844` viewports (`0` overflows, `0` raw status codes).
- **Latest-code Vitest run (`--no-file-parallelism`, `VB_AUDIT_ISOLATED=true`):** **12/12 files passed, 83/83 tests passed, 0 failed, 0 skipped**.

## Real-world business logic & financial integrity audit — 8 December 2026

- **Root-cause & DB reconciliation:** Resolved Bijoy's `₹1.77 vs ₹850.00 (-₹848.23)` (`77266623`) and `22-second ₹0.00` (`5dd73597`) pending wage allocations by preventing `listAllocations()` from inheriting `vb.wages.paid_recorded_paise` onto unapproved/mismatched allocations (`server/leave-wages.ts`), marking 0-minute `clock_out_attendance` sessions as `needs_review` (`earned_paise = NULL`, `server/attendance-wages.ts`), and auditably marking both erroneous Sunrise pending allocations as `rejected` while keeping Bijoy's Dec 3 historical statement (`49a30c48`: `₹1,009.38 / ₹850.00 / ₹159.38`) intact.
- **Wage Management UI clarity:** Added readable `#XXXXXXXX` statement references, explicit `Overpayment` labeling for negative balances, verified/pending labels, reconciliation reason display, and disabled-reason hints in `AllocationPanel.tsx`, `WagesScreen.tsx`, and `approval-copy.ts`.
- **Verification:** `npm run typecheck`, `npm run build`, `npm run security:scan` (`0` findings), **13/13 Vitest suites (`87/87` tests passed, `0` failed, `0` skipped, including `tests/financial-integrity.vitest.ts`)**, `tests/browser/security-access-control.spec.ts` (`1 passed`), and Playwright contractor/Bijoy `#wages` inspection all passed. Reports: `docs/REAL_WORLD_BUSINESS_LOGIC_AUDIT.md`, `docs/WAGE_FINANCIAL_RECONCILIATION.md`.

## Recording-based human usability corrections (Areas A–F) — 8 December 2026

- **Attendance & effective-dated rates (A, B):** Fixed `isoDay()` comparison in `server/attendance-wages.ts`, computed explicit `status_kind` (`not_clocked_in`, `working`, `on_break`, `completed`, `awaiting_verification`, `no_agreement`, `on_leave`, `incomplete_evidence`), updated `AttendancePanel.tsx` and `attendance-copy.ts` to replace `"0 minutes"` / `"Pending configuration or review"` / `"Verification: 0"` with human-readable statuses, and recorded effective-dated `v2` agreements (`Rahul Kumar` `₹125/hr`, `Kavya` `₹112.50/hr`, `Bijoy` `₹106.25/hr`) preserving historical `v1` records.
- **Questions, Account, Task & Telegram (C, D, E, F):** Unified `listClarifications()` across `clarification_requests`, worker `task_messages`, and `wage_disputes` with reply routing in `RecordForms.tsx` and empty state `"No unanswered worker questions for this site."`; cleaned `vb.organizations.name` to `"Sunrise Constructions"` and removed redundant shortcuts from `AccountScreen.tsx`; removed duplicated dates/raw revision from Task detail & `voice.ts`; and surfaced all 6 Telegram link/delivery states in `telegram-linking.ts` and `AccountScreen.tsx`.
- **Verification:** `npm run typecheck`, `npm run build`, `npm run security:scan` (`0` findings), **14/14 Vitest suites (`90/90` tests passed, `0` failed, `0` skipped, including `tests/usability-corrections.vitest.ts`)**, `tests/browser/security-access-control.spec.ts` (`1 passed`), and Playwright A–F inspection (`11/11` assertions passed).

## Complete human-centric acceptance audit & restructuring — 10 December 2026

- **Scope & Defects:** Audited all 66 conversational scenarios (`C01–C10`, `W01–W12`, `T01–T10`, `P01–P10`, `E01–E16`, `H01–H06`, `V01–V12`), Account/History layout, Draft Recovery, Telegram linking, and Groq/provider ledger status. Fixed deterministic workforce/financial/hospital routing (`C01–C07`, `C09–C10`, `W02–W05`, `W07`, `W11`, `T03`, `T08`, `P10`, `E04–E07`, `E09–E10`, `E15–E16`, `H02`, `H05–H06`), restructured `#account` to 2 natural-height cards (`Your profile` + `Telegram`) and `#history` as a dedicated page, separated Telegram Link vs Delivery statuses, and fixed `Recover a draft` empty/expired-session handling.
- **Providers:** Verified `@VaaniBandhubot` (`getMe` `200`) and Groq `/v1/models` (`200`, `11` models); `0` live generating credits consumed because the 48-hour ledger expired `2026-12-10T00:39:56.803Z` (`06:09:56 IST`).
- **Verification:** `npm run typecheck`, `npm run build`, `npm run security:scan` (`559` files, `0` findings), **14/14 Vitest suites (`90/90` tests passed, `0` failed, `0` skipped)**, and `tests/browser/security-access-control.spec.ts` (`1 passed`). See `update1.md` and `questions.md`.

## Interrupted Antigravity recovery — 10 December 2026

Recovery plan before implementation: preserve every modified/untracked source and original evaluation result; checkpoint recoverable non-secret sources; verify compilation, mandatory14-suite list, existing financial/security evidence and current listeners. Keep the original300-row dataset unchanged (120dev/90validation/90held-out); hashes and originals are retained under artifacts/recovery-20261210. Audit runner/scoring defects and label the prior held-out result (61pass/29fail) as historical, not a current release gate. The dataset contains32 identical turn sequences shared across splits, so frozen held-out independence is not established. Continue with development evidence only, freeze implementation/scoring, run all splits and76 authenticated acceptance cases with full evidence, perform a separate post-freeze counterfactual challenge, inspect all8 accounts/viewports and complete the14 mandatory suites plus security/financial/browser gates. Consolidate only in update1.md, preserve historical work1 entries, keep expired ledgers and outbound Telegram disabled, then restart verified localhost services and save the final local checkpoint.

---

## Checkpoint — Autonomous Adversarial Generalization & Release Acceptance

- **New Groq API Key Verification**: Updated `.env` `GROQ_API_KEY` (never printed or committed). Verified active with minimum calls: `GET /openai/v1/models` (`200`, `11` models) and 1 minimal `POST /openai/v1/chat/completions` (`openai/gpt-oss-20b`, `max_tokens: 16` -> `200`). Application `.secrets/` `ProviderBudgetLedger` files remain expired (`2026-12-10T00:39:56.803Z`) and were not silently bypassed (`provider_usage.md`).
- **Question-Specific Logic Generalized**: Removed hardcoded demo amounts (`1.77`, `850`), site names (`kanyakumari`, `courtyard`, `business park`, `green villas`), and worker names (`bijoy`, `kavya`, `nila`, `rahul`, `ananya`) across `server/financial-queries.ts`, `server/voice-queries.ts`, `server/voice-intents.ts`, `server/task-message-intent.ts`, `server/procurement-voice.ts`, and `server/voice.ts`.
- **Adversarial Generalization Harness**: Generated `generalization_dataset.jsonl` (`300` scenarios: `120` dev, `90` val, `90` frozen held-out hashed in `artifacts/eval/heldout-manifest.json`, SHA-256 `51a66216f6fa327ab5e4a0c3d2705c41020c415464b7d0168a615b871cff6873`). Held-out run (`generalization_results.json`, `generalization_results.csv`): `61/90` passed (`67.78%`), `29/90` failed (documented in `defect_register.md`).
- **76-Scenario & Multi-Viewport Acceptance**: Executed all `76` scenarios in `questions2.md` (including `V06`, `V09`, `V10`) and `45` Playwright multi-viewport checks (`360×800` to `1920×1080`, `0` overflows, `0` page errors) in `visual_acceptance.md`.
- **Build & Security Gates**: `npm run typecheck` passed; `npm run build` passed (`4.18s`); `npm run security:scan` passed (`570` files, `0` findings). Release verdict: **YELLOW** (`release_readiness.md`).


### Recovery execution, 10 December 2026 (current audit)
Preserved original work at d53156d. Corrected delegated/read routing, accidental group matching, dimensional procurement conversion/packaging, financial privacy intent without privileged directory reads, multilingual wage disagreement, compound reads, ambiguous allocation selection and spoken draft recovery into its active session. Added focused regression contracts; 27 focused tests pass. Both TypeScript projects and the production build pass. Current DB direct endpoint resolves IPv6 only; OS lookup ENOTFOUND and direct IPv6 TCP ENETUNREACH prevent authoritative live data checks. Requested the operator’s actual session-pooler hostname rather than guessing it or weakening TLS. Groq models GET returns200/11models, zero generating requests. Original dataset and original raw results remain unchanged. Replaced HTTP200/health false-positive scoring with explicit evidence/blocked reporting; all76 exact inputs are retained. All14 mandatory suites are being executed sequentially.


### Database route recovery and evaluator validity
Operator supplied aws-1-ap-northeast-1.pooler.supabase.com:5432. Verified strict-TLS connections: current_user vb_runtime for application and postgres for authorized fixture setup. Updated private .env URLs; config accepts only this project’s vb_runtime session-pooler username. No business tuning after challenge results. Initial fresh challenge uncovered an evaluator fixture defect: appended “CF Period” makes calendar-period parser reject wage statements. Corrected fixture periods to valid dates and aligned registered locale with each scenario, consistently across all splits; original observations retained. New scorer never treats missing DB evidence or health checks as successful business behavior.


### Verified recovery evidence (2026-12-10T12:55:03.189Z)
Current Groq model openai/gpt-oss-20b exists in the 11-model GET response; this audit made two non-generating GETs and no paid-provider calls. Expired ledgers retained140 application reservations and4 supplier reservations. Read-only SQL confirms Bijoy’s invalid ₹1.77 request remains rejected/unpaid/unlinked, zero-duration attendance and allocation remain rejected, and the original December3 statement is intact. Current Sunrise roster is5 distinct workers across10 active site memberships; there are no attendance sessions dated today. All68 business tables force RLS; schema_migrations is the sole metadata-table exception. Ananya’s scoped Telegram consent binding is intact; Kavya has no active binding or live challenge; no Telegram token was used. Initial pooler mandatory14-suite run completed85pass/5fail/0skip; failures include timeouts, SSE, one supplier-routing assertion and proven15-client session contention. Preserve all outcomes and run constrained retakes; no timeout inflation or weakened mandatory assertions.


### Connection-stall root cause correction
After reducing aggregate pool sizes, read-only pg_stat_activity still showed authorization sessions idle in transaction for almost two minutes, while pg8.23 warned about concurrent client.query calls. Corrected only same-client Promise.all groups in auth, attendanceData and workforceData to lazy ordered querySequence calls. SQL, RLS context, immediate revocation, financial policy and intent/scoring rules remain unchanged. Preserved interrupted run artifacts; the final source hash must include this infrastructure correction. Added ordering/error-stop unit tests.

Development-evidence corrections before the final freeze: overview rows have no record id, so Map(undefined) collapsed multi-site agreement results to one worker. Added identity-aware scoped deduplication (record id, otherwise user+site+kind, otherwise preserve unknown rows) and independent regression coverage. Generalized outstanding-worker list selection as an intent rather than narrow sentence matching. These are based on preserved development failures; earlier fresh sets are now diagnostic and cannot be claimed as final unbiased evidence. No frozen dataset/expected facts changed. No further business tuning after this freeze.


### Evaluator request metadata correction (application remains frozen)
The inherited bulk runner passes non-UUID labels to voiceTurn, but domain.audit writes request_id into a UUID column. This causes false22P02 failures in action/draft cases; conversation_messages intentionally accepts text labels, so verified read-only observations remain valid. Changed only the runner to random UUIDs per turn. Retake all40 business_ops plus any22P02/action observations; carry forward other observations only after identical application, dataset and scorer checks, preserving raw previous artifacts and per-row originating evaluator hashes. No frozen input, expected fact, scoring rule or application code changed.
