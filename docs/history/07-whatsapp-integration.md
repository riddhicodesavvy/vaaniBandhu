# WhatsApp and n8n integration
## Setup status
User reports P0 configuration complete. Prior report verified MCP discovery and local n8n health; later Codex reported signed webhook tests and temporary Cloudflare callback. Re-run actual API/token/media and inbound tests; do not equate MCP discovery with runtime credentials. Preserve existing .env and generated tokens. Rotate previously exposed secrets before public release. No credential values in docs.

## Webhook protocol
GET /api/webhooks/whatsapp: require hub.mode=subscribe and exact WHATSAPP_VERIFY_TOKEN; return hub.challenge only on match; otherwise 403. POST: obtain raw body, verify X-Hub-Signature-256 HMAC-SHA256 using WHATSAPP_APP_SECRET constant-time; reject invalid signature before parsing. Validate expected phone/business IDs; parse each event, deduplicate by provider message ID or status event composite key; durable inbox insert, then 200. Worker processes inbox asynchronously with bounded retries/dead-letter. Subscribe messages field and account to app; verify test and real incoming separately. Meta dashboard warning says unpublished apps only get dashboard test webhooks; check publishing/eligibility requirements and obtain authorization before publishing. Test number and allowlisted recipients only.

## Inbound/outbound media
Incoming audio media ID → authenticated Meta lookup/download → validate MIME, container, bytes/duration → STT. Never fetch arbitrary user-provided URLs. TTS via Sarvam for en-IN/hi-IN/bn-IN/ta-IN; generate compatible audio (prefer Ogg/Opus mono for voice notes; verify Meta current format), use FFmpeg if required; no reliance on browser TTS for attachments. Upload media, send by ID, store provider response. Confirm actual delivery separately. User can request text. For interactive choices, include spoken equivalent. Minimal hospital alerts only; no clinical details in chat.

## Messaging policy
Obtain opt-in, support opt-out. User-initiated messaging window: free-form replies only when allowed; outside window use approved utility template where permitted, otherwise queue PWA alert and show WhatsApp unavailable. No unapproved bulk outreach or real emergency dispatch. Free test environment limits recipients and production may cost money. Check current Meta policy on vertical business workflows and AI eligibility before production; no general-purpose assistant positioning. Live calling P2 only if eligible/free.

## n8n workflows
1. Inbound route: signed internal event reference → backend process endpoint → status; do not expose raw secrets or public n8n editor.
2. Task notification: outbox task.created/revised/cancelled → backend delivery adapter → status update.
3. Incident notification: simulated handover → minimal alert → coordinator fallback on timeout.
4. P1 reminders/disputes: scheduled authorized event scans → deduped dispatch.
Use authenticated callbacks, unique event keys, retry limits, dead-letter review. Backend direct dispatcher fallback if n8n unavailable. No parallel duplicate send routes. Local n8n at localhost:5678; ensure owner setup. A hosted backend cannot use local localhost; document tunnel/network or keep demo local. Quick tunnel URL can change, re-register callback when needed. Do not publish n8n editor.

## Acceptance
Send test template to approved recipient only after authorization; recipient replies with text and audio; verify real event, STT, response audio, task persisted, PWA update, status events and repeated webhook dedupe. Test no-window, missing audio, invalid HMAC, unlinked sender and n8n failure. If actual inbound unavailable, demonstrate labelled dashboard test event and report limitation, not simulated success as live.

## Revised identity and dispatch contract
Use global Firebase email/password identity for P0 and a separately verified active WhatsApp account link. Membership and site/facility access are resolved by the backend on every action. Provider sender IDs cannot grant a role.

An inbox receipt alone does not authorize a business mutation. The processor uses persistent idempotency_records and consumes the exact pending action. All channel adapters use the same deterministic service transaction. WhatsApp start/resume commands require the same version-bound supervisor safety clearance as PWA actions; teach-back cannot grant clearance and relevant revisions require reapproval.

Both n8n and direct fallback use the backend's atomic outbox claim API with lease owner, lease expiration and fencing token. Never let n8n send independently of the shared dispatch contract. Record sending before provider I/O. If a worker crashes after acceptance but before recording the provider response, expired sending becomes uncertain; reconcile by provider status when correlation is available, otherwise require review. Do not blindly resend and do not claim exactly-once external delivery.

Live outbound test messages require explicit approval for the concrete recipient/content. Keep outbound disabled by default, retain PWA fallback and label blocked delivery honestly. Real inbound text receipt has already been demonstrated in the existing infrastructure; voice-to-action parity remains an application acceptance gate.
