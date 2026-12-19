# WhatsApp webhook verification repair — 29 November 2026

## Root cause

The previous Cloudflare Quick Tunnel hostname no longer resolved (`ENOTFOUND`). Its local `cloudflared` process was still alive, but its log repeatedly reported `Unauthorized: Tunnel not found`. A running process did not mean that its public registration was usable. The startup helper had checked the local webhook and process IDs without verifying public tunnel health, so it could report an unusable callback as running.

The application API and dedicated webhook backend were healthy. The unchanged verify token from `.env` passed the local verification challenge before repair. No endpoint code, authentication change, port change or token regeneration was needed.

## Repair

Restarted only the verified owned Cloudflare tunnel process. Preserved the webhook process, existing verify token, app secret, inbox, application API and other infrastructure. Updated runtime metadata with the replacement public callback. Hardened `webhook:local` to check public health before reporting success; it renews a confirmed missing tunnel registration without starting a duplicate webhook server.

Current working callback:

`https://earliest-first-forgot-liability.trycloudflare.com/api/webhooks/whatsapp`

## Actual verification results

Final check: 29 November 2026, 02:21:04 IST (2026-11-28T20:51:04Z).

| Check | Actual result |
| --- | --- |
| Application API health | HTTP 200 |
| Local webhook health on port 3001 | HTTP 200 |
| Public HTTPS health | HTTP 200 |
| Local GET with actual `.env` token | HTTP 200; exact generated challenge |
| Public GET with actual `.env` token | HTTP 200; exact generated challenge |
| Verification response content type | `text/plain; charset=utf-8` |
| Redirects | None; tests used manual redirect handling |
| Authentication barrier | None on the GET verification endpoint; no auth header supplied |
| Incorrect token | HTTP 403, as intended |
| Tunnel origin vs configured webhook port | Both 3001 |
| Startup helper after repair | Reused healthy services and verified public health |

Redacted evidence: `artifacts/whatsapp/verification-diagnostic-before-tunnel-repair.json` and `artifacts/whatsapp/verification-diagnostic.json`. These files contain no verification token or app secret. The checks performed GET requests only; no outbound WhatsApp message or synthetic POST was sent.

Enter the current callback in Meta, use the existing verify token privately from `.env` (`npm run webhook:copy-token`), and select Verify and save. Meta configuration must use this replacement URL; older callback addresses in historical reports are superseded. The public challenge test establishes endpoint readiness, not that Meta's dashboard has already saved the new callback.
