# Bounded Live Acceptance Plan & Manual Audio Checklist (Unexecuted — Awaiting Operator Approval)

All billable and outbound gates remain **disabled**:

```dotenv
TELEGRAM_OUTBOUND_ENABLED=false
TELEGRAM_AI_ENABLED=false
TELEGRAM_APPROVED_OUTBOX_IDS=
SARVAM_SYNTHESIS_ENABLED=false
TTS_LIVE_CALLS_ENABLED=false
TTS_BROWSER_FALLBACK_ENABLED=true
```

---

## 1. Current Scheduling Fixtures & Telegram Baseline (Verified Read-Only)

- **Sunrise Shifts (`Asia/Kolkata`, anchor `2026-12-05`)**:
  - `Bijoy`, `Kavya`, `Nila Rao`, `Rahul Kumar`, `Rahul Sharma` have `14` daily shifts each covering `2026-12-06` through `2026-12-19` (`08:00–18:00 IST`).
  - Covered Demo Scenarios:
    1. **Qualified Available Painter**: `Rahul Sharma` (`SUN-PAINTER`, Sunrise Courtyard) on `2026-12-06` non-conflicting slots (e.g. `14:00–15:00` or `15:30–16:30 IST`).
    2. **Genuinely Busy Worker / Cross-Site Conflict**: `Rahul Sharma` on `2026-12-06 09:00–13:00 IST` (active morning Courtyard painting task) or overlapping cross-site assignment across Courtyard / Business Park.
    3. **Incompatible Trade**: `Rahul Kumar` (`Electrician`) or `Kavya` (`Carpenter`) asked to perform `Painter` task (`SKILL_MISMATCH`).
    4. **Eligible Alternative Worker**: `Nila Rao` (`Painter`, `2026-12-06 10:00–11:00 IST`, `eligible: true`).
    5. **Missing Shift**: Today (`2026-12-05`) or `> 2026-12-19` returns `AVAILABILITY_UNKNOWN` with explicit guidance to open `Operations -> Work shifts` (and UI button `Open Work shifts` navigating to `#operations`).
- **Telegram Link & Outbox State**:
  - `@VaaniBandhubot` (`bot_id: 9116991002`) responds cleanly to `getMe` (`200 OK`) and `getWebhookInfo` (`url_set: false`, polling mode).
  - Active `vb.telegram_links`: **Ananya** (`chat_id: 1344636063`) ONLY. **Rahul Sharma** (`d1b59973...`) and **Kavya** (`bc64786c...`) have **0 active links**.
  - Pending Sunrise `vb.outbox` rows: `telegram/pending: 33`, `internal/pending: 4`, `legacy/pending: 117`, `legacy/sent: 2`.
  - **CRITICAL GUARD**: Do **not** enable `TELEGRAM_OUTBOUND_ENABLED=true` with an empty or unset `TELEGRAM_APPROVED_OUTBOX_IDS`; doing so or clearing the filter risks flushing the `33` historical queued rows. Set `TELEGRAM_APPROVED_OUTBOX_IDS=<exact-new-outbox-uuid>` for each single approved message.

---

## 2. Bounded Live-Test Budget & Hard Stop Ceilings

| Stage Group | Groq Whisper Recordings | Groq LLM Requests (cap `1200` out tokens/req) | Sarvam TTS Chunks (`bulbul:v4-flash`) | Live Telegram Deliveries | Provider Research |
|---|---|---|---|---|---|
| **Stages 1–4 (PWA Core Voice, Multi-Turn, Task Sync, Correction)** | `<= 3` (`<= 30s` each) | `<= 10` | `0` (Browser Speech / text) | `0` (`TELEGRAM_OUTBOUND_ENABLED=false`) | `0` |
| **Stages 5–8 (Telegram Linking, Hindi/Tamil Delivery, Voice Relay)** | `<= 4` (`<= 30s` each) | `<= 14` | `<= 25` chunks (`<= 10,000` chars) | `<= 4` allowlisted IDs (`Rahul`/`Kavya`/`Ananya` only) | `0` |
| **Stages 9–10 (Bounded Supplier Search & Post-Test Gate Reset)** | `0` | `<= 2` | `0` | `0` | `<= 1` query (`<= 5` HTTP, cache `on`) |
| **Total Campaign Hard Ceiling** | **`<= 7` recordings** | **`<= 26` requests** | **`<= 25` chunks** | **`<= 4` messages** | **`<= 1` research** |

> Operator must halt immediately on first unexpected clarification failure, wrong site/worker identity, date drift, duplicate record, provider error, or unapproved outbox claim; do not auto-retry failed external calls.

---

## 3. Ten-Stage Live Acceptance Execution Sequence

1. **Stage 1 — Cold Login & Role/Site Sanity (Zero Paid Calls)**: Sign in as Ananya (Courtyard primary, all-sites view, Switch Site) and Rahul Sharma in independent tabs of the same Chromium browser; verify `demo:verify` baseline and no mixed sessions.
2. **Stage 2 — Natural Complete Voice Assignment (`Sarah`/Sarvam Off, Groq On)**: Speak complete English painting instruction for Rahul Sharma on Courtyard tomorrow free slot; inspect preview fields, confirm once, repeat `"Yes"` idempotently -> verify `1` task created across Ananya & Rahul tabs via SSE without reload.
3. **Stage 3 — Multi-Site Disambiguation & Missing-Shift Action**: Issue `"Assign painting tomorrow"` from `"All authorized sites"`, test `"Across my sites"` query, and test today (`2026-12-05`) missing shift -> verify `AVAILABILITY_UNKNOWN` + `"Open Work shifts"` button navigation.
4. **Stage 4 — Task-Scoped Voice Correction & History Preservation**: Open two tasks, return to the drill task, select `"Correct instructions using voice"`, say `"Change the colour to white"`, confirm, and verify Revision `2` syncs to worker + Revision `1` remains in history.
5. **Stage 5 — Live Recipient Telegram Linking**: From Rahul Sharma and/or Kavya PWA `Account` screen, send their real one-time `/start` linking command privately to `@VaaniBandhubot` and verify active `vb.telegram_links` row.
6. **Stage 6 — Bounded Single-Job Assignment Notification (`TELEGRAM_OUTBOUND_ENABLED=true`, `SARVAM_SYNTHESIS_ENABLED=true`, `TTS_LIVE_CALLS_ENABLED=true`)**: Approve ONLY the single newly created assignment outbox UUID via `TELEGRAM_APPROVED_OUTBOX_IDS=<uuid>`; verify Tamil/Hindi Sarvam OGG/Opus voice dispatch and provider message ID; verify historical `33` jobs remain untouched.
7. **Stage 7 — Worker Multilingual Task Question (`hi`/`ta`) & Relay**: Worker speaks a Hindi/Tamil question on the task; confirm question (schedule unchanged); approve only that new `task.voice_message` outbox UUID -> verify English Telegram voice relay to Ananya.
8. **Stage 8 — Contractor Reply & Incoming Telegram Voice Note (`TELEGRAM_AI_ENABLED=true`)**: Ananya replies and tests one bounded incoming Telegram reply; verify translation/provenance and exact single reply outbox ID.
9. **Stage 9 — Bounded Live Supplier Research (`Crustdata` / `Olostep`, Optional)**: Execute at most 1 contractor procurement query (`SPONSOR_MAX_REQUESTS_PER_RESEARCH=5`), confirm citation evidence and cached repeat response.
10. **Stage 10 — Manual Gate Reset & Clean Audit Archive**: Immediately restore `SARVAM_SYNTHESIS_ENABLED=false`, `TTS_LIVE_CALLS_ENABLED=false`, `TELEGRAM_OUTBOUND_ENABLED=false`, `TELEGRAM_AI_ENABLED=false`, `TELEGRAM_APPROVED_OUTBOX_IDS=`; cancel temporary drill tasks so permanent Sunrise state remains clean (`npm run demo:verify`).

---

## 4. Human Listening Verification Matrix (`en` / `hi` / `bn` / `ta`)

*Automated Playwright checks in `closure-live-journey.spec.ts` validate DOM state transitions, chunk splitting, cancel/replay, autoplay fallback, and UI responsiveness with synthetic `speechSynthesis` stubs; an operator must verify physical loudspeaker output across all 4 languages:*

| Language | Browser OS Voice Check (Sarvam Off) | Live Sarvam `bulbul:v4-flash` Audio Check (Stage 6–8) | Expected Verification |
|---|---|---|---|
| **English (`en-IN`)** | Tap `Listen` on task card (`SpeechSynthesisUtterance` `en-IN` voice) | Play downloaded `/api/audio/:id` or Telegram voice note | Natural phrasing, no truncation on >350 char reply, clean `Stop audio` & `Listen again`. |
| **Hindi (`hi-IN`)** | Switch UI to `हिन्दी`, tap `Listen` | Hindi task relay / response audio | Accurate pronunciation of numerals/site names; zero Devanagari reading crashes. |
| **Bengali (`bn-IN`)** | Switch UI to `বাংলা`, tap `Listen` (or verify honest `Audio unavailable` if Windows lacks `bn-IN` local voice) | Bengali Sarvam TTS audio check | Either clear Bengali speech OR explicit honest unavailability notice (never silent failure or wrong-language fallback). |
| **Tamil (`ta-IN`)** | Switch UI to `தமிழ்`, tap `Listen` (or verify honest unavailability without `ta-IN` local voice) | Tamil Sarvam `bulbul:v4-flash` Telegram voice note to Kavya | Audible Tamil instructions referencing protected English/site terms accurately. |
