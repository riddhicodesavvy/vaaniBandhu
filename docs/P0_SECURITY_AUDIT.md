# P0 security audit

29 November 2026. Isolated fictional audit accounts and records; real Telegram outbound disabled. No P1, paid service, production number registration, deployment or real emergency dispatch. Local evidence under `artifacts/p0-audit/` is intentionally not a public credential bundle.

Security boundaries retained: verified Firebase identity and active scoped membership, restricted Postgres runtime/RLS, typed proposals, app-owned mutations, version-bound independent clearance, durable idempotency, transactional audit/outbox and signed webhook receipt deduplication. No database migration was needed for the remediation.

## Confirmed security and integrity defects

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

The conversation guard reserves a turn generation in a short row-locked transaction, checks publication against that generation, and confirms under a session row lock in the same transaction as the business mutation. A newer turn/review invalidates older work. Browser confirmation echoes the precise reviewed draft ID/version/hash. Authenticated direct confirm controls still require their explicit exact draft contract; this is not a claim of physical speech-origin authentication.

## Checks

- Backend authorization/idempotency/safety/outbox tests: see automated-results.json and current affected regressions.
- Signed GET/POST/HMAC webhook, deduplication and safe acknowledgement: final-webhook.txt. A first sandbox execution failed localhost EACCES; preserved as final-webhook-sandbox-blocked.txt, then rerun with loopback access.
- Database security advisor read-only result: database-advisors-status.txt reports no issues for the selected check; not a complete database penetration test.
- Secret scan: final-secret-scan.txt. Scanner includes recursively loaded private audit-account passwords; values are never printed. Local ignored artifacts are not a public evidence bundle.
- Production dependencies and all dependencies: final-dependencies.json / final-all-dependencies.json when generated; full dev-toolchain moderate advisories remain separate from runtime severity. No blind force downgrade of Firebase CLI was applied.
- Type/build: final-build.txt and final-typecheck.txt. Production dependency audit: 0 advisories. Full dependency audit: 13 moderate development-toolchain advisories, 0 high/critical.
- Main demo business isolation: {"unchanged":true,"changedTables":[]}.

## Channel scope

Inbound service fixtures exercise linked identity, same-event replay, language sync, mocked Graph media/STT, expiry, one-time LINK, unlink and malicious media locations/size. Disabled Firebase identity can no longer commit. Provider send validation also rechecks linked identity. Fixtures do not contact a real recipient.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## Current voice-provider blocker

Selected-Hindi browser read produced actual transcript and translated text but no audio. One synthesis diagnosis of the same Hindi readback prefix returned Sarvam HTTP 402 insufficient_quota_error / No credits available. This is an external quota blocker; live synthesis stopped, no billing was enabled. The current synthesis guard also declines over-2400-character responses rather than silently omitting the remaining facts. Full text remains available; long-form/chunked speech acceptance is incomplete. The earlier Tamil sample is PARTIAL because its response was an unavailable-translation notice, not a completed readback. The falsely positive initial probe label remains visible beside its corrected adjudication.

## Residual limits

No claim of exhaustive injection, process-kill recovery, throughput, OS secret-store security or human speech spoofing resistance. Existing local credentials are excluded from reports. Dev dependency advisories and all unrun mandatory conditions stay visible. Safety phrase matching and machine translations still require human supervision and linguistic validation.

