> Historical artifact retained for traceability. Its success claims and spending proposals are superseded by the current evidence in [update1.md](update1.md); they are not current release sign-off or provider authorization.

# VaaniBandhu — Complete Feature Inventory & Acceptance Matrix

Generated from autonomous discovery of `server/`, `web/src/`, `supabase/migrations/`, and `tests/`.

## 1. Roles & Security Boundaries

| Role | Scope | Core Capabilities | Hard Security Boundary |
|---|---|---|---|
| `contractor` | Organization + assigned site(s) + all-sites view | Workforce directory, schedules, task creation/revision/cancellation, attendance verification & adjustment, wage calculation/allocation review/payment, leave review, procurement & supplier research, safety/hospital handovers, Telegram linking | Cannot access other organizations (`403`/`404` via RLS + `actorOrg`). Cannot bypass draft confirmation or idempotency. |
| `worker` | Personal records within organization + site | Voice assistant, personal tasks & activity, clock-in/break/resume/clock-out, personal attendance & wage statements, wage dispute, leave application, task clarification requests, safety incident reporting, Telegram linking | Cannot read other workers' wages/attendance/conversations (`403` + RLS). Cannot approve wages/leave or create tasks. Registered language locked (`PATCH /api/me/preferences` -> `403 PROFILE_LANGUAGE_MANAGED`). |
| `hospital_coordinator` | Assigned facility (`facility_id`) | View authorized safety incidents & hospital handovers, acknowledge/dispatch/transfer/status updates (explicitly simulated) | Cannot access worker wages, attendance, tasks, or unauthorized facilities (`403` + RLS). Never claims real ambulance dispatch. |
| Unauthenticated | Public config/health/enrollment only | `/api/health`, `/api/config`, `/api/enrollment/redeem` | All protected routes return `401`; frontend redirects to login. |

## 2. Frontend Routes & Interactive Surfaces (`web/src/App.tsx`)

| Route (`#hash`) | Component | Primary Users | Interactive Elements | Initial Verdict |
|---|---|---|---|---|
| `#home` | `ContractorHome` / `WorkerHome` / `HospitalHome` | All authenticated | Role home summary, quick navigation, site selector, voice orb entry | PASS (needs multi-viewport visual check) |
| `#voice` | `VoiceWorkspace` | Contractor, Worker, Hospital | Text/voice input, mic button, New Conversation, Recover draft, ConfirmationSheet, ActionCard, ConversationResults, read-aloud TTS | NEEDS GENERALIZATION (contains question-specific routing in backend) |
| `#history` | `ConversationHistory` | All authenticated | Past conversation list, open historical session (read-only), delete/reset isolation | PASS |
| `#account` | `AccountScreen` | All authenticated | Profile card (name, role, site, registered language), Telegram link/status/revoke | PASS |
| `#operations` | `OperationsScreen` | Contractor, Worker | Unified operations view, task filters, checklists | PASS |
| `#procurement` | `ProcurementScreen` | Contractor | Material procurement list, supplier research leads, evidence vs stock labels, status transitions | PASS |
| `#workforce` | `WorkforceScreen` | Contractor | Attendance sessions, break status, wage agreements, leave requests | PASS |
| `#tasks` | `OperationsScreen` / `TaskCard` / `TaskActivity` | Contractor, Worker | Create/edit/reschedule/reassign/cancel task, task messages, completion photos, activity timeline | PASS |
| `#workers` | `WorkerDirectory` | Contractor | Searchable worker directory, trade & site memberships, schedules | PASS |
| `#attention` | `WorkforceScreen` (attention filter) | Contractor | Unverified attendance, pending leave, wage alerts | PASS |
| `#questions` | `Clarifications` / `TaskActivity` | Contractor, Worker | Worker questions & clarification requests, contractor replies | PASS |
| `#wages` | `WagesScreen` / `AllocationPanel` | Contractor, Worker | Proposed allocations, approved earnings, recorded payments, outstanding balance, overpayment reconciliation, disputes | PASS (verify against counterfactual DB orgs) |
| `#safety` | `SafetyIncident` | All authenticated | Report safety incident, duplicate review, checklists, clearances | PASS |
| `#handovers` | `HospitalHome` / `SafetyIncident` | Hospital, Contractor | Hospital handover acknowledgement, transfer, simulation disclosure | PASS |

## 3. Backend API Endpoints (`server/api.ts`)

- **Public / Health / Auth**: `GET /api/health`, `GET /api/config`, `POST /api/enrollment/redeem`, `POST /api/enrollment`, `POST /api/enrollment/:userId/approve`.
- **Voice & Conversation**: `POST /api/voice/transcribe`, `POST /api/voice/turn`, `GET /api/voice/session`, `POST /api/voice/session`, `POST /api/voice/session/reset`, `GET /api/voice/drafts`, `POST /api/voice/drafts/recover`, `POST /api/voice/bind`, `GET /api/voice/procurement/status`, `GET /api/live/workspace` (SSE).
- **Workspace & Reads**: `GET /api/workspace`, `GET /api/workers`, `GET /api/workers/:id/schedule`, `GET /api/tasks`, `GET /api/tasks/:id`, `GET /api/tasks/:id/activity`, `GET /api/checklists`, `GET /api/wages`, `GET /api/clarifications`, `GET /api/incidents`, `GET /api/notifications`.
- **Mutations & Drafts**: `POST /api/actions`, `POST /api/actions/:id/confirm`, `POST /api/actions/:id/cancel`, `POST /api/tasks`, `PATCH /api/tasks/:id`, `POST /api/incidents`, `PATCH /api/me/preferences` (locked `403`).
- **Telegram & Automation**: `POST /api/telegram/link`, `GET /api/telegram/link`, `DELETE /api/telegram/link`, `POST /api/internal/dispatch`, `POST /api/internal/reminders`, `POST /api/internal/notifications`.

## 4. Database Schema (`69` tables across `44` migrations in `vb.*`)

- **Identity & Tenancy**: `vb.organizations`, `vb.organization_memberships`, `vb.sites`, `vb.site_memberships`, `vb.facilities`, `vb.facility_memberships`, `vb.users`, `vb.contractor_profiles`, `vb.worker_profiles`, `vb.hospital_profiles`, `vb.enrollment_codes`, `vb.operational_exclusions`.
- **Workforce & Tasks**: `vb.tasks`, `vb.task_versions`, `vb.task_assignments`, `vb.task_events`, `vb.task_messages`, `vb.task_requests`, `vb.task_translations`, `vb.work_shifts`, `vb.availability_periods`, `vb.clarification_requests`, `vb.completion_photos`, `vb.leave_requests`, `vb.leave_events`.
- **Attendance & Wages**: `vb.attendance`, `vb.attendance_events`, `vb.attendance_adjustments`, `vb.worker_wage_agreements`, `vb.wages`, `vb.wage_versions`, `vb.wage_allocations`, `vb.wage_allocation_events`, `vb.wage_disputes`.
- **Procurement & Suppliers**: `vb.materials`, `vb.material_movements`, `vb.procurements`, `vb.procurement_events`, `vb.supplier_research`, `vb.sponsor_cache`, `vb.sponsor_requests`.
- **Safety & Hospital**: `vb.incidents`, `vb.incident_people`, `vb.incident_duplicate_reviews`, `vb.safety_templates`, `vb.safety_checklist_versions`, `vb.safety_assessments`, `vb.safety_clearances`, `vb.hospital_handovers`, `vb.handover_events`, `vb.handover_transfers`.
- **Voice, Messaging & Reliability**: `vb.conversation_sessions`, `vb.conversation_messages`, `vb.pending_actions`, `vb.source_recordings`, `vb.audio_assets`, `vb.business_translations`, `vb.notifications`, `vb.outbox`, `vb.inbound_events`, `vb.idempotency_records`, `vb.audit_logs`, `vb.telegram_links`, `vb.telegram_link_challenges`, `vb.telegram_updates`, `vb.telegram_polling_cursors`, `vb.whatsapp_links`, `vb.whatsapp_link_challenges`, `vb.schema_migrations`.

## 5. External Providers & Background Jobs

- **Groq LLM (`openai/gpt-oss-20b`) & STT (`whisper-large-v3`)**: Bounded by `ProviderBudgetLedger`; fails closed with `PROVIDER_BUDGET_EXHAUSTED` when expired/exhausted.
- **Sarvam TTS (`bulbul:v3`)**: Bounded by `ProviderBudgetLedger`; fails over to browser speech policy / silent text mode cleanly without breaking workflows.
- **Crustdata & Olostep (Supplier Research)**: Bounded by `ProviderBudgetLedger`; evidence-backed supplier leads with SSRF protection.
- **Telegram Bot API**: Explicit account-linking challenges (`vb.telegram_link_challenges`), restricted outbound delivery (`vb.outbox`).
- **Automation / Outbox Workers**: `/api/internal/dispatch`, `/api/internal/reminders`, `/api/internal/notifications`.

## 6. Discovered Question-Specific / Hardcoded Logic Requiring Generalization

1. **`server/financial-queries.ts` (line 11, 56–62)**: Hardcodes `1\.77|850` in `financialQuestion()` and payment/proposed-wage matching instead of parsing arbitrary currency amounts (`₹?\d+(?:\.\d{1,2})?`) and general phrases ("proposed wage", "why did i pay", "payment of ...").
2. **`server/voice-queries.ts` (line 103)**: Hardcodes demo site names `kanyakumari|courtyard|business\s+park|green\s+villas` instead of resolving dynamically against `authorizedSites(p)`! Also line 56–62 or other query patterns should be checked for any demo-specific assumptions.
3. **`server/voice-intents.ts` (line 15)**: Hardcodes demo worker names `bijoy|kavya|nila|rahul` in the worker `private_wages` refusal check instead of checking against the organization's actual worker directory (`listWorkers(p)`) excluding `p.id`.
4. **Multilingual / Romanized / Counterfactual Generalization**: Must verify that EN, HI, BN, TA (native + romanized) and randomized counterfactual orgs (arbitrary worker names, rates, attendance durations, payments, sites) work identically without memorizing demo data.
