# VaaniBandhu V2 specification

29 November 2026. Binding input: the user-supplied V2 redesign request and the three-role blue, graphite and silver reference. This specification accompanies implementation; it is not completion evidence.

## Design and interaction

Mobile first at 320×568, 360×800, 375×812, 390×844 and 430×932. Use real browser content without phone frames. Background #080A0D, surfaces #10141B/#1C222C/#252C37, border #394351, blue #007BFF and accessible #0072DB→#0042CC, cyan #00C8FF, silver #ADB6C5/#CDD4DF, magenta #E91E83 and crimson #A80D43. Primary text #F8FAFC; secondary #B8C2D0. Rounded 16–24px surfaces, 4/8px spacing, minimum 48px essential targets, safe-area-aware navigation. Fonts are locally hosted Inter and Noto Sans Devanagari/Bengali/Tamil with bundled OFL licenses. No primary teal or green, fake statistics, external portraits, fake status bars or nonfunctional controls.

Three persistent destinations: Home, Voice Assistant, Account. Contextual screens retain microphone access. Browser navigation and refresh preserve a validated screen/workspace selection without persisting credentials. Worker home prioritizes greeting, today's actual task count, a 120–144px microphone, work/earnings/questions and SOS. Contractor home prioritizes voice, workers, assignments, attention and authorized wage reads. Hospital home prioritizes simulated incoming incidents, hear/acknowledge/speak and independent receipt/acceptance/transport/arrival states.

## Dependency ordered implementation plan

1. Shared tokens, typed records, navigation and accessible reusable primitives.
2. Mobile shell and worker screens; preserve manual operations in contextual views.
3. Global voice overlay with actual recording feedback, autoplay, repeat, correction, cancel and sequential mode.
4. Trusted routing context, site-timezone today filtering, human-readable clarification and session-bound spoken confirmation through existing idempotency.
5. Contractor/hospital screens and contextual actions; show only permitted known-state actions.
6. Saved locale persistence, four complete essential dictionaries, authorized content translation with source available and explicit unavailable states.
7. Conversational teach-back with source evidence and conservative assessment; comprehension remains independent of human clearance.
8. Isolated fictional V2 organization seed; never delete old data or enable outbound messaging.
9. Backend/security regressions, browser scenarios, all viewport/language checks, screenshots and reference comparison.

## Invariants

Firebase identity and verified memberships determine all authority. Supabase runtime RLS, transactional mutation/audit/outbox, task versions, independent revision-bound clearance, n8n and signed webhook stay intact. Spoken confirmation binds actor, organization, workspace, conversation, exact stored draft version/hash and expiry. Repeated confirmations reuse a stable logical idempotency key. Ambiguous drafts require selection. The model never selects identity/tenant or grants physical safety clearance.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## Required evidence and deliverables

Implementation report, voice-first acceptance report and responsive report accompany this file. Record actual results for the 22 user acceptance scenarios, existing tests, widths, keyboard/focus/touch targets, four languages and screenshots for three-role homes plus active conversation, duplicate-person clarification, spoken confirmation, worker details, teach-back, handover and account. Unverified items remain open; full P0 cannot be called GREEN while live Telegram parity is externally blocked.

## Implemented contracts

The PWA first uploads audio to authenticated POST /api/voice/transcribe, then submits its transcript and scoped conversation/focus to POST /api/voice/turn. Processing speech and Understanding therefore describe separate actual stages. Existing audio multipart /voice/turn remains supported for channel compatibility. Recording is explicitly activated, bounded to 30 seconds and stopped before provider processing. Hands-free turns use actual amplitude with a two-second silence boundary and restart only after response playback plus a short quiet interval.

GET /api/summary returns RLS-scoped database aggregates for home counts, using the site timezone for today. Wage amounts remain on the existing recent-auth-protected wage endpoint. PATCH /api/me/preferences persists a deliberate locale change; workspace selection is revalidated by server memberships. Authorized translations load when visible and reuse account/workspace-specific in-memory results; originals remain accessible and failures are explicit. No private records enter service-worker caches.

The safety implementation is a conservative vocabulary/literal-source evidence assessor, not an unrestricted semantic certification model. Uncertain or negative responses require human review. The assessment stores bounded statement/evidence history, and the current task revision is required. Physical inspection and supervisor approval are independent.
