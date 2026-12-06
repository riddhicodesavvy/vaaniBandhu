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
