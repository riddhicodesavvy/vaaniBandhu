# Data audit acceptance matrix

5 December 2026. Evidence paths below are relative to the repository. A passing domain test is not presented as a browser or live-provider test.

| Case | Verification | Evidence / scope |
|---|---|---|
| A | Passed | Independent SQL: 5 identities, 10 memberships; grouping regression |
| B | Passed | Browser: one card per identity; expandable memberships |
| C | Passed | Actual Rahul Sharma/Kumar remain separate; equal-name grouping regression |
| D | Passed | Browser: All sites → worker → site choice → preview → confirmation |
| E | Passed | Browser: selected-site form retains worker/site |
| F | Passed for requested intervals | Database availability suite checks an occupied interval and a later free, shift-backed interval; form no longer filters currently busy workers |
| G | Passed | Real overlapping preview rejected with EXISTING_TASK_CONFLICT; cross-site evidence covered separately |
| H | Passed | Committed task ID appears in the intended worker's rendered list through SSE |
| I | Passed | Contractor SQL/browser reconciliation across all three authorized sites; existing wages are at Courtyard only |
| J | Passed | Every permanent worker's wage API and rendered scopes contain only authorized own records |
| K | Passed | Three facility accounts denied wage access through HTTP/domain/RLS |
| L | Passed for existing displayed metrics | Independent SQL versus all 9 accounts / 16 scopes; no claim that absent dashboard features exist |
| M | Passed | Active-task and attention card counts match destination records |
| N | Passed | All/site scope changes update headings and wage records; identity-scoped requests discard old scope responses |
| O | Passed | Distinct task IDs; group confirmation and partial-completion regressions |
| P | Passed | Active filter excludes cancelled and archived records; archived task writes fail closed |
| Q | Passed | Transient enrollment changes authoritative count/fingerprint; disabling identity removes access; Firebase account revoked/deleted |
| R | Passed at database/domain level | Wage correction/version/idempotency and dispute-history suites; financial view invalidation shares committed-change stream |
| S | Passed at database/domain level | Integer inventory movement and low-stock notification suites; shared committed-change invalidation |
| T | Passed | Browser 503 injection → error, no zero totals; retry → records. Pool-acquisition failures are classified as database errors |
| U | Passed | New Meera Iyer identity starts with empty own data; no account-specific aliases required |
| V | Passed for corrected chrome/presentation | Wage/worker/account copy and future seed descriptions corrected; historical records and required simulation/source/payment disclosures retained |
| W | Passed | Manual preview and confirmation use shared eligibility/commit services; mocked model cannot replace the worker/site bound by form focus; real Groq preview verified separately |
| X | Passed | Same-browser account switch clears financial records; independent worker tab retains its own session |
| Y | Passed for corrected views | Directory/wage screens at 320, 390 and 1366 px; assignment controls exercised on mobile |
| Z | Passed for corrected scope/wage labels and identity handling | Four-language screenshots, preserved record IDs, localized financial formatting, generic cross-script profile resolution; live STT/Sarvam not exercised |

Regression history: `artifacts/data-audit/regression-results.json`, `retry-results.json`, `audio-translation-results.json`, `enrollment-results.json`, `small-pool-results.json`, `deterministic-results.json`, and `consolidated-regressions.json`.

Browser history: `artifacts/data-audit/browser-results.json` plus the console record of focused reruns. Final browser status is recorded in `docs/DATA_ACCURACY_AUDIT.md`. Provider evidence: `artifacts/data-audit/live-groq.json`; the authorized two-call allowance is exhausted.

Limits: no exhaustive claim that every one of the source's button declarations was clicked in every role/language. No live emergency dispatch, payment processing, unrestricted Telegram delivery, new supplier credit spend, Indic Parler download, P2 work or fresh Docker Keploy replay was performed.
