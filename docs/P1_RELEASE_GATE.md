# P1 release gate

3 December permanent-demo update: the frozen local environment, authoritative seed/reset and eight-account manual guide are prepared. Current bounded checks and remaining limits are in `PERMANENT_DEMO_VERIFICATION.md`. The conditional local-demo decision below is retained; no full human/channel acceptance or production approval is added.

30 November 2026. **Decision: YELLOW / CONDITIONAL GO for a fictional local demonstration. NO-GO for full P1 acceptance. Do not start P2.**

The authorized application workflows are implemented and their automated checks pass. The full PRD includes human speech/device acceptance and channel parity that are not established by mocks or the permitted live probes. This decision does not authorize deployment, paid services or real messaging.

| Gate | Decision | Actual evidence |
| --- | --- | --- |
| Olostep authentication and scrape | PASS | One actual HTTP 200, markdown returned, 2681 ms, 1 reported credit |
| Crustdata authentication/discovery | PASS for the sampled case | Existing actual HTTP 200 and one relevant Chennai supplier result, 0.03 credits; no repeat call |
| Application P1 workflows | PASS for tested local scope | Group/suggestion/shift/attendance/wage/inventory/message/request/photo/procurement/hospital services, scoped DB mutations and adverse cases |
| P0 security and reliability preservation | PASS for automated regression | 21/21 P0/synthesis-safety checks inside the 71/71 combined run; exact confirmation, races, silence and role boundaries retained |
| Final P1 fixes | PASS | Focused 15/15 rerun; separate 1/1 shared-extension check with all recipients shown and conflicting approval rejected |
| Existing Keploy baseline | PASS | Final Docker image: 29/29; all 29 accepted case files byte-for-byte unchanged |
| UI and manual paths | PASS for automated acceptance | Four languages, three roles, 320/390/768 px; no overflow or applicable axe violations; inventory confirmation and actual generated-photo PWA upload/private-view pass |
| Secrets, TLS and host trust | PASS | 298 source files/0 findings; 47 artifact/report files/0 findings; strict TLS; Windows Root thumbprint sets unchanged, no matching Keploy roots |
| n8n preservation/wiring | PASS for tested wiring | Existing container/resources/start time unchanged; six workflows previously executed; idempotent internal low-stock dispatch verified |
| n8n recurring schedules | INACTIVE | Definitions preserved; no claim of ongoing scheduled execution |
| Real Sarvam speech and Telegram outbound | BLOCKED BY CURRENT CONSTRAINTS | Deliberately disabled; zero new synthesis or real sends; no request to bypass this constraint |
| Human multilingual/device acceptance | PENDING | Automated typed model fixtures and browser checks do not verify microphones, cameras, accents, comprehension or real device networks |
| Broad supplier coverage and live comparison | PENDING | One Chennai company and one example.com scrape do not prove India-wide coverage, real prices or a complete live supplier comparison |
| Full P1 Telegram photo/location/template parity | PENDING | The photo workflow verified in this continuation is PWA/API; corresponding full-channel acceptance is not claimed |
| Long-term photo retention | PENDING OPERATIONAL POLICY | Private bounded uploads and immutable evidence exist; administrative retention/purge policy is not implemented |
| P2 / production | STOPPED | No Cyberwave, Bitsbee, P2 feature or production application deployment introduced |

To move from this conditional local gate to full P1 acceptance, close the pending PRD/channel and human acceptance work with separately authorized live tests, establish supplier coverage with an explicit credit budget, and agree operational retention/scheduling policy. Existing restrictions remain in force; this report does not request their removal.

Evidence: `P1_TEST_REPORT.md`, `SPONSOR_INTEGRATION_STATUS.md`, `artifacts/p1/p1-final-regression.json`, `artifacts/p1/p1-final-additional-tests.json`, `artifacts/p1/group-extension-tests.json`, the browser result files and final Keploy reports. Earlier failed attempts remain retained and are not counted as successful.

## Feature-freeze manual-testing preparation — 30 November 2026

Sunrise Courtyard is a separate fictional organization with eight new dedicated Firebase identities. Actual password sign-in, Admin revocation-checked identity, scoped API reads and role boundaries passed for all 8; Chromium sign-in and connected role screens passed for all 8, with no horizontal overflow at 320/390/768 px. The idempotent seed was rerun and preserved all six seeded task states and both pending manual procurement scenarios. Passwords remain only in ignored local files; none are included here.

A separate actual HTTP rehearsal passed: comprehension did not grant clearance; start before supervisor returned 409; blocker/inventory/internal fixture procurement, private generated-PNG upload/retrieval, separate submission and supervisor verification, attendance/wages, simulated hospital receipt and sibling-facility isolation passed. Two bounded live Groq typed-text probes were performed: the first asked for required work details; the complete-instruction probe clarified the two Rahuls, selected Painter, previewed and committed only after bound confirmation. No microphone/STT or Sarvam synthesis acceptance is claimed. No new Crustdata/Olostep calls or real Telegram sends occurred.

Latest per-suite regression results: **76/76 passed, 0 failed**, assembled from the latest result for each suite across the combined run, focused rerun and channel run; these are not 76 tests in one combined run. The initial combined run was 67/73: an audit scheduling fixture reused an unsuitable calendar day (five failures including dependent tests) and one hosted automation test exceeded 30 seconds. The fixture now chooses a strictly later day, business rejection assertions remain unchanged, and focused verification passed 17/17 with a 60-second test harness timeout. The separate channel-fixture run passed 3/3. Earlier failed reports are retained.

Keploy **test-run-8: 29/29**, accepted files byte-for-byte unchanged; 49 recorded/report artifacts scanned, 0 findings; Windows root inventories unchanged with no matching Keploy root. Source scan: 313 tracked/unignored files, 0 findings. Both TypeScript checks and Vite build passed; existing non-blocking static/dynamic ProcurementScreen import warning remains. Existing n8n material workflow was manually executed twice (repeat enqueue 0); internal workflow stored in-app with zero external messages. Schedules remain inactive, and existing container identity/image/start time/network/volume are unchanged.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Evidence: artifacts/manual-demo/{account-verification.json,browser-results.json,journey-results.json,live-typed-voice-initial.json,live-typed-voice.json,seed-preservation.json,n8n-results.json,regression.json,focused-regression.json,channel-regression.json,final-test-summary.json}. Final guides: FINAL_FEATURE_INVENTORY.md, HACKATHON_DEMO_SCRIPT.md, DEPLOYMENT_READINESS_AUDIT.md, VERCEL_COMPATIBILITY_REPORT.md, HUMAN_ACCEPTANCE_TESTING.md, FINAL_INTEGRATION_CHECKLIST.md and DEMO_ACCOUNT_GUIDE.md. **Gate remains YELLOW / conditional local-demo GO; human/device/channel/retention acceptance and production readiness remain pending.**
