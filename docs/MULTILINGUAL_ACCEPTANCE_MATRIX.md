# Multilingual & Paraphrase Acceptance Matrix

Languages required: English (`en`), Hindi (`hi`), Bengali (`bn`), Tamil (`ta`), plus realistic Hinglish/Tanglish/Banglish code-switching.

## 1. Deterministic Intent, Confirmation, Delegation & Scheduling Generalization

Verified across `tests/audit-reproduction.vitest.ts`, `tests/p0-benchmark.vitest.ts` (200 cases), `tests/multisite-conversation.vitest.ts`, and `tests/acceptance-remediation.vitest.ts`:

| Capability | Paraphrase / Pattern Class | Languages Tested (`E2`) | Negative / Safety Controls Verified |
|---|---|---|---|
| **Spoken Confirmation (`explicitYes`)** | `"Yes, assign it."`, `"Yes, confirm this."`, `"Sure, go ahead"`, `"Okay, confirm"`, `"हाँ, सौंप दें।"`, `"हाँ ठीक है"`, `"হ্যাঁ, বরাদ্দ করুন।"`, `"ঠিক আছে"`, `"ஆம், ஒதுக்குங்கள்."`, `"சரி, ஒதுக்குங்கள்"` | en, hi, bn, ta | `"Yes, if Rahul is free"`, `"Yes tomorrow morning"`, `"Maybe later"`, `"Wait no"` -> all `false` (never auto-commits). |
| **Spoken Cancellation (`explicitCancel`)** | `"Never mind, cancel it."`, `"Forget it"`, `"Discard that"`, `"मत करो"`, `"नहीं करना"`, `"বাদ দিন"`, `"বাতিল"`, `"வேண்டாம்"` | en, hi, bn, ta | Draft cancelled cleanly; memory cleared without mutating domain records. |
| **Delegated Selection (`delegatedSelection`)** | `"Find another painter."`, `"Give it to someone at Sunrise Courtyard."`, `"Pick an available electrician"`, `"Anyone available and qualified..."`, `"किसी और पेंटर को दे दो"`, `"কোনও খালি মিস্ত্রিকে দাও"`, `"காலியாக உள்ள பணியாளருக்குக் கொடுங்கள்"` | en, hi, bn, ta | Named request (`"Assign Rahul the painter tomorrow"`) returns `false` so deterministic worker resolution isn't bypassed. |
| **Relative Schedule & ISO Resolution** | `"Finish by the following afternoon."`, `"Start the following morning."`, `"Extend by 2 days."`, `"It should end by the day after it."`, `"next Saturday"`, `"in 2 days"`, `"in 30 minutes"`, `"tomorrow noon"`, `"2026-12-08T14:30"` | en, hi, bn, ta (`morning/afternoon/evening`) | Unknown ambiguity (`"It should end by the day after it."` without start date) asks clarification instead of guessing timestamps. |
| **Site-Agnostic Worker Inflection Normalization** | Tamil case suffixes (`ராகுலுக்கு/ராகுலை/ராகுலிடம்`), Bengali suffixes (`পেইন্টারকে/র`), Hindi transliterations (`राहुल`, `काव्या`, `बिजॉय`) | en, hi, bn, ta | LLM hallucinated surname not spoken by user returns `[]` rather than silently binding an unintended person. |
| **Multi-Worker Group Assignment** | `"Assign both Rahuls..."`, `"Assign Bijoy and Kavya together..."` | en, hi, bn, ta | Duplicate/missing workers or unrecorded availability block group creation cleanly. |

## 2. Live Model / Speech Boundaries (`E0/E6`)
- **Translation Fail-Safe (`voice.ts`)**: Protected numeric facts (`⟦FACT_N⟧`), native-script guard (`nativeScript[locale]`), and honest `translationNotice[locale]` fallback when offline or unavailable.
- **PWA Accessibility across 4 Locales**: `tests/browser/v2-accessibility.spec.ts` verified all UI screens in `en`, `hi`, `bn`, and `ta` across Contractor, Worker (`bijoy`), and Hospital roles with `scrollWidth <= innerWidth` (`100%` pass in Chromium).
- **Live Groq Whisper STT & Sarvam Synthesis**: Kept disabled / uninvoked in offline/mocked verification runs (`E6` live audio synthesis and Whisper noisy-audio WER require separate bounded live approval).

