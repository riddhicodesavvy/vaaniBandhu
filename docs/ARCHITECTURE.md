# VaaniBandhu Architecture

VaaniBandhu uses a **controlled hybrid AI + deterministic domain architecture**:

- **Frontend (`web/src/`)**: React 19 + TypeScript + Vite voice-first PWA. Uses Firebase Authentication (`@firebase/app`, `@firebase/auth`) for user identity and communicates with the Express API over authenticated REST + Server-Sent Events (`/api/live/workspace`).
- **Backend API (`server/api.ts`)**: Express 5 server enforcing Firebase JWT verification (`server/auth.ts`), role/site/facility scoping, rate limiting (`express-rate-limit`), Helmet security headers, and strict Zod request validation.
- **Controlled Hybrid Orchestrator (`server/voice.ts`, `server/canonical-orchestrator.ts`)**:
  - Narrow deterministic fast-path for explicit UI controls, confirmation/cancellation, and draft recovery.
  - `CanonicalOperationPlan` (`server/canonical-plan.ts`) for structured semantic interpretation (compound sub-intents, negation/facet exclusion, temporal scope, ordered field corrections, and entity references).
  - Context and correction reduction (`server/conversation-context.ts`, `server/correction-reducer.ts`) isolating suspended operations and resolving plural worker references.
- **Authoritative Domain Services**:
  - Financial & Wages (`server/financial-queries.ts`, `server/attendance-calculation.ts`): Integer-paise calculations, effective-dated agreements, and separate approval vs recorded payment state.
  - Attendance & Adjustments (`server/attendance-voice.ts`, `server/attendance-adjustments.ts`): Clock-in, break, resume, clock-out, supervisor verification, and adjustment history.
  - Tasks, Leave & Procurement (`server/domain.ts`, `server/leave-wages.ts`, `server/procurement.ts`): Idempotent draft/confirm lifecycle with payload-hash binding.
  - Safety & Hospital Handovers (`server/safety.ts`): Explicitly simulated emergency coordination.
- **Database (`supabase/migrations/`)**: PostgreSQL (`vb.*` schema) with forced Row Level Security (`vb_runtime` restricted role) and session-scoped `SET LOCAL` variables per transaction (`server/db.ts`).
