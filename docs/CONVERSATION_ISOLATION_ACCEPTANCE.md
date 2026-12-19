# Conversation isolation and supplier-location acceptance

7 December 2026. Approved central voice workspace retained. No deployment, supplier spending, payment, external order or Telegram transmission was performed.

## Confirmed causes and changes

The failed saved request from 7 December contained `location: "my Kanyakumari site"`, attached to the previous site, and both provider errors were `SPONSOR_LIVE_DISABLED`. It was a blocked search, not proof that the destination has no suppliers. Older saved Kanyakumari research contained three company-index entries without cement-supply website evidence. Counting those entries could suppress Olostep discovery; appending web candidates and truncating before ranking could also discard useful web results.

- Authorized site lookup now returns database city/state/country/address metadata in one scoped directory read. Matching uses stored names/cities and derived partial-name aliases. Explicit site/city conflicts and ambiguous cities ask for clarification. Separate delivery destinations remain separate. Unrecognized spoken site aliases use constrained semantic inference; IDs must belong to the authorized catalog.
- Procurement requirements use the resolved site's canonical city. The application has no stored district field, so no district is invented. Provider requests use canonical material/destination; broadening is a separate state-level search with consent, retaining the original destination's evidence requirement. Dealer/distributor/retailer terms and candidate ranking improve discovery without granting relevance from index claims alone.
- Latest-utterance routing runs before field merging. Independent reads detach confirmation bindings and suspend the prior structured operation context. Unknown complete requests still reach the existing constrained semantic parser. New typed operations do not inherit another operation's slots. Explicit manual worker focus remains authoritative.
- Reset archives/expires the old server session and invalidates its generation and active binding. It retains history, committed records and explicitly preserved drafts; discard cancels unconsumed pending actions. A new session starts with an empty operation context. Recovery is an explicit action and requires a fresh binding/review before a consequential confirmation.
- Client reset stops recording/playback, aborts obsolete work, clears active entities/cards/transcript and exposes preserve/discard controls. Session and generation checks reject obsolete responses. Recorder callbacks and late read/cancel failures are guarded too. Fresh launches/refreshes do not implicitly restore historical action bindings.
- Regression testing found a pending manual-attendance claim could resolve a valid agreement during review while its row still lacked the snapshot required by wage RLS. The reviewer now pins that pre-existing effective agreement with an audit event before creating wages. Clocked original evidence and existing wage statements are untouched.

Supplier cache scope remains organization + site + provider + endpoint + request hash. The request hash includes the location/filter/query payload; different cities produce different keys. No cross-city cache reuse defect was reproduced.

Crustdata city/state filter support was checked against its [Company Search reference](https://docs.crustdata.com/company-docs/search/reference#locations). The separate research allowance and daily/run limits remain enforced; existing provider ledgers were not reset.

## Acceptance evidence

| Requirement | Result |
| --- | --- |
| A: sole Kanyakumari site | Pass: authorized DB metadata resolves the site without a site question; actual manual-workspace browser journey also resolves Green Villas. |
| B: conflicting/ambiguous references | Pass: conflicting site/city asks; duplicate city asks; explicit named site disambiguates sites in one city. |
| C: normalized provider requirements | Pass: scoped DB voice state plus mocked Crustdata/Olostep request capture; canonical `cement` and `Kanyakumari`. |
| D: relevant evidence or honest outcome | Pass for deterministic adapter/evidence tests, candidate fallback and disabled-provider reporting. Fresh live supplier availability is **not verified** because supplier spending remains disabled. |
| E/F: fresh ID and no inherited fields | Pass: reset returns a distinct ID, empty operation context and no previous binding/entities. |
| G/H: attendance, then wages | Pass against actual scoped database services, with an isolated server-clocked attendance session; procurement date remains unchanged in the suspended draft. |
| I: recoverable drafts | Pass: preserved request recovery and pending-action rebind; discard cancels the unconsumed action. |
| J: obsolete responses | Pass: browser-held old response cannot replace a reset or a newer answer; old server session cannot accept another turn. |
| K: historical confirmations | Pass: old session binding rejected; a recovered action cannot execute until explicitly rebound. |
| L: four languages | Pass for business routing/context isolation using English, Hindi, Bengali and Tamil typed requests. Native HI/BN/TA transitions also use real scoped DB records. Live STT, speech synthesis and live semantic alias inference are not claimed tested in this change. |
| M: existing workflows | Focused task/delegation/focus, procurement, attendance, leave/wage and simulated hospital regressions pass. No external hospital or messaging operation was sent. |

Focused final run: 39/39 tests across conversation isolation, held-out generalization, multisite conversation, workflow corrections and manual-to-voice handoff. Additional native-language runtime/hospital checks: 3/3. Existing procurement suite: 4/4; corrected attendance self-report/verification regression passes. Existing attendance/leave closure and final voice reset suites passed during the regression run. The other five workforce cases passed in that run; its failed manual-claim verification case passed after the bounded fix. Subsequent semantic-boundary checks passed: held-out suite11/11, including an uncertain short independent question; task/focus/correction suites remained green. Browser acceptance: 3/3 journeys, including obsolete turn responses and obsolete independent-read failures, rerun after the backend restart.

Server/web TypeScript, production build and whitespace validation passed. Secret scanning passed for the exact22-file staged checkpoint with zero findings. Build warnings about the existing large main bundle and shared static/dynamic procurement import are not runtime failures.

## Measured latency and artifacts

These are individual local acceptance observations, not a percentile benchmark:

- Browser reset cleared the conversation in **67 ms** (earlier runs: 86–102 ms).
- Server archive + fresh-session transaction: **652 ms**.
- Attendance answer across the three isolated authorized sites: **6,606 ms**.

Private/local evidence under `artifacts/conversation-isolation/`: research inspection, isolated fixture provenance and timing JSON, browser results, reset screenshot and obsolete-response screenshot. Browser checks use real Firebase/DB access; supplier/audio spending is disabled. The obsolete-response journey deliberately delays/mutates the old response transport to verify the client guard.

Main app: http://127.0.0.1:5173/ ; API health: http://127.0.0.1:3100/api/health . The main API is restarted with the completed changes. Human microphone/audio acceptance and a separately funded live supplier search remain outside these no-spend checks.
