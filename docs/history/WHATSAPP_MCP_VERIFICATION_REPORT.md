# WhatsApp MCP configuration and readiness audit

3 December 2026, Asia/Kolkata. Configuration/source review and bounded read-only Meta checks only. **Overall result: BLOCKED for live WhatsApp testing.** No WhatsApp message, media upload, paid STT/TTS/research request, full application regression, deployment, billing setup, new business/phone registration or remote webhook change was performed. `WHATSAPP_OUTBOUND_ENABLED=false` is preserved. Indic Parler remains disabled and deferred.

PASS means the stated configuration/read or inspected implementation was confirmed, not that live delivery passed. FAIL means a confirmed configuration/implementation gap. BLOCKED means an external condition or disabled prerequisite prevents acceptance. NOT TESTED means the evidence was not obtained; it does not imply failure or success. Source-inspection rows are labelled explicitly.

## 1. MCP connection and discovered tools

| Configuration item | Status | Actual evidence | Correction / manual intervention |
| --- | --- | --- | --- |
| Official endpoint and transport | PASS | `https://mcp.facebook.com/whatsapp_business_tools`, Streamable HTTP | None |
| Persistent Codex registration | PASS | Global alias `whatsapp-business-tools`, enabled; checked with `codex mcp get ... --json` | None; original project alias `whatsapp_business_tools` was preserved |
| Automatic registration / Meta OAuth | PASS | Codex detected OAuth, the user completed authorization, CLI returned successful login | No new token generation required |
| Persistent connection tool discovery | PASS | Codex app-server reports `authStatus: oAuth`; 26 tools discovered | None |
| Connectivity | PASS | `whatsapp_biz_businesses` returned the administered VaaniBandhu business; user selected it | None |
| Read-only audit tools | PASS | Business listing, business verification, account listing, phone listing, onboarding status and app publication check returned data | No write tool invoked; publication tool only checked state |
| Sending through this MCP from the public test number | BLOCKED | The server deliberately hides public test accounts/numbers from normal listings and does not support sending from them | Use the existing app's API-testing flow/Graph adapter only after a separately authorized test. Do not create a production account merely to work around this |

All discovered tool names:

```text
ping
whatsapp_biz_accounts
whatsapp_biz_add_phone_number
whatsapp_biz_businesses
whatsapp_biz_configure_payments
whatsapp_biz_configure_webhooks
whatsapp_biz_create_template
whatsapp_biz_create_template_from_library
whatsapp_biz_delete_template
whatsapp_biz_get_template
whatsapp_biz_list_templates
whatsapp_biz_manage_templates_archival
whatsapp_biz_onboarding_status
whatsapp_biz_partner_clients
whatsapp_biz_partner_onboarding_status
whatsapp_biz_phone_numbers
whatsapp_biz_publish_app
whatsapp_biz_register_phone_number
whatsapp_biz_send_message
whatsapp_biz_send_verification_code
whatsapp_biz_subscribe_webhook
whatsapp_biz_system_user_token
whatsapp_biz_template_library
whatsapp_biz_update_template
whatsapp_biz_verify_business
whatsapp_biz_verify_phone_number
```

Discovery does not authorize invoking write tools. OAuth credentials remain in Codex's managed store and were not exported. The earlier connected chat tool surface and the newly saved Codex alias are distinct connection surfaces; both were checked rather than treating a saved URL alone as authenticated connectivity.

## 2. Meta configuration, credentials and restriction status

Inspected identifiers: app `1682135350371876` (vaaniBandhu), portfolio `1637937733930040` (VaaniBandhu), configured messaging account `2360197328077551` (Test Messaging Account), phone identifier `1577117905474219`, test sender **+1 555-173-7439**. These match the supplied screenshots and existing `.env`.

| Configuration item | Status | Actual evidence / exact cause | Proposed correction / manual intervention |
| --- | --- | --- | --- |
| Developer app | PASS | Graph HTTP 200 returns expected app ID/name; MCP confirms one WhatsApp-enabled app on selected business | None |
| Business portfolio ownership | PASS | MCP selected VaaniBandhu; account owner information returns the same business | None |
| Messaging account identifier | PASS | Graph HTTP 200 returns Test Messaging Account; review status APPROVED | APPROVED review alone does not establish sending eligibility |
| Phone identifier/account membership | PASS | Configured account's phone list contains the expected identifier and test number | None |
| Phone ownership/registration/platform | PASS | `VERIFIED`, `CLOUD_API`, quality GREEN; direct MCP onboarding check reports registered | Registration is not evidence of delivery or unrestricted sending |
| Supplied access token validity/app binding | PASS | Debug endpoint HTTP 200, valid USER token, correct app and target messaging account | Valid at audit time; temporary token expires **3 December 2026, 11:30 pm IST** |
| Existing `.env` token validity | PASS | Debug endpoint HTTP 200, valid SYSTEM_USER token; direct phone and account-health reads also HTTP 200 | Preserved existing token; expires **27 January 2027, 1:45:43 pm IST**. It was not replaced with the shorter-lived supplied token |
| Required Cloud API permissions | PASS | Both tokens have `whatsapp_business_management` and `whatsapp_business_messaging`; supplied token explicitly targets the configured account | Broader business-management access is provided by MCP OAuth, not assumed from the app's Cloud API token |
| App Secret | PASS | Existing secret matches supplied screenshot; app-token reads and local HMAC verification succeed | Preserved; never printed in this report or tracked source |
| Configured webhook verify token | PASS | Present; existing local receiver returns exact challenge and rejects incorrect token | Preserved existing token. The newly pasted random candidate differs; it was not applied or treated as the active token |
| Business profile | FAIL | Current health code **131000** identifies missing **Legal Name, Country and Website** | Owner must complete truthful information in [Business Info](https://business.facebook.com/settings/info/?business_id=1637937733930040). No guessed values or automatic changes |
| Business verification | BLOCKED | MCP says not verified; Graph reports `business_verification_status=not_verified` and health code **141010** | Owner reviews [Security Center](https://business.facebook.com/latest/settings/security_center/?business_id=1637937733930040&nav_ref=whatsapp_business_tools_mcp) and resolves applicable verification requirements with Meta |
| Payment-related sending health | BLOCKED | Test Messaging Account reports code **141006**, payment-method error for business-initiated conversations | No billing configured. MCP also says this is a test account that cannot take a payment method. Owner must clarify the test-account restriction with Meta/account support; do not create a paid/production account or attach payment details during this audit |
| App publication | PASS | Read confirmed development mode, not published; app health entity is AVAILABLE | Observation only. Development mode may affect some webhook scenarios, but it is not proof of total webhook failure. Do not publish just to bypass the current blockers. [Go Live page](https://developers.facebook.com/apps/1682135350371876/go_live/) is for separately approved future scope |
| Cloud API Terms of Service acceptance | NOT TESTED | The inspected read-only tool/API responses do not explicitly establish acceptance of these terms | Owner checks the existing app's WhatsApp setup page. OAuth consent, registration and account approval are not substituted for explicit terms evidence; no terms were accepted by the agent |
| Meta test-recipient allowlist | NOT TESTED | MCP excludes public test-recipient management; no authorized UI evidence of the two recipients was obtained | Owner confirms both intended recipients on the [app's API testing page](https://developers.facebook.com/apps/1682135350371876/whatsapp-business/api-testing-v2/?business_id=1637937733930040). No recipient was added or contacted |
| Current messaging eligibility | BLOCKED | Both the supplied token and existing `.env` token return `health_status.can_send_message=BLOCKED`; business and account entities blocked, app AVAILABLE | Resolve the reported account/business conditions, then repeat read-only health checks before considering a send |
| Previous error 131031, Business Account locked | BLOCKED | **Resolution is not proven.** Current health no longer reports that exact code, but still explicitly blocks sending with the codes above. No send request was made | Owner resolves Meta account conditions; a future permitted health/send test must supply actual evidence. Do not report the old restriction as resolved merely because account review is APPROVED or a new token is valid |

No credentials are missing for the performed reads. No regeneration or rotation was requested. The supplied temporary token was staged only in an ignored private file for this audit; application `.env` credentials were left unchanged.

## 3. Webhook configuration and event handling

| Configuration item | Status | Actual evidence / exact cause | Proposed correction / manual intervention |
| --- | --- | --- | --- |
| Existing local webhook | PASS | `/healthz` HTTP 200, expected service and signature validation ready | No receiver restart needed for the checks performed |
| Meta callback vs saved local callback | PASS | Graph app subscriptions and `artifacts/whatsapp/runtime.json` contain the same existing HTTPS callback | Matching strings do not mean the endpoint is reachable |
| Public Cloudflare HTTPS callback | FAIL | Recorded hostname `earliest-first-forgot-liability.trycloudflare.com` fails DNS resolution: **ENOTFOUND** | Re-establish an owned working tunnel/endpoint under approved scope, verify its health, then request approval before changing Meta's callback |
| Tunnel/process metadata | FAIL | Runtime metadata dates to 28 November; recorded webhook/tunnel PIDs are stale. Public hostname is unusable | Refresh runtime metadata when the owned tunnel is restored. No tunnel was started, replaced or renewed in this audit |
| Local GET challenge | PASS | Correct configured token → HTTP 200 with exact challenge; wrong token → HTTP 403 | None |
| Public GET challenge | BLOCKED | DNS failure occurs before reaching the receiver | Fix public reachability first. Configured verify token was not transmitted to an unverified dead hostname |
| Local POST signature verification | PASS | Valid signed **empty envelope** → 200; tampered body → 401; unsigned body → 401 | Empty envelopes contain zero message/status events and exercise no voice/model workflow |
| Public POST signature verification | BLOCKED | Public endpoint cannot resolve | Repeat the bounded zero-event check only after the real receiver is reachable |
| Messages-field subscription | PASS | Active app subscription includes `messages` plus nine other fields | Graph reads used v25.0; subscribed fields currently show v27.0. Do not change versions/fields solely on that observation |
| Account-to-app subscription | PASS | Graph account subscription includes the expected app; MCP direct check confirms test-account event routing to it | Another Meta-managed receiver also appears. Subscription is not exclusive; no existing receiver was removed |
| Inbox duplicate protection | PASS | Source uses a primary-key event hash and conflict-ignore insertion; read-only SQLite inspection finds zero duplicate event keys | This is configuration/source/state evidence, not a new end-to-end redelivery test |
| Actual duplicate-event replay | NOT TESTED | No real/synthetic message event was enqueued in this audit | Existing focused webhook test source is retained; no full suite was run |
| Delivery-status handling | PASS | Source ingests/deduplicates statuses, reconciles provider IDs/dispatch callback IDs and updates delivery state; SQLite contains a historical queued status | Current real sent/delivered/read callback acceptance NOT TESTED; no delivery claim |
| Incoming voice-note handling | PASS | Source recognizes audio IDs, authenticates bounded Meta media retrieval, checks host/size/audio and routes to Groq transcription | Implementation inspection only; no real media downloaded/transcribed in this audit |
| Contractor local allowlist | PASS | Supplied contractor number ending **8621** is in `.env`'s allowed recipients | This does not establish Meta's separate test allowlist or authorize a message |
| Contractor account linking | FAIL | That sender has an active link to a **different, older demo identity**, not the permanent Ananya identity | Under separately approved account-link maintenance, unlink the old binding through its authorized workflow, then create/consume a fresh Ananya LINK challenge. Do not reassign by editing the database |
| Kavya local allowlist | FAIL | Supplied worker number ending **5758** is absent from local allowed recipients | Add only under separately approved local live-test configuration, retaining outbound false until final authorization |
| Kavya account linking | FAIL | No active link to permanent Kavya identity exists | Kavya signs in locally and uses her own expiring challenge after receiver readiness; no automatic mapping by name/phone |
| Recipient-specific messaging window | BLOCKED | No current authorized window is established for either intended permanent identity; missing/wrong links prevent a usable per-account window | Obtain fresh inbound messages in the correct secure scope only during separately approved live testing. No window was fabricated or refreshed |

Correction to overly broad historical notes: the public/forwarded **PWA HTTP** guard is not the same as WhatsApp worker authorization. `linkedPrincipal` rechecks Firebase and calls environment/membership resolution; an opted-in local worker can resolve a properly linked permanent demo identity. Hosted/production use of those predictable identities remains denied. The observed blockers here are the actual link/scope and account conditions, not a claim that every public webhook is inherently forbidden for the local worker.

## 4. Application integration readiness

| Requested capability | Status | Implemented / missing / blocked | Correction / manual intervention |
| --- | --- | --- | --- |
| Contractor WhatsApp voice instructions | PASS | Inbound audio → media retrieval → transcription → shared voice-turn pipeline exists | Source only; actual flow blocked by current receiver/link/account state and paid-call restriction |
| Groq transcription | NOT TESTED | Key configured; decoding/size/duration guards and Whisper call implemented | No credit-consuming probe authorized or performed |
| Worker-name ambiguity | PASS | Shared resolver uses actual spoken name/trade evidence and clarifies both Rahuls; no model-invented surname selection | Source inspection; no live model call |
| Exact task confirmation/execution | PASS | Shared typed drafts, exact version/hash and persistent idempotency; explicit legacy CONFIRM and reviewed spoken flow exist | No task was created/confirmed from WhatsApp in this audit |
| Worker-language task readback | PASS | Worker locale and `LANG` preference supported; requested task reads use protected-value translation and scoped audio | Source only; no multilingual provider acceptance claim |
| Automatic translated spoken assignment notification | FAIL | `notify` queues task event/record references; the outbound adapter falls back to generic text. No per-worker task translation/synthesis is wired into this notification path | Separate implementation task required; retain exact record/recipient/revision and confirmation boundaries. Do not claim this workflow complete |
| Sarvam voice-note generation | BLOCKED | Sarvam integration exists and key is present; both synthesis activation gates are false as required | Owner must separately authorize bounded activation/costs. Key was not tested |
| Audio conversion runtime | FAIL | Configured FFmpeg executable is unavailable: **ENOENT** | Under a separate implementation/setup task, install a trusted FFmpeg build or configure an existing verified path. Long/multichunk WAV-to-Opus conversion is blocked. A single native provider Opus response may avoid conversion, but was not tested |
| Audio upload/send adapter | PASS | Opus/Ogg validation, Meta media upload and voice-message payload path exist; pending-action replies intentionally remain text | Source inspection only. No upload or message sent; actual codec/quality/device delivery NOT TESTED |
| Worker-to-contractor translated voice relay | FAIL | Incoming voice can become a scoped action; `send_task_message` stores an internal message. Its `p1.task_message` outbox is explicitly internal-only; no translated synthesized WhatsApp relay is wired | Separate approved code work needed for an exact-recipient relay. No automatic forwarding introduced |
| Contractor-to-worker translated voice relay | FAIL | Same internal-only task-message limitation in the reverse direction | Separate approved code work needed; user consent and private scope must be preserved |
| PWA/WhatsApp record synchronization | PASS | Channels share domain transactions, task records and actor/site/facility-bound conversation lookup | Architectural/source evidence only; current cross-channel end-to-end synchronization NOT TESTED |
| Recipient/window/consent enforcement | PASS | Adapter checks active link, recipient allowlist, membership/revocation and last inbound timestamp per recipient; outside 24h it blocks without an approved template | Source only; application does not currently implement an outside-window template fallback |
| Sarvam fallback on WhatsApp | BLOCKED | Browser speech fallback belongs to PWA; WhatsApp has no browser. Indic is disabled; failed/missing server audio leaves text | Expected boundary; do not promise browser-generated WhatsApp voice notes |
| Real delivery / read receipt | NOT TESTED | No messages sent; no current delivery evidence | Requires a separately approved exact sender/recipient/content test after blockers are closed |

## 5. Evidence, changes and restrictions

Redacted local evidence: `artifacts/whatsapp-audit/read-only-evidence.json`, `local-state-evidence.json`, `mcp-discovery.json`. Supplied token staging is under ignored `.secrets/whatsapp-audit/`; it must never be committed. Audit helper scripts contain no embedded credentials. No broad regression tests were run. FFmpeg was checked only with its version command, which failed before any audio work. HMAC checks used zero-event envelopes; no business event, task, link or delivery state was created by them.

Local setup change: added the requested global Codex MCP alias and completed user-approved OAuth. Existing `.env` access token, App Secret and verify token were preserved; no short-lived-token replacement or token rotation occurred. No Meta callback/subscription/recipient/profile/registration/payment configuration was changed. No send, verification-code, template-write, registration, payment or webhook-configuration MCP tool was invoked.

References: [Meta MCP client connection guide](https://developers.facebook.com/documentation/mcp/connect-an-mcp-client), [Meta Graph account/health reference](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/), and [Meta's official SDK field definitions](https://github.com/facebook/facebook-python-business-sdk/blob/main/facebook_business/adobjects/whatsappbusinessaccount.py). Observed account results above come from current authorized reads, not from documentation or the earlier screenshots alone.

## 6. Final decision and exact next steps

1. **MCP connection: PASS.** Persistent official Streamable HTTP server, OAuth login and 26-tool discovery confirmed. No further credentials are requested.
2. **Meta restriction: BLOCKED, not proven resolved.** Current health explicitly blocks sending. The old 131031 code is absent from this health response; that is not a successful messaging test.
3. **Overall configuration readiness: BLOCKED.** Profile/verification/test-account health, dead public callback and recipient identity/scope issues are unresolved. The requested automatic bidirectional translated voice-relay workflow also has implementation gaps.
4. **Manual actions:** owner completes truthful business profile information; checks applicable verification and terms in Meta; asks Meta to resolve/clarify the payment-related error on this free test account; confirms both intended recipients in its test allowlist. No new account, payment or production registration is prescribed.
5. **Bounded live WhatsApp testing ready: NO.** Read-only verification works; sending readiness and delivery do not. Outbound and paid voice remain disabled.
6. **Next sequence, after separate authorization:** resolve Meta conditions → re-read health → restore and verify the owned public receiver → approve any exact Meta callback change → repair the old contractor link and establish Kavya's own link/allowlist → agree whether to implement the missing voice relays/conversion setup → authorize only the exact bounded live scenario and any provider-credit budget. Keep outbound false until that final test approval. Reuse the valid longer-lived existing token; regenerate only if a later read proves it invalid/expired.

Audit complete. No corrective remote action or live test is initiated by this report.
