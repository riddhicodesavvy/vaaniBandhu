# P1 test report

30 November 2026. This file distinguishes actual database/HTTP tests from mocked providers and real service verification. Latest verification: 71/71 combined regression checks passed; a focused 15/15 rerun after final fixes and a separate 1/1 shared-extension check passed. These runs overlap and must not be added together as independent test counts.

## Live provider evidence

| Service | Actual evidence | Calls in this continuation |
| --- | --- | --- |
| Olostep | HTTP 200; accepted authentication; example.com markdown; 2681 ms; 1 reported credit | Exactly one minimal scrape; no automatic retry |
| Crustdata | Existing HTTP 200, accepted authentication, Gsc Infra in Chennai, 0.03 reported credits | Zero; existing evidence reused |
| Sarvam | Disabled by explicit server feature flag | Zero live synthesis calls |
| Telegram outbound | Disabled, P1 internal events remain internal-only | Zero real sends |

The initial Olostep 30-second timeout remains uncertain for historic charging/cause. The new successful scrape establishes current correctness, not historical root-cause certainty or broad supplier coverage.

## Automated verification

| Check | Evidence / current result |
| --- | --- |
| Accepted Keploy cases | All 29 files fingerprinted; byte-for-byte preservation check passed after expanded-image replay |
| Final P1 Docker replay | test-run-7: 29/29 passed with provider mock container stopped; PostgreSQL remained an isolated real TLS fixture |
| Existing sponsor response/error unit tests plus new live-response contract tests | 30/30 passed; actual sanitized Olostep response replayed offline |
| New P1 workflow tests | 10/10 remaining-workflow checks passed; focused rerun also passed 2/2 reply-history/low-stock checks; separate group-extension check passed 1/1 |
| Initial combined P1 run | 42 passed / 4 failed; older fixtures collided with planned shifts or assumed one wage period. Fixture selection corrected without weakening the authorization/mutation assertions |
| P0 regression | 21/21 checks passed: authorization/safety 11, channel 3, conversation 2, entities 1, races 2, long-readback 1, synthesis-off 1 |
| UI inventory mutation | Browser confirmed exact draft preview, no record before confirmation, persisted record after confirmation |
| Supplier UI | Existing four-language 320 px Playwright check passed with intercepted display fixtures; no sponsor traffic |
| Operations UI | PASS: 3 roles × 4 languages × 3 widths (320/390/768 px), no overflow; 12 automated axe scans, no applicable violations; summaries at least 48 px tall. Preferences were persisted with HTTP 200 before assertions |
| PWA photo journey | PASS on final rerun: preview, actual HTTP 201 upload, private image rendered, work remains in_progress; generated image only |
| Build and privacy | Both TypeScript checks and Vite build passed; 298 source files scanned, 0 findings; 47 recorded artifact/report files scanned, 0 findings |
| Windows/n8n preservation | Windows root thumbprints unchanged, no matching Keploy roots; n8n container, image, start time, network and volume unchanged |
| Supabase security advisors | `results: []`, warning-level security check on the linked project |

Evidence files: `artifacts/p1/{olostep-resolution-live.json,p1-final-regression.json,sponsor-resolution-contract-tests.json,remaining-workflow-evidence.json,operations-browser-final-results.json,operations-ui-evidence.json,operations-ui-mutation.json,p1-security-advisors.json}`. Keploy reports and the accepted-case manifest are under `artifacts/p1/docker/`.

## What is actually exercised

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Fixtures were adjusted to choose free dates outside existing assignments, shifts and unavailable periods, and to select an explicit wage period when several exist. No business policy was disabled to make these fixtures pass. No accepted Keploy request or expected response was rewritten.

## Limits

The Keploy suite is an HTTP-provider replay with real isolated TLS PostgreSQL passthrough. Its Firebase path uses Admin SDK emulator fixtures, not live Firebase signing infrastructure. Fresh P1 mutations are separately checked in Vitest; Keploy cases exercise their pre-seeded idempotent outcomes. Existing narrow volatility exclusions remain; monetary/business fields remain asserted.

Browser checks do not replace human microphone/camera/device or clinical-workflow acceptance. No real outbound Telegram delivery, Sarvam synthesis, live end-to-end supplier comparison or production deployment was tested.

Final supplemental evidence: `artifacts/p1/{p1-final-additional-tests.json,group-extension-tests.json,history-automation-evidence.json,group-extension-evidence.json,photo-browser-final-results.json,photo-browser-evidence.json,final-config-verification.json}`. Earlier failures remain retained: initial new-query/locking mistakes, fixture scheduling/period assumptions, locale-test synchronization, photo task-label association and a missing SQL text cast in appended dispute history. Corrected branches were rerun successfully; no accepted Keploy expected response was edited.

## Feature-freeze manual-testing preparation — 30 November 2026

Sunrise Courtyard is a separate fictional organization with eight new dedicated Firebase identities. Actual password sign-in, Admin revocation-checked identity, scoped API reads and role boundaries passed for all 8; Chromium sign-in and connected role screens passed for all 8, with no horizontal overflow at 320/390/768 px. The idempotent seed was rerun and preserved all six seeded task states and both pending manual procurement scenarios. Passwords remain only in ignored local files; none are included here.

A separate actual HTTP rehearsal passed: comprehension did not grant clearance; start before supervisor returned 409; blocker/inventory/internal fixture procurement, private generated-PNG upload/retrieval, separate submission and supervisor verification, attendance/wages, simulated hospital receipt and sibling-facility isolation passed. Two bounded live Groq typed-text probes were performed: the first asked for required work details; the complete-instruction probe clarified the two Rahuls, selected Painter, previewed and committed only after bound confirmation. No microphone/STT or Sarvam synthesis acceptance is claimed. No new Crustdata/Olostep calls or real Telegram sends occurred.

Latest per-suite regression results: **76/76 passed, 0 failed**, assembled from the latest result for each suite across the combined run, focused rerun and channel run; these are not 76 tests in one combined run. The initial combined run was 67/73: an audit scheduling fixture reused an unsuitable calendar day (five failures including dependent tests) and one hosted automation test exceeded 30 seconds. The fixture now chooses a strictly later day, business rejection assertions remain unchanged, and focused verification passed 17/17 with a 60-second test harness timeout. The separate channel-fixture run passed 3/3. Earlier failed reports are retained.

Keploy **test-run-8: 29/29**, accepted files byte-for-byte unchanged; 49 recorded/report artifacts scanned, 0 findings; Windows root inventories unchanged with no matching Keploy root. Source scan: 313 tracked/unignored files, 0 findings. Both TypeScript checks and Vite build passed; existing non-blocking static/dynamic ProcurementScreen import warning remains. Existing n8n material workflow was manually executed twice (repeat enqueue 0); internal workflow stored in-app with zero external messages. Schedules remain inactive, and existing container identity/image/start time/network/volume are unchanged.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Evidence: artifacts/manual-demo/{account-verification.json,browser-results.json,journey-results.json,live-typed-voice-initial.json,live-typed-voice.json,seed-preservation.json,n8n-results.json,regression.json,focused-regression.json,channel-regression.json,final-test-summary.json}. Final guides: FINAL_FEATURE_INVENTORY.md, HACKATHON_DEMO_SCRIPT.md, DEPLOYMENT_READINESS_AUDIT.md, VERCEL_COMPATIBILITY_REPORT.md, HUMAN_ACCEPTANCE_TESTING.md, FINAL_INTEGRATION_CHECKLIST.md and DEMO_ACCOUNT_GUIDE.md. **Gate remains YELLOW / conditional local-demo GO; human/device/channel/retention acceptance and production readiness remain pending.**
