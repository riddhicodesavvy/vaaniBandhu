# Dependency-ordered implementation plan

1. Apply and cross-check canonical documentation and ADRs. Preserve environment and infrastructure. Revalidate available providers and inspect existing database schemas/data read-only.
2. Add private application schema, global identities, tenant/site/facility membership, immutable revisions, clearance, idempotency, audit, inbound processing and outbox. Create restricted runtime access, additive migration/seed tooling and real database isolation/concurrency tests.
3. Seed fictional Firebase email/password users and corresponding scoped records with generated local-only credentials. Implement token verification, principal resolution, authorization, enrollment/linking and recent-auth rules. Verify a real seeded-user ID token.
4. Implement deterministic directory, task lifecycle, clarifications, wage reads, safety assessment/clearance, simulated incident/handovers and notification states. Verify same-name ambiguity, state/version conflicts and atomic idempotent mutations.
5. Implement API contracts and accessible React/Vite/Tailwind PWA for all three roles, manual controls, language selection, authorized polling and installable shell. Verify responsive role workflows against the real API/database.
6. Add Groq STT/structured tool orchestration and Sarvam TTS with bounded media, schema validation, clarification, version-bound confirmation and verified replies. Test live provider smoke cases and labelled multilingual fixtures without claiming benchmark results.
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
8. Run unit, real-database integration, cross-tenant/RLS, worker crash/retry, three-role E2E, build and secret scans. Record every P0 requirement and actual evidence in IMPLEMENTATION_STATUS.md and P0_ACCEPTANCE_REPORT.md. Resolve failures before dependent work.
9. Continue prioritized P1 only if all P0 gates are genuinely GREEN. Otherwise complete all independent feasible P0 work and identify the exact missing external authorization or credential; never substitute a mock for an unverified live requirement.

No commit, push, deployment, billing change, public app publication or outbound external test message is authorized by this plan alone. Preserve the user's explicit approval boundaries. Current application implementation begins only after step 1 completes.
