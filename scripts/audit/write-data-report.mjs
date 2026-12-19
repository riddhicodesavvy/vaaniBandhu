import fs from 'node:fs';
const root='artifacts/data-audit/',read=name=>JSON.parse(fs.readFileSync(root+name,'utf8'));
const db=read('reconciliation.json'),source=read('source-inventory.json'),groq=read('live-groq.json');
const runs=['regression-results.json','retry-results.json','audio-translation-results.json','enrollment-results.json','small-pool-results.json','deterministic-results.json'];
const results=new Map();
for(const file of runs)for(const suite of read(file).testResults)for(const assertion of suite.assertionResults){if(suite.name.replaceAll('\\','/').endsWith('/tests/audio-revision.vitest.ts'))continue;results.set(suite.name+'::'+assertion.fullName,{file:suite.name.replaceAll('\\','/').split('/tests/')[1],name:assertion.fullName,status:assertion.status,run:file});}
const summary={uniqueTests:results.size,passed:[...results.values()].filter(r=>r.status==='passed').length,failed:[...results.values()].filter(r=>r.status==='failed'),note:'Latest result per unchanged test identity across the broad run and targeted reruns; legacy live-synthesis test excluded, separately replaced by a provider-free stale-audio gate test.'};
fs.writeFileSync(root+'consolidated-regressions.json',JSON.stringify({...summary,results:[...results.values()]},null,2));
const browserResults=new Map();
for(const file of ['browser-core-results.json','browser-financial-results.json','browser-results.json'])if(fs.existsSync(root+file)){const data=read(file);const walk=suites=>{for(const suite of suites){for(const spec of suite.specs||[])for(const test of spec.tests||[])browserResults.set(spec.title+'::'+test.projectName,{name:spec.title,status:test.results.at(-1)?.status,run:file});walk(suite.suites||[]);}};walk(data.suites||[]);}
const browserSummary={tests:browserResults.size,passed:[...browserResults.values()].filter(r=>r.status==='passed').length,results:[...browserResults.values()]};
fs.writeFileSync(root+'consolidated-browser.json',JSON.stringify(browserSummary,null,2));
const money=n=>'₹'+(n/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const accounts=db.results.map(r=>`| ${r.name} | ${r.role} | ${r.sites.length} | ${r.allSites.activeTasks} | ${r.allSites.attention} | ${r.wageRecords} | ${r.role==='hospital'?'Denied':money(r.earnedPaise)} |`).join('\n');
const contractor=db.results.find(r=>r.role==='contractor');
const sites=contractor.sites.map(s=>`| ${s.name} | ${s.statistics.workers} | ${s.statistics.activeTasks} | ${s.wages} | ${money(s.earnedPaise)} |`).join('\n');
const report=`# VaaniBandhu data accuracy and functional consistency audit

Verified 5 December 2026 (Asia/Kolkata). Evidence is in [artifacts/data-audit](../artifacts/data-audit/). No permanent credentials were replaced, no notification worker was started, no payment processing was added, and P2 was not initiated.

## Reproduction and actual data

The original browser showed **10 directory cards**, **9 disabled assignment buttons**, and **My Earnings / Sunrise Courtyard Residential Project** while All authorized sites was selected. The dashboard's **5 workers was correct**: there are **5 unique identities, 10 active site memberships and 3 authorized sites**. Rahul Sharma and Rahul Kumar are separate identities. There are no invented extra workers.

| Authorized construction site | Unique active workers | Active tasks | Wage records | Earned wages |
|---|---:|---:|---:|---:|
${sites}

All-site wages are **${money(contractor.earnedPaise)} earned**, **₹2,650.00 recorded paid**, **₹1,059.38 outstanding**, and **60 overtime minutes**. All four existing wage records currently belong to Courtyard; successful authorized queries found no wage records at Business Park or Green Villas. The fix does not fabricate multi-site earnings. Historical saved rates, integer-paise arithmetic, wage versions and dispute history remain authoritative.

## Confirmed defects and systemic fixes

| Problem → root cause | Solution and affected files/functions | Actual verification → limitations |
|---|---|---|
| Duplicate cards → workspace flattened site profiles while the dashboard counted distinct user IDs. | \`live-workspace.groupWorkers\` groups by user_id and retains memberships, qualifications and per-site availability. \`WorkerDirectory\` expands memberships/shifts. | Independent SQL and browser: 5 identities / 10 memberships, 5/3/2 per site. Equal-name synthetic identities also remain separate. |
| Assign buttons disabled → a multi-site UI condition disabled them, and the worker picker filtered on a permanent availability flag. | \`RecordForms\` preserves the actual worker ID, resolves active authorized site options, and evaluates the requested interval through \`validateAssignment\` and the existing transactional commit service. | Real browser confirmation created one task at the selected site; the intended worker received it through SSE. Conflicting preview rejected with EXISTING_TASK_CONFLICT. Test task and shift were cancelled through normal domain actions. |
| Manual preview could not transfer to voice → the assistant created/bound its session through the default site instead of the reviewed draft site. | The voice hook retains the reviewed site for session creation, preview binding, subsequent turns and speech authorization; standalone reads reset to the current global context. | Real browser reproduction returned 409 before the fix; the repaired Business Park preview binds successfully. The draft is cancelled without inference or task commit. |
| Contractor earnings had worker/default-site labels. | \`WagesScreen\`, \`App\`, \`listWages\`, \`scopedRows\`: role headings, actual record site, all-site aggregation, worker/date filters, earned/paid/balance/overtime totals. | All 9 permanent accounts and 16 site/facility scopes reconciled independently; workers see their own wages, facility accounts receive 403. No arithmetic correction was needed for the existing four records. |
| Loading could survive failure → wage error callbacks compared different generation counters; other screens swallowed request failures. | \`useWorkspace\` separates scope epochs and refresh generations; independent wage states and \`useScopedResource\` expose errors/retry, refreshing and reauthentication. | Browser-injected 503 shows an error without zero totals; retry restores authoritative records. Expired payroll access has a sign-in action. |
| Live updates could stall → overlapping forced refreshes discarded results, and stream cleanup was installed after the first asynchronous database check. | Workspace refreshes now run sequentially with a queued follow-up; scope changes still discard old responses. Early stream disconnects remove subscribers before polling timers are installed. | Final assignment browser journey observed the intended recipient update. A controlled early-disconnect regression verifies no polling timers or writes survive. No fixed network latency guarantee is claimed. |
| Cards and lists disagreed → active-task cards opened unfiltered work; attention lists omitted questions/incidents and used a different clearance definition. | Shared \`workspace-metrics\` predicates, explicit active/all/completed/cancelled filters, and a complete attention destination. | Browser counts match SQL: 10 active tasks and 6 attention items. Partial group completion stays active; task IDs are deduplicated; cancelled/archive records are excluded from active totals. |
| All-site operation reads silently selected the default site. | \`scoped-read\` aggregates only authorized site principals for workforce, operations, wages, procurement and related reads; record-specific actions resolve their actual site; new site-specific writes require explicit site context. | Database per-site reconciliation and scope switching passed. Site controls explain prerequisites. Worker voice reads also aggregate their own authorized sites. |
| Names were tied to demonstration accounts → worker resolution contained a list of specific names in Indic scripts; site matching special-cased Sunrise. | \`worker-resolution\` uses generic script phonetics and actual profile evidence, preserving ambiguous candidates; \`sites.matchSites\` uses generic tokens. Named voice examples were removed. | Existing multilingual entity/conversation assertions pass; a newly named Meera Iyer resolves in English, Hindi, Bengali and Tamil. Phonetic collisions deliberately require clarification. |
| Deactivated workers still counted → \`vb.worker_active\` ignored user status. Related authorization helpers also omitted active identity checks. | Two additive migrations tighten worker/site/facility/organization/supervisor predicates and publish committed identity/membership changes. Existing private helper privileges and scope checks are retained. | A transient enrolled worker increases the count, starts with empty own data, disappears after deactivation, changes the live fingerprint and loses SQL authorization. Firebase account revoked/deleted; audit history retained. Security advisors: no issues. |
| Database delays could look like assistant failures → idle connection retention, nested cross-site checkouts and unclassified pool acquisition timeouts. | Bounded configurable pool (default 4, idle 5 seconds), reuse the transaction connection for scope lookup, coalesce identical in-process confirmations, and return redacted DATABASE_UNAVAILABLE errors. | One-connection cross-site binding regression and concurrent group confirmation pass. Durable PostgreSQL idempotency remains authoritative across processes. The original live read's database timeout is retained in evidence. |
| Repeated demo language and fixed examples obscured product meaning. | \`scope-copy\`, wage presentation, account disclosure, worker home, generic voice examples and selected seed descriptions use professional terminology. The legacy dated wage label is rendered as a localized shift label. | Corrected English/Hindi/Bengali/Tamil wage screenshots. Account disclosure, simulated hospital notices, supplier fixture/source warnings and recorded-payment disclosure remain. Historical task/audit text is not destructively rewritten. |

## Permanent-account reconciliation

Expected values came from independent SQL over the restricted runtime RLS views, not the production aggregation function. Browser tests signed in with each permanent account and checked rendered scopes and wage visibility. Worker task totals are worker-visible tasks; contractor task totals count unique tasks. Attention includes task review/clearance items, open clarifications and reported incidents.

| Account | Role | Authorized scopes | Active tasks | Attention items | Wage records | Earned wages |
|---|---|---:|---:|---:|---:|---:|
${accounts}

All permanent accounts had zero tasks starting on the audit date. The contractor had zero workers satisfying the positive recorded-shift availability definition at the time checked. Missing shifts are shown as unknown, rather than assumed available. Pending facility handovers are Lotus **3**, Riverside **1**, Eastgate **1**; facility RLS keeps their queues separate.

## Statistic inventory and definitions

Every row uses authenticated organization scope and the selected authorized site set. Unless stated otherwise, there is no implicit date restriction. Refresh uses committed-change SSE invalidation plus an authoritative periodic fallback; scope/identity changes clear caches and stale responses are discarded.

| UI statistic | Authoritative records / inclusion and deduplication | Date scope / destination |
|---|---|---|
| Contractor total workers | worker_profiles + active site/organization memberships + active users; distinct user_id, not membership rows | Current membership state; one directory card per identity |
| Site memberships / authorized sites | Active authorized worker memberships; authorized workspace directory | Selected site or all authorized sites |
| Available now | Active member, explicit availability, covering recorded shift, no unavailable period or cross-site allocation; distinct user_id | Checked current one-minute interval; per-site evidence is expandable |
| Active tasks | tasks with an assignment outside completed/cancelled; task.cancelled=false; archived fixture IDs excluded; distinct task ID | Active task list with explicit filters |
| Today's work | Non-cancelled tasks whose start date equals the current date in the task/site timezone | Worker home; Today filter is explicit |
| Needs attention | Distinct non-cancelled task with blocked/submitted or missing current supervisor clearance, plus each open clarification and reported incident | Destination shows all three record types |
| Wages, recorded paid, balance, overtime | Saved wage record IDs; saved rate and minutes; integer-paise calculation; BigInt totals/formatting | Explicit worker and date-period filters; undated periods are disclosed when excluded |
| Pending incoming handovers | hospital_handovers.acknowledgement=pending under facility RLS; distinct handover ID | Facility queue; transfer creates its own authorized pending handover, not a claim of completed transport |
| Inventory low-stock indicators | materials.quantity_milli <= reorder_point_milli; movements retain their integer quantity precision | Authorized operations records; no invented purchase/delivery |

The existing UI does not expose separate dashboard cards for every lifecycle/financial/procurement category listed in the request. Those categories were not represented as fabricated zero cards. Existing operations, requests, dispute, procurement and handover detail workflows were covered by their database-backed regression suites. This is not a claim that an absent dashboard feature has been implemented.

## Controls, source inventory and legitimate constants

The reproducible inventory inspected **${source.files.length}** source/style/migration/tooling/test files and identified source declarations for **${source.controls.reduce((n,r)=>n+r.buttons,0)} buttons** and **${source.controls.reduce((n,r)=>n+r.forms,0)} forms**. Regex candidates are triage inputs, not confirmed defects. No runtime static business dashboard values or invented statistical charts were confirmed. Confirmed account-specific examples, aliases, default procurement quantity and scope/availability presentation defects are described above.

Retained constants include supported languages and status enums; validation/rate limits; currency precision and disclosed schedule-interpretation policy; design tokens; fail-closed dispatch/security policies; environment/provider model configuration; deterministic isolated fixture IDs and intentional sample records. Local demonstration archive handling remains deliberately isolated to local fixture accounts; archived task mutations now fail closed. Historical audit rows and wage versions are preserved.

Manual forms, PWA voice and Telegram continue to use the shared draft/confirmation/domain services. Regression coverage includes lifecycle actions, acknowledgements, group tasks, deadline requests, attendance verification, wage disputes/corrections, stock movements, procurement review, photo access, facility transfers, Telegram linking/transport guards and notification leases. Browser evidence covers the corrected assignment, wage, scope, filter, retry, language and account-switch paths. Source declaration counts do **not** mean every button was manually clicked in every language.

## Verification and evidence

- Consolidated regression results: **${summary.passed}/${summary.uniqueTests} unique tests passed**, with latest per-test results preserved in [consolidated-regressions.json](../artifacts/data-audit/consolidated-regressions.json). The initial broad run was 430/438; original assertion failures/timeouts were not erased. Targeted reruns retain their own artifacts.
- Database reconciliation: **9 permanent accounts, 16 authorized site/facility scopes**, independent SQL versus rendered/domain data. See [reconciliation.json](../artifacts/data-audit/reconciliation.json).
- Browser evidence: **${browserSummary.passed}/${browserSummary.tests} journeys passed** across the final core run, numeric reconciliation and manual-to-voice handoff checks. See [consolidated-browser.json](../artifacts/data-audit/consolidated-browser.json), [core browser results](../artifacts/data-audit/browser-core-results.json), and [numeric browser results](../artifacts/data-audit/browser-financial-results.json), and [voice handoff result](../artifacts/data-audit/browser-results.json). The [A–Z acceptance matrix](DATA_ACCEPTANCE_MATRIX.md) distinguishes browser, database and provider coverage.
- Live Groq: **2/2 authorized calls returned HTTP 200**, **${groq.calls.reduce((n,c)=>n+(c.usage?.completion_tokens||0),0)} output tokens**. The assignment preview retained worker and site and was cancelled. The first read hit a database acquisition timeout after inference; its authoritative read was retried without another inference call. See [live-groq.json](../artifacts/data-audit/live-groq.json).
- TypeScript server/frontend checks, Vite production build and secret scan pass. Supabase security advisors reported no issues after the migrations. The build retains a non-blocking warning that SupplierCards also imports its procurement module statically.

![Unique worker directory, desktop](../artifacts/data-audit/screenshots/workers-1366.png)
![Worker assignment with selected site](../artifacts/data-audit/screenshots/assignment-site-selection.png)
![Role-aware all-site wage management](../artifacts/data-audit/screenshots/wages-en.png)

Additional screenshots: [contractor dashboard](../artifacts/data-audit/screenshots/after-home.png), [mobile directory](../artifacts/data-audit/screenshots/workers-320.png), [Hindi wages](../artifacts/data-audit/screenshots/wages-hi.png), [Bengali wages](../artifacts/data-audit/screenshots/wages-bn.png), [Tamil wages](../artifacts/data-audit/screenshots/wages-ta.png), [wage error/retry](../artifacts/data-audit/screenshots/wages-error.png).

## Remaining limits and release verdict

Corrected local acceptance paths are verified. This is **not an unrestricted production-release approval**. Live Sarvam/STT/audio synthesis, real supplier research, actual Telegram notification delivery, a new Docker Keploy replay and every control/locale combination were not exercised in this audit. Their existing security/approval gates remain intact. The legacy live-synthesis test requires separate provider authorization and a correctly planned shift; its actual stale-revision gate is covered by the new local-WAV database test. Live Groq allowance is exhausted; no additional calls are authorized by this run.

Historical training/task prose and prior wage labels remain in audit/source records; current wage presentation and selected future seed descriptions were corrected without rewriting history. Generic phonetic matching is deliberately conservative. No permanent user or credential replacement, emergency dispatch, real payment, unrestricted outbound messaging, Indic Parler download or P2 work occurred.
`;
fs.writeFileSync('docs/DATA_ACCURACY_AUDIT.md',report);console.log(JSON.stringify(summary));
