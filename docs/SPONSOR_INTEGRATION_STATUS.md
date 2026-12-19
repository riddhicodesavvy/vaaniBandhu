# Sponsor and P1 integration status

30 November 2026. **P1 gate: YELLOW. Conditional GO for a fictional local demonstration; NO-GO for complete PRD/channel acceptance. P2 and production deployment remain stopped.**

| Area | Implemented | Tested / live verified | Blocked or pending |
| --- | --- | --- | --- |
| Olostep | Typed scrape/search/answer/retrieve adapters, bounded transport and safe errors | New actual scrape: HTTP 200, authentication accepted, example.com markdown, 2681 ms, 1 reported credit; actual body replayed offline | Search/answers/retrieve and entire real-supplier comparison are fixture-tested, not live verified |
| Crustdata | Typed company search and complementary web-discovery integration | Existing actual HTTP 200, 0.03 credits, relevant Gsc Infra result in Chennai; no repeat live call | One city/company does not establish broad construction or small-local-supplier coverage across India |
| Procurement | Evidence comparison, scoped drafts, review/approve/reject/cancel, exact pending-action binding/history/outbox | Actual fictional DB transactions, repeated confirmations and adverse authorization tests | No purchase, payment, supplier contact or live external approval |
| Workforce | Groups, deterministic eligible-worker suggestions, availability, shifts, attendance, wage/overtime updates and disputes | 71/71 combined regression plus focused reruns; exact money/minute calculations, immutable histories and no-payments verified | Human multilingual speech/device acceptance pending; wages are configured bookkeeping, not statutory payroll |
| Work coordination | Participant-scoped messages/translation, extensions/wrong-assignment requests, private completion photos | Actual multipart HTTP and PWA generated-photo journey; all recipients previewed on shared extensions; conflicts/stale approvals rejected | Real Telegram photo/location/template parity and channel acceptance not claimed |
| Simulated hospital | Three facilities per known fictional cohort; multiple unknown people, duplicate review without merge, available-facility transfer | Actual scoped records and active-facility isolation verified | No clinical verification, real facility registration or dispatch; human workflow acceptance pending |
| n8n | Six existing additive P1 workflows preserved; internal leased dispatch and low-stock events | All six previously executed successfully; new low-stock event deduplication and internal storage verified | Schedules remain inactive; no recurring or real outbound delivery claimed |
| Keploy | Docker-only testing with real isolated TLS PostgreSQL passthrough | Final image: 29/29 passed; accepted 29 files unchanged; provider container stopped during replay | Firebase emulator and provider mocks are not live-service availability tests |
| UI | Contextual operations/procurement, manual confirmations, persistent voice access, four-language labels/notices | 3 roles × 4 languages × 3 widths; no overflow, 12 axe scans with zero applicable violations; actual inventory confirmation and private photo flow passed | Physical camera/microphone/network acceptance still requires humans |
| Security | Forced scoped RLS, append-only histories, private images, server-only keys | Security advisors: no warning-level issues; source scan 298 files/0 findings; recordings/reports 47 files/0 findings; Windows root sets unchanged | Long-term photo-retention administration not implemented; no production readiness claim |

The original Olostep attempt remains an uncertain 30-second timeout. The later successful request proves current authentication/schema/connectivity and available quota, but does not reveal the historical timeout's upstream cause or establish zero charge for it. Known new consumption is exactly one Olostep credit. No new Crustdata request was made. No Sarvam credits, real Telegram outbound messages, paid billing changes or supplier contacts were used.

The 71-check regression includes 50 P1 and 21 P0/synthesis-safety checks. A focused 15-check rerun after final fixes overlaps that set and adds reply-history/low-stock coverage; a separate shared-extension test passed. Do not sum overlapping runs. Browser evidence covers automated layout/accessibility and generated files, not human speech or real device validation.

Existing n8n container ID, image, start time, network and volume are unchanged. P1 events remain internal-only, and `SARVAM_SYNTHESIS_ENABLED=false` plus `TELEGRAM_OUTBOUND_ENABLED=false` were verified through the actual server configuration loader. TLS verification stays enabled. No Windows trust write or certificate-install prompt occurred.

See `P1_IMPLEMENTATION_REPORT.md`, `P1_TEST_REPORT.md`, `P1_RELEASE_GATE.md`, `OLOSTEP_INTEGRATION_REPORT.md`, `CRUSTDATA_INTEGRATION_REPORT.md`, `SPONSOR_API_USAGE_REPORT.md` and `KEPLOY_INTEGRATION_REPORT.md` for precise evidence and limits.

## Feature-freeze continuation

No repeated Crustdata or Olostep probe: prior live HTTP 200 evidence retained with its original limited coverage. Demo supplier comparison is conspicuously fictional, with no verified supplier/price/contact. Groq live typed-text ambiguity, exact recipient preview and bound confirmation passed after supplying required instructions; human speech acceptance remains pending. Sarvam synthesis and Telegram outbound remained disabled. Keploy test-run-8 passed 29/29 with sanitized HTTP fixtures and a real isolated TLS database; it does not establish live provider acceptance.
