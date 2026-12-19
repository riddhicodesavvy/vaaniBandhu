# VaaniBandhu — Principal Engineering Architecture Audit (Phase 0)

**Date**: 11 December 2026  
**Baseline**: Branch `codex/voice-first-workflow`, `HEAD` `17ceb74` (clean working tree)  
**Mode**: Read-only architectural investigation (no source code, database, or provider-config changes).

---

## 1. Executive Findings

VaaniBandhu has strong security, database RLS, transactional idempotency, financial integer-paise arithmetic, and voice-first UI foundations, **yet fails on 9 of 10 externally authored operator conversations (`IND-02`–`IND-10`, verdict `RED` in `update1.md`) despite passing `90/90` mandatory and `98/98` focused regression tests at `b464164`**.

The core reason is **not** a lack of domain capability; it is an **inverted hybrid architecture**:
1. **Regex-first interception**: `9/10` operator inputs (`IND-01`–`IND-09`) never invoked the LLM (`Groq calls 0`). Over 18 sequential `if / else if` regex/keyword branches in `server/voice.ts`, `server/voice-intents.ts`, `server/financial-queries.ts`, `server/financial-intent.ts`, `server/voice-queries.ts`, `server/leave-voice.ts`, and `server/procurement-voice.ts` intercept natural language before semantic interpretation can occur.
2. **Split-brain LLM orchestration**: Two incompatible LLM paths coexist in `server/voice.ts`: the legacy `routingTools`/`toolsFor` two-step `select_action` -> `prepare_*` path (`!VB_SEMANTIC_BUDGET_ID`) and the newer `interpretRequest` path (`VB_SEMANTIC_BUDGET_ID`), backed by separate budget ledgers and separate schemas.
3. **Lossy canonical-prefix round-tripping**: Even when `deterministicRequest` or `interpretRequest` resolves a structured `SemanticRequest`, `canonicalRead()` converts it back into an English string prepended to the raw user utterance and feeds it into `financialRead()` / `operationalRead()`, where regexes re-parse the raw text and re-introduce negation, date-scope, and third-party/self errors.
4. **Regex-coupled domain readers**: Domain services (`financialRead`, `operationalRead`) mix SQL/authorization with natural-language regex parsing (`financialPeriod`, `financialConcepts`, `thirdPartyWages`, `taskQueryFilter`) instead of accepting typed query contracts.
5. **Non-generalizing test suite**: `90/90` and `98/98` tests assert against anticipated phrasings and seeded fixtures; they did not test unseen phrasing, negation, anaphora, or within-utterance corrections until `IND-01`–`IND-10`.

---

## 2. Existing Architecture Map

### Baseline Facts vs Historical Reports
- **Current verified facts (`17ceb74` / `b464164`)**:
  - `git status -sb`: clean working tree on `codex/voice-first-workflow`.
  - Latest commits: `17ceb74`, `b464164`, `f4bd8f7`, `71a4949`, `0493755`, `3812e4c`, `22a6289`, `3a147e3`.
  - `update1.md`: `90/90` mandatory, `98/98` focused, `4/4` browser workflows, `4/4` semantic cards passed; operator acceptance `IND-01`–`IND-10` scored **`1 PASS / 9 FAIL / 0 BLOCKED`** (`RED`).
  - `generalization_results.json` (earlier frozen 90-scenario counterfactual run at `c103cb1`): `61/90` passed (`67.78%`), `29/90` failed.
- **Historical reports**: Earlier 76-case (`57/2/17` at `a44472e`) and 300-case (`c103cb1`) runs reflect earlier checkpoints and are not re-executed in this read-only phase.
- **Blocked / excluded checks**: Manual microphone/STT/TTS, live supplier search/contact, outbound Telegram, and paid-provider calls were not executed in Phase 0.

### Component & Dependency Map

```
[Web UI: VoiceWorkspace.tsx / useVoice.ts]
   │  POST /api/voice/turn (text | audio, sessionId, contextSiteId, focus, reviewedAction)
   ▼
[Express API: server/api.ts] (Firebase JWT auth + Principal resolution + Rate limits)
   │
   ▼
[Orchestrator: server/voice.ts :: voiceTurnImpl]
   ├──► [1] deterministicRequest()          (server/semantic-request.ts)
   ├──► [2] classifyVoiceIntent()           (server/voice-intents.ts)
   ├──► [3] latestTurn() / enterOperation() (server/conversation-context.ts)
   ├──► [4] explicitCancel / recover / leave-status / preview / explicitYes
   ├──► [5] attendanceVoice()               (server/attendance-voice.ts)
   ├──► [6] thirdPartyWages()               (server/financial-intent.ts)
   ├──► [7] relatedReadParts() -> compoundRead() (server/compound-read.ts)
   ├──► [8] financialQuestion() -> financialRead() (server/financial-queries.ts)
   ├──► [9] operationalQuestion() -> operationalRead() (server/voice-queries.ts)
   ├──► [10] supplierTurn() -> supplierVoice() (server/procurement-voice.ts)
   ├──► [11] leaveVoicePlan()               (server/leave-voice.ts)
   ├──► [12] taskMessagePlan()              (server/task-message-intent.ts)
   └──► [13] LLM Fallback: interpretRequest() (server/semantic-provider.ts) OR groq(routingTools/toolsFor)
   │
   ▼
[Domain & Persistence: server/domain.ts, server/attendance-wages.ts, server/leave-wages.ts, server/procurement.ts]
   │  transaction(principal, db => ...) -> SET LOCAL app.actor_id/organization_id/site_id/facility_id
   ▼
[PostgreSQL / Supabase (vb.* schema, 69 tables, forced RLS)]
   │
   ▼
[Response: replyText + records + pendingAction + audioRef] ──► [ConversationResults.tsx]
```

### Identified Structural Duplications & Conflicts
- **Four overlapping intent classifiers**: `deterministicRequest` (`semantic-request.ts`), `classifyVoiceIntent` (`voice-intents.ts`), `latestTurn` (`conversation-context.ts`), and 18+ inline regexes in `voiceTurnImpl` (`voice.ts`).
- **Two conflicting LLM paths**: `interpretRequest` (`semantic-provider.ts`, gated by `VB_SEMANTIC_BUDGET_ID`) vs `groq(routingTools/toolsFor)` (`voice.ts`, active when `VB_SEMANTIC_BUDGET_ID` is unset).
- **Repeated DB queries**: `authorizedSites()`, `organizationWorkers()`, `domain.listTasks()`, and `attendanceData()` are invoked across multiple stages (`latestTurn` -> `operationalRead` -> `authorizedContext` -> `previewDraft`) in the same turn.
- **Domain/NLU coupling**: `financialRead()` and `operationalRead()` accept raw `text: string` and perform date/intent/negation/entity regexes inside the data-access layer.

---

## 3. Complete Request Execution Flow & Ten Core Capabilities

1. **Financial statements & outstanding wages**: `VoiceWorkspace` -> `/api/voice/turn` -> `deterministicRequest` / `financialQuestion` -> `financialRead` -> `financialSnapshot` (`listWages`, `listAllocations`, `attendanceData`) -> `ConversationResults` (`earned_paise` card). *Failure mode*: `IND-02` negation `"Forget what I've already paid"` triggers `paid` facet; `IND-03` compound `"today ... and older work"` fails to split in `relatedReadParts()`.
2. **Payment reconciliation**: `financialRead` parses `mentionedPaise`, filters `wages`/`allocations`, returns statement + `"Approval records payable wages; payment is recorded separately."` *Failure mode*: Works when worker + amount are matched (`W04`/`W05`), but coupled to regexes in `financialRead`.
3. **Worker identity & third-party privacy**: `voice.ts` calls `thirdPartyWages(input.text, p.displayName)` (`financial-intent.ts`) and `financialRead` re-checks `thirdPartyWages`. *Failure mode*: `IND-04` (`"मेरे साथ काम करने वाले बाकी मजदूरों..."`) sets `self=true` from `"मेरे"` and misses `"बाकी मजदूरों"`; `IND-05` (`"তার মধ্যে"`) false-positives `"তার "` as third-party pronoun.
4. **Attendance & adjustment history**: `attendanceVoice()` (`attendance-voice.ts`) handles clock-in/break/resume/clock-out; `financialRead` (`attendance=true`) handles verification queries. *Failure mode*: `IND-08` (Tamil `"நேரத்தைக் குறைத்திருந்தால்..."`) hits `classifyVoiceIntent` `tasks` branch via `"வேலை"` and returns task cards instead of `vb.attendance_adjustments`.
5. **Task scheduling & unfinished tasks**: `operationalQuestion` -> `operationalRead` -> `taskQueryFilter` (`voice-queries.ts`) -> `domain.listTasks`. *Failure mode*: `IND-07` (`"இன்று எனக்கு வேலை இல்லையென்றால், நான் முன்பு முடிக்காமல் விட்ட வேலைகள்..."`) matches `"இன்று"` (`today`) in `taskQueryFilter`, filtering out Dec 3 overdue tasks.
6. **Leave requests & approvals**: `leaveVoicePlan()` (`leave-voice.ts`) parses duration/dates/reason -> `domain.draftAction('apply_leave')` -> `previewDraft`. *Failure mode*: `IND-06` misses Bengali `"দুদিন"` (`দু` without `ই`), `"আগামী সোমবার"`, and unprefixed reason `"বাড়িতে একটা অনুষ্ঠান আছে"`; counterfactual `apply_leave` also hit `22P02` (`DEF-009`).
7. **Procurement & supplier research**: `supplierTurn()` -> `inferSiteReference()` -> `supplierVoice()` (`procurement-voice.ts`) -> `researchSuppliers()` (`procurement.ts`) -> `SupplierCards`. *Failure mode*: `IND-09` uses first `.match()` (`25 bags`) ignoring `"Actually, make that 40 bags"` and treats `"Madurai ... Kanyakumari instead"` as conflicting sites.
8. **Multilingual conversation (EN/HI/BN/TA + Romanized)**: `validateIncomingText`, `operationalText`, `calendarLanguage`, `financialConcepts`, `translate()`. *Failure mode*: High reliance on English-first regexes + hand-enumerated HI/BN/TA substrings; when Groq translation is blocked/unavailable, falls back to `translationNotice` (`E02`, `E10`, `E14`).
9. **Context switching & correction handling**: `latestTurn()` + `enterOperation()` (`conversation-context.ts`) suspends active operation into `memory.operationContexts`; `correction` cancels pending draft and merges slots. *Failure mode*: `IND-10` suspends procurement cleanly but `"either of the two Rahuls"` returns `"Which worker? "` without listing choices or checking attendance for both Rahuls.
10. **Conversation history & draft recovery**: `session()`, `remember()` (optimistic locking via `turnGeneration`), `recoverableConversations()`, `recoverConversation()`, `useVoice.ts` (`listDrafts`, `recoverDraft`, `newConversation`, `reviewedAction` hash check). *Status*: Architecturally sound (session isolation, `turnGeneration` CAS, `reviewedAction` hash binding); only inherits upstream draft slot errors (e.g. `IND-09`'s `25 bags` carried into `IND-10`).

---

## 4. Root-Cause Taxonomy of Generalization Failures

| Category | Observed Evidence (Code & Operator Cases) | Underlying Architectural Cause |
|---|---|---|
| **A. Language understanding** | `IND-02` (negation `"Forget what I've already paid"`), `IND-06` (`"দুদিন"`, `"আগামী সোমবার"`, unprefixed reason) | Regex keyword bags cannot represent negation, scope, or open-form Bengali/Hindi/Tamil phrasing. |
| **B. Intent classification** | `IND-08` (Tamil `"வேலை"` -> `tasks` instead of `attendance_adjustments`), `DEV-010` (`give...workforce` -> `assign`) | Four competing regex classifiers intercept before the LLM; `9/10` operator turns had `Groq calls = 0`. |
| **C. Entity extraction** | `IND-09` (`.match()` takes `25` instead of corrected `40`), `IND-06` (missed reason) | Single-match greedy regexes without correction/last-value semantics. |
| **D. Pronoun / reference resolution** | `IND-04` (`"मेरे साथ..."` -> `self=true`), `IND-05` (`"তার মধ্যে"` -> `third=true`), `IND-10` (`"either of the two Rahuls"` -> `"Which worker? "`) | Surface substring matching on pronouns without syntactic/anaphoric context. |
| **E. Conversation state** | `IND-10` inherits `25 bags` from `IND-09`; `useVoice.ts` resets cleanly on New Conversation | State isolation works (`enterOperation`), but upstream extraction corrupts stored draft slots. |
| **F. Domain routing** | `IND-03` (`relatedReadParts` split regex misses `"और पुराने काम का कितना"`), `IND-07` (`today` filter wipes overdue tasks) | Rigid split-delimiter regexes and `canonicalRead` re-entering regex-based readers. |
| **G. Database retrieval** | `DEF-009` (`22P02` invalid UUID in counterfactual `apply_leave`), `S07` (`null.id` under pool contention) | Nullable/empty-string UUID edge cases in counterfactual fixtures and domain drafts. |
| **H. Business calculations** | `0` failures in integer-paise math (`attendanceAmount` & `financial-integrity.vitest.ts` pass) | Domain math is solid; errors occur before reaching calculation. |
| **I. Authorization** | `IND-04` returned own balance instead of explicit colleague refusal; earlier `E11`/`E15` hit `DIRECTORY_FORBIDDEN` | Privacy check (`thirdPartyWages`) was heuristic rather than semantic; RLS itself held (`0` leaks). |
| **J. Response generation** | `IND-02` paid card lacked titles/included ₹0 workers; `IND-10` empty `"Which worker? "` | Deterministic formatters coupled to heuristic facet flags. |
| **K. Frontend presentation** | `45/45` multi-viewport checks `0` overflows; `IND-01`–`IND-10` screenshots inspected | `ConversationResults.tsx` renders typed shapes safely; errors originate in backend payload. |
| **L. External provider** | `PROVIDER_BUDGET_EXHAUSTED` (`503`) when ledger expired; `Groq` never called on `9/10` operator cases | Expired ledgers fail closed (correct), but dual LLM paths + regex gatekeeping prevent LLM use when needed. |

**Synthesis**: The failures stem from **one primary architectural weakness** (an inverted regex-first pipeline with two disconnected LLM paths and lossy string round-tripping) interacting with **domain readers that still parse raw text** instead of consuming typed intents.

---

## 5. LLM Architecture Assessment

- **Invocation rate**: On `IND-01`–`IND-10`, Groq was invoked **only 1 time out of 10** (`IND-10`). Deterministic routing intercepted the other 9 and misclassified 8 of them.
- **Restrictiveness & context**: Deterministic routing is far too broad (`financialQuestion`, `operationalQuestion`, `classifyVoiceIntent`, `leaveVoicePlan`, `supplierTurn`), while `interpretRequest` receives only `{ workers, sites }` + 4 messages (missing `tasks`, `focus`, `activeOperation`, `suspendedContexts`, and `leave`/`adjustment` operations).
- **Structured output validation**: `validatePlan` and `semanticRequestSchema` (`z.strict()`) validate schemas well, **but** `canonicalRead()` throws away the typed structure by serializing back into an English prefix + raw text.
- **Recommended Hybrid Architecture (Single Controlled Orchestrator)**:
  1. **Fast-path deterministic layer (strictly narrow)**: Only exact UI button/chip payloads, explicit `CONFIRM <id>` / `Cancel`, explicit `Recover draft`, and unambiguous single-clause commands (`clock in`, `start break`).
  2. **Single LLM Semantic Interpreter (`interpretRequest` v2)**: Handles all natural-language EN/HI/BN/TA/code-mixed utterances, negation, anaphora, compound multi-intent splitting, and in-utterance corrections, outputting a **Canonical Operation Model** (validated via strict Zod schema).
  3. **Authoritative Deterministic Domain Services**: Execute reads/drafts/commits using **only typed parameters** (never raw `text` regexes), enforcing Firebase auth, role/site scope, RLS, integer-paise math, and idempotency.

---

## 6. Canonical Operation Model (Design Proposal — Not Implemented)

Every turn resolves to a validated `CanonicalTurnPlan`:
- `primaryIntent`: typed enum (`financial_query`, `attendance_query`, `attendance_adjustment_query`, `task_query`, `task_create`, `task_revise`, `task_cancel`, `task_message`, `leave_apply`, `leave_status`, `procurement_request`, `procurement_research`, `safety_incident`, `hospital_handover`, `out_of_scope`, `clarify`).
- `subIntents[]`: array of independent sub-operations (e.g., `IND-03` -> `[attendance_earnings(today), financial_outstanding(historical)]`), each executed independently and aggregated.
- `entities`: typed references (`workerRefs[]`, `pluralGroupRef`, `thirdPartyScope: 'self' | 'named_other' | 'colleagues' | 'all_authorized'`, `siteRefs[]`, `trade`).
- `negation` / `excludedFacets[]`: explicit exclusions (e.g., `IND-02`: `exclude: ['paid']`, `include: ['outstanding_positive']`).
- `temporal`: `{ kind: 'today' | 'historical' | 'range' | 'conditional_if_empty', from, to, rawExpression }` (prevents `IND-07`'s `"If I have no work today"` from filtering out overdue tasks).
- `corrections[]`: field-level patches (`{ field, value, mode: 'replace' | 'remove' }`) applied in order so `IND-09` (`25 -> 40`, `Madurai -> Kanyakumari`) overwrites only corrected fields.
- `conversationRef`: `'new' | 'continue' | 'suspend_for_read' | 'resume' | 'cancel'`.
- `requiredParams`, `missingParams`, `confidence`, `ambiguityReason`, `mode: 'read' | 'write'`, `requiresConfirmation: boolean`.

---

## 7. Conversation State Management Assessment

- **Existing strengths**: `vb.conversation_sessions` stores `Memory` with `turnGeneration` optimistic concurrency (`COALESCE((context->>'turnGeneration')::bigint,0)=$5` -> `409 CONVERSATION_CHANGED`), `enterOperation()` isolates suspended drafts into `memory.operationContexts` while stripping `pendingActionId`/`pendingBinding`/`eligibleActionIds`, and `explicitYes` verifies `reviewedAction` (`id`, `version`, `payloadHash`).
- **Gaps**: `correction` cancels `pendingActionId` and sets `needsExtraction: true`, which re-parses the whole turn instead of patching only corrected fields; `recoverableConversations()` / `recoverConversation()` relies on `memory.supplier` / `memory.proposal` slot integrity.
- **Target**: Store `activeOperation: { id, type, version, confirmedFields, correctedFields, draftStatus }` + `suspendedOperations[]` + `pendingBinding` so corrections increment `operationVersion` and invalidate any prior `pendingActionId`/`payloadHash` before previewing the updated draft.

---

## 8. Domain Service Boundaries

| Service | Authoritative Ownership | Typed Input Contract (Target) | Consolidate / Remove |
|---|---|---|---|
| **Financial** (`financial-queries.ts`, `attendance-wages.ts`, `domain.ts`) | Wage statements, allocations, effective-dated agreements, paise math, payments | `{ actor, scope, workerIds?, period?, facets: ('earned'\|'paid'\|'outstanding'\|'rates')[], positiveBalanceOnly?, paymentAmountPaise? }` | Remove `financialPeriod`, `financialConcepts`, `thirdPartyWages`, and `mentionedPaise` regexes from `financialRead()`. |
| **Attendance** (`attendance-voice.ts`, `attendance-wages.ts`) | Clock-in/break/resume/clock-out, verification queue, `vb.attendance_adjustments` | `{ actor, scope, workerIds?, period?, includeAdjustments?, sessionAction? }` | Add dedicated adjustment-history reader (`IND-08`) instead of falling back to tasks. |
| **Tasks** (`domain.ts`, `voice-queries.ts`) | Task CRUD, revisions, assignments, overdue/pending queries, clarifications | `{ actor, scope, workerIds?, statusFilter, includeOverdueWhenTodayEmpty?, taskId? }` | Remove `taskQueryFilter` raw `"today"` regex override (`IND-07`). |
| **Leave** (`leave-wages.ts`) | Leave applications, approval/rejection, conflicts | `{ actor, startsAt, endsAt, durationKind, scope, reason }` | Move Bengali/Hindi/Tamil date/reason extraction out of `leave-voice.ts` into canonical interpreter. |
| **Procurement** (`procurement.ts`, `procurement-voice.ts`) | Material requirements, supplier research, internal procurement drafts | `{ actor, siteId, material, quantity, unit, deliveryDate, deliveryWindow, consent }` | Replace first-match `.match()` with last-correction-wins slot reducer (`IND-09`). |
| **Workforce & Safety** (`sites.ts`, `worker-availability.ts`, `safety.ts`) | Unique worker roster, trade/skill matching, schedules, simulated safety/hospital handovers | `{ actor, siteIds?, trade?, window?, handoverId? }` | Consolidate duplicate `organizationWorkers()`/`authorizedSites()` calls per turn via request-scoped memoization. |

---

## 9. Database & Authorization Assessment

- **Strengths**: All runtime queries use `vb_runtime` inside `transaction(principal, ...)` with PostgreSQL `SET LOCAL` session variables and forced RLS across `vb.*` tables. `PATCH /api/me/preferences` is locked (`403`), hospital users are blocked from wages (`403`), and `Idempotency-Key` + payload hash binding prevent replay/double-commit.
- **Weaknesses**:
  1. Third-party wage privacy (`thirdPartyWages`) is enforced heuristically in NLU before DB lookup; `IND-04` slipped past `thirdPartyWages` and returned own balance instead of an explicit refusal.
  2. Counterfactual `apply_leave` / `attendance_lifecycle` triggered `22P02` (`DEF-009`), indicating an unguarded UUID parameter path when site/attendance IDs are absent.

---

## 10. Testing Architecture Weaknesses & Target Strategy

- **Why existing tests failed to predict `IND-01`–`IND-10`**:
  1. Tests either asserted HTTP `200` / fixed phrases or tested the same regexes developers wrote.
  2. `tests/held-out-generalization.vitest.ts` and `tests/multilingual.vitest.ts` mix offline logic with live-provider dependencies.
  3. Scoring in `scripts/eval/scoring.ts` initially lacked semantic fact verification (`scoring-v2.ts` was added later).
- **Target Testing Pyramid**:
  - **Unit & Property-Based**: Canonical slot reducer (corrections preserve untouched fields; last correction wins), paise arithmetic, timezone boundary invariants.
  - **Domain Contract Tests**: Typed service inputs against isolated counterfactual Postgres orgs (no raw text).
  - **Multi-Turn & Multilingual Semantic Tests**: Offline mocked-interpreter + bounded live-interpreter suites across EN/HI/BN/TA (native + romanized) covering negation, anaphora, compound reads, and context suspension.
  - **Authorization & Privacy**: Worker colleague-wage refusal (`IND-04`), own-wage non-refusal (`IND-05`), hospital wage denial (`H05`), cross-tenant IDOR.
  - **Frozen Blind Held-Out Acceptance**: Never inspected or tuned against; HTTP `200` never counts as semantic pass without structured DB-fact verification.

---

## 11. Observability Proposal (Privacy-Safe)

Extend `server/request-timing.ts` (`traced()`) with a structured per-turn trace emitted to logs/audit sink:
- **Fields**: `requestId`, `sessionId`, `actorId` (UUID only, no display name), `role`, `organizationId`, `siteId`, `inputLocale`, `detectedLocale`, `routingPath` (`fast_path` | `llm_semantic` | `legacy_fallback`), `normalizedIntent` (enum + sub-intent names), `extractedSlotKeys` (keys + boolean presence, **never** raw wage amounts or PII), `contextBefore` / `contextAfter` (`activeOperation`, `suspendedOps`, `pendingActionId`), `selectedDomainOp`, `authOutcome` (`allow` | `401` | `403` | `refuse_privacy`), `dbSummary` (`queries`, `rowCounts`), `responseType`, `cardTypes[]`, `providerUsage` (`provider`, `tokens`, `budgetRemaining`), `totalMs`, `stageMs`, `failureCode`.
- **Debugging wrong answers confidentially**: Replay the trace's `normalizedIntent` + `extractedSlotKeys` + `routingPath` + `dbSummary.rowCounts` against synthetic fixtures without logging salaries, names, or transcripts in production logs.

---

## 12. Target Architecture

```
User Utterance (EN/HI/BN/TA)
   │
   ▼
[1. Deterministic Fast-Path] (Explicit UI chips, CONFIRM/Cancel, Recover draft ONLY)
   │ (everything else)
   ▼
[2. Single LLM Semantic Interpreter] ──► Strict Zod CanonicalOperationPlan
   │ (slots, corrections, negation, temporal, subIntents, confidence)
   ▼
[3. Context & Reference Resolver] (Active/Suspended ops, site/worker disambiguation, privacy gate)
   │
   ▼
[4. Typed Domain Services] (Financial, Attendance+Adjustments, Tasks, Leave, Procurement, Safety)
   │ (Pure typed params, forced RLS, integer paise, idempotent drafts)
   ▼
[5. Grounded Response & Card Builder] (Localized templates + verified records + async TTS)
```

---

## 13. Prioritized Remediation Roadmap

| Priority | Task | Root Cause | Files Likely Affected | Risk | Acceptance Criteria |
|---|---|---|---|---|---|
| **P0-1** | **Unify orchestration & remove regex interception** | 18+ regex branches + `canonicalRead` string round-trip bypass LLM and corrupt `IND-02..10` | `server/voice.ts`, `server/semantic-request.ts`, `server/semantic-provider.ts`, `server/voice-intents.ts` | Medium | Unseen natural utterances reach single `interpretRequest` v2; `canonicalRead` removed; `IND-01..10` >= 9/10. |
| **P0-2** | **Decouple domain readers from raw text** | `financialRead` & `operationalRead` re-parse text (`IND-02`, `IND-03`, `IND-07`, `IND-08`) | `server/financial-queries.ts`, `server/voice-queries.ts`, `server/compound-read.ts` | Medium | Domain readers accept typed contracts; `IND-02` excludes paid, `IND-03` answers both parts, `IND-07` keeps overdue, `IND-08` reads `vb.attendance_adjustments`. |
| **P0-3** | **Fix semantic privacy, plural identity & correction reducer** | `thirdPartyWages` heuristic (`IND-04`/`05`), `match()` first-value (`IND-09`), plural Rahul (`IND-10`) | `server/financial-intent.ts`, `server/procurement-voice.ts`, `server/leave-voice.ts`, `server/worker-resolution.ts` | Low | `IND-04` refuses, `IND-05` answers own wages, `IND-06` extracts Bengali dates/reason, `IND-09` applies `40` + `Kanyakumari`, `IND-10` checks both Rahuls. |
| **P1-1** | **Fix counterfactual `22P02` & request memoization** | Null/empty UUID in `apply_leave` (`DEF-009`); repeated site/worker DB reads | `server/voice.ts`, `server/domain.ts`, `server/sites.ts` | Low | Zero `22P02` in counterfactual `business_ops`; <3s median deterministic latency. |
| **P1-2** | **Add privacy-safe turn tracing & separate offline/live tests** | Missing stage trace; live-budget tests mixed with offline CI | `server/request-timing.ts`, `tests/*.vitest.ts` | Low | Every turn emits structured trace without PII; offline suites 100% deterministic. |

---

## 14. Risks, Migration Strategy & Release Gates

- **Migration Strategy**: Introduce `CanonicalOperationPlan` behind a single feature flag in `voiceTurnImpl`, migrate capabilities incrementally (`Financial + Attendance` -> `Tasks + Leave` -> `Procurement`), keeping existing `domain.ts`, RLS, and `vb.*` schema untouched.
- **Release Gates**:
  1. `npm run typecheck` and `npm run build` pass with 0 errors.
  2. `npm run security:scan` and multi-role RLS/IDOR/privacy tests pass (`IND-04`, `E15`, `H05`).
  3. All offline Vitest suites pass deterministically (0 skipped/0 relaxed assertions).
  4. Fresh, blind externally authored operator acceptance passes `>= 9/10` with 0 authorization/financial defects.
  5. Privacy-safe observability trace verified in local/staging logs.


---

## 15. Implemented Architecture Status (Phases 1–5, 11 December 2026)

| Component | Status | File(s) |
|---|---|---|
| **Versioned `CanonicalOperationPlan` (Zod v1.0)** | **Implemented** | [server/canonical-plan.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-plan.ts) |
| **Single Controlled Hybrid Orchestrator** | **Implemented** (`options.interpreter` or `VB_CANONICAL_ORCHESTRATOR=true`) | [server/canonical-orchestrator.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-orchestrator.ts), [server/voice.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice.ts) |
| **Typed Financial & Operational Readers (no raw-text re-parsing)** | **Implemented** (`financialReadTyped`, `operationalReadTyped`, generalized `periodBounds`) | [server/financial-queries.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/financial-queries.ts), [server/voice-queries.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice-queries.ts), [web/src/services/wage-period.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/services/wage-period.ts) |
| **Dedicated `vb.attendance_adjustments` Reader** | **Implemented** (`attendanceAdjustmentRead`) | [server/attendance-adjustments.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-adjustments.ts) |
| **Ordered Correction Reducer & Plural Worker Resolution** | **Implemented** (`applyCorrections`, `resolvePluralWorkers`) | [server/correction-reducer.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/correction-reducer.ts) |
| **Privacy-Safe Per-Turn Observability** | **Implemented** (`annotateTurnTrace` in `traced()`) | [server/request-timing.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/server/request-timing.ts) |
| **Offline Invariant & Property Tests + Leakage Audit** | **Implemented** (`12/12` pass; `161` grouped template splits) | [tests/canonical-architecture.vitest.ts](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/tests/canonical-architecture.vitest.ts), [scripts/eval/audit-split-leakage.mjs](file:///C:/Users/riddh/Downloads/College/vaaniBandhu/scripts/eval/audit-split-leakage.mjs) |
| **Live Production Flag & Blind Operator Re-test** | **Pending Authorization** | Enable `VB_CANONICAL_ORCHESTRATOR=true` with authorized Groq allowance and run fresh blind operator challenge. |
