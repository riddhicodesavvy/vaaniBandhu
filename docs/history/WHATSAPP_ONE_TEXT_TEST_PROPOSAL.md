# Single text-only WhatsApp test proposal

Prepared 4 December 2026, approximately 06:30 IST. **Not sent. Not approved. Eligibility not established.** No feature development was performed.

## Exact proposed operation

| Parameter | Proposed value |
| --- | --- |
| Recipient | Ananya, ananya@demo.com, existing linked phone ending **8621** |
| Sender | Existing Meta test business number +1 555-173-7439 |
| Method | One `POST` to `https://graph.facebook.com/v25.0/1577117905474219/messages`, using the currently configured API version |
| Authorization | Existing preserved access token, supplied privately at execution; no rotation |
| Type | Plain text, `messaging_product=whatsapp`, `recipient_type=individual`, `type=text`, link preview disabled |
| Exact body | **VaaniBandhu connection test. Your WhatsApp account is linked successfully.** |
| Maximum message-submission attempts | **1** |
| Automatic retries | **0**, including errors, timeouts and uncertain outcomes |
| Other recipients / pending queue | None; no background dispatch or unrelated outbox claims |
| Groq / Sarvam / Crustdata / Olostep | Zero calls |
| Audio | None |

The exact destination and JSON request body are prepared in ignored `.secrets/whatsapp-one-text/proposal.json`. It contains `approvalGranted=false`, `sendAttempts=0`, and configuration/circuit fingerprints. No outbox row was created or claimed. This proposal is not an executable send command.

## Current eligibility evidence

Fresh read-only Graph checks at approximately 06:30 IST returned:

- Account aggregate messaging health: **BLOCKED**.
- Phone-targeted aggregate messaging health: **BLOCKED**.
- WABA: **141006**, with returned description referring to a payment-method restriction on business-initiated conversations.
- Business: **LIMITED**, **141010**, verification not completed.
- Phone and APP messaging entities: AVAILABLE.
- **131031 not currently reported**; no sending probe was made.
- Token valid; callback and existing ten subscription fields unchanged.

Official MCP independently confirms that the selected VaaniBandhu business profile is complete and business verification remains incomplete. The user-selected business and all existing IDs were preserved.

Both active identities, consent and permanent workspace memberships still match correctly. Each has exactly one active binding and there are no obsolete active bindings for either supplied phone.

| Participant | Last genuine inbound, IST | Current window expiry, IST | Open at audit |
| --- | --- | --- | --- |
| Ananya, ending 8621 | 4 Dec 2026, 06:09:56 | **5 Dec 2026, 06:09:56** | YES |
| Kavya, ending 5758 | 4 Dec 2026, 06:11:08 | **5 Dec 2026, 06:11:08** | YES |

The official service-message policy allows text replies within a user's open customer-service window, subject to the account's other requirements. The current 141006 description specifically refers to business-initiated conversations. However, neither read-only health check confirms a recipient-specific exemption or successful acceptance under this restriction. Consequently, **the window requirement passes; actual account-specific permission to submit this reply remains unresolved**. [Meta service-message rules](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages#customer-service-windows), [Meta health-status reference](https://developers.facebook.com/documentation/business-messaging/whatsapp/support/health-status).

Do not interpret genuine inbound receipt, the open window, valid token or registration as authorization to bypass the local restriction circuit. Meta confirmation or a fresh eligible health result applicable to this operation is required before execution. See the support request in `WHATSAPP_FINAL_READINESS_REPORT.md` for the existing test-account discrepancy; no payment setup or replacement account is proposed.

## Approval and execution conditions

1. Recheck applicable sender eligibility and Ananya's exact active binding, consent, local allowlist and window immediately before any send. If current aggregate health remains BLOCKED, keep the restriction circuit intact and stop. An applicable Meta clarification must be reviewed without silently disabling that safeguard.
2. Obtain separate explicit user approval for the one recipient and exact text above. No approval has been received for sending this proposal.
3. Prepare an approved one-shot operation scoped to this single request; do not enable background processing or consume unrelated jobs. Current activation flags remain disabled until the eligibility and authorization conditions are satisfied.
4. Submit at most once. Record the actual HTTP response and provider payload with secrets redacted. If accepted, record the returned message ID; acceptance is not delivery.
5. Observe genuine delivery-status webhooks for that exact message ID. Report sent/delivered/read/failed as evidenced; a missing callback is unconfirmed delivery, not success. Do not retry automatically.
6. On a Meta rejection, report its exact code/subcode/details and stop. On a timeout or ambiguous response, mark uncertain and stop without resubmission.
7. Only after genuine success, prepare the English → Tamil → English voice stage as a separate approval with a provider budget. No voice provider or audio preparation is authorized by this text proposal.

All live gates remain unchanged:

```text
WHATSAPP_OUTBOUND_ENABLED=false
WHATSAPP_AI_ENABLED=false
WHATSAPP_APPROVED_OUTBOX_IDS=
```

The account restriction circuit remains open and unchanged. Credentials, linked identities, callback, tunnel and unrelated outbox jobs were preserved. **Messages sent: 0. Provider calls/credits: 0. Audio generated: 0. New LINK commands: 0.**

Evidence: `artifacts/whatsapp-remediation/current-meta-readiness.json`, `artifacts/whatsapp-remediation/final-window-and-phone-health.json`, ignored `.secrets/whatsapp-one-text/proposal.json`.
