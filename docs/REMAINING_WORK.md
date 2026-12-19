# Remaining work — 3 December 2026

Feature-freeze update: the user has officially deferred Indic Parler. Do not install Python/model dependencies or start its runtime for this demo. The permanent seed/reset and guide are now documented in PERMANENT_DEMO_ENVIRONMENT.md; current verification and remaining limits are in PERMANENT_DEMO_VERIFICATION.md. The earlier priority list below is historical and does not authorize more feature expansion.


Current decision: conditional GO for fictional localhost manual testing; full P0/P1 acceptance and production readiness remain incomplete. The older planning matrix is superseded by the feature inventory and release-gate reports.

## Completed in this review

- Both TypeScript checks and Vite production build passed. Existing ProcurementScreen static/dynamic import warning remains.
- TTS failover and browser speech policy: 12/12 mocked tests passed.
- Over-limit speech boundary: 1/1 test passed, with zero synthesis calls.
- Secret scan: 337 source files, zero findings.
- Corrected the status summary and recorded current TTS evidence without replacing historical reports.

## Next work, in priority order

1. Finish local TTS verification: obtain a usable Python interpreter and isolated service dependencies; run the three prepared service-boundary tests without loading a model. Extend the prepared coverage for concurrent circuit recovery, chunk/queue/timeout edge cases, browser playback cancellation and business-mutation independence. Run appropriate existing regressions after any fixes. These remain open despite the selected 13 passing checks.
2. Human manual acceptance: test contractor, worker and simulated-hospital journeys; microphone permissions, accents, noisy speech, interruption/repeat, safety comprehension, duplicate names, exact confirmation, wage privacy and all four languages. Record actual outcomes in `HUMAN_ACCEPTANCE_TESTING.md`. Physical Android/iOS and human accessibility checks remain pending.
3. Real audio acceptance: separately activate bounded synthesis tests only after provider/resource approval. Sarvam availability/balance and Indic Parler model access/runtime are unverified for the latest implementation. Test full speech and failover by listening; do not infer acoustic success from mocks or audio headers. Indic Parler requires explicit model-download/resource acknowledgment.
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
5. Sponsor acceptance: broaden real construction-supplier coverage and evidence-backed comparison under an agreed credit budget. Historical sampled authentication/scrape results do not prove complete supplier discovery.
6. Operations decisions: agree photo/audit retention and authorized deletion, backups/restore and any n8n schedule frequency, scope, timezone and quiet hours. Schedules currently remain inactive; manual internal workflow evidence already exists.
7. Before public deployment: rotate exposed keys privately, choose durable workers/private media storage and stable HTTPS, implement distributed rate limits/trusted proxy handling, verify hosted auth and backup restoration. Deployment is a separate action.

No live synthesis, provider probes, external messages, model downloads, scheduled execution, database migration or deployment was performed in this review. No broad integration, Playwright or Keploy rerun is claimed. Saved demo sign-ins were supplied earlier; the attempted fresh credential check was blocked by automatic approval review and needs explicit approval before retrying.
