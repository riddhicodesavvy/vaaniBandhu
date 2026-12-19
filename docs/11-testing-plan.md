# Testing and evaluation plan
## Required suites
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

| Test ID | Scenario | Expected |
|---|---|---|
| T01 | Two Rahuls | Clarification, zero mutation before selection |
| T02 | Same name wrong trade | Block or supervisor review, never guess |
| T03 | Missing location/time | Clarify/explicit default |
| T04 | Confirm draft then duplicate webhook | One task/outbox action |
| T05 | Stale confirmation | Reject, request current preview |
| T06 | Worker attempts contractor tool | 403 and no mutation |
| T07 | Contractor accesses other site | Denied |
| T08 | Hospital accesses wages | Denied |
| T09 | Task revised after acknowledgement | Version increment, relevant re-ack |
| T10 | Worker says done with 2 tasks | Clarify |
| T11 | Teach-back misses requirement | Incomplete, no clearance |
| T12 | Wage 15 vs 50 mishearing | Numeric readback |
| T13 | Urgent report unknown patient | Incident saved, simulated escalation, unknowns |
| T14 | Hospital no acknowledgement | Pending/failure, no ambulance claim |
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
| T16 | Duplicate status event | Idempotent status update |
| T17 | Outside messaging window | Approved template or PWA fallback |
| T18 | TTS/LLM/STT 429 or outage | Explicit error/fallback, no false success |
| T19 | n8n offline | Outbox persists, bounded retry or direct fallback |
| T20 | Network interruption | Honest unsent status; cached tasks P2 |
| T21 | All four languages | Valid STT/TTS samples, preserved critical values |
| T22 | Telegram→PWA→Telegram | Same task ID and updated state |
| T23 | Multiple incident witnesses P1 | Flag duplicates, preserve sources |
| T24 | Supplier API unavailable P1 | Label unavailable/cached; no invented quote |
| T25 | Cyberwave P2 | Virtual action bounded and state verified |

## Benchmark design
At least 100 labelled commands across four languages, including duplicate names, ambiguous references, numeric values, noisy audio, code-switching and malicious prompts. Use consented or synthetic recordings; label synthetic vs human. Separate held-out evaluation from prompt tuning. Report numerator/denominator, language-wise breakdown, errors and model/provider versions. Measure end-to-end latency median/p95; distinguish STT/LLM/TTS/network. Compare voice vs form completion time and error rate with small consented user study if feasible; no unsupported impact claims.

Targets (not results): intent ≥95%, entity resolution ≥95% on resolvable examples, zero wrong-person commits on ambiguity tests, zero unauthorized commits, zero duplicate task creations on retry tests, ≥90% workflow completion, 100% deterministic wage and critical-value preservation on defined tests. Report failed cases; do not hide exclusions. Test actual inbound Telegram separately from dashboard test events. Produce docs/TEST_REPORT.md, benchmark JSON/CSV and sanitized logs. Gate release on critical security/safety tests, not arbitrary aggregate pass rate.

## Additional mandatory P0 identity, idempotency, outbox and clearance tests
| ID | Scenario | Expected |
| --- | --- | --- |
| A01 | Same Firebase user in two organizations; arbitrary client organization/site | Global identity reused; only verified membership grants scope |
| A02 | Worker/contractor/hospital cross-tenant API and SQL operations | Denied with no mutation or response leakage |
| I01 | Concurrent identical HTTP keys/payloads | One mutation; identical durable response |
| I02 | Same scoped key, changed canonical payload | HTTP 409; no second mutation |
| I03 | Crash/rollback before commit | No mutation/reservation survives; safe retry |
| I04 | Response lost after commit | Replay original response, task and outbox IDs |
| I05 | Same key reused by another actor/org/operation | Correct separate scope; authorization checked |
| O01 | n8n and direct fallback claim concurrently | Exactly one live lease per notification |
| O02 | Unsent claim expires | Safely reclaim with new fencing token |
| O03 | Crash after provider acceptance before local success | Uncertain/review-required; no blind resend |
| O04 | Stale owner reports success after lease takeover | Rejected |
| O05 | Confirmed transient rejection | Bounded exponential retry; eventual dead letter |
| S04 | Teach-back passes without physical clearance | Start denied when clearance required |
| S05 | Task/checklist revised after clearance | Old approval revoked; affected work paused; reapproval required |
| S06 | Wrong-site or unauthorized supervisor approves | Denied; no clearance mutation |
| S07 | Reapproval and historical audit | New version-bound record; old history retained |

P0 must pass these tests and the original P0 workflow gates before prioritized P1 work begins. Email/password demo login and secure Telegram linking are mandatory; mobile/PIN is not a P0 test.
