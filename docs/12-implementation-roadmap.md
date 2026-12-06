# Implementation roadmap
Configuration is user-reported complete; revalidate without exposing secrets. Deadline previously discussed 6 Dec 2026; confirm official submission timing independently. Dates are planning targets, not promises.

| Milestone | Work | Gate |
|---|---|---|
| M0 (28 Nov) | Read docs, inspect existing infra, confirm repo/name, rerun probes | Actual service matrix; missing items documented |
| M1 (29 Nov) | Schema, migrations, auth, seed fictional accounts, authorization | Cross-role tests; no destructive writes |
| M2 (30 Nov) | Task lifecycle, directory, pending actions, audit/outbox | Duplicate Rahul assignment and retry tests |
| M3 (1 Dec) | PWA voice, Sarvam audio, Telegram/n8n integration | Real inbound if permitted, synchronized task |
| M4 (2 Dec) | Teach-back, wage reads, hazard and simulated hospital flow | All three roles connected; safety tests |
| M5 (3 Dec) | P0 UX polish, manual fallback, E2E | P0 exit gate GREEN or explicit blocker |
| M6 (4 Dec) | P1 attendance/disputes/group/supplier/approvals | Actual sponsor integration tests; no fake data |
| M7 (5 Dec) | Keploy, benchmark, audit; P2 if P0/P1 stable | Evidence and documented limitations |
| M8 (6 Dec) | Deployment, demo, submission | Reproducible setup, no secrets, working demo |

## Development order within milestones
Use small vertical slices: data model → service → authorization → API → UI/voice adapter → tests. Implement deterministic/manual paths first; then LLM tool routing and channel parity. Preserve existing infra scripts. Use migration review, no schema drops or remote destructive commands. Commit only after secret scan; do not push without user approval. At each gate update checklist and actual report. Do not stop for minor implementation choices; stop for OAuth, missing credentials, costs, destructive changes, real external messages or publishing approval. If time constrained, prioritize P0 over P2; group P1 features by dependencies and mark incomplete honestly.

## Approved priority revision
P0 is the mandatory gate; dates are planning targets only. M1 includes global identities and organization/site/facility memberships, restricted SQL runtime and cross-tenant tests. M2 includes persistent HTTP idempotency and atomic task/audit/outbox response commits. M3 includes exclusive leased notification ownership shared by n8n/direct dispatch, uncertain-send recovery and restart-safe inbound processing. M4 includes independent version-bound supervisor safety clearance and revision invalidation before start/resume.

After the entire P0 gate is genuinely GREEN, implement the prioritized P1 subset: (1) group voice task assignment, (2) enhanced worker availability/scheduling, (3) voice wage disputes, (4) expanded n8n automation, (5) Keploy regression, (6) quantitative multilingual voice evaluation. Basic availability/qualification checks, essential n8n integration and multilingual smoke tests remain in P0. Remaining P1 sponsor integrations follow; Cyberwave virtual training is preferred optional P2. Do not compress reliability work to fit an arbitrary date.

The authoritative specification is this repository's docs/ pack. There is one 04-user-flows.md; the separately supplied duplicate is not imported or treated as authoritative. Existing source attachments outside the repository are preserved.
