# Telegram account linking and voice demonstration

Bot: [@VaaniBandhubot](https://t.me/VaaniBandhubot). PWA: [http://localhost:5173](http://localhost:5173).

Telegram uses durable long polling. No public webhook, callback URL, Cloudflare tunnel, Meta account verification, templates or 24-hour service window is involved.

## Current mode

Polling is enabled. Paid AI and outbound messages are disabled; the approved outbox UUID list is empty. Genuine private `/start CODE` and `/link CODE` messages can establish consent links. Ordinary work/voice requests are durably deferred without transcription or translation. No bot acknowledgement is expected in this mode; check link status in the PWA.

## Link Ananya and Kavya

Fresh private links/commands are prepared in ignored `.secrets/telegram/LINKING_GUIDE.md`. They expire within ten minutes. Generate replacements from freshly signed-in PWA Account → Telegram → Link if expired; the agent can also regenerate them through the supported sign-in flow.

1. Use Ananya's own Telegram account, normally on the phone ending 8621. Open her private start link and press **Start**, or send her exact `/link CODE` command privately to **@VaaniBandhubot**.
2. Use Kavya's own Telegram account, normally on the phone ending 5758. Open Kavya's separate private start link and press **Start**, or send only her command to the same bot.
3. Tell the agent after both genuine messages are sent, or refresh PWA Account → Telegram → Check link status in each permanent account.

Ananya is `ananya@demo.com`, Contractor, English. Kavya is `kavya@demo.com`, Worker, Tamil. Passwords remain in the existing private demo account file. Both belong to Sunrise Constructions → Sunrise Courtyard Residential Project. Do not share codes or use one person's code from another Telegram account.

Telegram linking binds the private Telegram user/chat ID to the freshly authenticated application identity. Telegram does not expose a phone number to this bot merely because the person starts a chat; phone suffixes above identify which person's Telegram account to use, not an independently verified Telegram phone-number claim.

All five permanent contractor/worker accounts can use the same PWA linking flow, including both Rahuls and Bijoy. Existing hospital accounts and their portal features are preserved; this chat channel is for contractor/worker site memberships.

## Commands

| Command | Behavior |
| --- | --- |
| `/start` | Public onboarding guidance; a private start-code payload consumes a fresh PWA challenge |
| `/link CODE` | Secure, one-time private linking; never creates a new application identity |
| `/help` | Lists supported commands and confirmation/privacy guidance |
| `/tasks` | Reads authorized tasks in the linked user's language when AI is activated; deferred in linking-only mode |
| `/language en\|hi\|bn\|ta` | Saves the linked user's preferred language |
| `/status` | Reports linked identity, workspace, language and AI state |
| `/unlink` | Revokes only this authenticated Telegram account binding and records an audit event |

Text/help/status replies are not transmitted while outbound is disabled. Public unlinked onboarding replies are also suppressed in exact-job test mode. Account commands do not invoke paid providers.

## Later separately authorized English → Tamil → English demonstration

**Do not run yet.** First verify both real Telegram links. Obtain a separate provider budget and exact outbound-job approval. Keep all current gates disabled until then:

```text
TELEGRAM_POLLING_ENABLED=true
TELEGRAM_AI_ENABLED=false
TELEGRAM_OUTBOUND_ENABLED=false
TELEGRAM_APPROVED_OUTBOX_IDS=
```

For a later live stage, paid preparation requires `TELEGRAM_AI_ENABLED=true`; sending additionally requires `TELEGRAM_OUTBOUND_ENABLED=true`. Sarvam still requires its existing synthesis/live-call gates. Populate only the exact approved new outbox UUIDs; never remove the filter to drain the historical backlog. Backend and n8n share the same fenced Telegram-only claims.

1. **English assignment:** Ananya speaks: “Assign Kavya a fictional paper drawing review at Demo desk. Review the paper drawing only. No physical site work.” Supply a short future start/end time when asked. Review the exact worker, task, location, instructions and times. Say **Yes** only for that preview.
2. Verify one task commit and one exact recipient/revision-bound assignment job. Approve only that job. Kavya should receive a native Tamil voice note through `sendVoice`; complete translated text is the fallback if synthesis is unavailable.
3. **Tamil question:** Kavya speaks: “அனன்யாவிடம் சொல்லுங்கள்: இந்த வரைபடத்தின் எந்தப் பக்கத்தை முதலில் பார்க்க வேண்டும்?” (“Tell Ananya: Which page of this drawing should I review first?”). Select the exact task if ambiguous. Review the proposed original message and say **ஆம்** to confirm.
4. Approve only the resulting worker-to-contractor voice-job UUID. Ananya should receive the English question with Kavya's identity and task context. Verify the retained original Tamil message and machine-unreviewed English translation in the PWA.
5. **English reply:** Ananya speaks: “Reply to Kavya about the paper drawing review: Please review page 1 first. This is a paper-only demonstration.” Clarify exact task/worker if needed; confirm the preview.
6. Approve only the resulting contractor-to-worker voice job. Kavya should hear the Tamil reply. Verify original English, translated Tamil, task revision, correct private recipient and Telegram's returned message ID.
7. **Progress:** Kavya may separately prepare acknowledgement, start, pause, blocker or completion reports; each supported state change retains existing role, safety and confirmation guards. Do not interpret comprehension as independent safety clearance.
8. **Ambiguity/group check:** “Assign Rahul” must clarify which Rahul/trade. A group assignment reviews all exact recipients before commit; each worker receives a separate preferred-language job in a private chat. Use the existing PWA exact group selector whenever spoken group identity is ambiguous.
9. Stop and restore disabled live gates after the bounded run. Do not retry uncertain message submissions automatically.

Main content is three recipient-specific voice jobs. Previews, readbacks and acknowledgements are separate queued replies and must be included explicitly if desired in the later budget. Groq transcription, planning/translation, Sarvam chunks and retry ceilings must be approved before any live call.

Telegram returns server acceptance and a message ID; the Bot API does not provide WhatsApp-style delivered/read receipts. Do not claim human playback or read status without participant confirmation. Stop on wrong account, task/version, missing consent, stale audio, provider rejection or unknown send outcome.

## Preservation

All eight permanent accounts, Firebase/Supabase authorization, PWA design, task messaging, safety controls, n8n, Crustdata/Olostep code and Keploy fixture baseline remain. Retired transport database rows/migrations and prior audit reports are historical evidence; they are not active Telegram links or jobs.
