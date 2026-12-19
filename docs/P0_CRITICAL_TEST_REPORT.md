# P0 critical acceptance report

29 November 2026. Isolated fictional audit accounts and records; real Telegram outbound disabled. No P1, paid service, production number registration, deployment or real emergency dispatch. Local evidence under `artifacts/p0-audit/` is intentionally not a public credential bundle.

Release decision: **YELLOW**. Mandatory acceptance remains unverified; P1 is not authorized.

## Method and evidence boundaries

Reviewed numbered PRD/TRD/security/test documents, architecture decisions, previous V2 acceptance and V2 specification. Existing implementation and prior green test counts were treated as claims to challenge. Baseline failures and original source snapshots remain in source-baseline.json, source-before-remediation, baseline-*.json and prior-v2. Baseline integration passed 64/64 while newly added negative tests exposed defects; passing prior tests did not establish P0 acceptance.

There are separate legacy, V2 and security audit organizations/accounts. Firebase passwords stay under ignored .secrets/p0-audit. Tests use VB_AUDIT_ISOLATED=true. No audit business fixture intentionally targets a main demo organization. Final protected-business snapshot: {"unchanged":true,"changedTables":[]}. Outbox/background timestamps are not in that protected business digest.

## Findings and fixes

| ID | Severity | Observed failure | Remediation / evidence |
| --- | --- | --- | --- |
| F01 | P0 CRITICAL | Disabled linked identity could commit a Telegram confirmation | Revalidate Firebase enabled/revoked state on inbound identity and outbound delivery. Before: artifacts/p0-audit/baseline-disabled-channel.json. After: artifacts/p0-audit/remediation-disabled-channel.json. Targeted regression evidence recorded. |
| F02 | P0 HIGH | Invented worker discriminator could select an ambiguous or nonexistent spoken worker | Resolve only spoken name/trade evidence; keep verified selection through clarification. Before: artifacts/p0-audit/baseline-entity-resolution.json. After: artifacts/p0-audit/remediation-entity-resolution.json. Targeted regression evidence recorded. |
| F03 | P0 HIGH | Explicit consent and cancellation variants failed | Anchored multilingual consent; qualified/uncertain yes cannot authorize. Before: artifacts/p0-audit/baseline-probes.json. After: artifacts/p0-audit/final-probes.json. Targeted regression evidence recorded. |
| F04 | P0 HIGH | Contradictory safety explanation was recorded as comprehension | Reject contradictory evidence; incomplete/unrecognized phrasing requires human review. Independent physical clearance remains separate. Before: artifacts/p0-audit/baseline-adversarial.json. After: artifacts/p0-audit/final-conversation-guards.json. Targeted regression evidence recorded. |
| F05 | P0 HIGH | Silent recording could become hallucinated Yes through STT | Decode and reject empty-energy recordings before provider inference. Does not establish noise/ASR robustness. Before: artifacts/p0-audit/baseline-adversarial.json. After: artifacts/p0-audit/final-conversation-guards.json. Targeted regression evidence recorded. |
| F06 | P0 HIGH | Extreme integer wage inputs rounded outside safe paise range | Validate numeric operands and use bounded BigInt arithmetic before returning Number. Before: artifacts/p0-audit/baseline-adversarial.json. After: artifacts/p0-audit/final-conversation-guards.json. Targeted regression evidence recorded. |
| F07 | P0 HIGH | Corrections lost fields or left prior binding executable | Reconstruct exact owned draft, cancel superseded preview, preserve proposal and require complete reviewed preview. Before: artifacts/p0-audit/baseline-amendment.json. After: artifacts/p0-audit/conversation-stress.json. Targeted regression evidence recorded. |
| F08 | P0 HIGH | Status/date questions could route incorrectly, including false completion proposal | Deterministic high-confidence reads; site calendar dates and scoped records; truthful unavailable contractor profile. Before: artifacts/p0-audit/baseline-probes.json. After: artifacts/p0-audit/final-probes.json. Targeted regression evidence recorded. |
| F09 | MEDIUM | Stalled request left voice UI understanding indefinitely | Bound request/config deadlines; display retry and preserve manual fallback. Before: artifacts/p0-audit/baseline-browser-faults.json. After: artifacts/p0-audit/remediation-browser-faults.json. Targeted regression evidence recorded. |
| F10 | MEDIUM | Consumed LINK code could be reused by same sender | Reject consumed one-time link command; gateway receipt replay stays idempotent. This strengthens the previous test expectation. Before: artifacts/p0-audit/baseline-integration.json. After: artifacts/p0-audit/conversation-channel-regression.json. Targeted regression evidence recorded. |
| F11 | LOW | Initial service response contained Date objects whereas replay contained JSON strings | Normalize initial and replay service body to the same JSON representation; HTTP wire values were already equivalent. Before: artifacts/p0-audit/conversation-regression.json. After: artifacts/p0-audit/conversation-stress.json. Targeted regression evidence recorded. |
| F12 | P0 CRITICAL | Late older model turn overwrote newer preview and Yes committed wrong location | Reserve turn generation, compare-and-swap publication, cancel orphan preview, atomically lock/check session during confirmation, require exact browser reviewed binding. Before: artifacts/p0-audit/baseline-slow-turn-race.json. After: artifacts/p0-audit/remediation-slow-turn-race.json. VERIFIED. |
| F13 | P0 HIGH | Worker question could not produce confirmable preview | Only attach expectedVersion when the strict action schema declares that field. Before: artifacts/p0-audit/final-voice-browser.json. After: artifacts/p0-audit/final-shared-journey.json. VERIFIED IN SHARED JOURNEY. |
| F14 | MEDIUM | Unavailable translated readback was mislabeled as a successful machine translation and lost its source | Propagate read-layer translation status and verified source through the voice envelope; reject unavailable notices in benchmark success checks. Baseline Tamil probe was adjudicated PARTIAL, preserving its original overbroad PASS label separately. Before: artifacts/p0-audit/baseline-translation-envelope.json. After: artifacts/p0-audit/remediation-translation-envelope.json. Targeted regression evidence recorded. |
| F15 | MEDIUM | Long spoken responses silently sent only the first 2400 characters | Reject over-limit synthesis without a provider call instead of silently clipping; full visible text/manual fallback retained. Complete long-form spoken readback remains an acceptance gap; chunking is not implemented. Before: artifacts/p0-audit/baseline-speech-length.json. After: artifacts/p0-audit/remediation-speech-length.json. Targeted regression evidence recorded. |

## Execution ledger

| Run | Tests | Pass | Fail | Skipped |
| --- | --- | --- | --- | --- |
| baseline-integration.json | 64 | 64 | 0 | 0 |
| baseline-adversarial.json | 10 | 4 | 6 | 0 |
| baseline-amendment.json | 11 | 0 | 1 | 10 |
| baseline-channel-authorization.json | 1 | 0 | 1 | 0 |
| baseline-entity-results.json | 1 | 0 | 1 | 0 |
| baseline-race-results.json | 1 | 0 | 1 | 0 |
| final-integration.json | 281 | 281 | 0 | 0 |
| final-dependent-voice.json | 33 | 33 | 0 | 0 |
| final-conversation-guards.json | 34 | 34 | 0 | 0 |
| final-race-guards.json | 2 | 2 | 0 | 0 |
| baseline-translation-results.json | 1 | 0 | 1 | 0 |
| final-translation-guards.json | 16 | 16 | 0 | 0 |
| baseline-speech-length-results.json | 1 | 0 | 1 | 0 |
| final-speech-length-results.json | 1 | 1 | 0 | 0 |

These runs overlap and must not be added as unique tests. The broad 281-test run predates final entity/conversation guard changes. final-conversation-guards and final-race-guards are the subsequent affected regressions. Original failed artifacts are retained.

| Run | Expected passes | Unexpected | Skipped | Flaky |
| --- | --- | --- | --- | --- |
| baseline-contractor-browser.json | 1 | 0 | 0 | 0 |
| baseline-browser-faults.json | 3 | 1 | 0 | 0 |
| final-browser.json | 16 | 3 | 0 | 0 |
| remediation-browser-faults.json | 4 | 0 | 0 | 0 |
| axe-browser-results.json | 1 | 0 | 0 | 0 |
| long-name-browser-results.json | 1 | 0 | 0 | 0 |
| final-recording-playback-faults.json | 2 | 0 | 0 | 0 |
| final-voice-browser.json | 1 | 2 | 0 | 0 |
| final-shared-journey.json | 2 | 1 | 0 | 0 |
| final-recovery-browser.json | 1 | 0 | 0 | 0 |
| final-continuity-browser.json | 1 | 1 | 0 | 0 |
| final-hindi-browser.json | 0 | 1 | 0 | 0 |

Browser failures in earlier aggregates are not relabeled as passes. Contractor clarification was rerun after entity enforcement. Worker question rejection was traced to a strict-schema field mismatch. Earlier recovery failures depended on an incomplete parent journey. The latest full shared contractor/worker/hospital journey passed both tests; its separate recovery test initially failed because it searched the obsolete setup-task title. Recovery now requires the exact spoken assignment ID and writes separate evidence; its rerun is listed independently. Original failures are retained. Exact voice-created incident continuity is independently checked in shared-incident-continuity.json; selected-Hindi readback outcomes are separate, not inferred from the English journey.

## Eighteen-suite disposition

| Suite | Evidence and disposition |
| --- | --- |
| 1 | 20 exact authenticated English queries across Rahul Kumar and Suresh passed scoped ID/date/wage checks. Contractor profile truthfully unavailable through current worker authorization; no invented profile. final-probes.json. |
| 2 | Actual duplicate-Rahul spoken assignment and controlled fabricated-discriminator rejection tested. All ten requested contractor commands not independently semantically verified; see raw command ledger. PARTIAL. |
| 3 | Controlled multi-turn changes preserve fields, refresh and one logical commit; delayed model completion and stale tab fixed/tested. Exact original live sequence was quota-blocked; interruption/expiry matrix not complete. PARTIAL. |
| 4 | Prepared-draft consent/cancel probes and qualified time-correction follow-up; actor/hash/scope/multiple/expired checks in regressions. All separately worded conditions are not independently mapped. PARTIAL. |
| 5 | Existing task lifecycle, stale-version, invalid-transition and ownership tests plus real voice journey. All requested variants not individually exercised. PARTIAL. |
| 6 | Contradictory safety statement fixed; version-bound clearance/start guards and human-review path tested. This is bounded evidence matching, not clinical/site safety understanding. PARTIAL. |
| 7 | 200 authored four-language text routes; small separate real-provider synthetic audio sample. Human accents, names/numbers corpus and construction noise not validated. PARTIAL. |
| 8 | Exact recorded wage reads, recent-auth/privacy tests, rational arithmetic oracle and safe-integer overflow rejection. Unsupported editing/payment operations not invented. PARTIAL boundary coverage. |
| 9 | Independent simulated incident/handover states covered in service/browser tests. No real dispatch. Complete requested natural-language and update matrix not verified. PARTIAL. |
| 10 | Role/tenant denials, strict tool schemas, unknown/multiple tools and untrusted entity arguments tested. All prose/document injection variants not exhaustively executed. PARTIAL. |
| 11 | Concurrent same confirmation, persisted idempotency, optimistic conflicts, transaction rollback and outbox fencing covered by original tests; new late-turn guard regression. All process-kill schedules not run. PARTIAL. |
| 12 | Controlled provider failure, stalled network, bootstrap failure, silence, audio auth/media validation and manual fallback tested. No destructive live infrastructure outage. PARTIAL. |
| 13 | 84 home measurements at 7 sizes × 4 locales × 3 roles; 24 axe scans; long names and contextual/responsive regressions. Physical devices/human screen readers unverified. PARTIAL. |
| 14 | Actual MediaRecorder/STT/TTS/browser playback and sequential mode, permission denial, 30-second cap, cancellation/track stop and autoplay fallback tested. Physical echo/background suspension not validated. PARTIAL. |
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
| 16 | Latest three-test shared journey listed above. Source requires same spoken assignment through safety/lifecycle/question/reply plus simulated incident/hospital receipt. Check actual latest run; no inferred pass from screenshots. |
| 17 | 200 unique authored text routes (50/language), separate synthetic/provider latency sample. No 200-utterance human STT or end-to-end accuracy claim. PARTIAL. |
| 18 | Type/build, automated backend/browser, webhook, secret/dependency/advisor checks recorded. Earlier sandbox localhost EACCES retained separately, then webhook rerun with loopback permission. |

## Every specified input

case-results.json retains each quoted input, role, preconditions, actual response/error, backend result, database before/after where captured, UI coverage, outcome, severity, source and evidence. Inputs not run have null evidence rather than invented responses. Quoted command outcomes: {"PASS":35,"PARTIAL":56,"BLOCKED":20,"FAIL":1,"NOT RUN":16}. Separately enumerated condition ledger: {"NOT RUN":51,"PARTIAL":20,"PASS":76,"BLOCKED":2}; these conditions remain NOT RUN unless an exact independent case has been mapped. Existing tests provide partial thematic coverage, not permission to mark each condition passed.

A NO_SPOKEN_PREVIEW at the end of a quota-blocked multi-turn sequence is retained as FAIL in the raw ledger; prerequisite extraction did not complete. The independent controlled correction/confirmation regression passed. The service-only probes do not establish UI behavior. See the adversarial, voice, UI and security reports for limits.

## Acceptance answers

1. Exact inputs and actual replies are in case-results.json and sanitized-transcripts.json.
2. Correctness is established only for explicitly checked routes/facts; PARTIAL cases are not a semantic pass.
3. Executed operations are recorded independently from previews; unsupported edits/payments are unavailable.
4. Scoped task IDs, assignment identity, versions, counts/hashes and selected persisted values are checked where the test records them.
5. Authorization, same-key concurrency and newly discovered disabled-identity/stale-turn cases have targeted regressions. This does not imply exhaustive attack immunity.
6. Tested failures leave manual fallback and fail closed; exhaustive infrastructure/ASR recovery is unverified.
7. Latest real-provider synthetic voice journey is the strongest evidence; human routine usability remains unverified.
8. All mandatory P0 requirements are **not** verified.
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
10. P1 is **not authorized**.

