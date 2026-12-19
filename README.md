# VaaniBandhu

**One Voice. Every Worker. Every Site.**

The Voice-First AI Operating System for Construction.

This is a development snapshot with known failing tests and unfinished release work. See [current engineering status](update1.md) for verification results and limitations. Automatic Vercel Git deployments are disabled; this update does not publish a hosted release.

---

## Overview

VaaniBandhu is a multilingual, voice-first construction operations platform designed to connect construction workers, contractors, site supervisors, and hospital coordinators through structured, auditable, and role-scoped workflows.

## Problem Statement

Construction sites suffer from high operational friction caused by:

- **Language barriers**: Migrant and site workers speak diverse regional languages (Hindi, Bengali, Tamil, English) and often struggle with English-only forms.
- **Workforce coordination gaps**: Ambiguous verbal task instructions, schedule conflicts, and missed updates across multiple active sites.
- **Attendance and wage discrepancies**: Informal timekeeping, unrecorded breaks, disputed adjustments, and confusion between approved wages and actual recorded payments.
- **Fragmented procurement workflows**: Unstructured material requests and unverified supplier leads.
- **Delayed safety reporting**: Slow incident escalation and unclear handover status between sites and nearby medical facilities.

## Solution

VaaniBandhu transforms natural-language voice and text requests into validated, database-grounded construction workflows. The LLM interprets human intent, temporal scope, negation, and corrections into a structured operation plan, while deterministic domain services enforce permissions, run integer-paise financial math, and require explicit human confirmation before executing consequential state changes.

## Existing MVP

### Implemented Capabilities

- **Multilingual voice & text interaction**: Localized interfaces and voice/text workflows in **English, Hindi, Bengali, and Tamil**.
- **Workforce & task management**: Role-scoped worker directory, site selection, task assignment, revisions, clarifications, and completion tracking.
- **Attendance & leave management**: Clock-in, break, resume, clock-out, supervisor verification, attendance-adjustment history (`vb.attendance_adjustments`), and leave applications/approvals.
- **Wage & overtime calculations**: Deterministic integer-paise arithmetic (`paise`), effective-dated wage agreements, wage allocation review, and separation of approved earnings from recorded payments.
- **Wage disputes**: Worker-initiated wage review requests linked to recorded wage periods.
- **Inventory & procurement workflows**: Multi-turn material requirement capture, draft recovery, and supplier discovery adapters (Crustdata / Olostep).
- **Worker–contractor communication**: Scoped task messages and clarification inboxes with registered-language responses.
- **Safety & simulated hospital coordination**: Incident reporting, safety checklists, and hospital handover workflows.
- **Role-based authorization**: Firebase JWT authentication, organization/site/facility scoping, and forced PostgreSQL Row Level Security (`vb_runtime`).
- **Mobile-first PWA**: Responsive dark-navy voice-first UI across mobile, tablet, and desktop viewports.

### Partially Verified & Simulated Integrations

- **Hospital coordination**: Explicitly **simulated** (`simulationOnly: true`); no real emergency service or ambulance is dispatched.
- **Canonical orchestrator runtime activation**: Implemented and verified offline with deterministic interpreter fixtures (`VB_CANONICAL_ORCHESTRATOR`); live Groq runtime activation and blind human operator certification remain gated on provider budget authorization.
- **External providers (Groq STT/LLM, Sarvam TTS, Crustdata, Olostep, Telegram)**: Bounded by application-level `ProviderBudgetLedger` safeguards and explicit Telegram account-linking challenges; disabled or expired ledgers fail closed without breaking manual controls or database reads.

## Product Screenshots

| Contractor Voice Workspace (Desktop) | Contractor Wage Management (Desktop) |
|---|---|
| ![Contractor Voice Workspace](docs/screenshots/contractor-voice-desktop.png) | ![Contractor Wage Management](docs/screenshots/contractor-wages-desktop.png) |

| Contractor Site Operations (Desktop) | Contractor Voice (Mobile 360px) |
|---|---|
| ![Contractor Site Operations](docs/screenshots/contractor-operations-desktop.png) | ![Contractor Voice Mobile](docs/screenshots/contractor-voice-mobile.png) |

| Worker Voice — Bengali (Mobile) | Worker Voice — Tamil (Mobile) |
|---|---|
| ![Worker Voice Bengali](docs/screenshots/worker-voice-bengali.png) | ![Worker Voice Tamil](docs/screenshots/worker-voice-tamil.png) |

## Technical Architecture

```mermaid
flowchart LR
    U["Voice / Text Input (EN, HI, BN, TA)"] --> N["Input Normalization & Fast-Path"]
    N --> I["AI Semantic Interpretation (Groq / Canonical Interpreter)"]
    I --> P["Structured Operation Plan (CanonicalOperationPlan)"]
    P --> C["Context & Identity Resolution (Sites, Workers, Corrections)"]
    C --> A["Authorization & Policy Validation (Firebase JWT + Role/Privacy Gate)"]
    A --> D["Typed Domain Services (Wages, Attendance, Tasks, Leave, Procurement)"]
    D --> DB["Supabase PostgreSQL (Forced RLS via vb_runtime)"]
    DB --> R["Grounded Response & Result Cards"]
```

- **Separation of concerns**: The LLM interprets human language, negation, compound sub-intents, and field corrections; it never executes SQL, calculates wages, or bypasses authorization.
- **Authoritative domain layer**: Financial arithmetic, attendance state transitions, task revisions, and privacy refusals run deterministically in typed backend services backed by PostgreSQL Row Level Security and idempotency keys.
- **Architecture status**: The canonical orchestrator, typed domain readers, correction reducer, and privacy-safe tracing are implemented in `server/` and verified against isolated counterfactual PostgreSQL fixtures; live end-to-end Groq activation under `VB_CANONICAL_ORCHESTRATOR=true` is pending separate provider authorization.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for a concise module breakdown.

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide Icons
- **Backend**: Node.js (`>=24.12.0`), Express 5, Zod, Multer, Helmet, Express Rate Limit
- **Database & Auth**: Supabase, PostgreSQL (forced RLS), `pg`, Firebase Authentication & `firebase-admin`
- **AI & Speech**: Groq SDK (`groq-sdk`, Whisper STT, LLM inference), Sarvam AI (`sarvamai` TTS) + browser speech fallback
- **Testing & Tooling**: Vitest, Playwright, Axe (`@axe-core/playwright`), Docker Compose (local n8n / test harnesses)

## Why VaaniBandhu Is Different

- **Voice-first accessibility**: Built around a primary microphone/conversational workflow rather than retrofitting chat onto dense tables.
- **Multilingual construction workflows**: Supports English, Hindi, Bengali, and Tamil with registered-language enforcement and native/romanized handling.
- **Database-grounded AI responses**: Every answer and result card is backed by scoped PostgreSQL queries rather than model-invented numbers.
- **Deterministic financial integrity**: Exact integer-paise arithmetic, effective-dated agreements, and explicit separation of wage approval from recorded payment.
- **Human-approved execution**: Consequential actions stage a preview with payload-hash binding and require explicit confirmation.

## Future Scope — Agentic Site Intelligence

*The following capabilities are proposed future additions and are **not** part of the existing MVP:*

- **Autonomous Site Recovery**: Coordinated multi-agent disruption recovery across sites when workers are absent, materials are delayed, or safety clearances block progress.
- **Specialized Agents**: Dedicated workforce, inventory, procurement, safety, and scheduling agents operating within strict human-approval boundaries.
- **Google OR-Tools CP-SAT Optimization**: Constraint-based workforce allocation and schedule re-optimization across trades, shifts, and site deadlines.
- **What-If Simulations & Site Memory**: Pre-execution impact previews and site-specific operational memory for recurring bottlenecks.

## Getting Started

Detailed setup notes are available in [docs/SETUP.md](docs/SETUP.md).

1. **Clone the repository**

```powershell
git clone https://github.com/riddhicodesavvy/vaaniBandhu.git
cd vaaniBandhu
```

2. **Install dependencies**

```powershell
npm install
```

3. **Configure environment variables**

```powershell
Copy-Item .env.example .env
```

Fill in your Supabase/PostgreSQL, Firebase, and optional AI/provider credentials in `.env`.

4. **Prepare the database**

```powershell
npm run db:migrate
```

5. **Start the backend and frontend**

```powershell
# Terminal 1 — Backend API (http://127.0.0.1:3100)
npm run dev:api

# Terminal 2 — Frontend Vite dev server (http://127.0.0.1:5173)
npm run dev:web
```

6. **Run verification & tests**

```powershell
npm run typecheck
npm run build
npm run security:scan
npm run test:integration
```

## Repository Structure

```text
vaaniBandhu/
├── server/          # Express API, canonical orchestrator, domain services, DB/auth
├── web/             # React + TypeScript voice-first PWA
├── tests/           # Vitest integration/contract suites & Playwright browser tests
├── scripts/         # Setup, migration, secret scanning, evaluation & utilities
├── supabase/        # PostgreSQL migrations and RLS policies
├── infra/           # Docker & n8n local automation configs
├── docs/            # Architecture, setup guide, and sanitized screenshots
├── .github/         # GitHub Actions workflows
├── .env.example     # Sanitized environment variable template
├── .gitignore
└── package.json
```

## Project Status

VaaniBandhu is an **existing MVP under active development**. Core workforce, attendance, wage arithmetic, task, leave, role-based security, and voice-first UI workflows are implemented; live external AI/provider execution and autonomous site-recovery agents remain under bounded development and future roadmap scope.

## Author

**Riddhidip Jana**  
B.Tech Computer Science and Engineering  
SRM Institute of Science and Technology, Kattankulathur  
**NovaStark Hacks 2026** — *Generative AI & Agentic Systems*

*Disclosure: VaaniBandhu's core MVP platform was built prior to NovaStark Hacks 2026; the proposed Autonomous Site Recovery and OR-Tools CP-SAT agentic intelligence layer represent hackathon-track extensions.*
