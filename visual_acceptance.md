> Historical artifact retained for traceability. Its success claims and spending proposals are superseded by the current evidence in [update1.md](update1.md); they are not current release sign-off or provider authorization.

# VaaniBandhu — Multi-Viewport Visual Acceptance Report

## 1. Automated & Visual Inspection Coverage

- **Script**: `scripts/eval/visual-check.mjs` (Chromium via Playwright against `http://127.0.0.1:5173`).
- **Viewports tested**: `360×800`, `390×844`, `768×1024`, `1024×768`, `1440×900`, `1920×1080`.
- **Routes inspected**: `#voice`, `#home`, `#operations`, `#wages`, `#workforce`, `#procurement`, `#account`.
- **Accounts inspected**: Contractor (`Ananya`), Worker BN (`Bijoy`), Worker TA (`Kavya`), Hospital (`Lotus`).
- **Metrics**: `VISUAL_CHECKS=45`, `OVERFLOWS=0` (`scrollWidth <= innerWidth + 2`), `PAGE_ERRORS=0`.

## 2. Direct Screenshot Inspection Findings

1. `artifacts/visual/contractor-1440x900-voice.png`: Dark navy voice-first layout with centered blue microphone orb, 5 clean shortcut tiles (`Tasks`, `Site team`, `Wages`, `Waiting for review`, `Procurement`), and bottom action links (`Recover a draft`, `Conversation history`, `Type instead`, `Settings`). Zero text clipping or overflow.
2. `artifacts/visual/contractor-360x800-voice.png`: Clean 2-column responsive shortcut grid on 360px mobile width; zero horizontal overflow.
3. `artifacts/visual/contractor-1440x900-wages.png`: Displays reconciled totals (`Earned ₹3,709.38`, `Recorded paid ₹2,650.00`, `Balance ₹1,059.38`, `Overtime 1 hour`), worker filter, date pickers, and individual worker cards (`Rahul Kumar`, `Kavya`, `Rahul Sharma`). Minor observation: `Wage allocation requests` shows `...` briefly while async allocations load.
4. `artifacts/visual/bijoy-390x844.png`: Full Bengali localization (`আজ আপনার কী সাহায্য দরকার?`, `কথা বলতে চাপুন`, `আমার কাজ`, `মজুরি`, `হাজিরা ও ছুটি`, `প্রশ্ন`) with zero English bleed-through or overflow.
5. **Test-timing fix applied during inspection**: Initial capture (`kavya-390x844.png`) caught the `"Loading your workspace..."` transition state before `/api/workspace` completed; updated `visual-check.mjs` to wait for workspace hydration before capturing loaded views.
