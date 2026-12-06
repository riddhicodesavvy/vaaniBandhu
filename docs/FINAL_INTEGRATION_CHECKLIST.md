# Deferred live integration checklist

30 November 2026. **Instructions only. Sarvam synthesis and real Telegram outbound remain disabled. n8n schedules remain inactive. No production deployment authorized.**

## Sarvam

1. The account owner signs in to the [Sarvam dashboard](https://dashboard.sarvam.ai/), checks balance/expiry and chooses renewal only under a separately approved budget. Do not create a paid subscription through this demo.
2. Rotate the server key privately if required; put it only in local `.env` SARVAM_API_KEY. Confirm model/speaker settings against the account's available API before changing them. Read the [official text-to-speech API reference](https://docs.sarvam.ai/api-reference/text-to-speech/convert) for the current request contract.
3. Only after new live-synthesis authorization, set SARVAM_SYNTHESIS_ENABLED=true locally and restart owned API/worker. Never change TLS verification. First request a short, non-sensitive sentence; record HTTP status/latency/balance change, not key/audio tokens.
4. Test English, Hindi, Bengali and Tamil separately for pronunciation, complete speech, interruption, replay, current revision/private access and text fallback on quota failure. Revoke/alter task to ensure stale audio is denied. Do not claim success from a returned audio ID alone.
5. Set the flag false and restart after the approved test; restore current safe state. This checklist does not authorize enabling it now.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).
5. With separate approval, send one bounded text, correlate callback message/status IDs and record actual received state. Accepted API status is not delivered/read. Repeated retry must reuse the same logical outbox key and lease fences.
6. Photo/location channel parity remains pending: explicit consent, bounded media retrieval, verified sender/task/revision, private storage, duplicate rejection, meaningful location uncertainty and no inferred medical dispatch. PWA PNG acceptance alone does not satisfy Telegram parity. Never automatically forward private photos to models or sponsors.

## n8n

Existing container, credential reference, networks, volume and workflow IDs must be preserved. The P1 scope is the Sunrise Courtyard organization in local P1_AUTOMATION_ORGANIZATION_ID; P0 AUTOMATION_ORGANIZATION_ID is preserved. Authenticate through the existing n8n credential, never paste its value into exported JSON.

Telegram uses durable long polling and private-chat consent linking; no public webhook or service-window/template rules apply. See [the current Telegram guide](TELEGRAM_DEMO_GUIDE.md).

Only with separately approved schedule policy activate one workflow at a time: verify site timezone, frequency/quiet hours, exact demo scope, duplicate suppression, lease recovery and internal-only event classification. Monitor the first executions and deactivate on wrong scope or repeated failure. Never run Docker cleanup/down/prune against n8n. Do not activate schedules now.

## Public rollout prerequisites

Complete human multilingual/device acceptance, real channel parity, private media retention/deletion policy, backups/restore, secret rotation, stable HTTPS/durable workers and distributed public rate limits. Read VERCEL_COMPATIBILITY_REPORT.md. Current status is conditional local-demo GO, not production readiness.
