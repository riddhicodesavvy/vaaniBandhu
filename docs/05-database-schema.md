# Database design
PostgreSQL; UUID primary keys, timestamptz UTC; site timezone Asia/Kolkata for demo. Monetary amounts integer paise; durations integer minutes. Users are global identities and are exempt from tenant ownership. All tenant-owned records include organization_id and where appropriate site_id. Foreign keys must enforce tenant consistency (composite keys or equivalent checked transactions). created_at, updated_at, version where mutable. No credentials in tables except approved hashed authentication material. Define actual SQL migrations and RLS tests during implementation.

| Table | Key fields / constraints |
|---|---|
| organizations | id, name |
| sites | organization_id, name, timezone, address, coordinator_id |
| users | firebase_uid UNIQUE, normalized_phone, locale, status |
| organization_memberships | organization_id, user_id, role, status, approved_at; UNIQUE(organization_id,user_id,role) |
| site_memberships | organization_id, site_id, user_id, role, status, approved_at; verified organization membership; unique scoped membership |
| facility_memberships | organization_id, facility_id, user_id, role, status; verified organization membership |
| contractor_profiles | organization_id, site_id, user_id, display_name; scoped identity |
| enrollment_codes | hashed code, scope, assigned role, expiry, redeemed_at |
| telegram_links | user_id, provider_sender_id UNIQUE active, consent_at, verified_at, revoked_at |
| worker_profiles | user_id, worker_code UNIQUE per org, display_name, trade, qualifications, availability |
| hospital_profiles | organization_id, facility_id, user_id, display_name; scoped staff profile |
| facilities | organization_id, facility_code, simulated=true, capabilities, configured availability |
| tasks | organization_id, site_id, creator_id, title, instructions, location, scheduled_start/end, priority, safety_template_id, safety_template_version_id, clearance_required, current_revision_id, version |
| task_assignments | task_id, worker_id, state, acknowledged_version; UNIQUE(task_id,worker_id) |
| task_versions | task_id, version, immutable snapshot, actor_id; UNIQUE(task_id,version) |
| task_events | assignment_id, event_type, actor, observed_at, payload |
| task_translations | task_id, version, locale, translated fields, validation status; unique task/version/locale |
| safety_templates | organization_id, site_id, name |
| safety_checklist_versions | organization_id, template_id, version, approved_by, approved_at, required_concepts, text; immutable approved version |
| safety_assessments | organization_id, assignment_id, task_revision_id, checklist_version_id, concepts_found, result, review_status |
| safety_clearances | organization_id, assignment_id, task_revision_id, checklist_version_id, supervisor_id, status, approved_at, revoked_at, revocation_reason; historical records retained |
| attendance | worker_id, shift_date, minutes_regular/overtime, source, version |
| wages | worker_id, period, rate_paise, overtime_rule_version, earned/paid_recorded_paise, version |
| wage_disputes | wage_id, claimed_values, reason, state, resolution, reviewer |
| messages | sender, recipient, task/incident reference, original text, translated text, locale |
| clarification_requests | task/incident reference, requester, assignee, question, response, state |
| incidents | site_id, reporter_id, kind, observed_at, reported_facts, status, simulated=true |
| affected_persons | incident_id, worker_id nullable, provisional_label, observation provenance |
| incident_reports | incident_id, reporter_id, original/translated statement, source timestamp |
| hospital_handovers | incident_id, facility_id, summary, receipt/acceptance/transport/arrival states, version |
| handover_events | handover_id, event, actor_id, source, recorded_at |
| conversation_sessions | user_id, channel, locale, context, expiry |
| pending_actions | user_id, action_type, validated payload, version, payload_hash, expires_at, consumed_at |
| inbound_events | provider, provider_event_key UNIQUE, payload_ref, state, attempts, lease_until |
| idempotency_records | id, organization_id, actor_id, operation, idempotency_key, payload_hash, processing_status, http_response_status, response_body, created_at, expires_at; UNIQUE(organization_id,actor_id,operation,idempotency_key) |
| outbox | organization_id, event_key UNIQUE, dispatch_id UNIQUE, event_type, payload, dispatch_status, lease_owner, lease_token, lease_expires_at, attempt_count, next_retry_at, provider_message_id, last_error |
| notifications | user_id, channel, record_ref, provider_message_id, delivery/read/ack timestamps |
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
| materials (P1) | site_id, item, unit, quantity, version |
| procurement_requests (P1) | site_id, item/quantity, evidence, candidates, approval_state |
| competency_records (P2) | worker_id, simulation task, deterministic score, evidence |

## Access policy
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

## State and consistency
Task states: assigned, acknowledged, in_progress, paused, blocked, submitted, completed, cancelled. Rework transitions submitted→in_progress. Hospital states are orthogonal: delivery, acknowledgement, acceptance, transport, arrival, resolution. No automatic implication between them. Unique idempotency records, transactional outbox and optimistic version checks. No negative quantities/minutes; period and schedule boundaries validated; audit references request ID. Use test fixtures only; never seed real worker information.

## Binding recovery and clearance rules
Successful mutation and idempotency response commit together; rollback removes both. Completed same-payload retries replay the stored response; hash mismatch returns 409. Concurrent inserts serialize on the scoped unique constraint; bounded lock timeout produces a retryable conflict. Authorization precedes response replay. No external side effects inside the transaction.

Atomic outbox claims use row locking and fencing tokens. Expired unsent claims may retry; expired sending becomes uncertain and requires reconciliation/review. Only confirmed transient rejection uses exponential backoff. Never promise exactly-once external delivery.

Safety clearance binds assignment, immutable task revision and approved immutable checklist version. Relevant revisions revoke prior clearance and pause affected active work atomically. Start/resume checks exact current bindings and current supervisor authority. Teach-back never creates clearance.
