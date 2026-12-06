# VaaniBandhu V2 voice-first acceptance report

29 November 2026. Actual local implementation evidence. Full P0 remains NOT GREEN because Telegram outbound is externally blocked. Browser/device/provider limits below apply.

| Requested acceptance criterion | Actual evidence | Disposition |
| --- | --- | --- |
| 1 Immediate worker microphone | 18 real role-home viewport measurements; initial voice entry visible | Passed |
| 2 Today's tasks without name/ID | Actual browser recording decoded by Groq; scoped today records included the fresh assignment | Passed |
| 3 Automatic spoken response | Actual HTML media play completed successfully with Sarvam bytes; playback counter assertion | Passed |
| 4 Voice acknowledgement | Recorded acknowledgement → stored preview → recorded yes committed | Passed in worker journey before interruption |
| 5 Assign one of two Rahuls | Actual spoken assignment returns two human name/trade choices | Passed |
| 6 Verbal clarification | Recorded Painter response resolves the authorized painter, not the mason | Passed |
| 7 Verbal confirmation | Recorded yes confirms exact stored create_task payload and selected recipient | Passed |
| 8 Correct worker account | Worker signed in independently and opened that assignment by its stored identity; title assertion permits STT capitalization | Passed before interruption |
| 9 Voice blocker | Actual blocker recording plus recorded yes committed; start resumed afterward | Passed before interruption |
| 10 Conversational teach-back | Approved source read, recorded explanation and explicit confirmation; evidence recorded for current revision | Passed before interruption |
| 11 Independent supervisor clearance | Start absent before comprehension and still absent after it; separate supervisor approval; Start then available | Passed |
| 12 Worker submission and contractor verification | Actual finished/yes committed; supervisor UI verification was clicked; fresh authenticated read confirms completed state and separate comprehension/approval records. Preserved manual browser lifecycle also passes | Passed with staged recovery evidence |
| 13 Earnings through voice | Actual recording returns recorded 855.00 earned and 355.00 balance | Passed |
| 14 Simulated incident reaches authorized hospital | Actual worker report through UI; separately signed-in authorized hospital opens the new handover | Passed |
| 15 Hospital hears/acknowledges | Actual Sarvam handover readout; recorded receipt command → exact preview → recorded yes; receipt acknowledged while other states remain separate | Passed |
| 16 Role interfaces at 320/360/390/430 | Three roles × six home widths, including 375 and desktop | Passed |
| 17 Contextual microphone | 288 rendered route/language/width checks; exercised detail, form and confirmation voice controls | Passed within stated coverage |
| 18 No horizontal overflow | Zero overflows in 18 home + 288 contextual measurements | Passed within stated coverage |
| 19 Essential controls in four languages | Native dictionaries, no silent essential English fallback in dictionary test; rendered four-language matrix passes | Passed; no linguistic certification |
| 20 Duplicate confirmation | Actual repeated yes returns same result; concurrent session/hash/actor idempotency regression | Passed |
| 21 Cross-tenant access blocked | Backend negative authorization/RLS and HTTP scope tests | Passed |
| 22 Backend/security regression | Full 61/61; final API/voice subset 19/19; webhook 10/10; type/build/secret checks | Passed as described; no second full-suite claim |

## Evidence and method

Main evidence is in artifacts/v2: integration-results.json, final-api-voice-results.json, webhook-results.txt, browser-results.json, enrollment-browser-results.json, voice-browser-results.json, worker-hospital-browser-results.json, finish-browser-results.json, contractor-voice-evidence.json, worker-hospital-voice-evidence.json, sequential-voice-evidence.json, voice-turn-log.jsonl, responsive-measurements.json and screen-language-measurements.json. The final completion/hospital follow-up passes (1/1). The interrupted worker test remains recorded as failed; its earlier successful steps and persisted completion are documented separately. Old failed aggregate files remain available; they are not presented as clean full-suite results.

Speech fixtures are fictional Windows-generated WAVs injected only as the browser microphone source. Browser MediaRecorder, media inspection, authenticated upload, live Groq Whisper, scoped domain services, Sarvam synthesis and real HTML media playback are used. Providers/domain responses are not mocked. The fixtures do not establish accuracy for human accents, construction-site noise or real microphones.

The long worker journey successfully committed acknowledgement, current-revision teach-back, start, blocker, resume and submission. It was interrupted while waiting for the supervisor confirmation dialog to close: total reported elapsed time 24.2 minutes against a 600-second deadline, with database connection-close messages. The exact cause of the elapsed-time discrepancy is not established. API and Vite remained healthy afterward. Fresh authenticated reads proved the task was already completed, including comprehension and independent clearance evidence. A smaller follow-up verifies the remaining workflow. Do not describe the interrupted monolithic test as a passed test.

## Practical hands-free mode

The real sequential test records one request, stops its track, obtains a real spoken response, waits for its ended event, and records again only afterward. Measured quiet interval was approximately 457ms. Stop ends all captured tracks. Microphone denial produces a localized message, leaves recording off, and offers an enabled text input/send path. This is sequential turn taking, not full duplex, and physical echo/noise testing remains outstanding.

## Preserved boundaries and remaining limits

The model cannot select identity/tenant or grant physical safety clearance. Safety assessment uses bounded literal/approved vocabulary evidence and requests human review for uncertainty; unfamiliar valid phrasing can need review. Machine translation remains unreviewed; source records are retained. Autoplay restrictions have a visible replay fallback. Actual Android/iOS hardware, human screen readers, human multilingual comprehension, background suspension, offline mutations and production throughput are not established by these tests. Wage editing, attendance, disputes, procurement, payment and real emergency dispatch remain outside implemented scope.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## Final correction uncovered by acceptance

The first hospital speech follow-up treated “Acknowledge receipt of this handover” as a read, then correctly rejected yes with NO_SPOKEN_PREVIEW. Explicit hospital receipt intent now creates a scoped handover_event draft and still requires confirmation. Native English/Hindi/Bengali/Tamil button wording is covered by the intent regression. A fresh actual-speech hospital follow-up passes. The regression compares acceptance, transport and arrival to their original values rather than assuming every initial state is called unknown: acceptance starts pending.

## Final verification disposition

The final API/voice subset passes 19/19. The refreshed contractor speech test passes 1/1 with the same pending draft recovered after page reload, exact spoken confirmation, repeated-confirmation replay and actual autoplay. The completion/earnings/hospital recovery passes 1/1. The sequential and permission-denial scenarios passed in the retained voice-browser run. The language/detail follow-up passes 20 hospital-detail measurements across four languages and five widths, with targets at least 48px and no overflow. These are staged verified scenarios, not a claim that the interrupted long worker test passed. The recovery scenario is now named tests/browser/v2-voice-recovery.spec.ts and follows the worker journey in the serial browser suite.

All requested screenshot categories exist at 390px and 1366px: three role homes and Accounts, active conversation, duplicate-worker clarification, spoken preview/completion, worker task details, safety teach-back and hospital handover. The refreshed-preview evidence is contractor-voice-evidence.json; the earlier assignment used for the independent worker-account check is retained as contractor-voice-evidence-before-refresh-test.json.
