# UI/UX specification
## Design system
Mobile-first responsive PWA, accessible high contrast, 48px touch targets preferred, keyboard focus, screen-reader labels, language selector with native script, reduced-motion support. Proposed palette: teal #0F766E, navy #172B4D, white #FFFFFF, slate #475569; amber for waiting, red for urgent, green for verified. Never rely on color alone. No autoplay without user gesture. Consistent central mic, visible listening/processing/confirmation/error states, stop/repeat controls, text/manual fallback. Separate demo banner on all emergency screens.

## Public/auth screens
Landing: concise value proposition, Telegram QR/link, optional PWA install, role sign-in. Enrollment: code, language, account activation; no self-selected elevated role. Firebase email/password demonstration sign-in; mobile/PIN deferred. Consent and privacy notice. Hospital staff assigned explicitly.

## Contractor pages
Home: site selector, mic, counts of workers/tasks/open incidents, notifications. Worker directory: searchable cards, ID/trade/site/availability, duplicate-name choices. Tasks: draft, assigned, in progress, blocked, submitted, completed tabs; task detail version/assignees/voice playback, edit/cancel/review. Clarifications: task-linked questions and replies. Safety: urgent alerts, hazard queue, teach-back and supervisor clearance separate. Wages/attendance (P0 read, P1 management), disputes P1. Materials and suppliers P1: evidence, dates, unknown prices, approval draft. Settings/account/language.

## Worker pages
Home: large mic, My Tasks, My Wages, My Attendance(P1), Messages, large emergency shortcut. My Tasks: cards with location/time/state, listen, ask, acknowledge, start, pause, submit; task detail approved safety instructions, teach-back, blocker. Wage card: period/regular/overtime/recorded payments/balance, audio readout; dispute P1. Emergency: clear real emergency call option and simulated report distinction, location consent, response timeline. History and settings.

## Hospital pages
Secure dashboard: incoming handovers, urgent queue, acknowledged/awaiting arrival; detail: SBAR-style reported facts, provenance, unknowns, listen, acknowledge, request info, accept/decline, arrival; never display wages or invented clinical values. Response history. Minimal Telegram alert opens authenticated authorized route, not bearer token link.

## UX acceptance
At 360px width no horizontal overflow; all core voice workflows executable without typing except secure authentication; visible record after action; ambiguous candidates shown and spoken; pending confirmation includes resolved identity/date/location; status distinguishes created/queued/delivered/read/acknowledged. Test keyboard and screen reader basics, language layout (Tamil/Bengali), no clip/truncation of critical content. Real-time fallback polling if needed. Use synthetic data and no decorative clinical claims.

## Approved demonstration behavior
P0 authentication is email/password only; label accounts as fictional demo identities. Do not show a functional phone/PIN login. Site/organization switching presents only verified memberships. Display current revision and independent comprehension/clearance states. A paused-for-reapproval task cannot present an enabled Start/Resume control. Notification cards must include uncertain/review-required independently of task commitment. Preserve visible simulation labels on every hospital/incident view.
