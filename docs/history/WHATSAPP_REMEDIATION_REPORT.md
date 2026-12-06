# WhatsApp integration readiness report

## Latest final audit — 4 December 2026

See [WHATSAPP_FINAL_READINESS_REPORT.md](WHATSAPP_FINAL_READINESS_REPORT.md) for the fresh account/phone health, real participant-window expiry and exact remaining actions. Both links and windows pass; aggregate health remains BLOCKED by 141006, while 141010 is LIMITED and 131031 is not currently reported. Genuine inbound delivery is established despite development mode. Verification/publication must not be assumed strictly necessary for these two in-window replies solely from the generic checklist. No live test is authorized or performed.

## Both permanent WhatsApp links verified — 4 December 2026, 06:11 IST

After the user's real incoming LINK messages, stored active links confirm Ananya (`ananya@demo.com`, English) → phone ending 8621 and Kavya (`kavya@demo.com`, Tamil) → phone ending 5758 in the correct permanent Sunrise organization/site. The obsolete binding remains revoked. Preservation checks for Meera, memberships, profiles, historical messages/audits and configuration all pass. No further manual account linking is required; earlier pending-link instructions below are historical. Outbound and AI are still disabled, and Meta eligibility/live-voice delivery remain separate unresolved checks. See `WHATSAPP_ACCOUNT_LINKING_REPORT.md`.

## Account-link maintenance update — 4 December 2026

The obsolete contractor phone binding has now been revoked through the authenticated Riverbend contractor scope, with an audit event and preserved Meera/isolation records. The old identity deliberately has both contractor and isolation-worker memberships; its default workspace caused the reported Meera display. Ananya and Kavya were authenticated and confirmed in the permanent Sunrise workspace with English/Tamil preferences. Fresh separate commands await their manual phone-ownership messages. See [WHATSAPP_ACCOUNT_LINKING_REPORT.md](WHATSAPP_ACCOUNT_LINKING_REPORT.md) and the ignored `.secrets/whatsapp-link-maintenance/LINK_COMMANDS.md`. Earlier handover instructions to self-unlink the old account are complete and must not be repeated. No Meta eligibility or live-message success is implied.

Updated 4 December 2026 (Asia/Kolkata). This is the current handover; it supersedes the older remediation callback proposal. The original audit remains in WHATSAPP_MCP_VERIFICATION_REPORT.md.

## Result

Local assignment notifications and both translated voice-relay directions are implemented and pass focused mocked checks. The verified callback and owned tunnel were preserved. **Live WhatsApp testing remains BLOCKED by current Meta health and incomplete participant linking.**

No live messages, media uploads, paid AI calls, payment setup, app publication, deployment, new business account, database identity reassignment or P2 work occurred.

## Current Meta restrictions

Fresh read-only Graph checks used the existing valid SYSTEM_USER token. MCP checks used the already selected VaaniBandhu business, Business ID `1637937733930040`.

| Check | Status | Actual finding / remaining action |
| --- | --- | --- |
| MCP connection | PASS | Business, onboarding, verification and direct test-number lookup succeeded |
| Business profile | PASS | Legal name/address/website now complete |
| Business verification | FAIL | Still not verified; current health includes **141010**, BUSINESS is LIMITED. Owner must review non-payment verification in Security Center |
| WABA sending eligibility | BLOCKED | `health_status.can_send_message=BLOCKED`; WABA error **141006** remains. Meta labels it a payment-method restriction affecting business-initiated conversations. Payment remediation is explicitly excluded; it is reported, not bypassed |
| Previous 131000 | PASS | Not reported in the current health response; this is not a successful-send test |
| Previous 131031 | NOT TESTED | Not reported in current health; absence does not prove the historical lock has cleared or that sending works |
| App entity health | PASS | APP entity AVAILABLE; this does not override WABA BLOCKED |
| Account review | PASS | APPROVED; distinct from sending eligibility |
| System-user token | PASS | Valid, required messaging/management scopes present, same preserved token. Verified expiry 27 January 2027, 13:45:43 IST |
| Test number | PASS | +1 555-173-7439; verified, CONNECTED, CLOUD_API; MCP reports registered and linked |
| App publication | BLOCKED | vaaniBandhu is still in development mode. This can prevent real inbound events; no publication was attempted |
| Meta recipient allowlist | NOT TESTED | Owner must confirm both supplied phones are verified recipients in the existing test account |
| App callback | PASS | Current active Meta callback matches the owned tunnel; same ten fields preserved |
| WABA subscriptions | PASS | Existing vaaniBandhu app and WA DevX Webhook Events 1P App remain subscribed |
| Actual multilingual delivery | NOT TESTED | No send attempted; no delivery/playback evidence |

The MCP's registration checklist says the test phone is registered, but the specific fresh Graph health remains BLOCKED. Registration is not proof of messaging eligibility. This public test number requires its own Meta recipient allowlist; the MCP send tool does not send from it. A later approved test would use the application's existing Graph adapter.

Evidence: `artifacts/whatsapp-remediation/current-meta-readiness.json`, `current-mcp-readiness.json`, and `artifacts/whatsapp/meta-callback-status.json`. No eligibility probe using messages was made.

## Existing webhook preserved

Current callback:

`https://rio-annie-mileage-asbestos.trycloudflare.com/api/webhooks/whatsapp`

No tunnel recreation, receiver replacement, token rotation or remote callback modification occurred during this recheck. Runtime metadata fingerprints were unchanged during the Graph audit. Ten subscribed fields remain: account_alerts, account_review_update, account_update, calls, message_template_quality_update, message_template_status_update, messages, phone_number_name_update, phone_number_quality_update, security.

Fresh local/public checks passed **12/12**: service health, exact GET challenge 200, incorrect-token 403, valid-HMAC empty POST 200, tampered-HMAC POST 401 and unsigned POST 401. Envelopes contained zero events; no business action or AI processing was triggered. DNS and public HTTPS worked.

Evidence: `artifacts/whatsapp-remediation/webhook-verification.json`. Keep the existing receiver and tunnel running. The earlier expired challenge hostname and its old MCP preview must not be reused.

## FFmpeg and private audio

FFmpeg and FFprobe **9.1 essentials** are already installed under `artifacts/tools/ffmpeg/`. Both configured absolute paths were rechecked and both executables run. No reinstall or global PATH modification was needed; the previous ENOENT is resolved.

The isolated Gyan release archive was previously verified against the vendor SHA-256:
`B9BBBB3ACECE000CBEEC994F856649354E52C773807841E78908374B24D658FD`.

A fresh one-second synthetic 440 Hz tone converted and fully decoded as mono Ogg/Opus, 48 kHz, 10,342 bytes. No speech or external provider was involved. Evidence: `artifacts/tools/ffmpeg/installation.json`, `artifacts/whatsapp-remediation/opus-verification.json` and `current-local-verification.json`.

Existing audio byte limits, task-revision bindings, private storage and expiry remain enforced. Indic Parler remains deferred and was not downloaded.

## Local participants and linking

| Participant | Permanent account | Language | Local allowlist | Current secure link |
| --- | --- | --- | --- | --- |
| Ananya, phone ending 8621 | ananya@demo.com | English (en), verified in DB | PASS | BLOCKED: number still bound to obsolete demo identity |
| Kavya, phone ending 5758 | kavya@demo.com | Tamil (ta), verified in DB | PASS | BLOCKED: no active link |

Both permanent identity IDs match their saved Firebase identities and have active permanent-demo workspace memberships. No demo accounts, passwords, memberships or preferred languages were changed. Evidence: `artifacts/whatsapp-remediation/current-demo-readiness.json`.

Exact linking instructions are in [the demo runbook](docs/WHATSAPP_VOICE_DEMO_RUNBOOK.md#exact-secure-linking-procedure). In brief:

1. Sign into the old `contractor@demo.vaanibandhu.invalid` account using its existing private credentials from `.secrets/demo-accounts.json` (key contractor). Account → WhatsApp → Unlink. This invokes authenticated self-unlink with an audit record and preserved history. The agent did not revoke it.
2. Sign out and sign into permanent `ananya@demo.com`. Verify the permanent workspace/English preference. Account → WhatsApp → Link. From phone ending 8621, manually send only that account's current LINK command to **+1 555-173-7439**.
3. Use a separate session as `kavya@demo.com`, verify permanent workspace/Tamil, generate a separate LINK command, and send it only from phone ending 5758 to the same business number.
4. Refresh each account's Link status. No bot reply is expected while outbound is disabled. If events fail to arrive, inspect actual inbound evidence, app mode and Meta recipient verification; do not overwrite the DB identity mapping.
5. Commands expire within ten minutes. Regenerate in the PWA after fresh sign-in if expired. Never reuse commands across accounts or send passwords via WhatsApp.

Fresh separate challenges were prepared through actual normal Firebase sign-ins and the local API. They are stored only in ignored `.secrets/whatsapp-remediation/LINKING_GUIDE.md` and `linking.json`, with exact expiry timestamps. These are preparation artifacts, not proof that the phones are linked. The users must initiate linking themselves. No fabricated recent-auth claims or administrator impersonation tokens were used.

## Implemented voice integration and final corrections

After an authorized assignment confirmation, the existing transaction commits the task once and creates a durable notification for each confirmed recipient, including exact task, assignment, actor and revision IDs. Individual and group notifications read each recipient's current authorized preferred language.

Worker-to-contractor messages require explicit forwarding intent, clarify the task and bind the recipient to its creator. Contractor replies resolve one exact worker/task; ambiguous names and multiple tasks require clarification. Both paths require confirmation and preserve original messages, source language and sender identity. Translation supports Tamil → English and English → Tamil, retains protected names/numbers and records machine-unreviewed provenance. Prepared translations and accurate dispatch/delivery state appear alongside original messages in the existing PWA conversation.

On this pass, the conversation handler was corrected so general focus heuristics cannot overwrite a relay's explicitly selected task or restart a completed location-only clarification. Two mocked voice-turn checks cover both cases without any network/provider requests.

Translation/synthesis preparation is cached in the fenced outbox, with revision/source checks before and after preparation and after media upload. Authorized Sarvam output is converted to bounded private Ogg/Opus and sent as native audio only after permission checks. Complete translated text is the authorized fallback if synthesis fails; translation failure or oversized text blocks rather than silently substituting/truncating content.

Safety controls retained: active Firebase identity/membership, exact task participant and linked scope, consent, local allowlist, recipient-specific 24-hour window, stale revision checks, private audio expiry, durable idempotency, bounded retries, account restriction circuit, webhook deduplication and shared leased dispatch. Closed-window jobs remain blocked/pending until eligible for deliberate retry; notification failure does not repeat the business mutation. Uncertain send outcomes are not automatically retried. Provider acceptance is separate from real delivered/read callbacks.

Older pending demonstration jobs were found and preserved. An optional **`WHATSAPP_APPROVED_OUTBOX_IDS`** filter now scopes both backend and n8n WhatsApp claims to exact reviewed UUIDs. It is currently present and **empty**, blocking all claims. Invalid lists fail closed. General automatic dispatch remains available only by deliberately omitting the variable for a future authorized operating mode.

Current gates:
- `WHATSAPP_OUTBOUND_ENABLED=false`
- `WHATSAPP_AI_ENABLED=false`
- `WHATSAPP_APPROVED_OUTBOX_IDS=` (empty)
- Existing restriction circuit remains open; no reset was attempted while current health is BLOCKED.

## Verification

| Check | Result |
| --- | --- |
| Focused mocked voice, dispatch and relay-turn suite | **26/26 passed**, three files; `current-mocked-results.json` |
| TypeScript / web typecheck / Vite build | PASS; existing non-blocking ProcurementScreen import warning remains |
| Public/local webhook and signature checks | **12/12 passed**, zero events |
| FFmpeg/FFprobe executable and Opus decode | PASS |
| Preserved credential fingerprints | PASS |
| Accepted Keploy fixtures | All 29 byte-for-byte unchanged; no replay/broad regression run |
| Existing PWA/API | Running locally; API/worker reloaded with safe gates |
| Real STT/TTS/WhatsApp media upload/delivery | NOT TESTED |

The initial local restart exceeded its startup wait, then the API became healthy; the starter was rerun to finish starting the worker. The webhook service and tunnel were untouched.

API credits consumed by this work: **Groq 0; Sarvam 0; Crustdata 0; Olostep 0**. Messages sent: **0**. Read-only Meta/MCP checks, normal authentication, local challenge preparation and synthetic empty-envelope/audio checks occurred.

## Exactly what remains manual

1. Review the existing app's [Go Live page](https://developers.facebook.com/apps/1682135350371876/go_live/) and applicable [business verification](https://business.facebook.com/latest/settings/security_center/?business_id=1637937733930040&nav_ref=whatsapp_business_tools_mcp). Do not assume publication or verification is complete. No publication is performed here.
2. Confirm both phones as verified recipients on the existing [API Testing page](https://developers.facebook.com/apps/1682135350371876/whatsapp-business/api-testing-v2/?business_id=1637937733930040).
3. Perform the authenticated old-account self-unlink and separate Ananya/Kavya linking steps above. Preserve the existing callback/tunnel.
4. Report completion for a fresh read-only Meta health and actual link recheck. **141006 remains unresolved under the no-payment constraint.** If Meta cannot make this test account eligible within that constraint, live testing stays blocked; no payment setup or workaround will be attempted.
5. Only after eligibility and linking are evidenced, separately approve the exact participants, messages/outbox UUIDs and a small paid-provider budget. Leave current gates and the restriction circuit unchanged until then.

The complete proposed English → Tamil assignment, Tamil → English question and English → Tamil reply sequence, exact utterances, confirmations, PWA evidence and stop conditions are in [WHATSAPP_VOICE_DEMO_RUNBOOK.md](docs/WHATSAPP_VOICE_DEMO_RUNBOOK.md). It has not been executed. Assistant replies require their own explicit job/message budget; do not drain old queued notifications.

## Files changed in this pass

- `server/voice.ts`: preserve deterministic relay selection through general routing.
- `server/outbox.ts`, `server/whatsapp-delivery.ts`: optional exact-job claim filtering.
- `.env.example`, ignored `.env`: documented/configured empty bounded job list; existing credentials unchanged.
- `tests/whatsapp-relay-turn.vitest.ts`, `tests/whatsapp-delivery.vitest.ts`: focused mocked routing and dispatch-filter checks.
- `scripts/recheck-whatsapp-readiness.mjs`, `scripts/inspect-whatsapp-demo.mjs`: repeatable read-only checks.
- `scripts/prepare-whatsapp-linking.mjs`: remove obsolete callback-update instruction from private linking guide.
- This report and `docs/WHATSAPP_VOICE_DEMO_RUNBOOK.md`; ignored evidence/private linking artifacts.

Previously implemented integration lives in `server/whatsapp-content.ts`, `server/whatsapp-jobs.ts`, `server/whatsapp-circuit.ts`, `server/task-message-intent.ts` and existing domain/P1/PWA adapters. No schema/RLS migration, permanent demo identity, inventory/wage/hospital behavior, Firebase project setting or approved UI design was changed by this pass. P2 was not started.

**Stop before live testing.** Local preparation is complete; current Meta eligibility and secure linking are not.
