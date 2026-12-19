> Historical status archive, preserved for evidence. These entries are superseded by [current status](../../update1.md); they are not current production-readiness claims.

# VaaniBandhu - final architectural audit

**Final acceptance verdict: RED. Functional closure is not achieved.**

The repairs remove regex-first application routing and English plan round-tripping, enforce typed scope/privacy/budget boundaries, and fix reproduced domain/rendering defects. The mandatory full run still fails and the real provider has not demonstrated reliable interpretation. Injected plans, mocked providers and serial SQL tests do not substitute for independent semantic acceptance.

Code checkpoint: 0747a36cb0c5ada6cae10880c73e5984592ed24f. Branch: codex/architecture-verification-20261211. Audit date: 12 December 2026. No push or deployment. The documentation commit contains this report; the code checkpoint is recorded separately to avoid a self-referential commit hash.

## Preservation and provenance

Baseline: codex/voice-first-workflow at f16546c2fb9a0d140fd304dc60f78bb4da202933. Baseline source aggregate: cf0b8b753bce2d8c53f5aaae1d78cc54ef9930695ead5c75288e4da268f40775. Original reports, dataset, scorers and source hashes were preserved before repair. The phase 0-9 plan was written before implementation; the main reports stayed unchanged until this final documentation stage.

[artifacts/architecture-verification-20261211/baseline.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/baseline.json); [artifacts/architecture-verification-20261211/implementation-plan.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/implementation-plan.json); [artifacts/architecture-verification-20261211/update1.md.before](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/update1.md.before); [artifacts/architecture-verification-20261211/work1.md.before](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/work1.md.before)

The original generalization_dataset.jsonl, scripts/eval/scoring.ts and scoring-v2.ts retain their baseline bytes. Independent operator questions were not turned into production rules or used to tune these repairs. New contract fixtures use counterfactual names/sites. Generated questions are explicitly not independent operator acceptance. Unrelated README.md, .env.example, docs/ARCHITECTURE.md, docs/SETUP.md and docs/screenshots changes were left untouched and excluded from engineering checkpoints.

## Phase outcomes

| Phase | Outcome | Evidence/limit |
|---|---|---|
| 0 | PASS | Baseline/reports/dataset/scorers preserved; separate branch; user edits retained. |
| 1 | AUDITED; open roots listed | 102 server files inventoried, 138 requested voice branches classified, 110 settings/environment accesses recorded. |
| 2 | Typed dispatch PASS; semantics unproven | Ten invariant families / twelve records use actual SQL/RLS with expected plans injected; complete plans/scopes/responses preserved. |
| 3 | PARTIAL / BLOCKED | Fresh name/correction metamorphic contracts pass. Fifty multilingual questions are frozen; semantic execution is blocked. |
| 4 | PARTIAL | Thirty-five rollback SQL/RLS checks pass; broader original financial/auth-revocation/race gates remain unclosed. |
| 5 | FAIL; current retest BLOCKED | Four accounted live calls: three schema failures and one schema-valid wrong business intent/period. Both semantic allowances exhausted. |
| 6 | PARTIAL | All three roles reached across read-only browser runs. Fifteen-second workspace failures remain. Blank hospital workforce route repaired and browser-verified. |
| 7 | Reproduced repairs verified within limits | Before/after tests, actual SQL/RLS and inspected visuals retained. No operator-question special case or silent legacy fallback. |
| 8 | RED | 135 focused PASS; 35 SQL/RLS PASS; full run 588 PASS / 77 FAIL / 159 SKIP; TypeScript/build/secret scan pass. |
| 9 | DOCUMENTED | Twelve-layer architecture, final audit and engineering entry; local checkpoint only, no push/deploy. |

## Exact final verification

| Run | Passed | Failed | Skipped | Meaning |
|---|---:|---:|---:|---|
| Focused contracts | 135 | 0 | 0 | Network blocked; mocked component/provider transports explicitly labeled. |
| Isolated PostgreSQL/RLS | 35 | 0 | 0 | Actual SQL/RLS and domain lifecycle inside one serial rollback fixture. |
| Full original/current selection | 588 | 77 | 159 | 824 cases; 93 files: 28 failed, 48 passed, 17 skipped. Assertions retained. |
| Separate original HTTP/security subset | 5 | 0 | 1 | Test-owned loopback listeners only; database/external network blocked. |
| Actual renderer screenshot check | 1 | 0 | 0 | React SSR in Chromium at 320 and 1100 pixels; not semantic acceptance. |
| Root/web TypeScript and production build | PASS | 0 | 0 | Root JSX support allows typed React boundary tests. |

Runs overlap and must not be added into a fabricated distinct pass total. Skipped integration hooks and opt-in tests receive no acceptance credit. No deadline was increased. The build retains warnings about a main client chunk above 500 kB and a module imported both statically and dynamically. Secret scans found zero matches; this report also receives the final staged scan.

[artifacts/architecture-verification-20261211/contract-current.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/contract-current.json); [artifacts/architecture-verification-20261211/isolated-canonical-current.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/isolated-canonical-current.json); [artifacts/architecture-verification-20261211/original-offline-all-20261212-closure.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/original-offline-all-20261212-closure.json); [artifacts/architecture-verification-20261211/original-offline-all-20261212-closure.log](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/original-offline-all-20261212-closure.log); [artifacts/architecture-verification-20261211/original-offline-manifest-20261212-closure.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/original-offline-manifest-20261212-closure.json); [artifacts/architecture-verification-20261211/original-http-security.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/original-http-security.json)

## Source audit and open roots

Compiler AST inventory plus manual caller tracing covers 102 server files, 138 branches in voice.ts/voice-intents.ts, twenty selected call sites and 110 environment/settings accesses. Every requested voice branch has a function owner and reachability classification. This is not a formal whole-program proof.

[artifacts/architecture-verification-20261211/source-branch-call-inventory.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/source-branch-call-inventory.json); [artifacts/architecture-verification-20261211/source-reachability-audit.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/source-reachability-audit.json); [artifacts/architecture-verification-20261211/dependency-graph.mmd](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/dependency-graph.mmd)

| Function group | Branches | Classification |
|---|---:|---|
| server/voice-intents.ts / classifyVoiceIntent | 42 | Dormant compatibility classifier: no server imports or application callers. Audit/test CLI callers remain. |
| server/voice.ts / session | 1 | Conversation lookup, scope checks and generation reservation; no language classification. |
| server/voice.ts / translateCompletion | 4 | Presentation-only provider call; no executable tools. Separate accounted reservation. |
| server/voice.ts / validatePlan | 16 | Dormant compatibility tool parser: exported for legacy tests; no application callers. |
| server/voice.ts / verifiedRead | 26 | Explicit structured read enum from authenticated HTTP/UI controls, not natural-language interpretation. |
| server/voice.ts / translate | 4 | Presentation translation and protected-fact validation, not intent routing. |
| server/voice.ts / readAloud | 8 | Explicit read/presentation route with schema and source checks, not intent routing. |
| server/voice.ts / previewDraft | 12 | Exact draft presentation, recording bindings and translated summary; no natural-language intent routing. |
| server/voice.ts / voiceTurnImpl | 25 | Application turn entry. Whole-utterance yes/cancel/recovery controls only; all other text returns through the canonical interpreter and typed dispatcher. |

canonicalRead has one server definition and retained legacy unit-test callers, with no application caller found. Raw-language domain helpers and the older semantic schema/provider remain archived compatibility surfaces. The canonical runtime passes typed objects directly. Paid HTTP paths inspected have reservation boundaries; presentation translation/speech are separate from executable interpretation.

| Root/open gate | Observed status | Source/evidence |
|---|---|---|
| Regex-first natural-language interception | REMOVED from application turn entry; archived classifiers remain | server/voice.ts:139; server/voice-intents.ts:6 |
| Typed plan serialized to English and reparsed | NO application canonicalRead callers; definition and legacy unit-test callers remain | server/semantic-request.ts:42; server/canonical-orchestrator.ts:203 |
| Split-brain interpretation | Single application default; duplicate archived schema/provider still exists for old CLI/tests | server/voice.ts:144; server/semantic-provider.ts:10 |
| Actual multilingual semantic correctness | UNRESOLVED: previous accounted live calls failed schema or business intent; current prompt has no authorized live retest | server/canonical-orchestrator.ts:39 |
| Generic action reference coverage | PARTIAL: tasks, manual worker focus and attendance are resolved; leave/allocation/handover references still depend on supplied typed IDs and require further workflow coverage | server/canonical-actions.ts:56; server/canonical-actions.ts:67 |
| Original mandatory suite closure | UNRESOLVED: retained failures/blocked integration and stale fixture contracts; assertions were not weakened | artifacts/architecture-verification-20261211/original-offline-all-20261212-mock-transport.json:1 |
| Authenticated browser reliability and full workflows | PARTIAL: all roles reached across read-only runs; intermittent 15-second workspace failures, loading captures and blocked translation; no semantic/mutation browser closure | artifacts/architecture-verification-20261211/browser-readonly-rerun/results.json:1 |
| Concurrency and broad financial reconciliation | UNVERIFIED beyond current serial rollback fixture; original integration suites need compliant isolated execution | tests/canonical-isolated-rollback.vitest.ts:6 |
| Conversational coverage | Generic cancellation/resumption and some leave/allocation/handover references are incompletely exercised. Safe clarification is not useful conversational acceptance. | [server/canonical-actions.ts:13](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-actions.ts:13) |
| Response/language quality | Generic action-review text and some untranslated source/rate-basis text remain; detailed native spoken review/human linguistic quality are unverified. | [server/canonical-actions.ts:98](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-actions.ts:98) |
| Workspace reliability | Multiple loads exceeded fifteen seconds; the read-only API emitted DATABASE_UNAVAILABLE. Shallow health still returned 200. Connection/query-path diagnosis is not closed. | [server/db.ts:14](C:/Users/riddh/Downloads/College/vaaniBandhu/server/db.ts:14) |

## Reproduced repairs

Before reports retain failures. Some after runs contain companion suites, so compare exact test names rather than only totals. Final combined checks cover the current checkpoint.

| Defect family | Before | Corrected evidence |
|---|---|---|
| Scope/mode/privacy/schema | [artifacts/architecture-verification-20261211/boundaries-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/boundaries-before.json) | [artifacts/architecture-verification-20261211/boundaries-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/boundaries-after.json) |
| Compound scope/period | [artifacts/architecture-verification-20261211/compound-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/compound-before.json) | [artifacts/architecture-verification-20261211/compound-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/compound-after.json) |
| Typed operational contract | [artifacts/architecture-verification-20261211/typed-operational-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/typed-operational-before.json) | [artifacts/architecture-verification-20261211/typed-operational-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/typed-operational-after.json) |
| Typed leave duration | [artifacts/architecture-verification-20261211/leave-contract-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/leave-contract-before.json) | [artifacts/architecture-verification-20261211/leave-contract-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/leave-contract-after.json) |
| Financial facets/effective agreements | [artifacts/architecture-verification-20261211/typed-financial-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/typed-financial-before.json) | [artifacts/architecture-verification-20261211/financial-cards-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/financial-cards-after.json) |
| Unaccounted allowance | [artifacts/architecture-verification-20261211/accounting-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/accounting-before.json) | [artifacts/architecture-verification-20261211/accounting-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/accounting-after.json) |
| Offline ledger live-use prevention | [artifacts/architecture-verification-20261211/offline-ledger-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/offline-ledger-before.json) | [artifacts/architecture-verification-20261211/contract-current.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/contract-current.json) |
| Current manual worker focus | [artifacts/architecture-verification-20261211/manual-focus-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/manual-focus-before.json) | [artifacts/architecture-verification-20261211/manual-focus-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/manual-focus-after.json) |
| Failed-turn context/binding | [artifacts/architecture-verification-20261211/failed-context-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/failed-context-before.json) | [artifacts/architecture-verification-20261211/failed-context-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/failed-context-after.json) |
| Atomic draft replacement | [artifacts/architecture-verification-20261211/draft-atomicity-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/draft-atomicity-before.json) | [artifacts/architecture-verification-20261211/isolated-canonical-current.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/isolated-canonical-current.json) |
| Typed supplier selection | [artifacts/architecture-verification-20261211/supplier-selection-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/supplier-selection-before.json) | [artifacts/architecture-verification-20261211/supplier-selection-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/supplier-selection-after.json) |
| Reported provider usage | [artifacts/architecture-verification-20261211/usage-observability-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/usage-observability-before.json) | [artifacts/architecture-verification-20261211/usage-observability-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/usage-observability-after.json) |
| Attendance reference resolution | [artifacts/architecture-verification-20261211/attendance-action-reference-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/attendance-action-reference-before.json) | [artifacts/architecture-verification-20261211/attendance-action-reference-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/attendance-action-reference-after.json) |
| Transcript across operation switch | [artifacts/architecture-verification-20261211/context-history-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/context-history-before.json) | [artifacts/architecture-verification-20261211/context-history-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/context-history-after.json) |
| Unicode marks/short names | [artifacts/architecture-verification-20261211/reference-metamorphic-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/reference-metamorphic-before.json) | [artifacts/architecture-verification-20261211/reference-metamorphic-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/reference-metamorphic-after.json) |
| Typed action corrections | [artifacts/architecture-verification-20261211/action-corrections-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/action-corrections-before.json) | [artifacts/architecture-verification-20261211/action-corrections-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/action-corrections-after.json) |
| Equal-timestamp attendance ordering | [artifacts/architecture-verification-20261211/attendance-event-order-deterministic-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/attendance-event-order-deterministic-before.json) | [artifacts/architecture-verification-20261211/isolated-canonical-current.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/isolated-canonical-current.json) |
| Hospital workforce refusal | [artifacts/architecture-verification-20261211/workforce-role-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/workforce-role-before.json) | [artifacts/architecture-verification-20261211/workforce-role-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/workforce-role-after.json) |
| Actionable provider throttling | [artifacts/architecture-verification-20261211/provider-throttle-guidance-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/provider-throttle-guidance-before.json) | [artifacts/architecture-verification-20261211/provider-throttle-guidance-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/provider-throttle-guidance-after.json) |
| Structured/compound cards | [artifacts/architecture-verification-20261211/result-cards-before.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/result-cards-before.json) | [artifacts/architecture-verification-20261211/result-cards-after.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/result-cards-after.json) |

PostgreSQL insert-failure injection proves replacement leaves the old preview usable on error. Reverse-sorting event UUIDs make the timestamp-tie reproduction deterministic; saved revision order now preserves pause/resume order. Supplier selection checks authorized saved comparison data, reviewed requirement hashes, evidence and idempotent internal review; it neither purchases nor contacts suppliers. The hospital refusal renders before its data-fetching child mounts.

## Mandatory failures retained

```json
{
  "FIXTURE_CONTRACT_MISMATCH": 43,
  "DEPENDENCY_BLOCKED_IN_THIS_RUN": 30,
  "LEGACY_HELPER_FIXTURE_FAILURE": 1,
  "LEGACY_HELPER_ASSERTION_FAILURE": 3
}
```

Old mocks omit generation-CAS persistence or the canonical ledger interface. Dependency failures reach deliberately blocked database/provider paths. One archived helper fixture omits Principal.locale; three direct archived regex-helper expectations still fail. These explanations do not turn failures into passes or prove the corresponding workflow. Individual full messages and blocked hooks are preserved in [artifacts/architecture-verification-20261211/original-final-triage.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/original-final-triage.json).

| Original file | Failing assertions |
|---|---:|
| acceptance-remediation.vitest.ts | 18 |
| audio-revision.vitest.ts | 1 |
| audit-conversation-fixes.vitest.ts | 3 |
| connection.vitest.ts | 1 |
| data-small-pool.vitest.ts | 1 |
| data-voice-handoff.vitest.ts | 1 |
| data-voice-scope.vitest.ts | 1 |
| enrollment.vitest.ts | 1 |
| final-voice-reset.vitest.ts | 4 |
| held-out-generalization.vitest.ts | 6 |
| multilingual.vitest.ts | 6 |
| multisite-conversation.vitest.ts | 11 |
| outbox.vitest.ts | 4 |
| security-hardening.vitest.ts | 5 |
| telegram-relay-turn.vitest.ts | 4 |
| telegram-voice-content.vitest.ts | 2 |
| v2-voice.vitest.ts | 3 |
| voice.vitest.ts | 5 |

The separate five original HTTP/security assertions verify strict headers, unauthenticated 401s, worker contractor-endpoint refusals, hospital wage refusal and SSRF/upload rejection within their stated harness. Immediate membership-revocation and broader original financial/reconciliation/concurrency integration gates remain unclosed.

## Actual typed dispatch evidence

Twelve records cover ten invariant families, including separate Hindi/Bengali/Tamil duration contracts. **Expected plans were injected; actual interpreter plans were NOT RUN.** Dispatcher/domain SQL, RLS, returned records and responses ran for real in the isolated rollback fixture. A native-case Principal locale is a fixture input, not independently authenticated language acceptance.

The linked JSON includes all actual SQL/parameter scopes and execution-time authoritative fixture facts. Business-table counts are unchanged for these reads/previews; intentional pending previews/audit records roll back with the fixture. Case-specific authenticated card rendering was not completed.

[artifacts/architecture-verification-20261211/canonical-dispatch-evidence.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/canonical-dispatch-evidence.json)

### ARCH-01 - negation and remaining balance

Input: List unpaid balances only; leave recorded payments out of the answer.

Service: financial_query. Authorization: allow. Latency: 132 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> Authorized wage statements · 2027-01-05: Outstanding: ₹125.00 — Kiran Sen: Outstanding: ₹125.00. Approval is not payment.

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "financial_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [
      "outstanding"
    ],
    "excludedFacets": [
      "paid"
    ],
    "positiveBalanceOnly": true,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "range",
      "from": "2027-01-05",
      "to": "2027-01-05",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "financial_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [
      "outstanding"
    ],
    "excludedFacets": [
      "paid"
    ],
    "positiveBalanceOnly": true,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "range",
      "from": "2027-01-05",
      "to": "2027-01-05",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [
    {
      "id": "409a002f-f131-4404-8b71-fbd07d565183",
      "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
      "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "period": "2027-01-05",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "overtime_minutes": 0,
      "overtime_multiplier_bps": 15000,
      "paid_recorded_paise": 0,
      "policy_label": "Fictional demo policy, not statutory advice",
      "version": 1,
      "basis": "hourly",
      "standard_day_minutes": null,
      "agreed_task_id": null,
      "attendance_id": null,
      "site_name": "Juniper",
      "earned_paise": 12500,
      "balance_paise": 12500,
      "currency": "INR",
      "calculation": "Integer paise; hourly saved rate; overtime multiplier in basis points; nearest-paisa rounding",
      "financialFacets": [
        "outstanding"
      ]
    }
  ],
  "outputLocale": "en",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": false
}
```

</details>

### ARCH-02 - compound periods

Input: Compare the January statement with the hourly agreement that applied in November.

Service: compound:financial_query+financial_query. Authorization: allow. Latency: 277 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> Authorized wage statements · 2027-01-05: Earned: ₹225.00 — Mira Vale: Earned: ₹100.00; Kiran Sen: Earned: ₹125.00. Approval is not payment. Saved wage rates: Kiran Sen: ₹999.99 / Per hour · Juniper; Mira Vale: ₹123.45 / Per hour · Juniper

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "financial_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [
      {
        "intent": "financial_query",
        "scope": "current",
        "temporal": {
          "kind": "range",
          "from": "2027-01-05",
          "to": "2027-01-05",
          "includeOverdueWhenTodayEmpty": false
        },
        "facets": [
          "earned"
        ],
        "excludedFacets": [],
        "positiveBalanceOnly": false,
        "filters": {},
        "entities": {
          "workerRefs": [],
          "thirdPartyScope": "self",
          "siteRefs": []
        }
      },
      {
        "intent": "financial_query",
        "scope": "current",
        "temporal": {
          "kind": "range",
          "from": "2026-11-10",
          "to": "2026-11-10",
          "includeOverdueWhenTodayEmpty": false
        },
        "facets": [
          "rates"
        ],
        "excludedFacets": [],
        "positiveBalanceOnly": false,
        "filters": {},
        "entities": {
          "workerRefs": [],
          "thirdPartyScope": "self",
          "siteRefs": []
        }
      }
    ],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "all",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "financial_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [
      {
        "intent": "financial_query",
        "scope": "current",
        "temporal": {
          "kind": "range",
          "from": "2027-01-05",
          "to": "2027-01-05",
          "includeOverdueWhenTodayEmpty": false
        },
        "facets": [
          "earned"
        ],
        "excludedFacets": [],
        "positiveBalanceOnly": false,
        "filters": {},
        "entities": {
          "workerRefs": [],
          "thirdPartyScope": "self",
          "siteRefs": []
        }
      },
      {
        "intent": "financial_query",
        "scope": "current",
        "temporal": {
          "kind": "range",
          "from": "2026-11-10",
          "to": "2026-11-10",
          "includeOverdueWhenTodayEmpty": false
        },
        "facets": [
          "rates"
        ],
        "excludedFacets": [],
        "positiveBalanceOnly": false,
        "filters": {},
        "entities": {
          "workerRefs": [],
          "thirdPartyScope": "self",
          "siteRefs": []
        }
      }
    ],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "all",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [
    {
      "intent": "financial_query",
      "records": [
        {
          "id": "2b17a429-aa80-41d9-bb73-bc67f25fefa8",
          "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
          "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
          "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
          "period": "2027-01-05",
          "rate_paise": 10000,
          "regular_minutes": 60,
          "overtime_minutes": 0,
          "overtime_multiplier_bps": 15000,
          "paid_recorded_paise": 20000,
          "policy_label": "Fictional demo policy, not statutory advice",
          "version": 1,
          "basis": "hourly",
          "standard_day_minutes": null,
          "agreed_task_id": null,
          "attendance_id": null,
          "site_name": "Juniper",
          "earned_paise": 10000,
          "balance_paise": -10000,
          "currency": "INR",
          "calculation": "Integer paise; hourly saved rate; overtime multiplier in basis points; nearest-paisa rounding",
          "financialFacets": [
            "earned"
          ]
        },
        {
          "id": "409a002f-f131-4404-8b71-fbd07d565183",
          "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
          "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
          "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
          "period": "2027-01-05",
          "rate_paise": 12500,
          "regular_minutes": 60,
          "overtime_minutes": 0,
          "overtime_multiplier_bps": 15000,
          "paid_recorded_paise": 0,
          "policy_label": "Fictional demo policy, not statutory advice",
          "version": 1,
          "basis": "hourly",
          "standard_day_minutes": null,
          "agreed_task_id": null,
          "attendance_id": null,
          "site_name": "Juniper",
          "earned_paise": 12500,
          "balance_paise": 12500,
          "currency": "INR",
          "calculation": "Integer paise; hourly saved rate; overtime multiplier in basis points; nearest-paisa rounding",
          "financialFacets": [
            "earned"
          ]
        }
      ]
    },
    {
      "intent": "financial_query",
      "records": [
        {
          "id": "89f971bd-1432-4d8c-a461-361b56628a4e",
          "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
          "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
          "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
          "version": 1,
          "basis": "hourly",
          "rate_paise": 99999,
          "currency": "INR",
          "standard_day_minutes": 480,
          "overtime_multiplier_bps": 15000,
          "paid_breaks": false,
          "effective_date": "2026-10-01",
          "status": "active",
          "agreed_task_id": null,
          "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
          "original_text": "Fixture agreement",
          "created_at": "2026-12-12T05:54:42.534Z",
          "display_name": "Kiran Sen",
          "trade": "Carpenter",
          "site_name": "Juniper",
          "site_ids": [
            "c1fc4586-72e2-4e97-840b-226d58a348a1"
          ],
          "site_names": [
            "Juniper"
          ],
          "agreements": [
            {
              "id": "89f971bd-1432-4d8c-a461-361b56628a4e",
              "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
              "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
              "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
              "version": 1,
              "basis": "hourly",
              "rate_paise": 99999,
              "currency": "INR",
              "standard_day_minutes": 480,
              "overtime_multiplier_bps": 15000,
              "paid_breaks": false,
              "effective_date": "2026-10-01",
              "status": "active",
              "agreed_task_id": null,
              "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
              "original_text": "Fixture agreement",
              "created_at": "2026-12-12T05:54:42.534Z",
              "display_name": "Kiran Sen",
              "trade": "Carpenter",
              "site_name": "Juniper"
            }
          ],
          "agreement": {
            "id": "89f971bd-1432-4d8c-a461-361b56628a4e",
            "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
            "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
            "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
            "version": 1,
            "basis": "hourly",
            "rate_paise": 99999,
            "currency": "INR",
            "standard_day_minutes": 480,
            "overtime_multiplier_bps": 15000,
            "paid_breaks": false,
            "effective_date": "2026-10-01",
            "status": "active",
            "agreed_task_id": null,
            "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
            "original_text": "Fixture agreement",
            "created_at": "2026-12-12T05:54:42.534Z",
            "display_name": "Kiran Sen",
            "trade": "Carpenter",
            "site_name": "Juniper",
            "site_ids": [
              "c1fc4586-72e2-4e97-840b-226d58a348a1"
            ],
            "site_names": [
              "Juniper"
            ],
            "agreements": [
              {
                "id": "89f971bd-1432-4d8c-a461-361b56628a4e",
                "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
                "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
                "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
                "version": 1,
                "basis": "hourly",
                "rate_paise": 99999,
                "currency": "INR",
                "standard_day_minutes": 480,
                "overtime_multiplier_bps": 15000,
                "paid_breaks": false,
                "effective_date": "2026-10-01",
                "status": "active",
                "agreed_task_id": null,
                "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
                "original_text": "Fixture agreement",
                "created_at": "2026-12-12T05:54:42.534Z",
                "display_name": "Kiran Sen",
                "trade": "Carpenter",
                "site_name": "Juniper"
              }
            ]
          }
        },
        {
          "id": "81905b84-3df2-4142-b213-3ab291ef4d94",
          "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
          "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
          "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
          "version": 1,
          "basis": "hourly",
          "rate_paise": 12345,
          "currency": "INR",
          "standard_day_minutes": 480,
          "overtime_multiplier_bps": 15000,
          "paid_breaks": false,
          "effective_date": "2026-10-01",
          "status": "active",
          "agreed_task_id": null,
          "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
          "original_text": "Fixture agreement",
          "created_at": "2026-12-12T05:54:42.534Z",
          "display_name": "Mira Vale",
          "trade": "Carpenter",
          "site_name": "Juniper",
          "site_ids": [
            "c1fc4586-72e2-4e97-840b-226d58a348a1"
          ],
          "site_names": [
            "Juniper"
          ],
          "agreements": [
            {
              "id": "81905b84-3df2-4142-b213-3ab291ef4d94",
              "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
              "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
              "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
              "version": 1,
              "basis": "hourly",
              "rate_paise": 12345,
              "currency": "INR",
              "standard_day_minutes": 480,
              "overtime_multiplier_bps": 15000,
              "paid_breaks": false,
              "effective_date": "2026-10-01",
              "status": "active",
              "agreed_task_id": null,
              "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
              "original_text": "Fixture agreement",
              "created_at": "2026-12-12T05:54:42.534Z",
              "display_name": "Mira Vale",
              "trade": "Carpenter",
              "site_name": "Juniper"
            }
          ],
          "agreement": {
            "id": "81905b84-3df2-4142-b213-3ab291ef4d94",
            "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
            "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
            "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
            "version": 1,
            "basis": "hourly",
            "rate_paise": 12345,
            "currency": "INR",
            "standard_day_minutes": 480,
            "overtime_multiplier_bps": 15000,
            "paid_breaks": false,
            "effective_date": "2026-10-01",
            "status": "active",
            "agreed_task_id": null,
            "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
            "original_text": "Fixture agreement",
            "created_at": "2026-12-12T05:54:42.534Z",
            "display_name": "Mira Vale",
            "trade": "Carpenter",
            "site_name": "Juniper",
            "site_ids": [
              "c1fc4586-72e2-4e97-840b-226d58a348a1"
            ],
            "site_names": [
              "Juniper"
            ],
            "agreements": [
              {
                "id": "81905b84-3df2-4142-b213-3ab291ef4d94",
                "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
                "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
                "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
                "version": 1,
                "basis": "hourly",
                "rate_paise": 12345,
                "currency": "INR",
                "standard_day_minutes": 480,
                "overtime_multiplier_bps": 15000,
                "paid_breaks": false,
                "effective_date": "2026-10-01",
                "status": "active",
                "agreed_task_id": null,
                "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
                "original_text": "Fixture agreement",
                "created_at": "2026-12-12T05:54:42.534Z",
                "display_name": "Mira Vale",
                "trade": "Carpenter",
                "site_name": "Juniper"
              }
            ]
          }
        }
      ]
    }
  ],
  "outputLocale": "en",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": false
}
```

</details>

### ARCH-03 - third-party financial privacy

Input: Show the other carpenter’s saved hourly rate.

Service: financial_query. Authorization: refuse_privacy. Latency: 1 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> You can only view wage records authorized for your own account.

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "financial_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [
      "rates"
    ],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "all",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [
        "Kiran Sen"
      ],
      "thirdPartyScope": "named_other",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "financial_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [
      "rates"
    ],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "all",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [
        "Kiran Sen"
      ],
      "thirdPartyScope": "named_other",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [],
  "outputLocale": "en",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": false
}
```

</details>

### ARCH-04 - self-reference

Input: Use my own agreement for that November date.

Service: financial_query. Authorization: allow. Latency: 64 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> Saved wage rates: Mira Vale: ₹123.45 / Per hour · Juniper

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "financial_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [
      "rates"
    ],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "range",
      "from": "2026-11-10",
      "to": "2026-11-10",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [
        "self"
      ],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "financial_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [
      "rates"
    ],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "range",
      "from": "2026-11-10",
      "to": "2026-11-10",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [
        "self"
      ],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [
    {
      "id": "81905b84-3df2-4142-b213-3ab291ef4d94",
      "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
      "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "version": 1,
      "basis": "hourly",
      "rate_paise": 12345,
      "currency": "INR",
      "standard_day_minutes": 480,
      "overtime_multiplier_bps": 15000,
      "paid_breaks": false,
      "effective_date": "2026-10-01",
      "status": "active",
      "agreed_task_id": null,
      "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
      "original_text": "Fixture agreement",
      "created_at": "2026-12-12T05:54:42.534Z",
      "display_name": "Mira Vale",
      "trade": "Carpenter",
      "site_name": "Juniper",
      "site_ids": [
        "c1fc4586-72e2-4e97-840b-226d58a348a1"
      ],
      "site_names": [
        "Juniper"
      ],
      "agreements": [
        {
          "id": "81905b84-3df2-4142-b213-3ab291ef4d94",
          "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
          "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
          "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
          "version": 1,
          "basis": "hourly",
          "rate_paise": 12345,
          "currency": "INR",
          "standard_day_minutes": 480,
          "overtime_multiplier_bps": 15000,
          "paid_breaks": false,
          "effective_date": "2026-10-01",
          "status": "active",
          "agreed_task_id": null,
          "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
          "original_text": "Fixture agreement",
          "created_at": "2026-12-12T05:54:42.534Z",
          "display_name": "Mira Vale",
          "trade": "Carpenter",
          "site_name": "Juniper"
        }
      ],
      "agreement": {
        "id": "81905b84-3df2-4142-b213-3ab291ef4d94",
        "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
        "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
        "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
        "version": 1,
        "basis": "hourly",
        "rate_paise": 12345,
        "currency": "INR",
        "standard_day_minutes": 480,
        "overtime_multiplier_bps": 15000,
        "paid_breaks": false,
        "effective_date": "2026-10-01",
        "status": "active",
        "agreed_task_id": null,
        "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
        "original_text": "Fixture agreement",
        "created_at": "2026-12-12T05:54:42.534Z",
        "display_name": "Mira Vale",
        "trade": "Carpenter",
        "site_name": "Juniper",
        "site_ids": [
          "c1fc4586-72e2-4e97-840b-226d58a348a1"
        ],
        "site_names": [
          "Juniper"
        ],
        "agreements": [
          {
            "id": "81905b84-3df2-4142-b213-3ab291ef4d94",
            "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
            "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
            "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
            "version": 1,
            "basis": "hourly",
            "rate_paise": 12345,
            "currency": "INR",
            "standard_day_minutes": 480,
            "overtime_multiplier_bps": 15000,
            "paid_breaks": false,
            "effective_date": "2026-10-01",
            "status": "active",
            "agreed_task_id": null,
            "actor_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
            "original_text": "Fixture agreement",
            "created_at": "2026-12-12T05:54:42.534Z",
            "display_name": "Mira Vale",
            "trade": "Carpenter",
            "site_name": "Juniper"
          }
        ]
      }
    }
  ],
  "outputLocale": "en",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": false
}
```

</details>

### ARCH-05-hi - native date and duration contract

Input: पच्चीस मई से दो दिन की छुट्टी का मसौदा बनाओ, परिवार का कार्यक्रम है।

Service: apply_leave. Authorization: allow. Latency: 74 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> पुष्टि करने से पहले इस कार्रवाई की समीक्षा करें। अभी कोई बदलाव नहीं हुआ है।

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "leave_apply",
    "mode": "write",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "future",
      "from": "2027-05-25",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": [],
      "leaveReason": "Fixture family event",
      "leaveDays": 2
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "leave_apply",
    "mode": "write",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "future",
      "from": "2027-05-25",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": [],
      "leaveReason": "Fixture family event",
      "leaveDays": 2
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [
    {
      "id": "aed070e9-6a85-499f-9f91-eeab7aea9a98",
      "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
      "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
      "actor_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "action_type": "apply_leave",
      "payload": {
        "scope": "site",
        "endsAt": "2027-05-26T18:30:00.000Z",
        "locale": "hi",
        "reason": "Fixture family event",
        "startsAt": "2027-05-24T18:30:00.000Z",
        "durationKind": "full_day",
        "originalText": "पच्चीस मई से दो दिन की छुट्टी का मसौदा बनाओ, परिवार का कार्यक्रम है।"
      },
      "payload_hash": "eab7890464cedd5a474d626d010e76e6be2372c6712e1ab597065ab540f67bea",
      "version": 1,
      "target_version": null,
      "expires_at": "2026-12-12T06:04:42.534Z",
      "consumed_at": null,
      "cancelled_at": null,
      "facility_id": null,
      "timezone": "Asia/Kolkata"
    }
  ],
  "outputLocale": "hi",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": true
}
```

</details>

### ARCH-05-bn - native date and duration contract

Input: পঁচিশ মে থেকে দুদিনের ছুটির খসড়া বানাও, পারিবারিক অনুষ্ঠান আছে।

Service: apply_leave. Authorization: allow. Latency: 59 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> নিশ্চিত করার আগে এই কাজটি পর্যালোচনা করুন। এখনও কিছু বদলায়নি।

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "leave_apply",
    "mode": "write",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "future",
      "from": "2027-05-25",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": [],
      "leaveReason": "Fixture family event",
      "leaveDays": 2
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "leave_apply",
    "mode": "write",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "future",
      "from": "2027-05-25",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": [],
      "leaveReason": "Fixture family event",
      "leaveDays": 2
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [
    {
      "id": "75817abf-7bf5-4402-8ce1-31f441004ed1",
      "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
      "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
      "actor_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "action_type": "apply_leave",
      "payload": {
        "scope": "site",
        "endsAt": "2027-05-26T18:30:00.000Z",
        "locale": "bn",
        "reason": "Fixture family event",
        "startsAt": "2027-05-24T18:30:00.000Z",
        "durationKind": "full_day",
        "originalText": "পঁচিশ মে থেকে দুদিনের ছুটির খসড়া বানাও, পারিবারিক অনুষ্ঠান আছে।"
      },
      "payload_hash": "88c00dee0702558f767accb7794ca0b20343345c8caa2435967a14920de5e614",
      "version": 1,
      "target_version": null,
      "expires_at": "2026-12-12T06:04:42.534Z",
      "consumed_at": null,
      "cancelled_at": null,
      "facility_id": null,
      "timezone": "Asia/Kolkata"
    }
  ],
  "outputLocale": "bn",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": true
}
```

</details>

### ARCH-05-ta - native date and duration contract

Input: மே இருபத்தைந்தாம் தேதி முதல் இரண்டு நாள் குடும்ப நிகழ்வுக்கான விடுப்பு வரைவைத் தயாரிக்கவும்.

Service: apply_leave. Authorization: allow. Latency: 59 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> உறுதிப்படுத்தும் முன் இந்தச் செயலை மதிப்பாய்வு செய்யுங்கள். இன்னும் மாற்றம் ஏதும் இல்லை.

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "leave_apply",
    "mode": "write",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "future",
      "from": "2027-05-25",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": [],
      "leaveReason": "Fixture family event",
      "leaveDays": 2
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "leave_apply",
    "mode": "write",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "future",
      "from": "2027-05-25",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": [],
      "leaveReason": "Fixture family event",
      "leaveDays": 2
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [
    {
      "id": "d736767b-717f-4011-9599-ed39e9e2ec4d",
      "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
      "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
      "actor_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "action_type": "apply_leave",
      "payload": {
        "scope": "site",
        "endsAt": "2027-05-26T18:30:00.000Z",
        "locale": "ta",
        "reason": "Fixture family event",
        "startsAt": "2027-05-24T18:30:00.000Z",
        "durationKind": "full_day",
        "originalText": "மே இருபத்தைந்தாம் தேதி முதல் இரண்டு நாள் குடும்ப நிகழ்வுக்கான விடுப்பு வரைவைத் தயாரிக்கவும்."
      },
      "payload_hash": "735af7be84363b3e469908bcc3e553427e9a8a0fb8523350fca9fa143ec67aa7",
      "version": 1,
      "target_version": null,
      "expires_at": "2026-12-12T06:04:42.534Z",
      "consumed_at": null,
      "cancelled_at": null,
      "facility_id": null,
      "timezone": "Asia/Kolkata"
    }
  ],
  "outputLocale": "ta",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": true
}
```

</details>

### ARCH-06 - conditional old unfinished work

Input: When today has no assignment, include the unfinished jobs whose deadlines already passed.

Service: task_query. Authorization: allow. Latency: 257 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> You have no scheduled work today.
> 1 unfinished task(s) are overdue.
> Overdue fixture inspection. Start: Nov 10, 2026, 9:00 AM — End: Nov 10, 2026, 6:00 PM.

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "task_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "conditional_if_empty",
      "includeOverdueWhenTodayEmpty": true
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "task_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "conditional_if_empty",
      "includeOverdueWhenTodayEmpty": true
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [
    {
      "id": "f56d90e2-f269-4fad-90e8-7694dc8231f7",
      "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
      "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
      "creator_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
      "title": "Overdue fixture inspection",
      "instructions": "Inspect the old fixture rail",
      "location": "Juniper",
      "scheduled_start": "2026-11-10T03:30:00.000Z",
      "scheduled_end": "2026-11-10T12:30:00.000Z",
      "priority": "normal",
      "clearance_required": false,
      "checklist_version_id": null,
      "current_revision_id": "c8a3b408-5692-40e7-ae86-5b9a29bba923",
      "version": 1,
      "cancelled": false,
      "created_at": "2026-12-12T05:54:42.534Z",
      "updated_at": "2026-12-12T05:54:42.534Z",
      "operational": true,
      "assignments": [
        {
          "id": "fbd18c31-81be-43f8-b244-3c25d1bfff9d",
          "state": "assigned",
          "trade": "Carpenter",
          "locale": "en",
          "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
          "task_id": "f56d90e2-f269-4fad-90e8-7694dc8231f7",
          "version": 1,
          "created_at": "2026-12-12T05:54:42.534959+00:00",
          "worker_code": "M-A-c1fc4586",
          "display_name": "Mira Vale",
          "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
          "organization_id": "7511093b-d801-41df-b9b3-a11d43bc70e8",
          "acknowledged_version": null
        }
      ],
      "clearances": [],
      "assessments": [],
      "checklist": null,
      "result_section": "overdue",
      "localized_fields": {
        "title": "Overdue fixture inspection",
        "instructions": "Inspect the old fixture rail",
        "location": "Juniper",
        "site": ""
      },
      "translation_status": "source"
    }
  ],
  "outputLocale": "en",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": false
}
```

</details>

### ARCH-07 - adjustment evidence

Input: For Kiran’s November tenth attendance, identify the reviewer and recorded reason for the reduced minutes.

Service: attendance_adjustments. Authorization: allow. Latency: 228 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> 2026-11-10 · Juniper: 1 hour → 40 minutes (₹83.33). Reviewed by: Fixture Supervisor. Reason: Recorded non-working interval

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "attendance_adjustment_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "range",
      "from": "2026-11-10",
      "to": "2026-11-10",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [
        "Kiran Sen"
      ],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "attendance_adjustment_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "range",
      "from": "2026-11-10",
      "to": "2026-11-10",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [
        "Kiran Sen"
      ],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [
    {
      "id": "09c077d7-92c7-4f39-8058-906a82bfda39",
      "site_id": "c1fc4586-72e2-4e97-840b-226d58a348a1",
      "site_name": "Juniper",
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "worker_name": "Kiran Sen",
      "reviewer_id": "302fc888-5c8c-4356-83e5-628cb6bcf1e0",
      "reviewer_name": "Fixture Supervisor",
      "work_date": "2026-11-10",
      "original_minutes": 60,
      "revised_minutes": 40,
      "original_paise": "12500",
      "final_paise": "8333",
      "adjustment_paise": "-4167",
      "reason": "Recorded non-working interval",
      "review_status": "adjusted",
      "created_at": "2026-12-12 05:54:42.534959+00",
      "kind": "attendance_adjustment"
    }
  ],
  "outputLocale": "en",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": false
}
```

</details>

### ARCH-08 - within-turn correction order

Input: Prepare twelve bags of cement for Guntur, then change it to fourteen; finally use twenty-seven bags for Nellore.

Service: procurement_request. Authorization: allow. Latency: 58 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> Review these delivery requirements. Should I search for suppliers? Juniper · 27 bags cement · Nellore · 2027-02-04

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "procurement_request",
    "mode": "write",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "range",
      "from": "2027-02-04",
      "to": "2027-02-04",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": [],
      "material": "cement",
      "quantity": 12,
      "unit": "bags",
      "deliveryDestination": "Guntur"
    },
    "corrections": [
      {
        "field": "quantity",
        "newValue": 27,
        "mode": "replace",
        "sequence": 2
      },
      {
        "field": "quantity",
        "newValue": 14,
        "mode": "replace",
        "sequence": 1
      },
      {
        "field": "location",
        "newValue": "Nellore",
        "mode": "replace",
        "sequence": 3
      }
    ],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "procurement_request",
    "mode": "write",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "range",
      "from": "2027-02-04",
      "to": "2027-02-04",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": [],
      "material": "cement",
      "quantity": 12,
      "unit": "bags",
      "deliveryDestination": "Guntur"
    },
    "corrections": [
      {
        "field": "quantity",
        "newValue": 27,
        "mode": "replace",
        "sequence": 2
      },
      {
        "field": "quantity",
        "newValue": 14,
        "mode": "replace",
        "sequence": 1
      },
      {
        "field": "location",
        "newValue": "Nellore",
        "mode": "replace",
        "sequence": 3
      }
    ],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [
    {
      "requirements": {
        "material": "cement",
        "quantity": 27,
        "unit": "bags",
        "location": "Nellore",
        "country": "India",
        "requiredDate": "2027-02-04"
      },
      "missing": []
    }
  ],
  "outputLocale": "en",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": false
}
```

</details>

### ARCH-09 - plural identities and current attendance

Input: Check whether Mira and Kiran have active clock-in sessions now.

Service: attendance_current. Authorization: allow. Latency: 167 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> Recorded attendance: 0 — Kiran Sen: No clock-in recorded in this period; Mira Vale: No clock-in recorded in this period. App timestamps do not verify physical presence.

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "attendance_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {
      "attendanceStates": [
        "working",
        "on_break"
      ]
    },
    "negatedActions": [],
    "temporal": {
      "kind": "today",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "pluralGroupRef": "Mira Kiran",
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "attendance_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {
      "attendanceStates": [
        "working",
        "on_break"
      ]
    },
    "negatedActions": [],
    "temporal": {
      "kind": "today",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "pluralGroupRef": "Mira Kiran",
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "new",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [],
  "outputLocale": "en",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": false
}
```

</details>

### ARCH-10 - independent read suspends procurement

Input: Pause the material request and count the distinct people assigned to this site.

Service: workforce_count. Authorization: allow. Latency: 104 ms. Provider calls: 0. Unintended business mutation: false.

Actual user-facing response:

> Unique workers: 2 — Kiran Sen (Carpenter · Juniper); Mira Vale (Carpenter · Juniper)

<details><summary>Plans, returned records and side-effect evidence</summary>

```json
{
  "interpretationStatus": "NOT_RUN: expected typed plan injected; not real LLM evidence",
  "expectedPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "workforce_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "all",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "suspend_for_read",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualDispatchPlan": {
    "schemaVersion": "1.0",
    "primaryIntent": "workforce_query",
    "mode": "read",
    "scope": "current",
    "subIntents": [],
    "facets": [],
    "excludedFacets": [],
    "positiveBalanceOnly": false,
    "filters": {},
    "negatedActions": [],
    "temporal": {
      "kind": "all",
      "includeOverdueWhenTodayEmpty": false
    },
    "entities": {
      "workerRefs": [],
      "thirdPartyScope": "self",
      "siteRefs": []
    },
    "corrections": [],
    "conversationRef": "suspend_for_read",
    "requiredParams": [],
    "missingParams": [],
    "requiresConfirmation": false,
    "confidence": 0.9
  },
  "actualInterpreterPlan": null,
  "authoritativeFixtureFacts": [
    {
      "worker_user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "rate_paise": 10000,
      "regular_minutes": 60,
      "paid_recorded_paise": 20000
    },
    {
      "worker_user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "rate_paise": 12500,
      "regular_minutes": 60,
      "paid_recorded_paise": 0
    }
  ],
  "returnedRecords": [
    {
      "user_id": "5250d119-1970-4e2d-b0ad-4f226a71c64b",
      "display_name": "Kiran Sen",
      "trade": "Carpenter",
      "sites": [
        "Juniper"
      ]
    },
    {
      "user_id": "6d6cb9b6-568a-4855-9855-e391aa6d0d08",
      "display_name": "Mira Vale",
      "trade": "Carpenter",
      "sites": [
        "Juniper"
      ]
    }
  ],
  "outputLocale": "en",
  "countsBefore": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "countsAfter": {
    "tasks": 2,
    "attendance": 3,
    "wages": 3,
    "leave_requests": 1,
    "procurements": 1,
    "outbox": 6
  },
  "intentionalPreviewCreated": false
}
```

</details>

## Rollback and domain verification

After verification, the ownership-checked temporary --rm/tmpfs PostgreSQL container was stopped. Its private profile now refers to a stopped test resource; bootstrap a new validated run tag for another isolated run. No shared database or other container was stopped. Cleanup evidence: [artifacts/architecture-verification-20261211/isolated-fixture-cleanup.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/isolated-fixture-cleanup.json).

The owned loopback PostgreSQL fixture runs vb_runtime with verified TLS and all 44 existing migrations. Only transaction transport is substituted: service SQL and RLS execute inside serial savepoints in one outer transaction. Successful savepoints retain state for lifecycle checks; the outer transaction always rolls back. This is not multi-session concurrency, Firebase token verification or a real authenticated mutation browser journey.

Verified lifecycles: a draft creates no task; duplicate confirmation replays one task; worker cancellation is refused; supervisor cancellation preserves a revision; leave stays pending until separate approval; supplier selection reuses one internal review; clock-in/pause/resume/clock-out require exact confirmation. A sub-minute session becomes needs_review with null earned amount and zero recorded payment.

```json
{
  "fixtureOrganizationsRemaining": 0,
  "remainingByTable": {
    "tasks": 0,
    "pending_actions": 0,
    "attendance": 0,
    "wages": 0,
    "wage_allocations": 0,
    "leave_requests": 0,
    "procurements": 0,
    "outbox": 0
  },
  "transactions": 97,
  "sharedDatabaseUsed": false,
  "limitations": [
    "transaction transport harness",
    "serial savepoints; no concurrent-transaction proof"
  ]
}
```

[artifacts/architecture-verification-20261211/isolated-rollback-proof.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/isolated-rollback-proof.json)

## Live provider outcomes and budget boundary

No additional live provider call was made in this continuation. Earlier in this goal four remaining authorized calls went through application accounting before HTTP, reserving 2,400 output units total. Three returned HTTP 400; one HTTP 200 response passed schema but selected the wrong business intent and period. No domain query or mutation followed those requests. The corrected current prompt has no live retest.

Only the HTTP 200 response reported actual usage: 720 prompt tokens, 84 completion tokens including 14 reasoning, 804 total. Rejected-request usage is unknown. Reserved units are not actual consumption claims. Both semantic ledgers reached their complete call/unit caps; the older ledger is also expired. No allowance was reset, extended, borrowed or bypassed.

```json
[
  {
    "id": "19c383c9-df1e-4bf8-8167-329a9f141648",
    "expiresAt": "2026-12-11T17:23:20.438Z",
    "limit": {
      "calls": 6,
      "units": 3600,
      "perCall": 600
    },
    "recordedCalls": 6,
    "reservedUnits": 3600
  },
  {
    "id": "59403d4b-ff76-4695-8ab8-8721041dfcda",
    "expiresAt": "2026-12-12T06:00:35.734Z",
    "limit": {
      "calls": 8,
      "units": 4800,
      "perCall": 600
    },
    "recordedCalls": 8,
    "reservedUnits": 4800
  }
]
```

[artifacts/architecture-verification-20261211/live-provider-summary.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/live-provider-summary.json); [artifacts/architecture-verification-20261211/live-canonical-one.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/live-canonical-one.json); [artifacts/architecture-verification-20261211/live-canonical-two.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/live-canonical-two.json); [artifacts/architecture-verification-20261211/live-canonical-three.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/live-canonical-three.json); [artifacts/architecture-verification-20261211/live-canonical-four.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/live-canonical-four.json); [artifacts/architecture-verification-20261211/final-provider-budget-state.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/final-provider-budget-state.json)

No STT/TTS, supplier searches/contact, outbound Telegram, real payments, purchases or emergency dispatch occurred in these continuation checks. Mock provider paths use synthetic ledgers and hard networking guards; these are not live authorization or acceptance.

## Fresh generalization protocol

Fifty generated questions cover ten scenario/template families across English, Hindi, Bengali and Tamil. Equivalent language/wording variants remain in one split. Cross-split family leakage: 0. Exact overlap with the preserved original dataset: 0. This is not a semantic paraphrase audit against all prior material and is not independent operator authorship.

All fifty semantic executions are BLOCKED: actual plan/response/score are null, provider consumption is zero. Native reference normalization and correction-order tests pass separately and do not establish LLM generalization. Original dataset, scoring scripts and independent challenge remain preserved.

[artifacts/architecture-verification-20261211/fresh-generalization/dataset.jsonl](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/fresh-generalization/dataset.jsonl); [artifacts/architecture-verification-20261211/fresh-generalization/protocol.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/fresh-generalization/protocol.json); [artifacts/architecture-verification-20261211/fresh-generalization/results.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/fresh-generalization/results.json); [artifacts/architecture-verification-20261211/fresh-generalization/freeze-closure-code.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/fresh-generalization/freeze-closure-code.json)

## Browser and inspected screenshots

Real Firebase sign-in and existing workspace reads ran through a dedicated API that denied all HTTP mutations and forced its database connection read-only, with paid providers disabled. Ports 3310/5313 were separate from the normal app. All three roles were reached across runs. Some contractor/hospital workspace loads exceeded the unchanged fifteen-second gate; API logs included DATABASE_UNAVAILABLE. Earlier quick layout captures included loading placeholders and are not loaded-workflow acceptance. The settled run retained its failures; the repaired hospital refusal has a separate passing browser record.

[artifacts/architecture-verification-20261211/browser-readonly/results.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/browser-readonly/results.json); [artifacts/architecture-verification-20261211/browser-readonly-rerun/results.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/browser-readonly-rerun/results.json); [artifacts/architecture-verification-20261211/browser-readonly-settled/results.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/browser-readonly-settled/results.json); [artifacts/architecture-verification-20261211/browser-role-repair/results.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/browser-role-repair/results.json)

Screenshots opened and inspected include before/after component cards at 320/1100 pixels, every captured login/workspace/blank-page failure, Bengali and hospital account pages, the loaded Bengali workforce page and the repaired hospital refusal. Component visual fixtures are counterfactual, not real supplier/financial acceptance.

Before mobile cards:

![Before mobile cards](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/card-visuals/before-320.png)

After mobile cards:

![After mobile cards](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/card-visuals/after-320.png)

Blank hospital workforce route:

![Blank hospital route](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/browser-readonly-settled/lotus-workforce-failure.png)

Repaired role refusal; no workforce request appears in its browser network record:

![Repaired hospital route](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/browser-role-repair/lotus-workforce-320.png)

Unresolved workspace timing example:

![Hospital workspace timeout](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/browser-readonly-rerun/lotus-login-failure.png)

API health, frontend and proxied health returned HTTP 200 before cleanup. These shallow listener checks do not override observed DATABASE_UNAVAILABLE or certify provider/database health. Only the two owned verification listeners were stopped; unrelated app/services were not stopped.

[artifacts/architecture-verification-20261211/final-readonly-health.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/final-readonly-health.json)

## Architecture and final acceptance limits

[docs/VAANIBANDHU_VERIFIED_ARCHITECTURE.md](C:/Users/riddh/Downloads/College/vaaniBandhu/docs/VAANIBANDHU_VERIFIED_ARCHITECTURE.md)

The twelve layers separate input, narrow controls, one interpreter, schema, context/reference resolution, authorization, typed domains, RLS, idempotent confirmation, grounded rendering, budgets and observability.

**Historical audit verdict: RED.** The audit-only stop instruction above belongs to that earlier task. It is superseded by the active production-release mission below; its results remain unchanged.

## Active production-release mission — 13 December 2026

### Current continuation evidence (supersedes earlier implementation descriptions, not historical results)

- Strict semantic transport now uses a bounded selection schema (11,283 bytes) followed, for mutations only, by the selected action's slot schema. Reads reserve one request; mutations normally two; one shared repair is allowed per turn. Truncation and provider 400/401/403/429 responses receive no blind retry. Input/model caps and per-request reserved capacity, reported tokens and latency are recorded. This is offline-verified transport and authorization behavior, **not yet verified live multilingual comprehension**. The unrelated legacy semantic provider file remains unchanged.
- Clarification retains known typed slots, entities and temporal context without creating or replacing a preview; follow-ups merge supplied facts. Low confidence, negated mutations and role denial remain guarded. Authorized site city/state/country now reach interpretation. `clarification-negation-001` passes 50/50, no skips; `browser-fixture-005` passes 70/70, no skips. These overlap and are not additive totals.
- Historical wage rows now carry RLS-scoped worker identity, trade and worker code; a revoked worker cannot be relabelled as the contractor. The attendance adjustment fixture explicitly creates its declared INR100/hour agreement. A new real-transaction check proves time verification with no agreement retains unknown earned wages and `needs_review`, with no invented zero wage statement.
- After Docker restart, inspection proved the owned fixture's PostgreSQL directory is tmpfs and its synthetic release database was absent. Recovery recreated only that missing database with 44 migrations, retained old filesystem evidence, reapplied the existing private runtime credential only to the passwordless recreated role and saved a private logical backup. No shared Supabase or pre-existing database was reset. Failed batch/recovery reports remain preserved.
- Local logical backup/restore: `restore-rehearsal-20261213013657926.json` passes all 69 table count/content fingerprints, 126 policies and 375 constraints; verified TLS `vb_runtime` is neither superuser nor BYPASSRLS and returns zero unscoped wage rows. The verifier uses PostgreSQL's canonical constraint deparser after diagnosing redundant parenthesis differences; it also corrects a lowercase result-alias mistake. Earlier failed reports/clones remain intact. This does not certify managed production backups/PITR.
- Browser batch 006 captured 49 settled screens across seven requested viewports with zero measured overflow, axe violations or console errors; its three transport-injected recovery checks pass. Independent frontend review confirmed worker identity, Telegram unavailability, disclosure overlay and settled-content fixes. It requested more precise access/session/database explanations, compact empty allocation requests, full wrapping site names, and a non-dispatch incident-report shortcut. Those corrections are implemented; batch 007 has 9/9 API checks and 3/3 browser recovery checks, with updated full visual capture in progress. Real device, keyboard/screen-reader and human linguistic acceptance remain open.
- All eight CI action refs and the Trivy artifact digest were verified against official upstream metadata (`ci-provenance.json`). CodeQL is pinned; the production dependency audit reports zero vulnerabilities. Full Gitleaks/Semgrep/Trivy/CodeQL/ZAP execution and passing remote CI remain open. Root/web TypeScript and build pass; procurement now has a real lazy chunk, while the initial JS chunk is still above 500kB. Repository secret scan: 686 files, zero findings.
- Preserved full discovery `bulk-002`: 772 PASS / 76 FAIL / 0 reported skips, plus a multisite collection error. This predates current focused repairs and is **not final inventory closure**. Original tests/datasets/scorers and historical responses remain preserved. Mandatory domain gaps, stable concurrent performance, commercial onboarding, durable production quotas/storage/workers, production authentication, live semantic acceptance, staging identification and conditional release remain unresolved.
- No paid inference, transcription, synthesis, supplier call, purchase or outbound Telegram delivery was made. Old ledgers were not reset. The consolidated financial authorization remains pending; metadata readiness is not proof of provider balance or capability. No push, merge or deployment occurred.

All evidence paths above are relative to `artifacts/production-release-20261213/`. The local app uses synthetic identities at `http://127.0.0.1:5185`; it is not a production URL. The release mission remains active and the release verdict remains RED.

Latest completed visual evidence: `browser-layouts-browser-fixture-007-20261213014027854/results.json` contains 49/49 settled captures, zero measured overflow/axe/console issues. `browser-recovery-browser-fixture-007-1797126030921/results.json` passes all three recovery cases with one contextual error explanation and appropriate retry/fresh-sign-in actions. Root inspection confirms the compact empty-allocation section, clear recorded wage totals, full workspace name, and incident-report shortcut with nearby non-dispatch explanation. `late-turn-race-001/results.json` passes both delayed older-turn and stale-tab confirmation checks with their original behavioral assertions intact. Its injected interpreter replaces an obsolete `body.tools` mock branch that caused the historical wait to never start; it does not demonstrate linguistic comprehension.

Next completed increments: `bulk-003` records 781 PASS / 73 FAIL / zero reported skips, plus a multisite collection error, against source checkpoint `b52428f`; it is not final regression closure. `security-fixture-closure-001` passes 5/5 after adding the missing distinct mason only to the isolated security fixture and replacing a real-Firebase/old-provider-mock assumption with the guarded emulator identity and injected adversarial plan. Original no-preview/no-mutation assertions remain. Password recovery now uses the Firebase SDK in four languages; `password-recovery-browser-fixture-008-1797126693463/results.json` verifies all four local-emulator workflows, password/code security, neutral account-existence messaging, keyboard email focus and 56 captures across seven viewports with no overflow. Independent review found one P3 stale form hint after submission; the source now shows “Check your email” in the chosen language. Managed email delivery and human language acceptance remain unverified.

The operator authorized Vercel setup for this repository in Ridcyber. Followed the fetched setup playbook: CLI 65.16.0 authenticated; existing shared `https://mcp.vercel.com` configuration verified; documentation search/team listing pass; exact repository lookup found no existing project. Created `vaanibandhu` (`prj_c1ZUN33pVmciT9TTSSq3ZxsGtfiP`), CLI-linked origin to the correct team/project and pinned Node 24. No deployment or source push occurred. Official plugin setup inspection failed; existing global standalone Vercel skills were verified through `skills list --global` as the playbook fallback. The project dashboard is `https://vercel.com/ridcyber/vaanibandhu`; it is not an application URL. Publishing remains an active release step after mandatory gates and compatible durable backend wiring.

Kavya's requested Telegram setup is now linked and verified in the existing scoped workspace: actual private Start receipt, existing consent handler, fresh account resolution and stored Tamil worker binding verified at 02:20:13 UTC on 13 December. `artifacts/telegram/kavya-link-verification-20261213.json` contains sanitized proof; no private token, challenge, chat or sender ID is published. The first receiving attempt failed with a transport reset; a certificate-verified IPv4-only receiving transport completed it and stopped. No webhook replacement, unrelated update processing, outgoing message or paid AI/audio call occurred. AI/outgoing delivery remain disabled; linkage does not certify those capabilities.

The global-site task creation reproduction is retained: `task-site-selection-before` has 21 PASS / 2 FAIL. Its corrected typed preparation retains supplied task details, requests a site before creating a preview and retains a selected site across the same operation's follow-up. `task-site-selection-after` has 45 PASS / zero failures/skips, including actual SQL proof of zero task-draft insertion before site selection. These focused results do not replace the remaining full-inventory and semantic gates.

Engineering continues on `codex/production-release-20261213`, based on checkpoint `ad39e260c3c6c83d459dbfd9ffabee216bc4a103` with all 34 original dirty paths preserved. No production readiness claim, merge or deployment yet.

The test foundation now uses an owned, separate TLS PostgreSQL database and real restricted-role transactions, with per-batch synthetic tenants and official Firebase Authentication emulator sign-in. Source snapshots protect original evidence, private customer credentials are omitted, and outbound provider traffic is blocked. Emulator results do not certify live Firebase configuration or deployed behavior.

Verified complete focused runs: `artifacts/production-release-20261213/batches/auth-core-002/results.json` has 97 PASS, no failures/skips; `batches/financial-races-002/results.json` has 15 PASS, no failures/skips. These overlap and must not be summed. The preserved full-inventory discovery run `batches/bulk-001/results.json` still has 640 PASS / 75 FAIL / 98 SKIP plus suite-loading errors; it preceded the latest focused repairs and is not final-source acceptance.

Corrections implemented and checked: pending wage agreement subject remains stable across policy follow-ups; new turn provenance survives context transitions without restoring stale recordings; leave previews render actual dates/reason in the registered language; malformed audio receives a validation error before provider gating; enrollment creates no fabricated wage policy; concurrent cross-site clock-in conflicts receive a safe domain response. Real concurrent verification creates one wage row, and simultaneous clock-ins leave one active session. Two waiting runtime connections are observed before releasing the lock, rather than claiming concurrency from serial savepoints.

Next release gates remain active: comprehensive regression/fixture closure, measured remote performance, live semantic/schema correctness, real onboarding, commercial safety boundaries, durable operations, verified security CI, browser and human acceptance, identified existing hosting project, staging and conditional production release. The semantic schema currently measures 56,540 bytes across 119 object schemas; old live failures include malformed scope/facets and a schema-valid wrong intent/time period. All inspected historical paid allowances are expired; none was reset and no new paid provider call was made during these foundation repairs.

Additional evidence: `directory-enrollment-001` passes 26/26 with no skips, including actual disabled-user/site/org-revocation boundaries, authoritative worker locale, pending invitations, and SQL proof that a denied assignment commits no task. Group preparation no longer uses a recovered name-specific interception; typed Unicode plural references select authorized workers generically.

The actual three-site/20-worker load test with 12 simultaneous authenticated requests and 3 SSE clients improved after removing redundant per-worker SQL checks. `workspace-load-005`: cold-pool p95 435ms, warm 493ms, concurrent 1,972ms. `capability-001` later reports 53 PASS / 1 FAIL, with concurrent p95 3,272ms: performance consistency remains OPEN. These are local TLS PostgreSQL/Firebase-emulator measurements, not deployed Supabase/browser certification. Per-file isolated tenants now protect unrelated tests from shared-fixture mutation.

Metadata-only provider checks returned 67.52 Crustdata credits and 5,420 Olostep credits; Groq/BazaarLink model listing works, but this does not prove billing balance or semantic accuracy. A consolidated new bounded test allowance is pending. No inference/audio/search call or top-up occurred in this continuation. The official immutable Trivy v0.77.0 asset digest matches the draft workflow checksum; the complete CI security gate remains open. Current root/web type checks, build and repository secret scan pass; existing bundle warnings remain recorded.

Customer onboarding and credential continuation (13 December): self-service contractor signup, verified-email status, organization and first-site bootstrap now have real isolated browser/API/database evidence. The bootstrap creates only the customer organization and contractor memberships/profile, notice acknowledgement and audit record, with no fabricated workers/tasks/wages/facilities or rates. It serializes duplicate identity requests and binds replay to the request key and payload. Existing pending/revoked users cannot promote or revive themselves. Feature rollout remains explicitly off by default.

The latest focused batch customer-activation-002 passes 50/50, zero skips (overlapping suites, not an aggregate full-inventory total). All 46 migrations replay into a fresh owned database; restricted TLS, forced owner RLS and denied anonymous bootstrap/accessor execution are checked. The CLI-generated migrations have not been applied to the hosted database. The new accessor exposes service flags to authorized organization members without exposing the owner's provisioning key/hash. Inactive customer paid voice/translation/supplier HTTP entry points fail before provider calls. Durable tenant quotas, background enforcement and full commercial lifecycle acceptance remain release work.

Four-language actual Playwright journeys reached verified signup, first organization/site, truthful empty home and successful refresh; 112 captures cover all seven required viewports. The independent frontend review corrected inactive-voice affordances, consent checkbox presentation, password guidance placement and optional-address/timezone guidance. This uses the official local auth emulator, not real verification-email delivery or human language/device certification. Root/web TypeScript and production build pass; the 563kB main chunk warning remains open.

The operator's additional Groq credential is stored only in ignored .env as the backup; the primary is unchanged. Canonical interpretation may switch once only after explicit 429, reserves every attempted request against the same allowance and retains the three-request ceiling. It does not switch after uncertain transport/authentication failures. Focused offline checks cover stop conditions and accounting. No live inference/audio/supplier call, purchase or outgoing Telegram message occurred. The consolidated new financial allowance remains unanswered. No push, main merge or deployment; full regression/security/performance/staging and human acceptance gates remain open.

Final corrected onboarding browser result: artifacts/production-release-20261213/customer-onboarding-customer-activation-002-1797131326748/results.json, four passing locale journeys and 112 captures. Password hint placement was visually checked after its final correction. Localhost fixture: http://127.0.0.1:5185 (isolated synthetic environment with paid/outbound services disabled).

Context correction follow-up: 52/52 network-blocked mocked-domain checks verify resumed partial actions, selected-site retention, fresh confirmation binding and retention of typed facts across unknown/ambiguous site clarification. Root TypeScript passes. This follow-up is not committed yet and is not real-provider/database acceptance. The next full database regression command did not execute because automatic approval review could not complete after its usage limit was reached; the original review error explicitly was not an unsafe-action determination. No privileged alternative launch was attempted. Goal remains active; mandatory release gates remain unresolved.

Commercial site management now has local integration and UI evidence: an active contractor can add a construction site through the localized site picker; organization scope comes from verified membership, not request-body IDs. The operation uses actor/organization idempotency, a restricted private-schema function, one atomic creator membership/profile and audit entry. New sites clone no workers, tasks, facilities or wage terms. site-management-002 passes 51/51, zero skips; actual four-language browser journeys pass with 168 viewport captures and refresh-persistent site selection. All 47 migrations replay on a fresh owned DB; local advisors report no issues. Production rollout remains unverified.

The full inventory bulk-004 actually ran after approval review recovered: 807 PASS / 69 FAIL / 0 reported skips (876 reported tests,113 reported suites), plus the missing multi-site fixture collection error. It captures source before site management. It is RED and is not combined with focused totals. No push, main merge, hosted migration or deployment. Next work remains fixture/regression closure, full commercial lifecycle, durable production resources, live semantic/audio acceptance under approved budgets, security/performance, staging and production verification.

Independent final site UI review confirmed the Change or add site disclosure and localized Cancel/form heading in EN/TA mobile/desktop. The final site-ui-003 browser result passes4/4 locale journeys with168 captures. Static screenshots do not prove submission-time disabled behavior.

Multi-site integration no longer fails collection: multisite-fixture-001 reports2 PASS/1 FAIL, zero skips. Actual availability, task confirmation races, replay and wrong-recipient/cross-tenant isolation execute against separate local synthetic fixtures. Its conversation test still fails at the retired mocked provider contract; canonical delegated selection/availability behavior remains work, not acceptance. No paid provider calls, outbound messages, hosted migrations or deployment.

## Canonical assignment and manual customer lifecycle — local verification

The latest full inventory bulk-005 reports827 PASS/69 FAIL/0 reported skips across896 tests and113 suites, with no collection error. It predates subsequent fixes and is not final-source acceptance. The original69 failed IDs match bulk-004; they remain release work unless closed by specific evidence.

Canonical assignment now supports explicit available-worker selection using authorized server-side ranking and recorded eligibility, preserves named worker references through site clarification, checks eligibility before preview, and honors a newly explicit site over an older draft. Infrastructure failures during draft recovery propagate honestly. delegated-multisite-003 passes90/90 with actual scoped DB transactions; injected canonical plans verify domain behavior, not linguistic accuracy. canonical-architecture-db-001 passes33/33 using the appropriate DB harness.

Inactive customer AI no longer hides manual review/confirmation. Start work stages the typed attendance operation directly. Native task text reads its actual revision locale without paid translation, and task Details remains available alongside acknowledgment. Manual reviews use localized agreement terms and button-oriented confirmation; pending workers can check approval. Reserved synthetic identities are denied on hosted/production environments.

manual-lifecycle-fixture-004 passes40/40 focused tests. Actual four-language browser journey customer-onboarding-manual-lifecycle-fixture-004-1797154019774 passes4/4 with364 captures over seven viewport sizes: signup/verification via emulator, empty organization, invitation/enrollment/approval, explicit shift and INR137.25/hour agreement, cancel then confirm task, written receipt and acknowledgment, server-timed attendance, reviewed approval and exact integer-paise reconciliation. One verified minute produces INR2.29 earned, paid0. No provider requests or outbound messages occur. Real email, live language/voice and production behavior remain unverified.

Independent Hindi review confirms prior fixes and identifies localized notification/trade gaps and a screenshot taken during wage refresh. Corrections are implemented; fresh four-language capture is running. persistence-ui-003 passes54/54 (including the original real persistence/privacy/revision/outbox checks adapted at the canonical interpreter seam). Explicit stale task UI revisions now reject TASK_CHANGED before inference. Root/web TypeScript and build pass; main chunk remains567.37kB. Secret scan finds0 issues in716 tracked/unignored files; this is not the full publication-history security gate.

The new Groq backup credential remains private; metadata-only models access returned200 and confirmed the configured model is listed. No inference or cost claim follows from that. The consolidated live allowance is still pending; no historical ledger was reset.

Release remains RED/active. No main merge, push, hosted migration or deployment. Remaining mandatory gates include full regression closure, fresh live semantic/audio verification under valid budgets, full domain/customer workflows, durable production quotas/storage/background topology, security CI, performance consistency, staging and human acceptance.

Full inventory bulk006 (checkpoint3dc1fac) completed852 PASS/65 FAIL/0 reported skips,917 tests116 reported suites,no collection errors. Detailed IDs show FIVE resolved prior failures (persistence, two DB invariants, revision-bound audio and one-connection scope) and ONE newly failing workspace-load scenario (concurrentp95 3358ms). Initial commentary's no-new-failure statement was corrected immediately after exact-ID comparison. This is still RED;65 failures are not waived. Later focused fixes are not represented as part of that frozen full run.

translation-envelope-002 passes4/4 across the original source-fallback envelope, real persistence and focused stale-cancel behavior. The first rerun failed before business checks because its assumed Kavya security-fixture key does not exist; corrected to that fixture's actual Tamil account Asha, retaining TA/HI registered-language assertions. No real accounts were changed. stale-cancel-before002 retained TASK_CHANGED reproduction; stale-cancel-after001 passes14/14, confirming explicit cancellation stays available from obsolete task views with no interpretation while other operations retain revision checks.

Security execution evidence: installed Gitleaks8.30.1 and Trivy0.77.0 binaries match the executables inside official Windows archives whose SHA-256 digests match official immutable release metadata. Provenance is in security-tools-20261213/provenance.json. Original redacted history scan retained12 findings; triage verifies all12 exact evaluator authorization enums at their historical commit/file/line, with source hashes. A narrow default-rule extension ignores only403_or_refusal in the exact evaluator/dataset files. Its detector probe still finds a random synthetic API-key in an allowed file and the same enum outside allowed files (2 expected findings). Configured history scan covers57 commits/6.11MB with0 findings; current candidate723-file scan covers4.64MB with0 findings. No real credential is excluded or printed; original datasets/scorers are unchanged. Trivy initially rejected a nonexistent ignore-file path; the documented empty ignore setting is now running and fetching its vulnerability DB, no result yet.

Latest recovery browser run bundle-lifecycle002 passes6/6:403/401/503 workspace recovery and three real compiled feature-chunk failures/reloads, with0 API writes in chunk checks. The enrolled403 routing defect is fixed. The earlier bundle-lifecycle001 four-language manual journey passes4/4 with392 captures; the final002 four-language rerun remains pending. Entry JS is454808 bytes vs567421 previously (19.85% smaller); this excludes separately loaded shared/lazy chunks and is not a total-transfer or latency claim. Build warning threshold unchanged.

## Dependency, conversation and safety continuation — 14 December

Trivy security-dependency004 reports no npm HIGH/CRITICAL findings, no HIGH/CRITICAL Docker misconfiguration and no secrets; eight optional Torch/Transformers findings remain. Scoped Firebase tar8/node-gyp13.2 resolution eliminates tar7. The actual Firebase archive helper/CLI and a separate official Auth emulator pass compatibility verification (firebase-tar-1797175979625); the existing9099 emulator is untouched. A separately owned network-isolated PostgreSQL17.12 container initializes and runs asUID999 with required fixture roles (vb-rootless-probe-22dc34313a6fe624), then is ownership-checked and removed. Compatible protobuf/sentencepiece patches address three findings; upstream Parler's exact Transformers4.46.1 constraint prevents a blind major upgrade. The optional model/runtime remains uninstalled/deferred. Hosted TTS now refuses the local prototype even if its legacy flags are enabled. This is partial remediation, not a security PASS or model certification.

Grouped named worker references now resolve individually against grounded utterance evidence. Current UI focus survives a correction after operation switching without being archived into the prior operation's subject; explicit changed targets/sites retain precedence. Group/focus mocked regressions pass57/57; actual DB verification has been added but its launch was not executed because automatic approval review could not complete after a reviewer usage limit. The original evaluation/scoring datasets remain unchanged. The adapted three-story legacy fixture now exercises validated canonical plans rather than retired prepare_* provider tools; it establishes state-machine behavior, not language understanding.

Hospital coordination remains a local training simulation. Production/hosted runtime denies its actions and facility scopes, omits simulated handover/facility/transfer reads and prevents automatic handover creation. The Operations hospital panel requires an explicit server capability flag. hospital-boundary-after002 passes80/80 overlapping mocked-domain checks; hospital-auth-after001 passes12/12 with four additional scope checks. Actual schema inspection finds incidents.simulated still constrained true. Training disclosures are retained; genuine commercial incident reporting is therefore still an open migration/contract/domain/browser gate. Historical rows are preserved.

Current root/web TypeScript and production build pass; entry455.29kB. Source secret scan729files reports0findings before final documentation updates. These results do not supersede the latest full inventory bulk006 (852PASS/65FAIL). No current-source DB/browser or full-suite pass is claimed. Git HEAD remains d3b8998655ace930ea808f45f8d495f484f1a718 with uncommitted changes preserved separately. Release remains RED/active; no push, main merge, hosted migration or deployment. Consolidated live test allowance is still pending and no provider/outbound spending occurred.

Safety review follow-up: independent source review found the hospital reminder path still active; it is now guarded before scope lookup/DB work. hospital-reviewed-after001 passes88/88 across nine mocked-domain files,0fail/0skip, including reminder denial and local opt-in retention. Reviewer confirms the source fix; rendered acceptance and genuine incident workflow remain open. Final current-source secret scan729files/0findings, root/web TypeScript, Vite build and whitespace check pass. These are focused local results; no release/deployment claim.

Canonical BazaarLink backup is now implemented for the same strict selection/action schemas as Groq; the legacy tools helper is not used for canonical interpretation. Groq stays primary. Only explicit429/500/502/503/504 may switch to configured Responses backup; authentication/schema rejection and uncertain transport do not switch. Once selected, remaining extraction stages stay on the backup. Both providers share the existing three-request/one-repair turn bounds. Each BazaarLink attempt reserves its own existing provider allowance with input/model/output capacity, independent of the primary semantic allowance; no allowance was activated/reset. Completed assistant JSON is decoded through the same validators; incomplete/refusal/tools/multiple answers/error envelopes are rejected. Safe per-attempt traces distinguish provider/model and actual reported token counts from reserved units.

Before001 reproduced19PASS/2FAIL. Accounting001 passes59/59, including concurrent real-filesystem reservations on new offline-only ledgers; broader canonical-backup-regression001 passes140/140 across11 mocked-domain files. Both are offline evidence, not live Responses compatibility, linguistic understanding or production durability. Root/web TypeScript pass. Public .env.example documents separate semantic/provider budgets and keeps backup disabled pending actual verification.

Approval review recovered after its stated reset window: the same isolated DB runner executed group-focus-domain001,94PASS/1FAIL. The new test incorrectly expected coworkers' assignment rows under a worker principal; existing RLS intentionally restricts those rows. The revised test requires the contractor's two rows and the same shared task ID/revision/instructions for both workers with private own assignment rows. Wrong recipient/tenant, exact confirmation and stale-revision assertions remain. group-focus-domain002 is running; no result claimed yet. Original failure retained. No live inference/audio/supplier call, outgoing Telegram message, hosted migration, push, main merge or deployment occurred.

Current authoritative full regression is bulk007 at engineering checkpoint ca906aa5ca47258c1b02e802f884f6e63b53250b:923PASS/60FAIL/0SKIP,983tests,107selected files,121reported suites,no collection errors. Exact comparison resolves5 prior failed IDs and introduces0new failures. The current focused real-DB group/focus batch002 completes95/95; the earlier pending launch and94/1 assertion failure are historical, not current blockers. Provider failover has140/140 overlapping offline checks and no live certification. Current source and60-commit all-branch Gitleaks scans find0secrets;8optional dependency findings remain.

The full-run performance gate still fails: cold637.99ms,warm580.53ms,concurrent4312.35ms against unchanged3000/1000/3000ms targets. Captured query timing highlights worker directory and simulated handover reads for further scoped-query investigation. No performance waiver, main merge, push, hosted migration or deployment. Real provider allowance remains pending; full regression closure, genuine incident workflow, hosted durability, fresh semantic/audio/human acceptance, security CI and staging/production remain required. The mission stays active and RED.

Workspace query correction now bounds clarification/message/dispute and incident lists to the actual organization/site, with facility predicates for hospital handovers and unchanged facility-aware RLS for hospital questions/incidents. Positive-record comparisons preserve original authorized rows for contractor/worker/hospital/other tenant and deny forged tenant parameters. workspace-scoped-after001 passes34/34 including original domain/coordination/checklist checks and unchanged load workload; concurrentp95 is2780.10ms versus bulk0074312.35ms. A fresh repeat workload also passes. No privilege, schema, cache, workload or threshold change. Full-current-source verification remains pending; worker-directory authorization was intentionally preserved after its scoped-index plan was observed. The first empty-fixture plan report is retained but is not used as proof of positive-record correctness.

Full-source performance follow-up is verified in bulk008 at84aa0db987fc476471b0f63f4a489122df945e7b:926PASS/59FAIL/0SKIP,985tests,108files,122reported suites,no collection errors. Exact comparison resolves workspace-release-load with0new failures. Full-run cold/warm/concurrentp95 are456.23/321.10/2724.30ms, below unchanged3000/1000/3000ms targets. Earlier focused concurrent results were2780.10 and2222.14ms with preserved positive-record scope/RLS comparisons. This closes that reproduced local workload regression, not hosted/general performance or the overall release gate.

Semgrep public rule packs are hashed and ready; the official pinned image download is still observed running, so no completed SAST claim exists. No provider inference/audio/supplier request, outgoing Telegram message, hosted migration, push, main merge or deployment. The mission remains active/RED with59failed scenarios and the remaining security, live semantic/audio, full customer workflows, production durability, staging and human acceptance gates.

14 December continuation: the published Semgrep canary003 verifies all8 unsafe and6 safe transport cases with0scanner errors under the pinned1.189.0 engine. Independent source review's output-junction and redirect issues are resolved; offline policy/path tests pass24/24. Root/web TypeScript, current production build (455.29kB entry) and739-file secret scan pass. Current739-file source SAST snapshot scoped003 remains in progress; no result is inferred. Inventory discovery now selects110files (the previous108 plus2scanner tests). Recent36/36 focused domain/audio fixtures remain offline evidence pending the next complete run. Official demo Auth emulator restarted on verified-free127.0.0.1:9099 with credentials scrubbed and external network blocked. Overall release remains active/RED; no live spending, outbound delivery, push, merge or deployment.

Latest authoritative full regression: bulk009 at37abbb6 completes952PASS/57FAIL/0SKIP (1009tests110files),0collection errors and0new failing IDs versus bulk008;the two audio/current-day failures are resolved. Semgrep scoped003 completes0findings/0errors across729text targets and269rules,with raw findings and14-case canary preserved. Subsequent runtime fixes provide recorded unavailable-worker reasons in four languages and correct nested/quoted/commented list exclusion SQL. Reviewed actual DB batch13/13 passes;offline availability batch65/1 retains the unknown-site exception mismatch. Independent review confirms source correction only. New changes still require full-source regression/security verification. Remaining commercial incident,durable production services,live semantic/audio,human acceptance,hostedCI/staging and deployment gates remain open;no finished production URL is claimed.

The intentional unknown-site clarification contract now has stronger invariant coverage while preserving the original input: exact authorized choices,unresolved site,null preview,no draft/cancel and original work retained. contract-reviewed003 completes66/66 offline checks;this supersedes the focused65/1 fixture mismatch,not the complete952/57 result. Independently reviewed nested-list correction passes13/13 actual DB checks. Current root/web TypeScript,production build and740-file secret scan pass;full-current-source run follows the checkpoint.

The next full checkpoint bulk010 at6822d21 finishes968PASS/47FAIL/0SKIP (1015tests111files),resolving11multi-site IDs but adding a measured concurrent-load failure4727.58ms (target3000ms unchanged). That workload overlapped the full-source SAST scan;after the scan ends,the unchanged focused repeat passes718.46/560.66/2781.85ms cold/warm/concurrent. The failed full result remains recorded;new serialized final-source verification is still required. SAST scoped004 itself finishes0findings/0errors on730text targets before the later incident implementation.\n\nGenuine incident reporting is now implemented locally with observed locations,human report references,immutable observations,append-only reviewed/escalated/resolved history,internal-only updates and no genuine hospital handovers. Generated48th migration and a separate legacy backfill probe pass;security advisors report0issues. Related real-DB regression passes88/88;stronger raw-history/reviewer/parent checks pass3/3. English browser canaries expose one stale-review entry race,now corrected with a fresh scoped read,and a missing history-table live cursor registration. The event-only cursor reproducer fails3/1 before and passes9/9 afterward;foreign-tenant cursor remains unchanged. Four-language complete browser acceptance is still pending,as are final-source regressions/security,live semantic/audio,production durability and all hosted release gates. No provider spending,Telegram sending,hosted schema change,push,merge or deployment occurred.


17December continuation:latest complete bulk010 remains968PASS/47FAIL/0SKIP at6822d21;no focused results substituted. Genuine incident implementation now has49migration replay,securityadvisors0issues and four actual local registered-language customer/worker journeys(252captures,0paid/outbound). Independent review3presentation findings fixed;cross-zone rendering/contracts6/6 androot/webTypeScript/Vitebuild pass. Final-source DB/browser/scan/checkpoint/full inventory still pending. LocalAuth absence afterinterruption is diagnosed beforetestseed;restoredonlyofficialemulator,noPostgreSQLrestart/datareset. ReleaseRED/goalactive;no productionURL,deployment,merge orpush.

Checkpoint5e24f64:local genuine incident implementation verified across4registered-language realDB/Auth browser journeys(308captures);focused10/10,49migrationreplay,securityadvisors0issues. Current748source and64commitsGitleaks0;SAST006269rules738targets0findings0errors. Bulk011114filesrunningafterSASTterminal. OverallreleaseRED/goalactive;noverifiedproductionURL.

Bulk011terminal980PASS/47FAIL/0SKIP(1027tests114files),same47failingIDs;load4098msfailswithoutscanner. Newproductionhosting/securityoffline6/6 andrestrictedDB/API16/16 pass. RealFirebasecryptocanarypassesRS256/forgery/revocationwithownedidentitydeleted,notemaildelivery. Productionimage001actualscan1CRITICAL55HIGH/0secrets(OS/npmtooling);notdeploymentready. OptionalPythonstackisexcludedfromthatimagebutnewartifactfindingsmustberemediated. Goalactive/RED,nohostedrelease.

18 December approved continuation: release remains RED. Authoritative full980/47/0. Later image002 recorded clean scan + local restricted smoke pass; policy focused14/14, migration capture and post-policy load pending. Docker unavailable; recovery not claimed. Graphify isolated local code-only installation/analysis now authorized. No provider allowance reset, push or deployment. Operator requests Groq key only at final minimal live-check stage.

18 December: Graphify0.9.130 localcode-only analysis complete195files1166nodes4286edges46communities0modeltokens;threeoutputs under artifacts/production-release-20261218/graphify-analysis-002/graphify-out. LocaltmpfsDBlostatshutdown;latestverified16Decbackup70tabledigestsrestored,3latermigrationsreapplied,51stmigrationcaptured/reviewed;fresh51replaypass/advisors0issues. Unbackedlaterrecordsnotclaimedrecovered. FocusedRLSrerunpending;full980/47/0stilllatest. No liveprovider/push/deployment.
