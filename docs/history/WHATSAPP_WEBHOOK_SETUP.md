# VaaniBandhu local WhatsApp webhook

## Latest successful public verification — 29 November 2026

Use `https://earliest-first-forgot-liability.trycloudflare.com/api/webhooks/whatsapp`. The previous tunnel registration disappeared despite its process remaining alive. Only the tunnel was restarted. The existing token was preserved, and public GET verification with the actual `.env` token returned HTTP 200 and the exact plain-text challenge, without redirects or authentication middleware. Incorrect tokens returned HTTP 403. See `WHATSAPP_VERIFICATION_DIAGNOSIS.md` for actual results; older callback URLs below are historical.

## Current update — 29 November 2026

The original quick tunnel expired and was renewed while preserving the existing signed webhook server, inbox and verify token. Current callback: `https://producers-prediction-timothy-tvs.trycloudflare.com/api/webhooks/whatsapp`. Public health returned HTTP 200 with signature validation ready. Meta must be configured and verified against this renewed URL before current inbound delivery is claimed. Use `npm run webhook:copy-token` to retrieve the existing token privately. Runtime metadata is in ignored `artifacts/whatsapp/runtime.json`.

Application implementation has since been authorized and added; see `P0_ACCEPTANCE_REPORT.md` for current scope and evidence. Outbound WhatsApp stays disabled pending an approved recipient, secure linking and explicit live-test approval. No production number, payment configuration or real dispatch was added. Older callback settings and transport evidence below are historical.

## Meta callback settings

Callback URL verified on 28 November 2026:

```text
https://survive-kid-edition-macintosh.trycloudflare.com/api/webhooks/whatsapp
```

In Meta's WhatsApp webhook configuration, enter that callback URL. Copy the existing verify token privately from the project terminal with:

```powershell
npm run webhook:copy-token
```

This reads `WHATSAPP_VERIFY_TOKEN` from `.env` and sends it to the Windows clipboard through standard input. It does not print the token or put it in process arguments. Paste it into Meta's **Verify token** field, then select **Verify and save**. You can also open `.env` privately and copy only the value of `WHATSAPP_VERIFY_TOKEN`. That existing value was preserved.

Meta registration is now verified: the saved callback matches this URL, the subscription is active, and the `messages` field is enabled. The app was then subscribed to the existing test WhatsApp Business Account; Meta returned success and a read-back confirmed the app subscription. One real inbound WhatsApp message was received and persisted on 28 November 2026 at 14:20:44 IST, separately from the synthetic test message. The public endpoint remained healthy with signature validation ready. Sender details and message contents were not printed. Redacted evidence is in `artifacts/whatsapp/meta-subscription-verification.json` and `artifacts/whatsapp/inbound-verification.json`.

## Endpoint behavior

- `GET /api/webhooks/whatsapp`: checks `hub.mode=subscribe`, constant-time matching of `hub.verify_token`, and a nonempty `hub.challenge`. Returns the exact challenge as plain text with HTTP 200; incorrect verification requests return 403. Responses are not cached.
- `POST /api/webhooks/whatsapp`: buffers at most 1 MiB of uncompressed raw bytes, checks `X-Hub-Signature-256` against HMAC-SHA256 using `WHATSAPP_APP_SECRET`, and compares digests in constant time before parsing JSON. Missing, malformed or incorrect signatures return 401. Compressed bodies return 415 and oversized bodies return 413. Missing server secret fails closed with 503.
- Only the configured test business account and phone number are ingested. Signed deliveries for other assets are acknowledged and ignored.
- Message IDs are deduplicated per business account and phone number; status events are deduplicated by message ID, status and timestamp. A changed delivery envelope does not create a second copy of the same message.
- A SQLite transaction persists accepted events before returning HTTP 200. Duplicate deliveries receive the same safe acknowledgement. A storage failure returns 503 and `Retry-After: 5`, allowing Meta to retry. There is no worker or business processing yet.
- `GET /healthz` exposes only service identity and signature-validation readiness. All other paths return 404. The local listener binds only to `127.0.0.1`.

The inbox is local infrastructure at `artifacts/whatsapp/inbox.sqlite`; WAL and FULL synchronous writes are enabled. No Supabase schema or records were modified. All inbox files, logs, runtime metadata and credentials are Git-ignored. The inbox may contain personal message data when you later receive real events; it has no public read endpoint. Request bodies, secrets, signatures and verification query strings are not logged by the Express server. Keep this machine and its local files private.

## Run, restart and stop

The webhook listener and Cloudflare Quick Tunnel were started as hidden background processes. Keep this machine awake and online while testing. No Cloudflare account, paid service, domain purchase or production deployment was used.

```powershell
# Start the server and free tunnel, or display the current callback if already running
npm run webhook:local

# Copy only the existing verification token to the clipboard
npm run webhook:copy-token

# Run isolated local tests with temporary test credentials
npm run webhook:test

# Stop the recorded server and tunnel, preserving inbox data and .env
npm run webhook:stop

# After changes to .env, stop and start again to load them
npm run webhook:local
```

`webhook:stop` verifies that each recorded process ID still belongs to the expected executable and command before stopping it. It does not stop n8n or delete inbox data. `webhook:dev` runs only the Express listener in the foreground, if preferred.

A newly created Quick Tunnel gets a different public hostname. After restarting, use the callback printed by `npm run webhook:local` and update Meta. Quick Tunnels are temporary development endpoints without an uptime guarantee; this callback stops working when the tunnel or machine stops. [Cloudflare Quick Tunnel documentation](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

## Verification evidence

Ten local automated checks passed, covering GET verification, invalid modes/tokens, missing/malformed/tampered signatures, invalid payloads, concurrent duplicates, durable inbox reopening, status transitions, unrelated assets, size/encoding limits, missing configuration and storage failure. TypeScript no-emit validation passed.

The public HTTPS checks passed:

| Check | Result |
| --- | --- |
| Health and signature-validation readiness | HTTP 200 |
| Correct GET verification challenge | HTTP 200; exact plain-text challenge |
| Incorrect verify token | HTTP 403 |
| Valid signed synthetic POST | HTTP 200 |
| Duplicate delivery | HTTP 200; exactly one stored message |
| Modified raw body with original signature | HTTP 401 |
| Unsigned POST | HTTP 401 |

Public end-to-end testing was initially blocked by automatic approval review because the verify-token query and signed synthetic payload traverse Cloudflare. You explicitly approved that test; it then passed. The App Secret and WhatsApp access token were never transmitted to the public callback. The public verification test sends the verify token to your callback in Meta's normal query format, and Cloudflare terminates its HTTPS connection. Do not run it without accepting that exact test scope:

```powershell
npm run webhook:verify
```

Redacted results are in `artifacts/whatsapp/webhook-verification.json`. Runtime metadata is in `artifacts/whatsapp/runtime.json`. `cloudflared` version 2026.11.2 was downloaded from its official GitHub release and its SHA-256 checksum matched the published asset digest. [Meta webhook verification and signature reference](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/).

## Related credential checks

The supplied access token and App Secret passed read-only checks for token validity, matching App ID, expiry, required messaging/management permissions, the existing test phone number, and membership in the specified business account. No message was sent. Token permanence was not asserted; this verifies its current validity.

The Sarvam key was saved in `.env`. Bulbul `bulbul:v4-flash` generated four short samples, all HTTP 200, with valid mono 16-bit PCM WAV at 24 kHz. Each file also loaded successfully in Windows SoundPlayer without playing sound:

| Language | Local file | API latency | Duration |
| --- | --- | --- | --- |
| English | `artifacts/audio/sarvam-en-IN.wav` | 1,001 ms | 2.24 s |
| Hindi | `artifacts/audio/sarvam-hi-IN.wav` | 1,305 ms | 3.52 s |
| Bengali | `artifacts/audio/sarvam-bn-IN.wav` | 1,264 ms | 3.36 s |
| Tamil | `artifacts/audio/sarvam-ta-IN.wav` | 1,115 ms | 2.88 s |

No paid usage was enabled or credits purchased. These short requests consumed existing account quota. Audio conversion/upload and outbound WhatsApp messaging were not performed. No human listening/language-quality assessment is claimed.
