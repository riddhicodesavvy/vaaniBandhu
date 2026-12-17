# VaaniBandhu - verified architecture and remaining limits

Historical audit baseline: 12 December 2026, codex/architecture-verification-20261211, checkpoint 0747a36cb0c5ada6cae10880c73e5984592ed24f. The active release work is on codex/production-release-20261213; work1.md and per-batch source hashes record subsequent checkpoints and actual verification. The baseline findings remain historical evidence.

**Verdict: RED. Functional and independent semantic acceptance are not achieved.**

## Responsibilities and interfaces

| Layer | Responsibility/interface | Source |
|---|---|---|
| 1. Voice input and normalization | Bounded browser audio or typed text enters schema validation. Actor/scope/transcript bindings are checked, and the account locale overrides input locale. STT has separate accounting; no microphone/STT acceptance was run. | [server/voice.ts:133](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice.ts:133) |
| 2. Narrow deterministic control path | Only anchored whole-utterance yes/cancel/recovery bypass interpretation. Exact session/draft/version/hash bindings retain confirmation authority. | [server/voice.ts:139](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice.ts:139); [server/voice-actions.ts:12](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice-actions.ts:12) |
| 3. Single canonical interpreter | Application natural language always reaches groqCanonicalInterpreter. Optional function injection is a server/test dependency, not an HTTP parameter. The retired flag cannot enable legacy routing. Strict schema-equivalent BazaarLink Responses fallback is implemented for eligible explicit provider failures, separately accounted and offline verified; live compatibility remains unverified. | [server/voice.ts:144](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice.ts:144); [server/canonical-orchestrator.ts:39](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-orchestrator.ts:39) |
| 4. CanonicalOperationPlan | Strict typed intent/mode, entities, temporal bounds, facets, filters, ordered corrections and partial action slots are validated again at dispatch. Clarify/refuse/incomplete plans cannot execute privileged work. | [server/canonical-plan.ts:108](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-plan.ts:108) |
| 5. Context and reference resolution | Operation-owned slots and confirmation eligibility are suspended separately from the transcript. Authorized identities, focused workers/tasks and current attendance IDs/versions resolve before preview validation. Generic reference coverage remains incomplete for other actions. | [server/conversation-context.ts:32](C:/Users/riddh/Downloads/College/vaaniBandhu/server/conversation-context.ts:32); [server/canonical-actions.ts:56](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-actions.ts:56) |
| 6. Privacy and authorization | Principal comes from fresh membership resolution. Whole-plan privacy checks precede financial reads. Worker money stays self-only and hospital workforce/wages are refused. Model names/IDs/scope never grant permissions. | [server/auth.ts:12](C:/Users/riddh/Downloads/College/vaaniBandhu/server/auth.ts:12); [server/canonical-orchestrator.ts:130](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-orchestrator.ts:130) |
| 7. Typed domain services | financialReadTyped, operationalReadTyped, canonicalLeave, canonicalProcurement and prepareCanonicalAction consume typed fields directly. Calendar conversion, attendance-only projection and effective-agreement queries are separate services. No plan is serialized into English for reparsing. | [server/financial-queries.ts:157](C:/Users/riddh/Downloads/College/vaaniBandhu/server/financial-queries.ts:157); [server/voice-queries.ts:185](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice-queries.ts:185) |
| 8. SQL/RLS boundary | Transactions install actor, Firebase UID, organization/site/facility scope before SQL under vb_runtime. The current owned local fixture applies 47 checked-in migrations with verified TLS; recovery verifies the historical backup before applying later migrations. Foreign tenant/site/worker reads are denied in tested cases; every shared DB policy is not thereby certified. | [server/db.ts:22](C:/Users/riddh/Downloads/College/vaaniBandhu/server/db.ts:22) |
| 9. Idempotent mutation and approval | Preparation makes an exact preview. Consequential changes require version/hash plus idempotent confirmation. Old-draft cancellation and replacement insertion are atomic. Attendance revision breaks timestamp ties. Supplier selection prepares internal review/approval, never an external order. | [server/domain.ts:114](C:/Users/riddh/Downloads/College/vaaniBandhu/server/domain.ts:114); [server/attendance-wages.ts:19](C:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts:19); [server/canonical-procurement.ts:20](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-procurement.ts:20) |
| 10. Grounded response and cards | Domain records ground facts. Facet metadata controls displayed financial amounts; explicit record kinds preserve compound, attendance, adjustment, leave and procurement cards. Presentation translation has no action tools. Detailed native spoken review is not fully verified. | [web/src/features/voice/ConversationResults.tsx:23](C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/voice/ConversationResults.tsx:23); [server/voice.ts:53](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice.ts:53) |
| 11. Provider accounting and safe failure | Separate filesystem semantic/presentation/supplier ledgers reserve before I/O with local lock contention checks. They are not distributed per-tenant production quotas. Missing/expired/exhausted allowances fail closed. Synthetic offline ledgers require offline mode plus the network-block marker. Schema/auth/throttling/timeout failures do not authorize execution. | [server/interpretation-budget.ts:6](C:/Users/riddh/Downloads/College/vaaniBandhu/server/interpretation-budget.ts:6); [server/provider-budget.ts:20](C:/Users/riddh/Downloads/College/vaaniBandhu/server/provider-budget.ts:20) |
| 12. Observability and verification | Turn trace records routing, authorization, timing and reported token usage separately from reserved capacity. The rollback harness records actual SQL scopes/results/side effects. Hashes, snapshots and inspected screenshots preserve provenance. Production DB-scope tracing and full race/browser proof remain limited. | [server/request-timing.ts:3](C:/Users/riddh/Downloads/College/vaaniBandhu/server/request-timing.ts:3); [tests/canonical-isolated-rollback.vitest.ts:147](C:/Users/riddh/Downloads/College/vaaniBandhu/tests/canonical-isolated-rollback.vitest.ts:147) |

## Runtime dependency graph

```mermaid
flowchart TD
  HTTP[Authenticated API voice turn] --> Turn[voiceTurn]
  TG[Telegram receipt handler] --> Turn
  Turn --> Control{Whole utterance control?}
  Control -->|yes/cancel/recover| Binding[Exact actor/session/version/hash binding]
  Control -->|other text| Budget[Explicit semantic ledger reservation]
  Budget --> Groq[Canonical Groq interpreter]
  Groq -->|eligible explicit HTTP failure and separate allowance| Backup[Strict BazaarLink Responses backup]
  Backup --> Schema
  Groq --> Schema[CanonicalOperationPlan validation]
  Schema --> Privacy[Whole-plan role and privacy gate]
  Privacy --> Resolve[Authorized sites, identities and typed temporal bounds]
  Resolve --> Compound[Independent child scope preflight]
  Compound --> Finance[Typed financial and agreement reads]
  Compound --> Operational[Typed attendance/task/leave/availability reads]
  Resolve --> Prepare[Typed action, leave or procurement preparation]
  Prepare --> Preview[Confirmation preview only]
  Preview --> Binding
  Binding --> Commit[Idempotent confirmed domain transaction]
  Finance --> RLS[Scoped restricted runtime SQL and RLS]
  Operational --> RLS
  Commit --> RLS
  RLS --> Cards[Grounded responses and typed result cards]
  Cards --> Presentation[Separately budgeted presentation translation/speech]
  Legacy[Archived regex classifiers and English round-trip helpers] -. no application call edge .-> Archived[Legacy tests and CLI evaluations]
```

## Archived compatibility surfaces and limits

classifyVoiceIntent, latestTurn language classification, canonicalRead, interpretRequest, raw financialRead/operationalRead, compoundRead, supplierVoice and leaveVoicePlan remain for old tests/CLI compatibility. No application canonicalRead caller or server import of classifyVoiceIntent was found. Their existence is not evidence of active interception. The detailed reference/branch inventory is [artifacts/architecture-verification-20261211/source-reachability-audit.json](C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/architecture-verification-20261211/source-reachability-audit.json).

The previous real Groq results failed schema or business meaning; the current prompt has no authorized live retest. Generic references, natural cancellation/resumption, full native spoken review, auth-revocation integration, historical reconciliation and true concurrent confirmation need more acceptance evidence. Browser workspace loading intermittently exceeded fifteen seconds, with DATABASE_UNAVAILABLE emitted by the read-only verification API. A working health endpoint is not database/provider certification.

The dedicated PostgreSQL fixture uses actual SQL/RLS with serial savepoints inside one outer rollback transaction. It is not a real multi-session race, Firebase token-verification test or authenticated mutation browser journey. Injected expected plans cannot prove natural-language understanding.

Exact counts, actual responses, inspected screenshots and unresolved gates: [update1.md](C:/Users/riddh/Downloads/College/vaaniBandhu/update1.md).

## Active release engineering continuation — 13 December 2026

The earlier sections describe the preserved audit checkpoint. The current engineering branch adds strict provider selection and action-specific slot extraction, guarded real-transaction test infrastructure, actual overlapping financial race checks and a local rendered browser fixture. It is not yet a production architecture certification.

```mermaid
flowchart TD
  UI[Central voice and manual workspace] --> Auth[Firebase identity and scoped API]
  Auth --> Turn[Current turn and suspended operation context]
  Turn --> Selection[Strict semantic selection schema]
  Selection -->|read| Canonical[Validated canonical plan]
  Selection -->|known mutation| Slots[Selected action slots only]
  Slots --> Canonical
  Canonical --> Scope[Role, entity, site and period resolution]
  Scope -->|clarification| Proposal[Retain known facts without a preview]
  Scope -->|read| Facts[Authorized deterministic domain readers]
  Scope -->|complete mutation| Preview[Exact draft and payload hash]
  Preview --> Confirm[Fresh confirmation, version and idempotency checks]
  Confirm --> Tx[Restricted PostgreSQL transaction and forced RLS]
  Tx --> Finance[Integer-paise wages and immutable review history]
  Facts --> Cards[Localized verified text and result cards]
  Finance --> Cards
  Selection -. accounted requests .-> Budget[Existing budget ledgers with atomic input/model/output caps]
  Slots -. accounted requests .-> Budget
  Test[Owned synthetic TLS PostgreSQL and official auth emulator] --> Snapshot[Per-batch source and per-file tenant isolation]
  Snapshot --> Offline[Hard external-network guard and real domain transactions]
  Snapshot --> Browser[Dedicated browser identities and compiled local app]
  Test --> Restore[Consistent logical backup and new restore clone]
```

Reads require one structured request; selected mutations normally require two, with at most one shared repair. Explicit clarification retains typed facts but cannot stage or replace an action. Authorized site geography reaches the model; identity resolution and authoritative arithmetic remain server/database responsibilities. Live model comprehension remains unverified under this transport.

Directory reads reuse the existing authorized-directory result rather than repeating security-definer checks per worker. Historical wage identity is returned by a scoped profile join even after active membership disappears. Enrollment invents no wage agreement. Cross-site attendance uniqueness remains authoritative; its losing transaction receives a safe conflict. Actual lock-waiter tests show overlapping runtime transactions, beyond the historical serial savepoint harness.

The owned fixture uses tmpfs PostgreSQL storage, so it is not durable hosting. Recovery and restore tooling preserve filesystem evidence and save private logical backups; the successful local restore verifies 69 tables, 126 policies, 375 constraints, restricted TLS access and unscoped wage denial. Managed database recovery remains a separate gate.

The browser fixture exposes an explicit four-language local-test notice, disables all paid/outbound integrations and uses separate synthetic browser identities. Its frontend is a built snapshot, not a live editing server. Production customer onboarding, durable per-tenant quotas, object storage, serverless-compatible background work, deployment topology and actual production authentication are still open. After the operator authorized Vercel setup, the correctly scoped `vaanibandhu` project was created in Ridcyber (`prj_c1ZUN33pVmciT9TTSSq3ZxsGtfiP`), linked to this repository by CLI and pinned to Node 24. No deployment exists yet; unrelated projects remain untouched.

Customer bootstrap now exists behind CUSTOMER_ONBOARDING_ENABLED (default off). Firebase password signup and explicit verification-email requests lead to a fresh-authenticated private bootstrap function. Its per-UID advisory lock and payload-bound key make retries idempotent. It creates an organization, first site, contractor memberships/profile, product-notice acknowledgement and audit record only. Owner metadata is forced-RLS/read-only for runtime; a narrowly authorized private accessor returns only service flags to organization members. New workspaces start as pilots with billing unconfigured and AI inactive. Browser home reflects that state and directs contractors to manual Site team tools. These migrations and workflows are verified only on the owned local emulator/TLS PostgreSQL fixture; hosted rollout, real email delivery, full customer lifecycle, durable tenant quotas and production acceptance remain open.

Canonical Groq interpretation supports one distinct alternate credential after an explicit provider 429. The primary credential remains unchanged, each attempt reserves the same allowance, and selection/repair/action/fallback share a three-request ceiling. Authentication failures and uncertain transport do not trigger that alternate-key retry. This behavior is verified offline, not a live provider-availability claim.

Manual construction-site creation is implemented through POST /api/sites and a lazily loaded four-language form in the site picker. Authoritative organization/actor identity comes from current authenticated membership. Existing idempotency records serialize retries and reject changed payloads; a private function verifies active current-site contractor access, inserts the new site plus only its creator membership/profile and records one audit entry atomically. Worker, cross-tenant and revoked access are denied. Local integration tests, fresh migration replay and actual browser site switching/refresh are verified; production deployment and full commercial lifecycle acceptance are still open.

Canonical task preparation now supports explicit available-worker selection. The server ranks only authorized workers using recorded shifts, absences, cross-site conflicts, skills and workload; provider rationale is not eligibility. Named references survive clarification. Eligibility is checked before preview and again at confirmation. Explicit site corrections take precedence over earlier staged scope; recovery database failures cannot masquerade as missing fields.

Manual customer workflows use the same typed domain actions and version/hash-bound confirmation when provider activation is off. The central workspace displays exact manual review and Confirm/Cancel; clock-in is an explicit typed operation. Task locale is projected from its actual current revision snapshot, enabling native text without paid translation. Written Details remains available beside lifecycle controls. Existing signed Firebase production verification remains a separate gate from the emulator. A caller supplying an obsolete task revision receives TASK_CHANGED before interpretation; deterministic confirmation checks still apply.

Local four-language manual lifecycle verification now covers worker enrollment/approval, explicit shifts/wage agreements, task cancellation/confirmation/receipt/acknowledgment, real server-timed attendance and approved wage reconciliation. This uses isolated synthetic records and injected plans where specified; it does not certify live model comprehension, voice quality, real email or deployed operation. All mandatory release gates still apply.

Authentication, onboarding and the voice/results surface now load through module-level React.lazy boundaries with localized Suspense states. The single voice controller remains in App across supporting-page navigation. A localized feature ErrorBoundary provides explicit reload recovery; it does not authorize or retry a business mutation. Actual injected chunk503 journeys for Authentication, VoiceWorkspace and WorkforceScreen recover with zero API writes. An enrolled account receiving a workspace403 now exits onboarding after its enrollment lookup and sees the access-recovery controls.

Checklist reads include indexable organization/site predicates on both joined tables while keeping forced RLS. The all-sites snapshot reads and deduplicates every authorized selected site's versions in its existing transaction, with each row carrying site_id; a single-site view remains isolated. Exact Date milliseconds are preserved when checking recorded shift coverage, so an unchanged instruction revision is not incorrectly shifted before its own recorded work period. No timestamp rounding or shift tolerance was introduced.

Security verification now includes checksum-verified local scanners and a source-only publication snapshot, with history scanned separately. A narrow Gitleaks rule preserves default detectors and excludes only the demonstrated noncredential403_or_refusal enum in exact evaluator files; synthetic detector probes verify that real-looking random keys in those paths still fail. Trivy found32 high/critical dependency issues and one test-Docker configuration issue in candidate001. Those findings remain unresolved release gates; prepared workflows and local scans do not establish passed GitHub Actions, deployed security or production readiness.

### Current implementation delta — 14 December, uncommitted

Current-turn UI focus is transient metadata until operation selection. Suspending a previous operation archives its own focus, while the incoming task/revision focus binds a new correction; explicit new targets/sites win. Named group references are separately grounded against the utterance and authorized profile tokens. Actual group/focus DB batch002 passes95/95 with injected plans and private worker assignment projections. Original review-limit and earlier assertion failure remain historical evidence; this does not certify live comprehension.

The retained hospital simulation requires explicit local demo opt-in and a nonproduction/nonhosted runtime. Domain authorization checks both draft and confirmation, direct transfer helpers fail before DB work, production auth omits facility scopes, and incident reads/report creation cannot automatically expose/create simulated handovers there. Public configuration gates the hospital Operations panel. Two additive generated migrations now permit genuine reports with observed locations and append-only scoped review history. Normal forms default to genuine; historical simulations retain their flag. Genuine reports queue only internal site updates and cannot create fictional hospital handovers. Contractor reviews require current version/hash confirmation, and workers can read only their authorized report history. Four-language local registered customer/worker browser journeys pass on the pre-presentation-review snapshot; final-source verification is pending. No real hospital/dispatch integration is advertised or verified.

Dependency remediation removes tar7 from the development graph, verifies actual Firebase archive/emulator compatibility, adds and verifies unprivileged test PostgreSQL startup, and patches compatible protobuf/sentencepiece dependencies. The latest source scan leaves eight Torch/Transformers HIGH/CRITICAL findings in the deferred optional stack. Hosted TTS cannot contact that prototype. No weights/runtime were installed and no scanner suppression hides it. Security CI, managed durability, hosting compatibility, live language/audio acceptance and release gates remain open. Latest completed full regression is bulk010 at6822d21:968PASS/47FAIL/0SKIP,1015tests across111files. Its concurrent load test fails4728ms while the security scanner overlaps;a controlled post-scan repeat passes2782ms without changing workload/threshold. Neither focused result replaces the next complete serialized regression. Focused checks are not full release acceptance.

### Canonical provider failover boundary

The strict interpreter can now use a configured BazaarLink Responses transport after an explicit eligible Groq HTTP failure. Selection and action-specific schemas/validators are identical; no provider output directly executes a business action. Groq's bounded alternate credential remains first on429. Authentication/schema/uncertain-transport errors fail honestly without provider switching. Once switched, extraction stays on BazaarLink. Every attempted request reserves capacity from the correct provider allowance, records provider/model/reported token metadata and shares a maximum of three requests with one repair. `VB_SEMANTIC_BUDGET_ID` does not authorize BazaarLink spending; a separate `bazaarlink` allowance in `VB_PROVIDER_BUDGET_ID` is required. `store:false` requests strict `text.format` JSON schema; incomplete, refusal, tool or ambiguous message envelopes cannot become canonical operations. `.env.example` keeps fallback off until live compatibility is verified. Current evidence is140 overlapping offline checks and real filesystem quota contention on synthetic ledgers, not live wire/comprehension acceptance or durable hosted quotas.

Workspace incident, clarification, message and wage-dispute list scans now carry explicit tenant/site predicates in addition to their original forced RLS. Hospital handovers use organization/facility predicates; hospital incident/question visibility retains organization filtering and facility-aware row policies. Ordered projections, limits, source labels, enrichment and role boundaries are preserved. Positive-record before/after SQL comparisons and original domain/coordination tests pass locally. The unchanged local concurrent workload passes focused checks after bulk007's4312ms failure, but final full-source/staging performance remains a separate gate. No cross-request authorization cache or new privileged function was introduced.


## Current release checkpoint and running boundaries

Checkpoint6822d21 adds parent-level exclusion placement for nested SQL, quoted text and comments, with13/13 real-DB archive/scope/checklist/load checks. Original failures and independent source-review findings are preserved. Unavailable-worker responses now include recorded reasons for up to five authorized local candidates, with remaining authorized cards retained. The canonical multi-site fixtures use explicit injected plans and prove dispatch/state only. Their66/66 focused checks do not measure natural-language accuracy.

The current frontend is React/TypeScript/Vite with one central voice controller, typed fallback forms, lazy feature boundaries and localized recovery. Its455.29kB entry is a measured local build artifact. Firebase identifies the caller; membership resolution installs the restricted PostgreSQL principal and role/site/organization/facility scope. Production signed-token, email-delivery and human/device acceptance still need execution.

Express is currently a persistent Node process. SSE and local background/outbox/Telegram processing depend on that process; no compatible hosted worker topology has been verified. Audio/uploads and budget files use the local filesystem. Sarvam is the configured synthesis primary and Groq handles accounted interpretation/transcription; the optional local Parler prototype is blocked in hosted/production TTS and remains deferred with eight dependency findings. Object storage, distributed quotas, durable job execution and hosted connection limits remain release gates.

Authoritative wages use deterministic integer-paise domain calculations, effective agreements and database-backed attendance/payments. Version/hash-bound previews, idempotency, constraints and forced RLS protect changes. Read requests and injected model plans cannot grant authority. Financial reconciliation and concurrency evidence is scoped to the recorded local fixtures and must be confirmed in the final supported deployment.

The linked Ridcyber Vercel project is vaanibandhu, but no staging or production release from this mission has been deployed. There is no verified production URL. The current deployment therefore remains local frontend/API plus owned Docker PostgreSQL and demo authentication; managed production DB, compatible backend/jobs/storage, telemetry, support/privacy operations and release CI are unfinished.

The temporary local PGDATA was lost when Docker stopped. On recovery, all69 table fingerprints and the historical126 policies/375 constraints match the checksum-verified13December logical backup, then three later checked-in migrations apply. Restricted TLS/unscoped denial is rechecked. Data newer than that historical backup is not claimed restored; all prior test reports remain preserved. This is a local recovery exercise, not managed production PITR.

Source Semgrep scoped003 ran269rules on729text targets with0findings/0errors and actual detector canaries; the current-source scoped004 scan is running. Gitleaks/Trivy, hosted GitHub Actions/CodeQL and staging ZAP remain distinct evidence/gates. Privacy-safe request/provider metadata traces exist; no prompt, token or private record should be published. Final-source security, fresh multilingual semantic evaluation, human acceptance and every release gate remain open until actually verified.


## Genuine incident local verification continuation

Generated migrations20261216190934 and20261217042145 preserve historical flags/facts and add observed location,unique human references,forced-RLS append-only event history,version conflict protection and empty-payload live invalidation. A fresh49-migration replay passes;security advisors return0issues. Actual domain tests cover wrong actor/tenant,immutable parent/history,idempotency and overlapping reviewers. No external emergency service is contacted or claimed. Per-report site timezone and conditional simulation labels are now part of the final presentation correction awaiting new matching browser evidence.

The owned local TLS fixture now has a separate CA and server leaf,verified by fresh administrator and restricted runtime connections. Postmaster start and46report/69event counts match before/after rotation. No database restart/reset or operating-system trust change occurred. Supabase3.4 schema pull logs loopback plaintext fallback despite a verify-full target URL;that diagnostic is preserved and is not claimed strictTLS evidence. Runtime connections and migration replay verify certificates.
