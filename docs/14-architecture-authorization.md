# VaaniBandhu — Architecture Corrections and Implementation Authorization

Your architecture review is approved. Implement all four proposed design corrections in the documentation before writing application code.

## Correction 1 — Global identity and tenant isolation

- Make users global identities with globally unique Firebase UIDs.
- Use organization memberships and site memberships to determine access.
- Maintain organization/site-scoped worker, contractor and hospital profiles.
- Enforce tenant isolation at the API, service and database levels.
- Never trust organization IDs supplied by the client without membership verification.
- Add cross-tenant authorization tests.

## Correction 2 — Persistent HTTP idempotency

Create an idempotency_records table containing:

- Unique record ID
- Organization ID
- Actor ID
- Operation identifier
- Idempotency key
- Canonical request payload hash
- Processing status
- HTTP response status
- Stored response body
- Creation and expiration timestamps

Enforce uniqueness across organization, actor, operation and idempotency key.

Requirements:

- Identical completed requests replay the stored response.
- Reusing a key with a different payload returns HTTP 409.
- Concurrent requests must not execute the same business operation twice.
- Business mutations and their successful idempotency results must be committed atomically.
- Failed or interrupted operations must have explicitly defined recovery semantics.
- Add concurrency and retry tests.

## Correction 3 — Exclusive notification outbox ownership

Extend notification outbox records with:

- Lease owner
- Lease expiration
- Attempt count
- Next retry timestamp
- Provider message ID
- Last error
- Dispatch status
- Unique dispatch identifier

Both n8n and backend fallback must use the same authorized atomic claiming mechanism.

Requirements:

- Only one dispatcher can claim an eligible notification at a time.
- Recover expired leases safely.
- Use exponential backoff for confirmed transient failures.
- Distinguish confirmed failure from uncertain provider acceptance.
- Do not blindly resend notifications when provider acceptance is uncertain.
- Reconcile using provider status information where available, otherwise route uncertain deliveries for review.
- Do not claim exactly-once external delivery unless the provider guarantees it.

Test a crash after provider acceptance but before local success recording.

## Correction 4 — Version-bound safety clearance

Create explicit safety clearance records linked to:

- Task assignment ID
- Task revision ID
- Approved safety checklist version
- Authorized supervisor ID
- Clearance status
- Approval timestamp
- Revocation timestamp and reason

Requirements:

- Teach-back comprehension and physical safety clearance remain independent.
- Tasks requiring clearance cannot start without valid supervisor approval.
- Relevant task or checklist revisions invalidate previous clearance.
- Reapproval must be obtained before resuming affected work.
- Preserve historical clearance records for auditing.
- Add stale-clearance, unauthorized-approval and revision-invalidation tests.

## Correction 5 — Documentation consistency

- Keep only one authoritative 04-user-flows.md.
- Update the PRD, TRD, database schema, user flows, security requirements, testing plan, Telegram integration document and implementation roadmap.
- Ensure all documents agree on the revised contracts.
- Record the architectural changes in docs/ARCHITECTURE_DECISIONS.md.

## Correction 6 — Authentication

Use Firebase email/password authentication for P0 demonstration accounts.

- Defer mobile-number/PIN authentication.
- Retain secure Telegram phone-number account linking.
- Seed separate contractor, worker and simulated hospital accounts.
- Enforce roles and permissions server-side.
- Never hardcode passwords in committed source code.

## Correction 7 — Development priorities

P0 is the mandatory delivery gate.

After P0 passes all acceptance criteria, prioritize this P1 subset:

1. Group voice task assignment.
2. Worker availability and scheduling conflict detection.
3. Voice-based wage disputes.
4. n8n workflow automation.
5. Keploy regression testing.
6. Quantitative multilingual voice evaluation.

Then implement the remaining P1 sponsor integrations, including Crustdata, Olostep and Bitsbee Ops.

P2 remains optional, with Cyberwave virtual training as the preferred stretch feature.

Do not sacrifice core reliability to increase feature count.

## Implementation authorization

Once the documentation corrections are complete:

1. Review all updated documents for contradictions.
2. Inspect the existing infrastructure and environment configuration.
3. Produce a dependency-ordered implementation plan.
4. Proceed directly with Phase 0 implementation without requesting another approval.
5. Implement, test, debug and verify each module.
6. Fix failures before progressing to dependent modules.
7. Complete the full P0 end-to-end workflow.
8. Generate a comprehensive P0 verification and acceptance report.
9. Continue to the prioritized P1 scope only after P0 is genuinely GREEN.

Preserve existing infrastructure, credentials, MCP connections and working webhook configuration.

Do not reuse BhaashaBandhu source code, enable paid services, expose secrets or fabricate test results.

Only interrupt me for unavoidable manual authorization, missing credentials, destructive operations or external service approvals.

All hospital coordination must remain explicitly simulated.

Proceed with documentation corrections and implementation.