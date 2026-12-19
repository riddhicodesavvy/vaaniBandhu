# VaaniBandhu V2 implementation report

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## Result and preserved behavior

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Existing manual task creation, revisions/cancellation, acknowledgement, pause/block/start, questions/replies, completion review/rework, safety clearance, incident reporting, hospital events, invitations/approvals and account linking remain connected to the shared backend. Unsupported attendance, wage editing/disputes, procurement, payments and real emergency dispatch have not been invented or exposed as working buttons. Wage information is read-only. Real emergency contact is a direct telephone action independent of AI.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## Implementation map

| Area | Main source |
| --- | --- |
| App orchestration, trusted session/workspace and navigation | web/src/App.tsx; hooks/useWorkspace.ts; hooks/useNavigation.ts |
| Typed shared records, translations and styling | web/src/types/index.ts; i18n-v2.ts; styles/ |
| Shared microphone/cards/navigation/status/dialog/confirmation | web/src/components/ |
| Three role homes, authentication and Account | web/src/features/worker, contractor, hospital, authentication, account |
| Contextual records, forms and action permissions | web/src/features/workspace/ |
| Recording, actual stage feedback, playback and sequential turns | web/src/features/voice/ |
| Trusted routing, reads, translation and human previews | server/voice.ts |
| Conversation/draft binding and explicit spoken confirmation | server/voice-actions.ts |
| Transcript safety evidence | server/safety.ts; domain.ts |
| HTTP boundaries, summary and saved preferences | server/api.ts; auth.ts; domain.ts |
| Additive statement/evidence fields | supabase/migrations/20261128221214_v2_voice_evidence.sql |
| Isolated fictional seed and private password copying | scripts/seed-v2-demo.ts; copy-demo-password.mjs |

Secondary Account and workspace screens are lazy-loaded. Fonts are local Inter/Noto WOFF2 assets with licenses and recorded hashes. The production build is approximately 430 kB main JavaScript (130 kB gzip), 28 kB workspace and 5 kB Account before gzip. No new runtime dependency was introduced for this redesign. The service worker caches shell/static assets, not private API/audio/wage records or offline mutations.

## Voice, identity and safety

The backend supplies trusted display name, role, organization, site/facility, saved language and relevant authorized records to routing. Own-work and earnings reads do not request an identity. Today is filtered by the configured site timezone, with database aggregates for home counts. Human names/trades resolve duplicate workers; internal identifiers stay in authorized data contracts instead of spoken clarification.

A spoken yes confirms the exact stored pending draft. Actor, organization, workspace, conversation, expiry, version/hash and ambiguity are checked. The existing confirmation service still rechecks current authority and task state. A stable conversation/action idempotency key prevents repeated yes from producing another mutation. Manual preview/confirm/cancel remains available.

PWA speech transcription and action processing are separate authenticated HTTP stages, so Processing speech and Understanding reflect real work. Existing multipart voice turns remain for channel compatibility. Actual MediaRecorder and Web Audio amplitude drive recording state. Private Sarvam output auto-plays after deliberate interaction when the browser permits; explicit replay/text fallback remains available. A generation guard prevents late audio loading from interfering with a new recording. Sequential mode stops capture before playback, waits for playback completion and a quiet interval, then listens. Stop closes tracks; it is not full duplex.

Teach-back reads the approved instructions and accepts a spoken explanation. It records bounded transcript and matched literal/vocabulary evidence, ignores arbitrary concept arrays, rejects uncertainty/negation conservatively and marks uncertain assessments for human review. It is not a general semantic comprehension certification system. Current task revision is bound to the attempt. Comprehension never grants physical safety clearance: independent active-supervisor approval remains required, with revision invalidation preserved.

English, Hindi, Bengali and Tamil essential controls/status/error dictionaries are present. Saved locale changes persist. Authorized task/incident/handover translation preserves protected names/locations and numeric placeholders; the source remains accessible. Machine translations are identified and failures have native notices. Visible-only translation with account/workspace-specific memory caching prevents offscreen lists from flooding provider requests. This does not certify translation quality or human comprehension in every dialect.

## Verification

- Full backend suite: 61/61 across 11 files, including live Groq/Sarvam, authorization/RLS, revisions, independent clearance, enrollment, outbox concurrency and multilingual reads. Evidence: artifacts/v2/integration-results.json.
- After the final transcription endpoint changes: API and V2 voice/security subset 19/19, including authenticated/missing/invalid media checks. Evidence: final-api-voice-results.json. This is a targeted follow-up, not a second full-suite run.
- Webhook signature/challenge/durable deduplication/fail-closed suite: 10/10. Evidence: webhook-results.txt.
- TypeScript backend/frontend checks and final production build pass. Evidence: build-results.txt.
- Secret scanner: zero findings in tracked/unignored files. Ignored private credentials/audio/artifacts are not public bundle inputs.
- Preserved browser role views, manual shared lifecycle and simulated hospital acknowledgement pass; invitation/signup/approval passes in its corrected locale setup.
- Responsive: 18 home measurements; full language/context matrix: 288 measurements, zero overflow. Keyboard focus, Escape/return, reduced motion, reduced-height input and 200% text checks pass.
- Contractor real-speech clarification/confirmation/replay and automatic playback pass. Sequential mode and permission-denial fallback pass. The completion/earnings/simulated-hospital follow-up passes (1/1). The long worker run was interrupted after actual submission and supervisor verification; authenticated recovery confirms completed state. Details are in VOICE_FIRST_ACCEPTANCE_REPORT.md.
- The Supabase advisor command returned no issues at warning level after the additive migration. No additional schema change followed it.

Machine-readable browser evidence is split across browser-results.json, enrollment-browser-results.json, voice-browser-results.json, worker-hospital-browser-results.json, finish-browser-results.json and refresh-contractor-browser-results.json. The broad browser run contains an earlier failed English-only enrollment locator; its corrected targeted run passes. Do not count an old failed aggregate as a fresh all-suite pass.

## Failures and corrections

| Observed failure | Correction and disposition |
| --- | --- |
| Initial backend run 56/58: old clarification state expectation and provider request failure | Explicit needs_clarification assertion; bounded relevant context and unnecessary routing call removed; full 61/61 follow-up passes |
| Audio still loading when user tapped the microphone | Playback generation/capture guards; subsequent real recording journey passes |
| Synthetic sample wait timeout/autoplay assertion raced completion | Correct Playwright timeout argument and poll actual successful playback; contractor test passes |
| Select labels included their option text; worker-card name included count | Explicit accessible select labels and action-card title/description semantics; incident-form test and screen matrix pass |
| Hospital personal-name assertion targeted facility-focused home | Verify staff identity on Account; preserved role-view test passes |
| Bengali→Tamil matrix stall with many translation HTTP 429s | Visible-only scoped cached translation and separate limiter; refreshed 288-check matrix passes |
| Enrollment locator assumed English after another test saved another locale | Explicitly select the test language; full enrollment targeted run passes |
| Correct-recipient title comparison assumed STT capitalization; concurrent tests changed the same demo locale | Case-insensitive human-title assertion; serialize shared-account locale and speech checks; worker follow-up recorded separately |
| Hospital receipt command was routed as a read, so yes was correctly rejected | Explicit scoped receipt routing, native-wording checks and unchanged-state regression; actual speech hospital follow-up passes |
| Long worker browser run timed out waiting for supervisor dialog after database connection-close messages | Fresh reads confirm the action had completed; smaller completion/earnings/hospital follow-up passes. The exact elapsed-time discrepancy remains unexplained; the monolithic run is not called passed |
| Recovery initially searched only submitted tasks, but verification had already completed | Accept the persisted completed task and verify comprehension plus independent clearance evidence before testing the remaining steps |
| Hospital regression assumed acceptance starts unknown | Compare each state to its original value; acceptance begins pending and acknowledgement must leave it unchanged |
| Refresh test lost its playback counter when the browser document reloaded | Install playback instrumentation for subsequent documents; business preview/confirmation assertions had already passed; final refreshed contractor run passes 1/1 |
| Screenshot review found cramped hospital detail labels | Let contextual actions wrap with a 160px preferred width instead of forcing three narrow columns; 20 native-language/detail measurements pass with refreshed screenshots |
| Webhook test process was denied loopback connections by sandbox | Reran with authorized loopback execution; 10/10 pass |

## Dataset and operating boundaries

The fictional V2 organization has four workers (two Rahuls with different trades, Suresh and Arjun), Meera Sen as contractor and Dr. Leela at City General Hospital (Simulated). Its seed has human-readable tasks, recorded wage fixtures and a simulated incident. Browser acceptance adds further fictional records through the normal services; counts reflect the selected live dataset. No original records were deleted. Credentials remain in ignored .secrets/demo-v2-accounts.json. README documents account emails and private password-copy commands.

No new application features beyond the redesign and necessary voice corrections were started. Physical Android/iOS, noisy human speech, human screen readers, broad translation validation and production scalability remain unverified. Deterministic safety vocabulary can require human review for valid unfamiliar phrasing. Provider availability and browser autoplay policies remain practical constraints.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

The final refreshed contractor journey verifies pending-preview recovery after reload and passes 1/1, including actual playback and repeated yes. A read-only hospital detail follow-up passes in all four languages at 320, 360, 390, 430 and 1366px (20 measurements). The recovery browser scenario is named tests/browser/v2-voice-recovery.spec.ts; its historical machine report retains the finish-browser-results.json name. Evidence and screenshots are local ignored artifacts, not committed credentials or deployed content.
