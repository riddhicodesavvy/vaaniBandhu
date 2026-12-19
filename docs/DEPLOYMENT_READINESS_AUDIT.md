# Frozen readiness and security audit

30 November 2026. **YELLOW: conditional GO for fictional local manual testing. NO-GO for production or full P0/P1 acceptance.** No deployment, paid-service enablement, real dispatch, Sarvam synthesis or Telegram outbound is authorized or performed by this preparation.

The new Sunrise Courtyard organization contains eight dedicated fictional identities, four worker languages, two Rahuls with different trades, six realistic tasks, eight planned shifts, attendance, wage/overtime records, a wage question, deadline request, Tamil task message, four materials/two low-stock scenarios, two pending internal procurement decisions and three simulated hospitals with receiving records. The idempotent seed preserves manual edits and old audit cohorts. Comparisons are explicitly fictional fixtures, not invented live suppliers. Credentials exist only in ignored private files.

Confirmed freeze-pass fixes: explicit group-recipient selection in supervisor task details and reason forms, authenticated worker assignment selection, group-card detail routing instead of silent first-recipient approval, and new-cohort login presets. Existing mobile-first colors/navigation are preserved. No schema rewrite or optional feature was added.

| Security / operations topic | Actual state | Remaining boundary |
| --- | --- | --- |
| API keys | Server-only .env; browser gets public Firebase config; private files ignored; strict Docker allowlist | Keys previously shared in chat should be rotated before public rollout using provider consoles; no secret printed in reports |
| Authentication | Verified/revocation-checked Firebase ID tokens; DB active membership; recent auth for wages | Human session/device review and hosted-domain configuration pending |
| Authorization | Restricted runtime role, forced RLS, transaction-local scope, exact facility/participant binding | Regression coverage is evidence, not permission for public deployment |
| Confirmation/replay | Exact canonical hash/version, durable idempotency, advisory locks, stale generation and lease fences | Retain original key when retrying an interrupted operation |
| Rate limiting | Bounded process-local API, voice, translation and sponsor request rates | Distributed public limiter and trusted proxy design pending |
| Supplier/SSRF | Validated public HTTPS targets, bounded attempts/budgets/timeouts, source-claim labelling | Broad real supplier coverage/price/contact verification pending; no extra sponsor probes in freeze preparation |
| Prompt injection | Typed schemas, tool allowlist, server-derived membership/record validation, website content as evidence | Model output never grants permission; human review still required |
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
| Audio retention | Local private files with DB expiry/revision binding and worker cleanup | Requires persistent/private storage plan before serverless hosting |
| Audit/errors | Append-only histories; HTTP error redaction; detailed artifacts remain ignored | Define operational retention, backup/restore and access ownership |
| Credit consumption | Existing guarded provider transport; synthesis flag false, outbound flag false | Native human tests and optional live research have finite credits; no paid services enabled |
| Keploy privacy/trust | Docker-only runtime CA, sanitized fixtures, no host trust edit/TLS bypass, 29 case fingerprints preserved | PostgreSQL remains an isolated real TLS fixture; not wholly offline DB mocking |
| n8n | Existing resources preserved; P1 demo scope set separately; recurring workflows inactive | No claim that schedules run continuously |
| Mobile | Loopback frontend/API; Wi-Fi network classified Public | No unsafe LAN exposure/firewall change; phone test URL deliberately unavailable |

Current evidence is recorded under ignored `artifacts/manual-demo/`: account-verification.json (actual Firebase password sign-in and live scoped API reads), regression.json (latest relevant P0/P1 regression), browser-results.json and journey-results.json when generated. Do not infer pass from a planned filename: inspect each result. Accepted replay fingerprints and actual reports remain under artifacts/p1/docker. Historical P1 results remain in P1_TEST_REPORT.md and are not silently reclassified as new tests.

Restart only owned app processes with `powershell -NoProfile -File scripts/restart-app-local.ps1`, then `npm run demo:manual:start`. Vite already running reloads changed source; if its process exits the starter starts it. Docker Desktop must be running; if existing n8n alone is stopped, use `docker start vaanibandhu-infra-n8n-1` (no recreation or cleanup). App starter does not launch a new public tunnel or activate n8n schedules. Use `npm run demo:manual:verify` to recheck passwords/identity/database access without printing secrets.

The application may remain running while the PC is awake and services are healthy. Sleep, logout, network/provider outages and process termination can interrupt it. Follow HUMAN_ACCEPTANCE_TESTING.md and record actual human outcomes; Sarvam/Telegram restrictions and production blockers remain explicit.

## Feature-freeze manual-testing preparation — 30 November 2026

Sunrise Courtyard is a separate fictional organization with eight new dedicated Firebase identities. Actual password sign-in, Admin revocation-checked identity, scoped API reads and role boundaries passed for all 8; Chromium sign-in and connected role screens passed for all 8, with no horizontal overflow at 320/390/768 px. The idempotent seed was rerun and preserved all six seeded task states and both pending manual procurement scenarios. Passwords remain only in ignored local files; none are included here.

A separate actual HTTP rehearsal passed: comprehension did not grant clearance; start before supervisor returned 409; blocker/inventory/internal fixture procurement, private generated-PNG upload/retrieval, separate submission and supervisor verification, attendance/wages, simulated hospital receipt and sibling-facility isolation passed. Two bounded live Groq typed-text probes were performed: the first asked for required work details; the complete-instruction probe clarified the two Rahuls, selected Painter, previewed and committed only after bound confirmation. No microphone/STT or Sarvam synthesis acceptance is claimed. No new Crustdata/Olostep calls or real Telegram sends occurred.

Latest per-suite regression results: **76/76 passed, 0 failed**, assembled from the latest result for each suite across the combined run, focused rerun and channel run; these are not 76 tests in one combined run. The initial combined run was 67/73: an audit scheduling fixture reused an unsuitable calendar day (five failures including dependent tests) and one hosted automation test exceeded 30 seconds. The fixture now chooses a strictly later day, business rejection assertions remain unchanged, and focused verification passed 17/17 with a 60-second test harness timeout. The separate channel-fixture run passed 3/3. Earlier failed reports are retained.

Keploy **test-run-8: 29/29**, accepted files byte-for-byte unchanged; 49 recorded/report artifacts scanned, 0 findings; Windows root inventories unchanged with no matching Keploy root. Source scan: 313 tracked/unignored files, 0 findings. Both TypeScript checks and Vite build passed; existing non-blocking static/dynamic ProcurementScreen import warning remains. Existing n8n material workflow was manually executed twice (repeat enqueue 0); internal workflow stored in-app with zero external messages. Schedules remain inactive, and existing container identity/image/start time/network/volume are unchanged.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Evidence: artifacts/manual-demo/{account-verification.json,browser-results.json,journey-results.json,live-typed-voice-initial.json,live-typed-voice.json,seed-preservation.json,n8n-results.json,regression.json,focused-regression.json,channel-regression.json,final-test-summary.json}. Final guides: FINAL_FEATURE_INVENTORY.md, HACKATHON_DEMO_SCRIPT.md, DEPLOYMENT_READINESS_AUDIT.md, VERCEL_COMPATIBILITY_REPORT.md, HUMAN_ACCEPTANCE_TESTING.md, FINAL_INTEGRATION_CHECKLIST.md and DEMO_ACCOUNT_GUIDE.md. **Gate remains YELLOW / conditional local-demo GO; human/device/channel/retention acceptance and production readiness remain pending.**
