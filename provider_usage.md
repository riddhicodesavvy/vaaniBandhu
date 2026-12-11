> Historical artifact retained for traceability. Its success claims and spending proposals are superseded by the current evidence in [update1.md](update1.md); they are not current release sign-off or provider authorization.

# VaaniBandhu — Provider Usage, Verification & Budget Ledger Report

## 1. Live Provider Key Verification (Minimum-Call Check)

- **Groq API Key (updated in `.env` without printing or committing secret)**:
  - `GET https://api.groq.com/openai/v1/models` -> **HTTP 200** (`11` models listed, non-generating).
  - `POST https://api.groq.com/openai/v1/chat/completions` (`model: openai/gpt-oss-20b`, `max_tokens: 16`, prompt `"Reply with OK"`) -> **HTTP 200** (authentication & quota active; `choices[0].message.content` was empty at `max_tokens: 16` because reasoning tokens consumed the 16-token cap).
  - **Total verification calls**: 1 non-generating models call + 1 minimal 16-token inference call.

## 2. Application-Level Budget Ledger Status

- Existing `.secrets/` `ProviderBudgetLedger` files (`9c513507-9b47-43b1-b41f-af3beab68943.json`, `e56e2cc2-739d-400c-a463-4056df712ed7.json`) **expired at `2026-12-10T00:39:56.803Z` (`06:09:56 IST`)**.
- Per security and spending-guard rules, expired ledgers were **not** silently reset or bypassed.
- Inside VaaniBandhu (`server/provider-budget.ts`), calls that require Groq, Sarvam, Crustdata, or Olostep fail closed with HTTP `503 PROVIDER_BUDGET_EXHAUSTED` while deterministic reads, database records, and manual UI controls remain 100% functional.

## 3. Proposed Consolidated 48-Hour Bounded Testing & Demo Allowance

To unblock live LLM fallback, STT, TTS, and supplier discovery for final demonstration recording, authorize one consolidated 48-hour ledger:

| Provider / Capability | Proposed 48h Ceiling | Purpose |
|---|---:|---|
| Groq conversational inference (`openai/gpt-oss-20b`) | 300 requests | Ambiguous natural-language routing & translation fallback |
| Groq speech transcription (`whisper-large-v3`) | 200 requests (<= 60s each) | Multilingual voice-note STT |
| Sarvam speech synthesis (`bulbul:v3`) | 500 requests (<= 200,000 chars) | EN/HI/BN/TA audio playback |
| Crustdata search | 15 requests | Live supplier discovery |
| Olostep search | 15 requests | Live web supplier search |
| Olostep scrape | 30 requests | Live supplier contact/evidence extraction |
