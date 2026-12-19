# VaaniBandhu V2 responsive and accessibility test report

29 November 2026. Actual local Chromium browser results; no physical-device or full WCAG certification claim.

## Verified coverage

| Check | Result | Evidence |
| --- | --- | --- |
| Three V2 role homes at 320×568, 360×800, 375×812, 390×844, 430×932, 1366×900 | 18/18 measurements passed | artifacts/v2/responsive-measurements.json |
| Worker six, contractor eight and hospital four contextual screens × English/Hindi/Bengali/Tamil × 320/360/390/430 widths | 288/288 measurements; zero horizontal overflows | artifacts/v2/screen-language-measurements.json |
| Initial home voice entry within viewport; bottom navigation targets ≥48×48px; #080A0D background | Passed for all 18 home measurements | Responsive browser test |
| Persistent native Home/Voice/Account and microphone at every tested contextual route | Passed in the 288-check matrix | Accessibility browser test |
| Account route survives refresh | Passed for all three V2 roles | Responsive browser test |
| Modal keyboard focus containment, Escape, focus return, reduced-motion styling | Passed | v2-accessibility.spec.ts |
| Voice input usable at 390×440 reduced viewport; 200% root text at 320px without overflow | Passed | screenshots/text-size-200-percent.png |
| Hospital detail, four languages × 320/360/390/430/1366 widths | 20/20; no overflow; contextual targets ≥48px | hospital-detail-measurements.json |
| Permission denial offers text fallback and never claims recording | Passed | voice-browser-results.json |
| Actual sequential recording/playback separation and Stop | Passed | sequential-voice-evidence.json |

The rendered screen matrix covers home, task lists, workers, attention, questions, earnings, safety, handover lists and Account as authorized for each role. Task and handover details, confirmation and teach-back are additionally exercised in workflow tests. This does not mean every possible form/value combination has been tested in all four languages.

## Actual screenshots

The local directory artifacts/v2/screenshots contains role homes at all six sizes and Account at 390 and 1366 for worker, contractor and hospital. Interaction screenshots use 390 and 1366 suffixes: active-voice-conversation, duplicate-worker-clarification, spoken-confirmation-preview, spoken-confirmation-completed, worker-task-details, safety-teachback and hospital-handover. See the acceptance report for which workflow evidence has reached a complete pass.

| Role | Mobile | Desktop |
| --- | --- | --- |
| Worker | [390px](../artifacts/v2/screenshots/rahul-painter-390.png) | [1366px](../artifacts/v2/screenshots/rahul-painter-1366.png) |
| Contractor | [390px](../artifacts/v2/screenshots/contractor-390.png) | [1366px](../artifacts/v2/screenshots/contractor-1366.png) |
| Hospital | [390px](../artifacts/v2/screenshots/hospital-390.png) | [1366px](../artifacts/v2/screenshots/hospital-1366.png) |

Screenshots are real implemented pages. Fixed bottom navigation stays available while longer content and dialog interiors scroll; full-page captures can show navigation over the content visible at the original viewport position.

## Reference comparison

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Intentional differences: neutral initials and Lucide icons replace unprovided photographs; no device frames/camera/status bar; actual names, counts, schedules and recorded wage totals replace sample values. The blue gradient starts darker (#0072DB) to give white text about 4.74:1 contrast. Worker-panel shading and light-card text were adjusted for readability. Native labels wrap instead of clipping; the compact layout permits scrolling. The implementation is a close design adaptation, not a pixel-identical reproduction.

## Failures investigated

Earlier matrix runs stalled when switching from Bengali to Tamil and emitted many translation HTTP 429 responses. Offscreen incident cards were all requesting translation. Visible-only loading, scoped in-memory request deduplication and a separate translation rate bucket remove that burst; the complete refreshed matrix passes without the earlier HTTP error stream. The evidence establishes the passing current behavior; the earlier stalled preference request was not independently captured to prove its exact timing.

An enrollment test expected English while a previous test had persisted another locale. It now selects its test locale deliberately, and the full invitation/signup/approval journey passes. A role-home assertion was updated to inspect the staff name on Account while the hospital home correctly prioritizes the facility. A task-recipient assertion was made case-insensitive because STT preserved the spoken title with different capitalization. These changes retain the business assertions.

## Practical limits

Chromium emulation is not testing an inexpensive Android handset, iOS autoplay behavior, a hardware microphone, human accents/noise, an actual software keyboard or a human screen-reader session. Reduced viewport height simulates keyboard space. Touch-target and focus assertions cover the specified essential controls and exercised dialogs, not an independent certification audit. Voice providers and translations can be unavailable/rate-limited; localized fallback and source records remain accessible. Additional device and assistive-technology testing remains advisable before production.

Final screenshot review also widened contextual action wrapping so hospital detail labels remain whole words instead of being forced into three narrow columns. The additional 20-detail check passes, and both hospital-handover screenshots were refreshed afterward.
