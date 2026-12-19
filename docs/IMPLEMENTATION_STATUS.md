# VaaniBandhu implementation status

Current feature-freeze update (3 December 2026): the permanent Sunrise Constructions environment now reuses the existing eight identities. See PERMANENT_DEMO_ENVIRONMENT.md, PERMANENT_DEMO_FEATURE_MATRIX.md and PERMANENT_DEMO_VERIFICATION.md. Indic Parler verification is deferred, not a prerequisite. No paid provider calls or model runtime were used. Earlier matrices below are historical.


## Current status — 3 December 2026

The 28 November matrix below is a historical planning snapshot, not the current implementation inventory. See `FINAL_FEATURE_INVENTORY.md` for implemented workflows and `P1_RELEASE_GATE.md` for the conditional local-demo decision. Full acceptance remains incomplete. `REMAINING_WORK.md` records the current prioritized backlog and the checks performed on 3 December.

The latest TTS changes now pass both TypeScript checks, the Vite build and 13 selected mocked/boundary tests. The source secret scan reports 337 files and zero findings. Python service tests could not start because the available Python command resolves to an unusable Windows app alias. Live synthesis, model runtime and human/device acceptance remain unverified. No full integration, browser or Keploy regression was rerun in this review.

28 November 2026. Status meanings: PLANNED = not yet implemented; IN PROGRESS = code exists but acceptance incomplete; VERIFIED = linked test evidence passed; BLOCKED = exact external dependency listed. No mock or provider health check counts as a complete workflow.

| Requirement | Owner module | Test IDs | Status | Evidence |
| --- | --- | --- | --- | --- |
| Architecture corrections | docs | A01–A02, I01–I05, O01–O05, S04–S07 | VERIFIED (documentation only) | DOCUMENTATION_REVIEW.md; ARCHITECTURE_DECISIONS.md |
| C01 Directory/enrollment | identity/directory | T01,T02,T06,T07,A01,A02 | PLANNED | — |
| C02 Assignment/clarification/confirmation | tasks/conversation | T01,T03,T04,T05,I01–I05 | PLANNED | — |
| C03 Revision/cancellation/translation | tasks/notifications | T09,T21,O01–O05 | PLANNED | — |
| C04 Review/rework | tasks | T06,T10 | PLANNED | — |
| C05 Questions/alerts/blockers | clarifications/incidents | T07,T13 | PLANNED | — |
| W01 Tasks/channel parity/audio | worker/PWA/Telegram | T21,T22 | PLANNED | — |
| W02 Questions/acknowledgement | tasks/clarifications | T09,T22 | PLANNED | — |
| W03 Teach-back/independent clearance | safety | T11,S04–S07 | PLANNED | — |
| W04 Task lifecycle | tasks | T05,T06,T10,S04–S07 | PLANNED | — |
| W05 Deterministic wage reads | wages | T08,T12 | PLANNED | — |
| W06 Simulated hazard/injury | incidents | T13,T14 | PLANNED | — |
| H01 Scoped simulated hospital queue | handovers | T08,T13,A02 | PLANNED | — |
| H02 Independent response transitions | handovers | T14 | PLANNED | — |
| H03 Coordinator communication | clarifications/handovers | T07,T08,T22 | PLANNED | — |
| TG01 Secure account link/consent | identity/Telegram | T06,A01,A02 | PLANNED | — |
| WA02 Voice/text/audio choices | voice/media | T18,T21 | PLANNED | — |
| WA03 Shared actions/delivery status | conversation/outbox | T04,T16,T22,I01–I05 | PLANNED | — |
| WA04 n8n/window/retry | notifications/n8n | T15–T19,O01–O05 | IN PROGRESS (transport only) | Existing signed webhook unit/public tests and real inbound receipt; business processing not implemented |
| S01 Auth/tenant/audit/persistence | identity/database | T06–T08,A01,A02 | PLANNED | Provider credentials previously verified; application authorization not yet tested |
| S02 Typed voice tools/memory | voice | T01–T05,T18,T21 | PLANNED | Provider smoke checks do not establish orchestration |
| S03 Accessible PWA/manual fallback | web | T18,T20,T22 | PLANNED | — |
| Full P0 exit gate | acceptance | Full contractor/worker/hospital/channel workflow | PLANNED | P1 must not start before this gate passes |

P1 and P2 remain gated. Live outbound Telegram tests require concrete recipient/content approval. No commit/push/deployment is currently performed.
