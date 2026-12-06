# Central voice workspace and multilingual runtime handover

6 December 2026. This report supersedes the earlier frontend allowance for a voice drawer. It does not declare production or human acceptance GREEN.

## Observed failure and verified correction

The retained main-API log records `/api/voice/transcribe` failing with `TRANSCRIPTION_BUDGET_REQUIRED`, followed by `synthesis_disabled`. Recognition was blocked before a Groq STT request. No Bijoy private conversation turn survived for that blocked capture. Therefore the historical recording's actual transcript, detected language and provider response cannot be recovered from that log, and the old key cannot be identified as its cause.

The supplied 326.8-second screen recording contains an audio track. Actual Groq checks of two 25-second excerpts recognized English narration and code-switching, not the exact reported Bengali question. Those are not claimed as Bengali human speech acceptance. An initial 55-second excerpt was rejected locally by the existing 30-second app recording limit and consumed no provider call.

A separate actual provider-generated Bengali question exposed a Turbo recognition problem: HTTP 200 was followed by rejection of its detected language under the four-language policy. That failed response's raw language field was not retained, so its exact language must not be invented. An auto-detection check using `whisper-large-v3` returned `Bengali` and `আজকে আমার কিকি কাজ আছে।`. The application now uses the verified v3 model, requests `verbose_json`, omits forced input language, validates actual language metadata, and logs sanitized stage/model/status/language metadata. This is real generated-speech verification; human microphone acceptance remains required.

The replacement Groq credential passed a real bounded HTTP 200 greeting check. Replacing it was not proven necessary for the historical failure. Local restart now deliberately loads the current project `.env` rather than inheriting obsolete provider credentials. The persistent spending ledger is unchanged by credential replacement.

## One interface for every role

`web/src/App.tsx` now mounts one persistent voice controller and central `VoiceWorkspace`. The detached conversation component was removed. Contractor, worker and hospital homes share the same microphone, vertical conversation, contextual results and recovery controls. There is no ordinary voice drawer, backdrop dimming or competing home microphone. Record navigation and viewport changes preserve the current conversation; explicit new-context actions and account/scope changes remain deliberate boundaries.

The ready state has a large microphone and compact role shortcuts. Recording reflects actual input level. Processing, clarification, answer, review, execution, completion, speaking and recovery use the same column; longer conversations use a compact microphone below the answer. Audio and business outcomes are separate. One localized audio warning replaces the old stack of repeated notices. Manual text, consent and supporting forms remain accessible secondary controls.

`ConversationResults` selects known components from authenticated structured record shapes: tasks, workers/availability, wage statements, allocations, attendance/leave, sites, procurement requirements, supplier comparisons, handovers and messages. Model text does not generate executable UI. Supporting records preserve previews, confirmations, task revisions, idempotency, scope and existing business services. No database rebuild or new business schema was needed.

Procurement uses the same central conversation; stored site locations drive destination clarification. Missing details are asked one at a time. A compact requirements review precedes research consent. Written forms are collapsed behind manual entry. Supplier spending and contact remain disabled.

## Language and recognition boundaries

Only English, Hindi, Bengali and Tamil are supported. Registered account language controls authenticated UI and responses. Incoming recognized language is a separate value; English speech in a Bengali account does not change the preference. A short-lived signed recognition proof binds the detected language to the exact actor, organization, site and transcript. Changed text or scope cannot reuse it.

All authenticated header/account dropdowns and ordinary profile-correction controls were removed. `/api/me/preferences` rejects every role. Ordinary correction actions are excluded by the server role gate, including assistant tools and old ordinary previews. Telegram `/language` explains the lock without updating the account. Enrollment still chooses an initial preference; existing users are not re-enrolled with a replacement language. Separately authorized administrative recovery remains outside ordinary user workflows.

Native and high-confidence romanized read questions use existing scoped database services. The original utterance remains intact; a routing hint does not replace the transcript. Bengali deadline wording is distinguished from completed-task filtering. Worker material needs do not enter contractor supplier research. Unsupported detected languages are rejected without a business mutation; absent/unreliable language evidence asks for repetition. No confidence scores are fabricated. Actual unsupported-language audio accuracy remains unverified.

## Exact Bengali result and audio

The real database-backed query `আজকে আমার কী কী কাজ আছে?` returned:

> আজ আপনার কোনো নির্ধারিত কাজ নেই।
> আগের ২টি অসম্পূর্ণ কাজের সময়সীমা পেরিয়ে গেছে।

The response then gives the two actual authorized overdue tasks and deadlines using persisted Groq translations. It did not invent a task for today or treat database failure as an empty result. Native-script and romanized queries returned the same authorized task IDs and did not mutate task data.

Actual Sarvam Bengali audio was generated and privately retrieved. A final test on the main app observed native HTML audio `playing` and `ended` events, with playback reaching its real 31.2-second duration. The test wrapped event observation without mocking playback. Input to that answer test was typed; it is not human microphone or human fluency acceptance.

Private/shared history, source-recording consent, original-versus-generated audio labels and existing retention/RLS controls remain. See [the retention policy](CONVERSATION_RETENTION.md).

## Provider readiness and spending

| Capability | Current readiness |
|---|---|
| Groq inference and translation | Primary; replacement credential verified with HTTP 200; existing bounded context and typed tools retained |
| Groq STT | Primary `whisper-large-v3`; real Bengali generated-speech recognition verified; no forced account-language transcription |
| Sarvam | Primary speech; actual Bengali answer generation, private retrieval and native browser playback verified |
| Browser speech | Compatible installed-voice fallback; complete text remains available |
| BazaarLink inference | Adapter and optional Codex profile configured; generation blocked by HTTP 402, insufficient credit |
| Supplier providers / Telegram sending | Disabled; no research spending, supplier contact or external messages performed |

BazaarLink `GET /v1/models` returned HTTP 200 and listed `gpt-5.4-mini`; the older namespaced example was not listed. Installed Codex CLI is `0.174.0-alpha.17`. Its actual `/v1/responses` attempt returned HTTP 402: it could afford zero output tokens. No greeting or function-call round trip succeeded, and no success is claimed. Automatic application failover is disabled until that account can serve requests; the adapter and profile are preserved. An LLM backup is not an STT backup.

The normal global Codex default was preserved. The user-level provider definition and `bazaarlink-backup.config.toml` use `env_key`, with no key in TOML. The bounded check command is:

```powershell
.\node_modules\node\bin\node.exe --import tsx scripts/bazaarlink-codex.mjs
```

That script reads the ignored local credential, runs in an empty workspace, disables model tools, caps each response and reserves the durable allowance before HTTP. Do not retry it while the account has insufficient credit. Direct independent CLI use is outside this application ledger; no unrestricted CLI spending is enabled by the smoke check.

The approved 24-hour manual-demo budget was activated once. Previous acceptance ledgers remain intact. The final remaining allowance and expiry are recorded in `work1.md`; reservations are conservative, including failed upstream attempts. No automatic reset, key-rotation quota evasion or additional paid provider was introduced.

## Verification and human handover

The final focused regression set passed 36/36, including real scoped Bijoy reads, profile-language lock, recognition-proof tampering, source/translation boundaries, deadline handling, task relay, evidence and durable provider caps. TypeScript and the production build passed. Existing nonblocking bundle/import warnings are recorded in the build log. Tests that previously expected ordinary contractor language changes were updated to the new explicit language-lock requirement; assertions now require denial and an unchanged saved preference.

Browser evidence separates actual demonstration records, cached translations, actual paid speech and explicitly labeled visual fixtures. Real mutations were not performed to manufacture completion screenshots. Nine viewport sizes and representative 125%, 150% and 200% CSS zoom were checked for all three roles. Returning from task detail and resizing retained the Bengali conversation. Earlier failed capture reports are preserved; hidden retained headings, an incorrect enrollment selector and premature loading captures, and offscreen lazy-translation capture waits were corrected before final catalogue selection.

See [the final screen catalogue](FINAL_SCREEN_CATALOGUE.md). It is a candidate baseline pending operator approval, not an approved visual lock. The supplied image was a direction reference; all catalogue images are actual application renders.

Human checks still required: Bijoy's actual microphone question on the intended device, Hindi/Bengali/Tamil fluency and accents, genuine unsupported-language audio, physical touch/accessibility, actual Telegram receipt and any separately authorized live supplier research. Synthetic speech and text fixtures do not prove these. No human acceptance or external delivery result has been fabricated.

The main app remains at [http://127.0.0.1:5173/](http://127.0.0.1:5173/). Restart with `npm run app:local` under Node 24 (or the bundled Node command for `scripts/start-app-local.mjs`). Restart the API after private environment changes; live budgets never reset on restart. `work1.md` contains the plan, completed work and checkpoint/evidence notes.

Design references consulted: [Google's single-question and recovery guidance](https://developers.google.com/assistant/conversation-design/questions), [conversation structure](https://developers.google.com/assistant/conversation-design/learn-about-conversation), and [WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html). Provider configuration was checked against [Groq speech documentation](https://console.groq.com/docs/speech-to-text), [BazaarLink Responses](https://bazaarlink.ai/en/docs/responses-api), and [current Codex profile configuration](https://learn.chatgpt.com/docs/config-file/config-advanced).

Final catalogue review: 66 existing application screenshots inventoried, including loaded private history. Corrected the account locked-language label wrapping onto Sign out; the corrected account capture passed, and server/web TypeScript and the production build passed again. Operator approval remains pending.

Final local health: API 3100 and web 5173 both returned HTTP 200 after restarting the API with the final source. Temporary audit servers were stopped. Provider balances were rechecked without extra live calls and remain as recorded above.
