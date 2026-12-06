# Final WhatsApp readiness audit

4 December 2026, approximately 06:14–06:16 IST. Official MCP and authorized read-only Graph checks were used. No outbound message, provider-credit consumption, new LINK command, credential change, callback/tunnel change, identity change or restriction bypass occurred.

## Decision

**Local integration and both incoming ownership flows pass. Live voice testing is not cleared: Meta still reports aggregate messaging health BLOCKED.** Both customer-service windows are open, so the window requirement is satisfied. Actual account-specific acceptance of an in-window free-form reply remains **NOT TESTED**. The read-only findings do not justify asserting that such a reply definitely succeeds or definitely fails.

## Fresh Meta findings

| Item | Current actual result | Interpretation |
| --- | --- | --- |
| Selected MCP business | VaaniBandhu, `1637937733930040` | Existing user selection reused |
| Messaging account | Test Messaging Account, `2360197328077551` | Existing test account; no new account |
| Account `health_status.can_send_message` | **BLOCKED** | Not a verified sending-ready result |
| Phone-level aggregate `health_status.can_send_message` | **BLOCKED** | Same aggregate restriction even when targeting the actual sending phone |
| Phone entity `can_send_message` | AVAILABLE | Phone itself is registered/connected; not proof that its account is eligible |
| WABA entity | **BLOCKED — 141006** | API describes a payment-method error affecting business-initiated conversations |
| Business entity | **LIMITED — 141010** | Business has not passed verification; not an independent BLOCKED entity |
| APP entity `can_send_message` | AVAILABLE | Does not override blocked WABA |
| 131031 | Not reported in either fresh health response | No current read-only evidence of this particular lock; absence is not a successful-send result |
| 131000 | Not reported | Previous incomplete-profile error is not currently returned |
| Business profile | Complete | MCP confirms legal name/address/website completed |
| Account review | APPROVED | Separate from messaging health |
| Token | Valid SYSTEM_USER, messaging/management scopes present | Preserved existing token |
| Test phone | +1 555-173-7439, CONNECTED, VERIFIED, CLOUD_API, GREEN | Preserved phone ID `1577117905474219` |
| App publication | Development mode / not published | MCP recommendation remains; genuine inbound events nevertheless reached this receiver |

The phone health response also includes SIP calling errors 138024/138025. They concern unconfigured SIP calling, not text/audio-message delivery. Do not configure SIP for this voice-note demonstration.

Meta defines aggregate health from the participating entities: any BLOCKED entity produces a BLOCKED aggregate. This explains why an AVAILABLE phone/app coexists with an overall BLOCKED result. [Official health-status reference](https://developers.facebook.com/documentation/business-messaging/whatsapp/support/health-status).

## Real recipient-specific windows and bindings

The window starts from the provider message timestamp, not from when the agent checked it. Both LINK events were real incoming messages, processed as `done` with `linked=true` and no processing error.

| Participant | Active mapping | Role / language | Last genuine inbound, IST | Window expiry, IST | Window open at audit |
| --- | --- | --- | --- | --- | --- |
| Ananya | phone ending 8621 → ananya@demo.com | Contractor / English (`en`) | 4 Dec 2026, 06:09:56 | **5 Dec 2026, 06:09:56** | YES |
| Kavya | phone ending 5758 → kavya@demo.com | Worker / Tamil (`ta`) | 4 Dec 2026, 06:11:08 | **5 Dec 2026, 06:11:08** | YES |

Each has exactly one active phone binding, active user and permanent workspace membership, and recorded consent. Both resolve to Sunrise Constructions · Fictional demonstration → Sunrise Courtyard Residential Project, organization `e9f0bfe2-e905-4019-a0e0-07d6fd435b78`, site `eb54a087-045a-4f3b-af9c-a6204a1d167e`. No obsolete active binding remains for either phone. The old revoked binding and historical Meera/messages/audits remain preserved.

Meta's service-message rules open a separate 24-hour customer-service window when each user messages the business. Text and audio service replies are permitted by the window rule without template pre-approval. A LINK message is an incoming user message; it is not excluded because its text is an account-link command. A later genuine inbound message resets that participant's timer. [Official service-message rules](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages#customer-service-windows).

**This establishes window eligibility, not an exemption from account restrictions.** Meta's own service-message documentation acknowledges cases where inbound messages arrive but replies cannot be sent. No available check used here produced a recipient-specific non-sending authorization verdict for these two replies.

## Can the intended free-form replies be sent?

| Question | Answer |
| --- | --- |
| Does each user currently have an open window? | YES, independently verified above |
| Does the service-message policy allow the intended text/audio reply type in that window? | YES, subject to account eligibility and consent |
| Does a real LINK arrival prove outbound eligibility? | NO; it proves incoming delivery and ownership handling |
| Does error 141006 explicitly say these in-window replies are blocked? | NO; its returned description specifically names business-initiated conversations |
| Does this prove 141006 is harmless for these replies? | NO; both fresh aggregates remain BLOCKED |
| Did an actual reply fail with 131031, 141006 or another send error? | NOT TESTED; no send request made |
| Is the live voice demonstration ready to activate? | NO; sender eligibility remains unresolved and live authorization is still absent |

Earlier handovers treated verification/publication too broadly as mandatory prerequisites. The current evidence supports a narrower conclusion: **141006 is the entity-level blocking result; 141010 is a reported limitation.** It does not establish that completing business verification or publishing the app is strictly required for these two allowlisted, customer-initiated replies. Publication is not currently preventing your observed inbound LINK messages. Do not make unrelated Meta changes solely to satisfy a generic onboarding checklist.

## Webhook and tunnel

Current existing callback: `https://rio-annie-mileage-asbestos.trycloudflare.com/api/webhooks/whatsapp`.

Graph confirms this exact active callback and all ten original subscription fields, including `messages`. Both original WABA receivers remain subscribed. Fresh local/public verification passed **12/12**: service health, exact challenge 200, wrong-token 403, signed empty envelope 200, altered-body signature 401 and unsigned envelope 401. Empty envelopes contained zero events and triggered no AI or business action.

The same owned tunnel and local receiver were preserved. No restart/recreation/remote save was performed. `.env` and runtime metadata fingerprints were unchanged.

## Exactly what remains, within the no-payment constraint

1. **Ask Meta to clarify/correct 141006 on this existing test account.** The API's suggested correction is billing-related, but the official MCP identifies this as a test-only account that cannot accept a payment method. Do not add a card, enable billing, create a production account, replace this number, or bypass the restriction. Use [Meta Direct Support](https://business.facebook.com/direct-support), linked from Meta's [official error reference](https://developers.facebook.com/documentation/business-messaging/whatsapp/support/error-codes), to request resolution or a definitive statement about customer-initiated in-window replies for this test account. Support availability is controlled by Meta; use the app dashboard's support entry if direct support is unavailable for this account.
2. **Review 141010 without assuming it is the live-demo blocker.** MCP's official action is to start/continue verification in [this business's Security Center](https://business.facebook.com/latest/settings/security_center/?business_id=1637937733930040&nav_ref=whatsapp_business_tools_mcp). Completing verification is the stated way to remove this limitation. Whether it is necessary for the two-person test specifically has not been established; ask Meta if the existing portfolio cannot or need not complete that process. Verification alone is not evidence that 141006 will clear.
3. **Do not publish/relink/rebuild pre-emptively.** Publication remains a generic MCP recommendation, but both authentic inbound messages already arrived. No new LINK commands, recipient re-registration, credential rotation or callback edit is currently indicated.
4. After Meta responds or the account status changes, request a fresh read-only health check. The local restriction circuit remains open; it was not reset. If the policy/account distinction remains unresolved, only a separately authorized bounded send could establish actual reply acceptance. No such test is authorized in this audit.
5. If the current windows expire before a later authorized test, each participant can send an ordinary agreed inbound message to reopen their own window. Do not generate another LINK command or unlink their accounts.

Suggested support text (review and submit manually; not sent by the agent):

> App 1682135350371876, Business 1637937733930040, Test Messaging Account 2360197328077551, Phone Number ID 1577117905474219. Both approved test participants have sent genuine inbound messages and have current customer-service windows. Phone/app messaging entities are AVAILABLE, but account/phone aggregate health is BLOCKED by WABA error 141006, whose description refers to business-initiated conversations. Business verification error 141010 is LIMITED. This is Meta's existing test account and MCP says it cannot take a payment method. Please confirm whether free-form service replies to these two current windows are permitted and correct any test-account health restriction if necessary. We do not wish to enable payments or create another account.

## Dormant live-demo preparation

The existing [bounded demo runbook](docs/WHATSAPP_VOICE_DEMO_RUNBOOK.md) remains prepared: one confirmed assignment to Kavya → Tamil voice; one confirmed Tamil question to Ananya → English voice; one confirmed English reply to Kavya → Tamil voice. It is not activated or declared eligible by this audit.

Because eligibility is not AVAILABLE, a live provider budget is not approved or consumed. Do not estimate the live run as only three API calls: transcription, translation, clarification/preview and optional spoken assistant replies can add requests. A later eligible, separately authorized plan must enumerate exact clips/text, Groq requests and Sarvam character/chunk totals, include a retry ceiling, and approve assistant replies separately from the three main delivery jobs.

All activation remains off:

```text
WHATSAPP_OUTBOUND_ENABLED=false
WHATSAPP_AI_ENABLED=false
WHATSAPP_APPROVED_OUTBOX_IDS=
```

The empty exact-job list prevents WhatsApp claims; older pending notifications remain intact. Any later authorized run must select the exact new job UUIDs and recheck both windows, current revisions, consent, identity and sender health. Existing speech-provider gates and the account circuit must also be reviewed only after eligibility/authorization. No flag or circuit was changed here.

## Evidence and scope

- `artifacts/whatsapp-remediation/current-meta-readiness.json`: fresh account/token/registration/subscription Graph results.
- `artifacts/whatsapp-remediation/final-window-and-phone-health.json`: exact recipient bindings, consent, original event timestamps, window expiry and phone-targeted health.
- `artifacts/whatsapp-remediation/final-mcp-readiness.json`: fresh official MCP onboarding/verification output.
- `artifacts/whatsapp-remediation/webhook-verification.json`: fresh 12-check local/public receiver verification.
- Ignored `.secrets/whatsapp-link-maintenance/verify-result.json`: final preservation/link check.

New local helper: `scripts/audit-whatsapp-final.mjs`, read-only queries and phone health only. No app source, configuration, credentials, identity records, callback, tunnel, live flags or provider settings were modified. Broad regression tests were not run for this read-only audit.

**Final readiness: local and inbound ownership readiness PASS; current account-level sending health BLOCKED; recipient-window eligibility PASS; real in-window outbound acceptance NOT TESTED. Zero messages sent, zero provider credits used, zero new LINK commands.**
