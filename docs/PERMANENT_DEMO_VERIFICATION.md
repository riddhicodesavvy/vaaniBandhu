# Permanent demo verification — 3 December 2026

Decision: ready for fictional localhost manual exploration, with the existing conditional local-demo gate. Full P0/P1 human/channel acceptance and production readiness remain incomplete. No P2 work, public deployment, live speech, model runtime, supplier probe, real message or paid-service activation occurred.

## Current checks

| Check | Actual result |
| --- | --- |
| Initial read-only account inventory | 55 Firebase/application users; eight organizations/sites; eight permanent, 13 older fictional, 28 historical test/audit, six unknown/non-demo identities. No users deleted/disabled or passwords reset |
| Authoritative seed | Completed in the existing Sunrise organization/site; eight existing IDs and memberships reused |
| Dataset | Seven tasks, four workers, four visible materials, two low-stock items, four visible wages, two pending procurement decisions, three simulated incidents/five facility handovers |
| Role/scoping checks | All eight principals resolve one active scope; all scoped runtime reads passed; worker wages restricted to self; hospital task/payroll reads denied; handovers restricted to assigned facility |
| Scenario readiness | Rahul ambiguity returns two candidates; tomorrow painting slot eligible; electrical task has required checklist and zero initial clearance/assessment; group task has two independent recipients |
| Seed preservation | Rerun completed without new scenario records. Fingerprints of every inspected database table and users were identical before/after; manual state was not reset |
| Reset safeguard | Missing confirmation refused before connecting. Confirmed dry-run returned exact organization/site, zero mutations and no permanent deletion. Full reset was not executed against the newly prepared scenario |
| Selected regression | 24/24 tests passed across seven suites: permanent demo scope/query/date/identity checks, TTS failover, browser speech policy, local-only guard, speech-length boundary, group recipient UI and disabled synthesis |
| TypeScript/build | Both TypeScript checks and Vite build passed. Existing non-blocking ProcurementScreen static/dynamic import warning remains |
| Login UI | Three Playwright measurements at 320/390/768px: exactly eight presets, both Rahul full names, correct email/language selection and no horizontal overflow. No password sign-in performed |
| Source privacy | Secret scan passed with zero findings. Account guide/checkpoints remain ignored; no passwords embedded in frontend or tracked source |
| Accepted Keploy cases | All 29 accepted case files match their preserved SHA-256 fingerprints byte-for-byte. Historical replay result remains 29/29; no fresh Docker replay was run |
| Local services | Frontend, API, frontend API proxy, Telegram gateway and n8n health endpoints returned HTTP 200. Owned API/worker were restarted to load configuration; local process references checked |
| Speech configuration | Sarvam primary, browser fallback, Indic false, both live synthesis gates false; key present and preserved, never tested |

Evidence is private/ignored under `artifacts/permanent-demo/`: `manifest.json`, `verification.json`, `seed-snapshot.json`, `login-layout.json`, and `login-320.png`, `login-390.png`, `login-768.png`. Identity inventory is `.secrets/permanent-demo/inventory.json`. Do not publish local evidence without reviewing it for private identifiers. The read-only checker uses actual restricted runtime memberships; it does not mock authorization or bypass product authentication. It is an administrative verification script, not a user-facing impersonation endpoint.

## Deliberate limits and pending acceptance

- The supplied Sarvam key was not verified, and zero Sarvam synthesis requests were made. Browser/real speech quality, autoplay, accents and physical device behavior need human testing after manual activation. Indic Parler is officially deferred; Python dependencies, Docker, weights, GPU/CPU and listening checks are not prerequisites for this demo.
- No fresh Firebase password sign-in was attempted. The eight existing emails/passwords were preserved, and admin identity lookups plus real database membership checks passed. Earlier automatic approval review required explicit approval for live password validation; that rejected workflow was not retried or bypassed.
- The current eight-account constraint allows invitation preview, but full new-user enrollment would require an additional identity. No ninth account was created.
- Transfer initiation is implemented for the contractor, not hospital staff. The guide uses Ananya to transfer and Riverside to acknowledge/accept; no new hospital role privilege was introduced.
- Telegram account restriction, callback lifetime, real outbound delivery and photo/location/template parity remain open. Predictable local-demo identities are intentionally denied through public/forwarded requests, including public channel processing; a real channel rehearsal needs an approved secure identity/environment plan rather than removing that guard.
- Supplier fixtures remain conspicuously fictional. Live Crustdata/Olostep construction coverage, real availability/prices/contact and current provider acceptance are not established by the seed. Procurement evidence freshness remains enforced; explicit reset prepares fresh offline snapshots for a later rehearsal.
- The six P1 n8n workflows remain inactive. A current read-only listing found the existing P0 dispatcher vbNotificationDispatchP0 active; it was preserved. The outbound-disabled guard returns before provider I/O. No manual workflow execution or schedule activation/deactivation was performed in this preparation.
- Full authenticated browser journeys, broad historical integration suites, current Keploy replay, human accessibility and Android/iOS tests were not rerun. Some broad suites send passwords or call providers, so they were excluded from the bounded no-credit checks.
- Same-day reset preserves verified attendance and chooses another permitted unverified/unused day for Bijoy when needed. Exhausting all 32 permitted dates causes refusal rather than history rewriting. A full reset/recovery run has not been exercised against this prepared environment.
- Historical rows and financial histories remain. Default list archival is scoped by the private local scenario manifest and never replaces RLS. Keep that manifest with private backups. Retention/deletion, backup restoration, durable hosted workers/storage, public rate limits and production secret rotation remain separate rollout requirements.

Use `MANUAL_DEMO_TESTING_GUIDE.md` for the next human session and `PERMANENT_DEMO_FEATURE_MATRIX.md` for per-feature prerequisites, visible results, audit effects and reset/live requirements. No feature outside the implemented P0/P1 scope was introduced.
