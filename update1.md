# VaaniBandhu — Human-Centric Acceptance Audit & Correction (`update1.md`)

Date: 10 December 2026
Branch: `codex/voice-first-workflow`

## A. Executive Verdict

- **Overall Status:** **YELLOW (Core application, security, financial integrity, Account/History restructuring, Telegram link-state clarity, and deterministic conversational workflows are verified PASS; live LLM/TTS/supplier generation is blocked by expired 48-hour provider budget ledgers).**
- **Principal Blockers:**
  1. Both 48-hour provider budget ledgers (`VB_PROVIDER_BUDGET_ID=9c513507-9b47-43b1-b41f-af3beab68943.json` and `VB_SUPPLIER_BUDGET_ID=e56e2cc2-739d-400c-a463-4056df712ed7.json`) expired on `2026-12-10T00:39:56.803Z` (`2026-12-10 06:09:56 IST`), preventing live Groq generation/translation, Sarvam TTS, and Crustdata/Olostep supplier search until a new bounded allowance is authorized.
  2. Live Telegram outbound delivery remains intentionally disabled (`TELEGRAM_OUTBOUND_ENABLED=false`) and Kavya's Telegram linking awaits her own Telegram account redeeming a fresh `/link` command on `@VaaniBandhubot`.
  3. Manual human microphone acceptance remains excluded per instructions.

## B. Environment and Checkpoint

- **Starting Checkpoint:** `872523a` (`codex/voice-first-workflow`)
- **Running Services:** Frontend `http://127.0.0.1:5173` (Vite dev server), Backend `http://127.0.0.1:3100/api/health` (`{"service":"vaanibandhu-api","status":"ok","simulationOnly":true}`).
- **Test Environment:** Isolated Supabase Postgres fixtures (`VB_AUDIT_ISOLATED=true`) for Vitest; live Chromium via Playwright against `http://127.0.0.1:5173` for human-centric acceptance and screenshots.

## C. Complete Question-and-Answer Matrix

Full 66-scenario trace (`C01–C10`, `W01–W12`, `T01–T10`, `P01–P10`, `E01–E16`, `H01–H06`, `V01–V12`) with inputs, initial responses, root causes, applied fixes, and retest results is recorded in [questions.md](file:///c:/Users/riddh/Downloads/College/vaaniBandhu/questions.md). Summary:
- **Passed after fixes & retest:** `C01–C10` (10/10), `W01–W09`, `W11–W12` (11/12), `T01–T03`, `T08–T09` (5/10), `P01–P05`, `P09–P10` (7/10), `E01`, `E03–E10`, `E12–E13`, `E15–E16` (13/16), `H01–H06` (6/6), `V01–V05`, `V08`, `V11–V12`.
- **Blocked by expired provider budget (`PROVIDER_BUDGET_EXHAUSTED`):** `W10`, `T04–T07`, `T10`, `P06–P08`, `E02`, `E11`, `E14`, `V07`.

## D. Frontend Defect Register

1. **Account Grid Vertical Stretch & Redundant Cards (`S01` -> `S02`):**
   - *Root Cause:* `AccountScreen.tsx` rendered 4 cards (`Private assistant history`, `Your profile`, `Telegram`, `Voice preferences`) in a 3-column grid without `align-items: start`.
   - *Fix:* Moved `ConversationHistory` to dedicated `#history` route, moved `Speak responses automatically` compactly into `VoiceWorkspace.tsx`'s `<details className="voice-options">`, and set `.account-grid` to `repeat(2, minmax(0, 1fr))` with `align-items: start`.
2. **Broken `Recover a draft` Feedback & Expired Session Abort (`useVoice.ts`, `voice-actions.ts`):**
   - *Root Cause:* `listDrafts()` gave zero visual feedback when `[]` was returned; `recoverDraft()` aborted if resetting an already-expired session threw 404; `recoverableConversations()` could list completed procurement sessions (`supplier.researchId`).
   - *Fix:* Added `noDrafts` notice (`"No recoverable drafts are available right now."`), guarded `/voice/session/reset`, filtered out consumed/expired/completed drafts, and returned `summaryText` on incomplete draft recovery.
3. **Telegram Link vs Delivery State Ambiguity (`S07`, `S08`):**
   - *Root Cause:* `AccountScreen.tsx` collapsed `linkedOtherSite` and `polling_unavailable` into `"Not linked"` / `"Delivery unavailable"`.
   - *Fix:* Separated **Link status** (`Linked`, `Linked (<siteName>)`, `Awaiting linking`, `Not linked`) from **Delivery status** (`Connection unavailable`, `Outbound paused for testing`, `Message queued`, `Message delivered`, `Ready`).
4. **Procurement Prompt Spacing (`S17`):**
   - *Root Cause:* `server/procurement-voice.ts:42` appended `' '` before `'?'` when `deliveryWindow` was empty.
   - *Fix:* Only prepend `' '` when `deliveryWindow` is non-empty.

## E. Account and History Restructuring

- **Account Settings (`#account`, `S02`):** Contains only `Your profile` (Name, Role, Organization `Sunrise Constructions`, Active site selector, Registered language `🔒`, `Sign out`) and `Telegram` (Link status, Delivery status, actions).
- **Conversation History (`#history`, `S03`):** Dedicated page accessible from Home shortcut and navigation menu, showing session date/site/title, read-only messages, expandable details (`> 220` chars), once-per-conversation imported provenance notice, `Recover draft` when `recoverable`, and `Return to conversation`.
- **Voice Preferences:** `Speak responses automatically` retained compactly inside `VoiceWorkspace.tsx`'s `<details className="voice-options">`.

## F. Financial Reconciliation

- Preserved Bijoy's Dec 3 historical statement (`49a30c48`: `₹1,009.38` earned, `₹850.00` paid, `₹159.38` balance) and reconciled both erroneous pending allocations (`#77266623` `₹1.77 / ₹850.00` and `#5DD73597` `22s ₹0.00`) as `rejected` (`S12`).
- Contractor totals reconcile identically with individual worker statements: `Earned ₹3,709.38 = Rahul Kumar ₹1,000.00 + Kavya ₹900.00 + Rahul Sharma ₹800.00 + Bijoy ₹1,009.38`; `Recorded paid ₹2,650.00`; `Outstanding ₹1,059.38`.
- `W03`, `W04`, `W05`, `W02`, `W07`, `W11`, and `E09` now answer deterministically with exact paise-backed figures.

## G. Telegram Integration

- **Token & Bot Verification:** Updated `.env` `TELEGRAM_BOT_TOKEN` check (no token printed); `getMe` returned `ok: true`, username `@VaaniBandhubot`, ID `9116991002`.
- **Ananya:** Already linked in `vb.telegram_links` (`id: 5c7df17c-a010-437c-b0b0-3c252132369d`) on `Sunrise Courtyard Residential Project` (`verified_at: 2026-12-04T02:13:34.955Z`, `revoked_at: null`). Previous confusion was caused by `linkedOtherSite` when viewing other sites and `polling_unavailable` replacing `"Linked"` in the UI (`S07`).
- **Kavya:** Her Dec 4 challenge expired unconsumed; no `vb.telegram_links` row exists. Next step for operator/Kavya: sign in as Kavya -> `#account` -> `Link Telegram` -> send `/link <code>` from Kavya's own Telegram account to `@VaaniBandhubot`.

## H. Groq Verification

- **Credential / Model Check (Non-generating):** `GET https://api.groq.com/openai/v1/models` returned **HTTP `200`** (`11` models available, including configured `GROQ_LLM_MODEL=openai/gpt-oss-20b` and `GROQ_WHISPER_MODEL=whisper-large-v3`).
- **Provider Budget Status:** `9c513507-9b47-43b1-b41f-af3beab68943.json` expired at `2026-12-10T00:39:56.803Z` (`06:09:56 IST`), so no live generating inference call was executed.
- **Minimum New Allowance Needed (if live LLM/TTS verification is desired):** `groq_chat: 10 calls` (`12,000` units), `sarvam: 5 calls` (`12,500` units). No API key replacement is needed.

## I. Provider Credit Consumption

- **Live generating calls made during this audit:** `0` Groq LLM, `0` Groq Whisper, `0` Sarvam TTS, `0` Crustdata, `0` Olostep (ledger expired prior to audit; all browser tests ran against deterministic routes and cached/offline behavior).
- **Non-generating checks:** `1` Telegram `getMe` (`200`), `1` Groq `/v1/models` (`200`).

## J. Screenshot Catalogue (`artifacts/human-acceptance/`)

- `S01-account-before.png`: Account page before restructuring (4-card layout with history stretch and truncated org name).
- `S02-account-after.png`: Restructured 2-card Account page (`Your profile` + `Telegram`, clean alignment).
- `S03-history-page.png`: Dedicated `#history` Conversation History page.
- `S05-recover-draft.png`: Draft recovery/cancellation state on Home workspace.
- `S07-ananya-telegram.png`: Ananya's verified Telegram connection on Sunrise Courtyard (`Link status: Linked (connection unavailable)`, `Delivery status: Connection unavailable (polling paused)`).
- `S08-kavya-telegram.png`: Kavya's Tamil Account & Telegram linking view.
- `S12-bijoy-wages.png`: Reconciled Wage Management page (`₹3,709.38 / ₹2,650.00 / ₹1,059.38`, Bijoy Dec 3 `₹1,009.38 / ₹850.00 / ₹159.38`).
- `S14-rahul-disambiguation.png`: Rahul Kumar vs Rahul Sharma disambiguation response.
- `S15-questions-inbox.png`: Unified Contractor Questions inbox showing Bijoy's wage question and Kavya's Tamil task question.
- `S17-procurement.png`: Multi-turn procurement clarification (`10 bags cement` -> `Sunrise Green Villas (Kanyakumari)` -> `2026-12-11`).
- `S19-topic-switch.png`: Procurement-to-attendance topic switch.
- `S21-hindi-worker.png`, `S22-bengali-worker.png`, `S23-tamil-worker.png`: Native Hindi, Bengali, and Tamil worker views.
- `S24-hospital.png`: Lotus hospital coordinator simulated handover view.
- `S26-mobile-account.png`, `S26-mobile-history.png`, `S26-mobile-wages.png`, `S26-mobile-questions.png`: `390×844` mobile views (`scrollWidth <= innerWidth`, zero horizontal overflow).

## K. Regression Results

- **TypeScript & Production Build:** `npm run typecheck` and `npm run build` passed (`0` errors).
- **Secrets Scan:** `npm run security:scan` scanned `559` files (`0` findings).
- **Vitest (`14` mandatory + audit suites, `--no-file-parallelism`, `VB_AUDIT_ISOLATED=true`):** **`14/14` suites, `90/90` tests passed, `0` failed, `0` skipped** (`security-hardening` `6/6`, `date-time-boundaries` `2/2`, `api` `12/12`, `data-scope` `6/6`, `provider-budget` `2/2`, `telegram-linking` `6/6`, `local-demo-guard` `4/4`, `attendance-leave-closure` `4/4`, `attendance-wage-agreements` `10/10`, `conversation-isolation` `8/8`, `procurement-execution-p0` `11/11`, `held-out-generalization` `11/11`, `financial-integrity` `4/4`, `usability-corrections` `3/3`). *(Note: `tests/held-out-generalization.vitest.ts` mocks `provider-budget.ts` so offline mocked-Groq tests remain independent of expired ledger timestamps.)*
- **Playwright Security Test:** `tests/browser/security-access-control.spec.ts` (`1 passed`).

## L. Remaining Concerns

- **External Blockers:** Expired 48-hour provider budget ledgers block live Groq/Sarvam/Crustdata/Olostep calls (`W10`, `T04–T07`, `T10`, `P06–P08`, `E02`, `E11`, `E14`, `V07`).
- **Telegram:** `TELEGRAM_OUTBOUND_ENABLED=false`; Kavya's `/link` redemption requires her own Telegram account.
- **Excluded:** Live human microphone audio capture.

## M. Final Handover

- **URLs:** Frontend `http://127.0.0.1:5173`, Backend `http://127.0.0.1:3100/api/health`.
- **Operator Next Actions:**
  1. Authorize a minimal new provider budget ledger if live Groq/Sarvam/supplier calls are needed for demo recording.
  2. Have Kavya redeem a fresh `/link` command on `@VaaniBandhubot` from her Telegram account.
  3. Complete manual microphone acceptance on a physical device.
