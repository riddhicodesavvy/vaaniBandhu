# Final functional closure

6 December 2026. Read work1.md, the latest implementation report, clean starting diff and checkpoint defa9d3. The approved design, navigation, microphone, palette and four registered languages remain frozen.

## Confirmed missing functionality and actual corrections

- Groq chat/translation imported the budget helper but did not reserve before HTTP. Restored per-operation enable gates and durable 1,200-output-token reservation before each inference, translation and repair request. The existing optional backup remains disabled. A focused test proves exhaustion/disable stops network calls. One observed pre-fix translation request was accounted for as one reservation; historical unlogged activity cannot be reconstructed.
- Confirmed voice actions left consumed draft bindings in the conversation/client. A subsequent leave request attempted to cancel the committed resume action. Clear completed bindings and safely handle already-consumed legacy bindings; other cancellation failures still fail normally.
- Mocked no-paid tests wrote network failures into the shared TTS circuit. Disable synthesis in that test bootstrap; its before/after hash check confirms the real circuit remains untouched. Reset only the proven contaminated circuit after successful real synthesis. No budget reset or key rotation.
- Agreement/event/adjustment tables were absent from SSE change fingerprints. Added them to the existing scoped fingerprint and verified worker/contractor invalidation against PostgreSQL.
- The adjustment proposal showed the original attendance card rather than an explicit revised breakdown. Existing cards now show recorded time, saved rate, original amount, two-hour/INR200 adjustment, actual reason, six payable hours and proposed INR600 before confirmation. Spoken statements include the adjustment, payment and outstanding balance. Existing duration controls/narrative presentation use localized hours/minutes; stored source transcripts and integer precision remain unchanged.

## Provider authorization and availability

Original ledger retained: 6 Groq chat reservations, 6/6 transcription, 20/20 Sarvam. It was not reset. The user explicitly approved a separate linked 24-hour supplemental allowance: 80 Groq calls/96,000 output tokens; 64 transcriptions/1,920 seconds, maximum 30 seconds each; 200 Sarvam chunks/80,000 characters. A subsequent within-total reallocation permits automated maxima 10 Groq, 17 STT, 32 Sarvam; total allowances did not increase. The main app retains 400-character chunks. Only the separate final acceptance server uses the supported 1,000-character chunk setting to conserve call count.

Groq models endpoint returned200 for the configured models. Real Whisper transcription and Sarvam synthesis returned usable results. Real Groq translation produced the scoped Bengali adjustment reason. Billing balances were not exposed by the non-generating models endpoint; successful generation demonstrates current availability, not an unlimited account balance. Backup account funding is still unavailable and failover remains off. Telegram and supplier spending/sending remain disabled.

## Attendance, agreement and adjustment verification

Existing start/break/resume/finish implementation was reused. Real database tests verify server timestamps, repeated breaks, automatic unpaid-break subtraction, paid-break policy, version/idempotency guards, cross-site overlap prevention and no worker duration entry. Effective-dated saved rates are configured once, snapshotted automatically, versioned and not retroactively replaced.

The exact requested adjustment instruction was verified against an isolated 8h × INR100 fixture: original INR800 remains recorded; two hours and INR200 are attributable corrections; six payable hours and INR600 are proposed/approved. Reason-free unchanged approval works. Missing reasons, excessive/negative payable time and punitive deductions are rejected. Worker access, registered-language explanation, recorded payment0, outstanding600 and private disputes remain separate from payment execution. PostgreSQL-backed worker and contractor SSE invalidations are asserted.

## Workforce regression results

The wage-question failure was a stale English expectation for an actually Tamil-locked fixture with translation deliberately unavailable. Tests now assert the exact wage/period in the protected source and pending payload, plus the correct native fallback status; accounting/role assertions remain.

The reminder failure reproduced at 48.2s. Replaced sequential per-candidate SQL with one transactional idempotent batch. Removed the batch's unnecessary notifications RETURNING to respect the existing service INSERT versus SELECT policies. A fresh-candidate test requires an actual notification and exactly one insertion across repeated enqueue. No RLS policy was broadened.

Final focused checks: **19/19 passed** — 10 attendance/agreement/SSE/voice-flow cases, 6 workforce regressions and 3 provider-budget cases. The final reminder regression passed under its original 30-second timeout. [Results](../artifacts/final-closure/final-results.json). Server/web TypeScript and production build passed. Existing import/bundle warnings remain.

## Actual live voice status

Live checks use offline Windows speech fixtures through actual browser MediaRecorder, real Groq STT and real Sarvam response audio. They do not establish human accent/device acceptance. The first run identified test-circuit contamination; a subsequent run identified the consumed-draft defect. After correction, the same persisted conversation successfully previewed/confirmed leave and answered another recorded question with native audio. Earlier failed evidence is retained.

A clean final 11-turn no-refresh check uses six already STT-validated transcripts and five new recorded utterances, with every response synthesized live. **Passed:** all 11 turns used one session without a refresh; all 11 real audio responses emitted native playing/ended events; the microphone remained enabled after every turn and recorded the final five utterances. Tasks → wages → start/confirm → break/confirm → resume/confirm → leave/confirm → another question completed. [Live evidence](../artifacts/final-closure/live-conversation.json). Do not infer a human all-spoken pass from synthetic audio or transcript input.

## Application and remaining blockers

Main app: http://127.0.0.1:5173/. Final code, provider balance, health and checkpoint are recorded in work1.md. Human continuous microphone acceptance in four languages, Telegram acceptance, manual rehearsal/video and submission remain operator work. No unrelated development, redesign, external messaging, purchases or payments were performed.

## Final reserved allowance

At the final ledger check: **79 Groq calls / 94,800 reserved-output-token units; 47 transcriptions (30s maximum each); 169 Sarvam chunks / 74,043 characters remain.** Expiry: **7 December 2026, 18:42:45 IST**. Automated use was1 Groq,17 STT and31 synthesis calls, within the approved reallocated caps. The earlier ledger is unchanged and retained separately; its unused capacity was not silently rolled forward.

Final runtime: API3100 and web5173 returned HTTP200 after restart. Temporary acceptance servers stopped. Main chunk size400 and Telegram outbound=false verified. Both isolated live attendance sessions were finished through the existing confirmation service, without speech requests or timestamp edits. Development stops after the local checkpoint; remaining allowance is reserved for operator acceptance and recording.
