# P0 release gate

29 November 2026. Isolated fictional audit accounts and records; real Telegram outbound disabled. No P1, paid service, production number registration, deployment or real emergency dispatch. Local evidence under `artifacts/p0-audit/` is intentionally not a public credential bundle.

## Decision: YELLOW

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

**P1 development is not authorized and has not begun.**

## Evidence

Current translation/conversation affected regression: {"file":"final-translation-guards.json","tests":16,"passed":16,"failed":0,"skipped":0}. Long speech guard: {"file":"final-speech-length-results.json","tests":1,"passed":1,"failed":0,"skipped":0}. Earlier conversation regression: {"file":"final-conversation-guards.json","tests":34,"passed":34,"failed":0,"skipped":0}. Critical race/tab regression: {"file":"final-race-guards.json","tests":2,"passed":2,"failed":0,"skipped":0}. Earlier broad integration: 281/281, before final conversation guard changes. Shared contractor/worker/hospital workflow passed: true. Aggregate containing the initial recovery fixture mismatch: {"file":"final-shared-journey.json","expected":2,"unexpected":1,"skipped":0,"flaky":0}. Independent recovery rerun: {"file":"final-recovery-browser.json","expected":1,"unexpected":0,"skipped":0,"flaky":0}. No overlapping run counts are summed.

Main demo isolation: {"unchanged":true,"changedTables":[]}. Latest provider synthetic samples: {"PASS":6,"PARTIAL":2}. Text benchmark: 200 unique cases, 50/language; this is deterministic routing only.

## Gate blockers

1. Complete the individually specified command/condition matrix with semantic and persisted-state adjudication. Current raw outcomes: {"PASS":35,"PARTIAL":56,"BLOCKED":20,"FAIL":1,"NOT RUN":16}; unmapped additional conditions: {"NOT RUN":51,"PARTIAL":20,"PASS":76,"BLOCKED":2}. Quota stops and unexecuted cases are not passes.
2. Sarvam now returns HTTP 402 insufficient_quota_error (No credits available), independently diagnosed with the same synthetic Hindi readback prefix. Selected-Hindi browser test correctly fails its audio assertion; transcript and translated text work, but spoken playback is BLOCKED. Over-limit readbacks now retain full text instead of silently synthesizing a prefix; complete long-form speech is not implemented. No further live synthesis or billing upgrade was attempted.
3. Human Hindi/Bengali/Tamil/English speech, accents, names/numbers, site noise, false-consent and listening comprehension acceptance remain unverified. Synthetic audio and text results do not close these requirements.
4. Physical mobile/assistive-technology reliability and the full interruption/failure matrix remain unverified.
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
6. Review dev-toolchain dependency advisories; no runtime advisory or scan outcome should be inferred without its final evidence file.

## Before / after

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

## Deliverables

P0_CRITICAL_TEST_REPORT.md, P0_ADVERSARIAL_AUDIT.md, P0_VOICE_BENCHMARK.md, P0_UI_UX_ACCEPTANCE.md and P0_SECURITY_AUDIT.md provide the evidence and its limits. Machine-readable audit-summary.json, case-results.json, findings.json, automated-results.json, final-benchmark.csv, sanitized-transcripts.json and screenshot-manifest.json are under artifacts/p0-audit. Baseline failures, before-source snapshots and actual screenshots are retained.

Stop at this gate. A future acceptance run and explicit user authorization are needed before P1.

