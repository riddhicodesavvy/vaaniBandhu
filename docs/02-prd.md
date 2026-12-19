# Product requirements document
## Product decisions
Two equal channels: PWA and Telegram; optional PWA installation. Four languages: en, hi, bn, ta. Contractor, worker and hospital roles; no public role self-escalation. Contractor enrollment and self-registration with a site code (pending approval). Firebase email/password authentication for P0 demonstration accounts; mobile-number/PIN authentication is deferred. No paid SMS. Voice notes default on Telegram, text on request; hospital Telegram minimal alerts and authenticated portal links only. PWA supports push-to-talk and sequential hands-free turns with explicit activation; full-duplex low-latency conversation P2. Private Telegram bot with linking-only long polling. Three fictional hospitals by P1 (one minimum for P0). No real medical data or money movement.

## P0 — core capabilities
| ID | Role/module | Requirement | Acceptance |
|---|---|---|---|
| C01 | Contractor | Worker directory, enrollment, unique IDs, trade, site, language, availability | Two same-name workers are distinguishable; unauthorized sites excluded |
| C02 | Contractor | Individual voice assignment, multi-turn missing-field clarification, preview/confirm | One confirmed command creates exactly one correct assignment |
| C03 | Contractor | Translate instructions, edit/reschedule/cancel, notify worker | Version history retained; revised task needs acknowledgement |
| C04 | Contractor | Monitor progress, verify completion, request rework | Worker submission does not automatically close task |
| C05 | Contractor | Worker questions, blockers, incident alerts, safety announcements | Linked records appear in correct dashboard; stop-work alerts scoped to site |
| W01 | Worker | Voice assistant, Tasks to Do, new task notifications, listen in native language | Telegram-created task is visible on PWA |
| W02 | Worker | Ask questions, request clarification, acknowledge task | Unknown information triggers request, not invention |
| W03 | Worker | Teach-back against approved safety checklist | Missing concept detected; comprehension is not physical clearance |
| W04 | Worker | Start/pause/block/submit completion by voice | Valid transitions only; ambiguous task clarified |
| W05 | Worker | Read wages and overtime | Deterministic calculation from seeded/configured records; no hallucinated values |
| W06 | Worker | Report hazard or injury for self/others, track response | Immediate simulated urgent report, unknown patient allowed |
| H01 | Hospital | Secure simulated incident queue, translated SBAR-style summary, spoken readout | Only assigned handovers visible; clinical unknowns explicit |
| H02 | Hospital | Acknowledge, request information, accept/decline, record verified transport/arrival | Receipt is not ambulance dispatch or acceptance |
| H03 | Hospital | Authorized coordinator communication, incident history | Responses synchronize without exposing wage or unrelated medical data |
| TG01 | Shared | Telegram bot private chat, secure account link, enrollment, opt-in | Unlinked sender cannot act; role comes from database |
| WA02 | Shared | Incoming voice/text, audio reply, text on request, interactive options | Four-language supported samples; audio playable |
| WA03 | Shared | Multi-turn actions, task and emergency notifications, delivery status | Telegram/PWA share IDs and state; no duplicate actions |
| WA04 | Shared | n8n routing, webhook signature validation, template/window handling | Valid webhook accepted, invalid rejected, retries deduplicated |
| S01 | Shared | Auth, role/tenant authorization, persistent records, audit, realtime | Cross-role/site negative tests pass |
| S02 | Shared | STT, TTS, LLM structured tools, memory, ambiguity/confirmation | Tool allowlist and server policy gate enforced |
| S03 | Shared | Mobile PWA, accessible manual fallbacks, basic tests | Core operations usable even if AI unavailable |

## P1 — competitive capabilities
- Contractor: group task assignment; eligible worker suggestions; schedule conflicts; attendance/shifts; voice wage and overtime updates; disputes and resolution; inventory; Crustdata discovery; Olostep evidence comparison; procurement drafts; Bitsbee Ops remote approvals.
- Worker: attendance queries; voice wage dispute; translated voice messaging; extension requests; wrong-assignment reporting; photo evidence; personal work/wage history.
- Hospital: three simulated facilities; timeout/retry/escalation; duplicate incident review; multiple affected persons; unknown identity; transfer coordination.
- Telegram: group assignments (individual recipients, not Telegram group API dependency), attendance/wage/disputes, photo evidence, consent-based location, reminders, translated relay, supplier discovery, approved templates, secure links, retry and deduplication.
- Shared: n8n task/incident/wage workflows, Keploy regression, external failure handling, multilingual benchmarks, security and synchronization tests; Bitsbee Tree onboarding and Hooks awareness campaigns (outside core runtime).

## P2 — stretch goals
Cyberwave interactive virtual machinery, voice-controlled simulated robot, multilingual practical training, simulation scoring and personalized curriculum; full-duplex voice, interruption, automatic language detection, code-switching, noise handling, live Telegram calling if eligible, translated calls, telephony and secure phone identification; offline cached tasks and routine queue, extra languages, competency profile, Crustdata employer discovery, Telegram training links, advanced media, .xyz domain if awarded.

## Priority corrections (safety dependencies)
Even though richer duplicate incident review, templates, retry and conflict handling are listed in P1, P0 must implement minimal webhook idempotency, safe notification failure tracking, basic schedule/qualification validation, unknown patient identity and approved-template fallback. Advanced versions remain P1. No feature count is a completion metric; use tested workflows.

## Acceptance gates
P0: contractor assigns by Telegram with duplicate-name clarification; worker sees task in both channels, listens, completes teach-back, starts and submits; contractor verifies; simulated incident reaches assigned hospital portal and acknowledgement returns. Negative authorization and retry tests pass. P1: advanced flows and live sponsor probes evidenced; no fake integrations. P2: isolated simulation and optional features tested independently. Any unmet gate must be labelled incomplete.

## Approved P0 architecture and priority contract
Firebase email/password is the P0 demonstration authentication method; mobile/PIN is deferred. Real roles come only from verified organization and site/facility memberships. Global identity is not tenant ownership. Worker, contractor and hospital profiles are tenant-scoped.

C02/C03/W04 require persistent HTTP idempotency and version-bound confirmations. A relevant task/checklist revision revokes clearance; W03 comprehension never substitutes for supervisor clearance. Starting or resuming clearance-required work checks current assignment revision, immutable checklist version and current authorized supervisor approval.

WA03/WA04 require exclusive leased notification ownership shared by n8n and the backend. Unknown provider acceptance is visibly uncertain and must not automatically resend. Exactly-once internal mutation is required; exactly-once external delivery is not claimed.

P0 is mandatory. Only after all P0 acceptance criteria pass, prioritize P1 group voice assignment, enhanced availability/conflict detection, voice wage disputes, n8n automation, Keploy and quantitative multilingual evaluation, in that order subject to dependencies. Basic qualification/conflict validation and essential n8n integration remain P0. Remaining sponsor integrations follow this subset. P2 is optional; Cyberwave virtual training is preferred.
