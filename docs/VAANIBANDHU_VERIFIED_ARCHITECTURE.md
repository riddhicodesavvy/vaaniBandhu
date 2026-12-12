# VaaniBandhu - verified architecture and remaining limits

Audit date: 12 December 2026. Branch: codex/architecture-verification-20261211. Code checkpoint: 0747a36cb0c5ada6cae10880c73e5984592ed24f.

**Verdict: RED. Functional and independent semantic acceptance are not achieved.**

## Responsibilities and interfaces

| Layer | Responsibility/interface | Source |
|---|---|---|
| 1. Voice input and normalization | Bounded browser audio or typed text enters schema validation. Actor/scope/transcript bindings are checked, and the account locale overrides input locale. STT has separate accounting; no microphone/STT acceptance was run. | [server/voice.ts:133](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice.ts:133) |
| 2. Narrow deterministic control path | Only anchored whole-utterance yes/cancel/recovery bypass interpretation. Exact session/draft/version/hash bindings retain confirmation authority. | [server/voice.ts:139](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice.ts:139); [server/voice-actions.ts:12](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice-actions.ts:12) |
| 3. Single canonical interpreter | Application natural language always reaches groqCanonicalInterpreter. Optional function injection is a server/test dependency, not an HTTP parameter. The retired flag cannot enable legacy routing. Canonical interpretation currently has no schema-equivalent BazaarLink failover. | [server/voice.ts:144](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice.ts:144); [server/canonical-orchestrator.ts:39](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-orchestrator.ts:39) |
| 4. CanonicalOperationPlan | Strict typed intent/mode, entities, temporal bounds, facets, filters, ordered corrections and partial action slots are validated again at dispatch. Clarify/refuse/incomplete plans cannot execute privileged work. | [server/canonical-plan.ts:108](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-plan.ts:108) |
| 5. Context and reference resolution | Operation-owned slots and confirmation eligibility are suspended separately from the transcript. Authorized identities, focused workers/tasks and current attendance IDs/versions resolve before preview validation. Generic reference coverage remains incomplete for other actions. | [server/conversation-context.ts:32](C:/Users/riddh/Downloads/College/vaaniBandhu/server/conversation-context.ts:32); [server/canonical-actions.ts:56](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-actions.ts:56) |
| 6. Privacy and authorization | Principal comes from fresh membership resolution. Whole-plan privacy checks precede financial reads. Worker money stays self-only and hospital workforce/wages are refused. Model names/IDs/scope never grant permissions. | [server/auth.ts:12](C:/Users/riddh/Downloads/College/vaaniBandhu/server/auth.ts:12); [server/canonical-orchestrator.ts:130](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-orchestrator.ts:130) |
| 7. Typed domain services | financialReadTyped, operationalReadTyped, canonicalLeave, canonicalProcurement and prepareCanonicalAction consume typed fields directly. Calendar conversion, attendance-only projection and effective-agreement queries are separate services. No plan is serialized into English for reparsing. | [server/financial-queries.ts:157](C:/Users/riddh/Downloads/College/vaaniBandhu/server/financial-queries.ts:157); [server/voice-queries.ts:185](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice-queries.ts:185) |
| 8. SQL/RLS boundary | Transactions install actor, Firebase UID, organization/site/facility scope before SQL under vb_runtime. The local fixture applies 44 existing migrations with verified TLS. Foreign tenant/site/worker reads are denied in tested cases; every shared DB policy is not thereby certified. | [server/db.ts:22](C:/Users/riddh/Downloads/College/vaaniBandhu/server/db.ts:22) |
| 9. Idempotent mutation and approval | Preparation makes an exact preview. Consequential changes require version/hash plus idempotent confirmation. Old-draft cancellation and replacement insertion are atomic. Attendance revision breaks timestamp ties. Supplier selection prepares internal review/approval, never an external order. | [server/domain.ts:114](C:/Users/riddh/Downloads/College/vaaniBandhu/server/domain.ts:114); [server/attendance-wages.ts:19](C:/Users/riddh/Downloads/College/vaaniBandhu/server/attendance-wages.ts:19); [server/canonical-procurement.ts:20](C:/Users/riddh/Downloads/College/vaaniBandhu/server/canonical-procurement.ts:20) |
| 10. Grounded response and cards | Domain records ground facts. Facet metadata controls displayed financial amounts; explicit record kinds preserve compound, attendance, adjustment, leave and procurement cards. Presentation translation has no action tools. Detailed native spoken review is not fully verified. | [web/src/features/voice/ConversationResults.tsx:23](C:/Users/riddh/Downloads/College/vaaniBandhu/web/src/features/voice/ConversationResults.tsx:23); [server/voice.ts:53](C:/Users/riddh/Downloads/College/vaaniBandhu/server/voice.ts:53) |
| 11. Provider accounting and safe failure | Separate durable semantic/presentation/supplier ledgers reserve before I/O. Missing/expired/exhausted allowances fail closed. Synthetic offline ledgers require offline mode plus the network-block marker. Schema/auth/throttling/timeout failures do not authorize execution. | [server/interpretation-budget.ts:6](C:/Users/riddh/Downloads/College/vaaniBandhu/server/interpretation-budget.ts:6); [server/provider-budget.ts:20](C:/Users/riddh/Downloads/College/vaaniBandhu/server/provider-budget.ts:20) |
| 12. Observability and verification | Turn trace records routing, authorization, timing and reported token usage separately from reserved capacity. The rollback harness records actual SQL scopes/results/side effects. Hashes, snapshots and inspected screenshots preserve provenance. Production DB-scope tracing and full race/browser proof remain limited. | [server/request-timing.ts:3](C:/Users/riddh/Downloads/College/vaaniBandhu/server/request-timing.ts:3); [tests/canonical-isolated-rollback.vitest.ts:147](C:/Users/riddh/Downloads/College/vaaniBandhu/tests/canonical-isolated-rollback.vitest.ts:147) |

## Runtime dependency graph

```mermaid
flowchart TD
  HTTP[Authenticated API voice turn] --> Turn[voiceTurn]
  TG[Telegram receipt handler] --> Turn
  Turn --> Control{Whole utterance control?}
  Control -->|yes/cancel/recover| Binding[Exact actor/session/version/hash binding]
  Control -->|other text| Budget[Explicit semantic ledger reservation]
  Budget --> Groq[Single canonical Groq interpreter]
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
