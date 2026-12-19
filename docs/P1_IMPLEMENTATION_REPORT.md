# P1 implementation audit

30 November 2026. Scope: the existing PRD/TRD plus the user's sponsor authorization and Docker-only constraints. This audit supersedes the earlier broad statement that all P1 implementation was complete: the audit found and implemented missing application workflows. Test outcomes are recorded separately in `P1_TEST_REPORT.md`; live services are not inferred from fixture success.

| Requested feature | Actual implementation | Verification boundary |
| --- | --- | --- |
| Group task assignment | One shared task, explicit reviewed worker IDs, atomic per-worker assignments, locks and idempotency; manual and typed voice paths | Real scoped database tests; provider/model responses mocked |
| Worker recommendations | `/api/workers/recommendations`, operations screen; recorded active membership, availability, trade, shift window and conflicts, with exclusion reasons | Deterministic scoped tests; no invented performance rating or safety clearance |
| Availability management | Worker-owned unavailable periods, supervisor management, cancellation and assignment/shift conflict checks | Real scoped persistence and negative tests |
| Scheduling conflicts | Shared worker locks, overlapping task/shift checks, unavailable periods and task-revision checks; confirmations revalidate | Creation and revision rejection tests; no silent rescheduling |
| Attendance and shifts | Separate self-reported attendance and supervisor verification; planned shifts and cancellation | Actual records; neither automatically changes wages |
| Wage and overtime management | Confirmed updates of existing configured wage records; integer paise/minutes/basis-point arithmetic; immutable before/after versions, recent authentication | Exact calculations and duplicate confirmation tests; no payment or statutory-payroll claim |
| Wage disputes | Voice/manual questions, contractor response and explicit resolution; corrections use a separate confirmed wage update | Real records; resolution leaves wage amounts unchanged |
| Inventory management | Scoped material records, exact thousandth-unit quantities, versioned stock adjustments, immutable movements, nonnegative balance and low-stock internal events | Real adjustments, overdraw denial, history and authorization checks |
| Supplier discovery | Typed Crustdata company search, complementary Olostep search, bounded result counts and persisted research | Crustdata authentication/discovery live verified; Olostep scrape live verified; routine discovery uses mocks |
| Supplier comparison | Evidence URLs/timestamps, literal website facts, missing values, conflicting-price warnings, deduplication and source-claim labels | Mocked comparisons and actual Olostep response contract test; no live end-to-end supplier comparison claim |
| Procurement approval | Draft, Under review, Approved, Rejected, Cancelled; exact pending-action/hash/version binding, evidence freshness, history and internal outbox | Real transactions and adverse authorization/idempotency tests; no external order |
| Worker–contractor communication | Participant-scoped task messages, original language/text retained, optional labelled machine translation; existing clarification workflow retained | HTTP translation mocked; actual message storage and participant/tenant isolation tested |
| Deadline extensions | Worker request leaves task unchanged; supervisor review can create a checked task revision; wrong-assignment reporting also supported | Actual request/approval/idempotency tests; wrong-assignment acceptance does not silently reassign work |
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
| Simulated hospital coordination | Three fictional facilities per known demo/audit cohort, unknown/multiple affected people, duplicate review without merging, coordinator transfer to an available simulated facility; new handover starts pending | Actual records and active-facility isolation tests; no acceptance/transport/arrival implication or real dispatch |
| n8n automation | Existing six additive P1 workflows and scoped authenticated endpoints, leased internal dispatch; low-stock events join the internal outbox | Six workflows previously executed successfully; schedules remain inactive; positive backend enqueue/lease tests retained |
| Keploy regression | Docker-only app and fixture projects, strict TLS PostgreSQL passthrough, sanitized HTTP provider recordings | Accepted 29 case files fingerprinted and unchanged; final P1 image replay passed 29/29, with all accepted files unchanged |

## Architecture and security

`server/p1-operations.ts` supplies scoped reads, suggestions, server-derived previews and confirmed mutations. New action schemas reuse existing Firebase membership resolution, pending actions, canonical hashes, idempotency, audit and transactional notifications. New P1 events are internal-only. The global `SARVAM_SYNTHESIS_ENABLED` setting stays false, and Telegram outbound stays false.

Additive migrations create shifts, wage versions, materials/movements, task requests/messages, completion photos, affected people, duplicate reviews and transfer history. Tables force RLS; public/anon/authenticated get no application table access. Append-only history has no runtime UPDATE privilege. Composite foreign keys bind tenant/site/task/revision ownership. A transfer exposed a sibling-handover visibility hazard; the new RLS policy requires the active facility for facility staff. Coordinators use an advisory handover lock instead of gaining hospital-state UPDATE authority. Hosted security advisors reported no warning-level issues.

Task revision now checks both recorded unavailability and planned shift windows. Existing revision-bound comprehension/independent clearance, stale-preview rejection, generation guards and outbox fencing remain in place.

Photo upload is a separate explicit file-preview operation. It records evidence; it never submits or verifies task completion. Images remain in the private database and are not forwarded to a model, sponsor, Telegram or public object store. Canonical PNG is limited to 2 MB/2048 pixels per side; at most five images per worker/task. Ordinary users cannot edit retained evidence/history. Long-term image-retention administration is not implemented.

## UI and remaining boundaries

Site operations is a contextual Account screen, keyed by organization/site/facility; procurement remains contractor-only. Existing home navigation, graphite/blue/silver palette, persistent voice access and manual fallbacks are preserved. Four-language labels and safety notices accompany the new operations; browser test outcomes and device limits are in the test report.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## Feature-freeze manual-testing preparation — 30 November 2026

Sunrise Courtyard is a separate fictional organization with eight new dedicated Firebase identities. Actual password sign-in, Admin revocation-checked identity, scoped API reads and role boundaries passed for all 8; Chromium sign-in and connected role screens passed for all 8, with no horizontal overflow at 320/390/768 px. The idempotent seed was rerun and preserved all six seeded task states and both pending manual procurement scenarios. Passwords remain only in ignored local files; none are included here.

A separate actual HTTP rehearsal passed: comprehension did not grant clearance; start before supervisor returned 409; blocker/inventory/internal fixture procurement, private generated-PNG upload/retrieval, separate submission and supervisor verification, attendance/wages, simulated hospital receipt and sibling-facility isolation passed. Two bounded live Groq typed-text probes were performed: the first asked for required work details; the complete-instruction probe clarified the two Rahuls, selected Painter, previewed and committed only after bound confirmation. No microphone/STT or Sarvam synthesis acceptance is claimed. No new Crustdata/Olostep calls or real Telegram sends occurred.

Latest per-suite regression results: **76/76 passed, 0 failed**, assembled from the latest result for each suite across the combined run, focused rerun and channel run; these are not 76 tests in one combined run. The initial combined run was 67/73: an audit scheduling fixture reused an unsuitable calendar day (five failures including dependent tests) and one hosted automation test exceeded 30 seconds. The fixture now chooses a strictly later day, business rejection assertions remain unchanged, and focused verification passed 17/17 with a 60-second test harness timeout. The separate channel-fixture run passed 3/3. Earlier failed reports are retained.

Keploy **test-run-8: 29/29**, accepted files byte-for-byte unchanged; 49 recorded/report artifacts scanned, 0 findings; Windows root inventories unchanged with no matching Keploy root. Source scan: 313 tracked/unignored files, 0 findings. Both TypeScript checks and Vite build passed; existing non-blocking static/dynamic ProcurementScreen import warning remains. Existing n8n material workflow was manually executed twice (repeat enqueue 0); internal workflow stored in-app with zero external messages. Schedules remain inactive, and existing container identity/image/start time/network/volume are unchanged.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Evidence: artifacts/manual-demo/{account-verification.json,browser-results.json,journey-results.json,live-typed-voice-initial.json,live-typed-voice.json,seed-preservation.json,n8n-results.json,regression.json,focused-regression.json,channel-regression.json,final-test-summary.json}. Final guides: FINAL_FEATURE_INVENTORY.md, HACKATHON_DEMO_SCRIPT.md, DEPLOYMENT_READINESS_AUDIT.md, VERCEL_COMPATIBILITY_REPORT.md, HUMAN_ACCEPTANCE_TESTING.md, FINAL_INTEGRATION_CHECKLIST.md and DEMO_ACCOUNT_GUIDE.md. **Gate remains YELLOW / conditional local-demo GO; human/device/channel/retention acceptance and production readiness remain pending.**
