# Permanent fictional demonstration environment

3 December 2026. Sunrise Constructions, Sunrise Courtyard Residential Project, Chennai, Tamil Nadu, India. One organization, one primary site, eight existing Firebase identities. All workers, financial records, facilities and incidents are fictional. Local manual testing is supported; this is not a public production environment or a full P0/P1 acceptance declaration.

## Commands and state

```powershell
npm run demo:inventory
npm run demo:seed
npm run demo:manual:start
```

Open http://127.0.0.1:5173/. Seed is explicit and never runs at startup. The authoritative implementation is `scripts/permanent-demo.ts`. Earlier package seed commands now point to it; historical seed implementations require an explicit historical-fixture flag and are not active demo alternatives. Do not run those historical implementations for a judge rehearsal.

`demo:seed` resumes the current run, does not duplicate its completed actions and preserves subsequent manual task, stock, wage, request and procurement changes. It uses a database advisory lock and a private local checkpoint file. Successful action transactions can be recovered from their durable idempotency records after an interrupted local checkpoint. Keep `.secrets/permanent-demo/` with the demo machine's private backups; it contains the run and archive manifest, not a disposable cache. Unexpected identity/scope mismatches cause refusal.

For a fresh rehearsal, explicitly confirm the exact scope:

```powershell
npm.cmd run demo:reset -- --confirm "Sunrise Constructions"
```

On Windows use `npm.cmd` for reset arguments: this machine's PowerShell npm shim dropped option flags. Without confirmation, reset refuses before connecting. To inspect intent without writes:

```powershell
npm.cmd run demo:reset -- --confirm "Sunrise Constructions" --dry-run
```

Reset archives the current scenario manifest and creates a new scenario run within the same organization/site. Old open tasks, shifts and unavailability are retired through existing versioned actions; financial, task, procurement, incident, audit and media histories remain. Material balances are restored through movements, not deleted. Identities, passwords and memberships are retained. Historical records are omitted from the permanent accounts' default list views, while original authorization and direct authenticated historical access remain. This is presentation archival, not an erasure mechanism. New manually created records remain visible.

Dates are computed from the Chennai calendar (`Asia/Kolkata`) at initial seed/reset. Yesterday/current/tomorrow shifts and a later unavailable period are generated relative to that date. Ordinary seed never silently moves a manually edited schedule. Run explicit reset before a later-day rehearsal to refresh dates and the timestamped offline procurement snapshots. Live research still uses its normal freshness rules. Existing verified attendance is preserved. For Bijoy, reset selects an unverified or unused permitted calendar date instead of undoing a supervisor decision. If all 32 supported dates are already verified, it refuses that step and reports the limitation; it never rewrites verification history.

## Existing identities and inventory

The read-only initial inventory found 55 Firebase users, 55 application users, eight organizations and eight sites: eight permanent identities, 13 older fictional demo identities, 28 historical test/audit fixtures and six unknown/non-demo identities. The permanent eight have exactly one active organization scope and one site or their assigned facility. No extra candidate exists inside that scope. No Firebase user or unrelated membership was deleted or disabled. Older cohorts remain outside the permanent navigation and login presets so regression fixtures and engineering evidence survive. Unknown accounts require owner classification; they are never assumed disposable. No separate application administrator role exists in the inspected membership schema. Firebase user listing does not enumerate Google Cloud IAM/service accounts; existing server service credentials are preserved and never treated as login candidates.

The full inventory, including IDs and memberships, is private: `.secrets/permanent-demo/inventory.json`. Public reports include counts only. The private account guide is `.secrets/PERMANENT_DEMO_ACCOUNTS.md`; passwords are not in source or client bundles. Exactly eight login presets show names, roles, trades/facilities and preferred languages. Selecting a preset fills an email and language only; real Firebase sign-in and server membership resolution are still required. Both Rahuls have distinct full names and trades. Saying only Rahul must clarify; a model-invented surname cannot resolve identity.

Predictable passwords remain restricted by `LOCAL_FICTIONAL_DEMO_ENABLED`, direct loopback peer/host/origin checks, forwarded-header rejection, production/hosted-environment rejection and revocation-checked Firebase tokens. Judges test on this local machine using normal sign-out/sign-in; no new account is needed. Enrollment invitation creation can be shown and cancelled; completing new-user enrollment would exceed this fixed eight-account demonstration and is not claimed in this run.

## Connected scenarios

- Painting: actionable Rahul Sharma sample/preparation assignment plus a separate submitted sample for supervisor verify/rework. Tomorrow 10–11 is left free for a new voice assignment.
- Electrical: Rahul Kumar observation-only training task with current-revision comprehension and independent supervisor clearance. No live electrical instructions.
- Masonry: Bijoy is blocked by a cement shortage; stock, supplier fixtures and internal replenishment decisions connect the route.
- Group: Bijoy and Kavya have separate recipients and progress on a common-area inspection.
- Carpentry: Kavya has an active Block C task, an open extension request and Tamil task message.
- Wrong assignment: Rahul Kumar has a separate administrative paint-record mismatch request. Review does not silently reassign him.
- Shifts: previous/current/future shifts for four workers, Kavya unavailability two days later, an intentional scheduling-conflict opportunity, and attendance verification opportunities.
- Wages: eight-hour equivalent daily rates of ₹800/₹1,000/₹850/₹900 using existing integer hourly calculations. Bijoy's 600 reported minutes conflict with one recorded overtime hour; his open dispute requires review and a separate versioned correction. Kavya has an unpaid balance; recorded payments do not transfer money.
- Materials: cement 8 bags/reorder 20; paint 60 litres/reorder 20; cable 40 units/reorder 100; plywood 45 units/reorder 15. Cable/plywood use the application's supported `units`; no unsupported metre unit is invented. Cement and cable are low stock. Opening balances/movements remain fictional.
- Procurement: separate cement and cable offline comparisons and pending internal decisions. Sources, supplier names and missing fields are explicitly fictional; no live availability, price or contact is asserted.
- Hospital: small simulated scenarios in Lotus, Riverside and Eastgate queues, with acknowledgement, acceptance, transport and arrival independent. Transfer is currently a contractor operation; hospital staff can request information but cannot initiate a transfer directly. This is a documented implementation limit, not a new feature.

## Providers and sponsors

Active PWA speech design: Sarvam Bulbul primary, supported authorized browser speech fallback, then complete text. `INDIC_PARLER_ENABLED=false`, `TTS_FALLBACK_PROVIDER=browser`. Indic implementation remains inactive for possible future use: no installation, Python/Docker startup or model download is part of this environment. No new speech provider was introduced.

Both existing speech activation gates remain false. The configured Sarvam key is preserved and was not tested. After the owner manually enables both `SARVAM_SYNTHESIS_ENABLED` and `TTS_LIVE_CALLS_ENABLED` and restarts API/worker, actual use can spend credits. Never enable these merely to validate configuration. Browser fallback remains subject to the existing signed current-content authorization and language/voice availability; it must not read stale private instructions or substitute another language's voice. The current gates also control browser speech, so text is the default before manual activation.

Crustdata/Olostep retain real research routes. The seeded comparison is the offline route; clicking live research spends credits and needs separate authorization. n8n retains the six existing P1 internal workflows with inactive schedules. A read-only current check found the pre-existing P0 dispatcher vbNotificationDispatchP0 active; its state was preserved, and outbound remains disabled before provider I/O. Use existing credential references for a bounded internal manual execution; do not enable schedules without policy approval. Keploy retains the historical 29/29 replay evidence and accepted fixtures. See the manual guide for reproducible commands; historical evidence is not a fresh replay claim.

Telegram long polling is active in linking-only mode. Paid AI and outbound remain disabled until separately authorized.

## Feature freeze and acceptance

See `PERMANENT_DEMO_FEATURE_MATRIX.md`, `MANUAL_DEMO_TESTING_GUIDE.md` and `PERMANENT_DEMO_VERIFICATION.md`. No P2, deployment, paid subscription, schedule activation or external order is included. Physical devices, human multilingual speech quality, live sponsor coverage and Telegram delivery cannot be established by this seed or mocked tests. Public readiness still requires the previously documented durability, retention, backup/restore, secret rotation and rate-limit work.
