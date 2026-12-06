# P1 internal procurement workflow

Contractors can open supplier research from a secondary screen or request it through the voice conversation. Material, quantity, unit and location are clarified before voice research. Discovery uses Crustdata, complementary Olostep search, deduplication and bounded website research. Cards show source evidence, missing values and uncertainty. Workers cannot access contractor procurement.

Choosing a supplier creates an internal Draft from a persisted, scoped comparison. Review moves it to Under review. Approval, rejection and cancellation use the authenticated pending-action architecture: exact payload hash/version, reviewed action binding, explicit confirmation, role/site authorization, stable idempotency and transactional history/audit/outbox. Approval checks evidence freshness and current record version. Server-derived summaries replace caller/model summaries.

States are Draft → Under review → Approved or Rejected, with cancellation where permitted. Approval means an internal decision. No supplier contact, external purchase order, payment or stock reservation is implemented. Responses explicitly report that no external order was placed.

Group assignment, availability periods, attendance and wage questions extend the same confirmation architecture. Group work creates one task and scoped assignments atomically. Unavailability blocks conflicting assignment. Attendance remains self-reported until separately verified by a contractor. Wage questions and contractor replies do not change recorded wage amounts. Calendar DATE values remain calendar strings.

Six credential-free n8n definitions under `infra/n8n/p1-*.json` cover procurement, materials, assignments, wages, hospital timeouts and internal dispatch. They use authenticated backend endpoints and leased outbox claims. Their execution/import status must be read in the sponsor status report; source definitions alone do not prove a running workflow. Telegram outbound remains disabled, and P1 events are internal-only.
