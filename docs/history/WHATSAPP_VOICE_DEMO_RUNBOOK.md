# Bounded English → Tamil → English WhatsApp demonstration

**Linking completed, 4 December 2026, 06:11 IST:** Actual stored links now verify Ananya → phone ending 8621 and Kavya → 5758 in the permanent Sunrise workspace, with English/Tamil preferences. The obsolete link is revoked and preservation checks pass. Do not repeat the old unlink or LINK commands. Outbound sending eligibility and live voice testing remain separately blocked/unapproved; all disabled gates remain unchanged.

**Account-link maintenance update, 4 December 2026:** The agent completed the explicitly authorized old contractor unlink using the correct Riverbend scope. Do not repeat that unlink. The same legacy Firebase identity has an isolation-worker membership, explaining the Meera display. Current fresh ownership commands are in ignored `.secrets/whatsapp-link-maintenance/LINK_COMMANDS.md`; send Ananya's command only from phone ending 8621 and Kavya's only from 5758. Link verification still requires real incoming ownership messages. See `WHATSAPP_ACCOUNT_LINKING_REPORT.md`. Earlier command files may contain expired codes.

Prepared 4 December 2026. **Preparation only; do not execute live steps yet.** Current Meta health is BLOCKED. No live voice acceptance has been established.

## Current fixed configuration

- PWA: [http://localhost:5173](http://localhost:5173).
- Keep the verified callback and its existing tunnel unchanged: `https://rio-annie-mileage-asbestos.trycloudflare.com/api/webhooks/whatsapp`.
- Existing test business number: **+1 555-173-7439**; app `1682135350371876`.
- Ananya: `ananya@demo.com`, English, supplied phone ending **8621**.
- Kavya: `kavya@demo.com`, Tamil, supplied phone ending **5758**.
- Existing passwords: private `.secrets/manual-demo-accounts.json`. Never send them in WhatsApp.
- `WHATSAPP_OUTBOUND_ENABLED=false`, `WHATSAPP_AI_ENABLED=false`, and `WHATSAPP_APPROVED_OUTBOX_IDS=` (empty). Keep all three unchanged until a separate bounded live-test authorization.

## Manual prerequisites

1. Review current sending eligibility in `WHATSAPP_REMEDIATION_REPORT.md`. The current blockers are 141010 and 141006. Complete applicable non-payment business verification through [Meta Security Center](https://business.facebook.com/latest/settings/security_center/?business_id=1637937733930040&nav_ref=whatsapp_business_tools_mcp). No payment setup or new account is part of this demonstration. If the account remains blocked under those constraints, stop and retain this as an offline/mocked demonstration.
2. App vaaniBandhu remains in development mode. Review the existing app's [Go Live page](https://developers.facebook.com/apps/1682135350371876/go_live/) for Meta's actual outstanding requirements. Publication may affect real inbound webhooks; no publication/deployment is performed here. Do not assume a saved callback proves real participant events will arrive.
3. Confirm both phones are verified recipients on the existing test account's [API Testing page](https://developers.facebook.com/apps/1682135350371876/whatsapp-business/api-testing-v2/?business_id=1637937733930040). Local allowlisting is already correct. Do not add a different business account or production phone as a workaround. The MCP send tool itself does not send from this public test number; any separately authorized test would use the application's existing Graph adapter.
4. Complete secure account linking below. This requires owner-initiated inbound LINK commands; it does not authorize bot sends, transcription or voice processing.
5. Request a fresh read-only health check. Leave the local restriction circuit open unless fresh account health is AVAILABLE and the operator deliberately reviews a reset.
6. Obtain separate authorization for a small, explicit Groq/Sarvam budget, exact messages/jobs and participants. Do not turn on the background queue globally. Older queued demonstration notifications remain intact.

## Exact secure linking procedure

Open `.secrets/whatsapp-remediation/LINKING_GUIDE.md` locally. It contains fresh private one-time commands and identifies the old credentials file. Commands expire in ten minutes; regenerate from Account → WhatsApp → Link after fresh sign-in if expired.

1. Sign into the local PWA as the obsolete account **`contractor@demo.vaanibandhu.invalid`**. Use its existing password from `.secrets/demo-accounts.json`, account key `contractor`. Select its linked workspace if offered. Open **Account → WhatsApp → Unlink**. Confirm that link status is unlinked. This revokes only the authenticated owner's binding and records an audit event; it preserves history. No direct database identity reassignment is permitted.
2. Sign out. Sign in as **`ananya@demo.com`**. Confirm the permanent demonstration workspace and English preference. Open **Account → WhatsApp → Link**. Copy the exact current command. From phone ending **8621**, manually send that command to **+1 555-173-7439**. Refresh **Link status** in the PWA and check the correct permanent account/workspace.
3. Sign out or use a separate browser profile. Sign in as **`kavya@demo.com`**. Confirm the permanent demonstration workspace and Tamil preference. Open **Account → WhatsApp → Link**. From phone ending **5758**, send only Kavya's separate command to the same test business number. Refresh link status and check the correct account/workspace.
4. A bot reply is not expected while outbound is disabled. If no link appears, check actual incoming webhook evidence, app mode and recipient approval. Never resend an expired/consumed code, reuse another account's code, or overwrite the database binding.

The agent has prepared challenges but has **not** unlinked either identity or sent these commands. If the old account cannot authenticate, use authorized account recovery; stop before altering its link.

## Proposed later live sequence

This section is a script for review, not permission to run it. All referenced dates/times must be selected in the future at test time; nothing is pre-committed here.

| Stage | Participant action | Required evidence |
| --- | --- | --- |
| Open windows | Each securely linked phone manually sends an agreed non-business test greeting after authorization | Two genuine inbound events, correct distinct links and each recipient's own current 24-hour window |
| Assignment | Ananya prepares **Fictional drawing review drill** for **Kavya**, location **Demo desk**, instructions **Review the paper drawing only. No physical site work.** Choose a short future time slot. Use the PWA assignment form or spoken preparation and review exact worker/task/location/times | No execution before confirmation; task ID, revision, assignment ID and exact recipient visible |
| Confirm | Ananya confirms exactly once | One committed task and one recipient-specific `task.assigned` voice job; repeated confirmation must not create a second task/job |
| Tamil assignment | Select only that new outbox UUID for the approved bounded dispatch | Complete Tamil translation with unchanged names/times/facts; private Opus asset; one accepted provider ID followed by real delivered/read status and participant playback |
| Tamil question | Kavya explicitly addresses Ananya: **அனன்யாவிடம் சொல்லுங்கள்: இந்த வரைபடத்தின் எந்தப் பக்கத்தை முதலில் பார்க்க வேண்டும்?** (Tell Ananya: Which page of this drawing should I review first?) | If several tasks exist, select this exact task/location; review and confirm the message. Original Tamil task message is retained, addressed only to this task's creator |
| English relay | Select only the new Kavya → Ananya voice-job UUID | Ananya receives the English question with Kavya's identity and task context; PWA retains original/translation/provenance; actual delivery callback |
| English reply | Ananya: **Reply to Kavya about Fictional drawing review drill: Please review page 1 first. This is a paper-only demonstration.** Review and confirm | Exact Kavya/task pairing; original English message retained; no reply inferred from unrelated assistant questions |
| Tamil reply | Select only the new Ananya → Kavya voice-job UUID | Kavya hears the complete Tamil reply; number 1, identity and task context preserved; original and translation visible in PWA; actual delivery callback |
| Stop | Disable any separately authorized temporary activation and clear the exact-job approval list | No additional queued job claimed; credentials/tunnel/callback remain unchanged |

Explicit confirmation utterances include **Yes** for Ananya and **ஆம்** for Kavya. Qualified or ambiguous confirmation must not execute. Read back any translation with the participants; machine-unreviewed output is not evidence of human language accuracy. The voice transcription result must be reviewed before confirming.

## Limits and stop conditions

- Primary delivered content is three selected recipient-specific voice jobs: assignment, worker question, contractor reply. Assistant previews/acknowledgements are separate outbox rows; include any desired ones explicitly in the later message budget and exact UUID list. Do not approve all pending rows or wildcard job IDs.
- The exact-job filter is shared by backend and n8n WhatsApp claims. Empty blocks claims; invalid UUIDs fail closed. Keep the filter present for a bounded test. Omitting it restores normal automatic dispatch only for a future separately authorized operating mode.
- Current safety gates remain active: Firebase/membership, exact task participant, consent, recipient allowlist, own messaging window, current revision, private audio expiry, leased outbox, deduplication, bounded retries and restriction circuit.
- No automatic template is used outside the window. A blocked job stays pending for deliberate review/genuine new inbound; unrelated business actions are never replayed by a notification retry.
- Stop on any account restriction, wrong identity/task, stale revision, translation mismatch, missing consent, closed window or uncertain send result. Do not retry uncertain submissions automatically.
- Provider acceptance is not delivery. Record actual message IDs, delivered/read callbacks and participant playback. No such evidence exists yet for this multilingual demonstration.
- Do not use the older legacy one-message test script/obsolete demo identity for this permanent-account voice sequence.
- Never configure payments, deploy, create another business account, bypass Meta restrictions or start P2 for this preparation.

## Offline acceptance already completed

The focused mocked suite covers individual/group assignment jobs, Tamil → English translation, English → Tamil preparation/fallback, source identity/provenance, exact recipient scope, ambiguous/task-follow-up routing, stale revision fences, mocked Opus upload/native voice send, disabled gates, window blocking, shared claims and exact-job filtering. Synthetic tone conversion and public empty-envelope HMAC checks also passed. Actual Groq STT/Sarvam synthesis/WhatsApp delivery remain untested.
