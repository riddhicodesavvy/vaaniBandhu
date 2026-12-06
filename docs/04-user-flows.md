# User flows and edge cases
## Enrollment
Contractor/admin creates site-scoped invitation with predefined role and expiry. Worker redeems invitation or requests membership via site code; pending requests require authorized approval. Link Telegram number by one-time challenge from authenticated account, normalized E.164/provider ID, unique active mapping. Never trust forwarded audio as identity. Shared phone: explicit secure account switch; wage info requires recent auth. Hospital staff assigned to fictional facility by administrator. PIN must not be spoken or transmitted in Telegram chat; use secure portal. Use seeded fictional identities for demo.

## Contractor assignment (happy path)
1. Speak in Tamil via Telegram or PWA. 2. STT → intent and slots. 3. Search authorized directory, exact ID preferred. 4. Two Rahuls? Read name/trade/site choices; wait. 5. Ask for missing task/site/schedule; no guessed safety procedure. 6. Check availability, qualifications and conflicts. 7. Read back recipient, work, site, date/time, safety template and any unknowns. 8. Explicit confirmation tied to draft version. 9. Transaction creates task, assignment, audit and outbox. 10. Worker receives translated card/voice and contractor sees queued/delivered/ack status separately.

## Worker task lifecycle
New assignment → acknowledged → in progress → submitted for review → completed. Blocked/paused can return to in progress after resolution; contractor may request rework. Cancelled terminal; revision retains prior version and resets relevant acknowledgement. Worker can ask what is due, repeat audio, clarify missing materials, report wrong assignment or extension (P1). “I'm done” with multiple active tasks requires clarification. Completion evidence if required; photo P1. High-risk task start requires approved safety template and supervisor clearance, not AI judgement. Teach-back compares approved concepts and requests missing ones; repeated failure escalates. Receipt/read/acknowledgement/comprehension/clearance are distinct.

## Wage and attendance
Seed regular hours/rate and overtime multiplier with explicit demo policy. Worker asks earnings; retrieve own records, calculate in integer minor currency units. Contractor records hours P1; clarify replace vs add. Worker raises dispute; record claimed and existing value, notify contractor, resolve with reason and version history. No actual payment. No claims of statutory compliance absent verified policy.

## Incident and hospital
Hazard without injury goes to site supervisor. Urgent report immediately creates simulated incident with reporter, site, observed facts and unknown patient allowed; display real emergency call shortcut separately. Do not delay seeking real help. Parallel notifications to authorized coordinator and configured simulated hospital. Hospital handover contains reported facts, source, unknown clinical fields and requested coordination. Hospital opens authenticated portal from minimal Telegram alert; acknowledges/requests info/accepts/declines; verified transport and arrival separately recorded. Conflicting witness reports retained, not overwritten. Multiple victims and duplicate merge review P1. Timeout: record failure, retry boundedly, alert coordinator; never claim ambulance is coming. No auto-routing based on nearest alone. Three fictional facilities in P1; selection via configured capability/availability and coordinator, not live claims.

## Exception matrix
| Scenario | Required result |
|---|---|
| Two identical names / uncertain transcription | Clarify with scoped candidate IDs; no mutation |
| Missing schedule/site | Ask or explicitly confirm configured default |
| “Same as yesterday” | Retrieve task/version, confirm copy |
| “Tell Rahul lunch is ready” | Message, not task |
| “Cancel that” | Cancel identified pending draft; clarify if multiple |
| Group assignment P1 | Preview eligible recipients/count, confirm, per-worker IDs |
| Concurrent updates | Version conflict; reload/reconfirm |
| Duplicate webhook | Same inbox ID, no duplicated business action |
| Old reply/expired confirmation | Resolve referenced task; no stale action |
| Lost network | Cached/manual fallback; do not claim sent |
| Provider failure | Error status and retry; no invented success |
| Hospital decline/no response | Notify coordinator; no false dispatch |
| Unknown patient/multiple reports | Preserve provisional ID and source; human merge |
| Misheard number/date | Read back critical values |
| User switches language/channel | Keep authorized context; use same pending action ID |

## Revised consistency and safety flows
Identity is global. Contractor/worker profiles are scoped by organization/site; hospital staff additionally require facility membership. Enrollment can attach an authenticated global user only to an invitation's predetermined scope/role. Initial demo users are seeded using Firebase email/password; no PIN login.

A mutation sends a stable idempotency key for the user's logical operation. Repeating the same payload returns the original stored response; changing payload under the same key returns 409 and requires a new preview/key. Confirmation consumes the exact draft ID, payload hash and revision inside the mutation transaction. A generic yes never chooses between multiple pending drafts.

Before high-risk start/resume: retrieve assignment revision and approved checklist version, retrieve independent supervisor clearance, then atomically validate current authority and nonrevoked matching clearance. Teach-back is a separate formative record. Relevant edits revoke clearance and require new approval before resuming.

Notification events remain queued until exclusively claimed. On confirmed transient rejection, retry with bounded backoff. On unknown provider acceptance, show uncertain/review-required; do not automatically send a second notification. Losing the HTTP response after a committed task does not create a second task on retry.
