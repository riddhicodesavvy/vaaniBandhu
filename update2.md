> Historical artifact retained for traceability. Its success claims and spending proposals are superseded by the current evidence in [update1.md](update1.md); they are not current release sign-off or provider authorization.

# VaaniBandhu — Autonomous Adversarial Generalization Update (`update2.md`)

## 1. Summary of Work Completed

- **Autonomous Discovery (`feature_inventory.md`)**: Enumerated all 3 roles (`contractor`, `worker`, `hospital`), 14 frontend `#hash` routes, 43 Express API routes (`server/api.ts`), 69 `vb.*` PostgreSQL tables across 44 migrations, voice intents, external providers, and security boundaries.
- **Eliminated Question-Specific Programming**:
  - `server/financial-queries.ts`: Removed hardcoded `1.77`, `850`, and `85000`; generalized to dynamic currency parsing (`mentionedPaise`), arbitrary worker/amount matching, and excluded site-summary queries.
  - `server/voice-queries.ts`: Removed hardcoded demo site names (`kanyakumari|courtyard|business park|green villas`); resolved dynamically against `authorizedSites(p)`.
  - `server/voice-intents.ts` & `server/voice.ts`: Removed hardcoded worker names (`bijoy|kavya|nila|rahul`); added dynamic `vb.worker_profiles` + multilingual possessive wage-privacy guard (`E15` fixed).
  - `server/task-message-intent.ts`: Fixed `"Tell me..."` assistant queries being misrouted as worker task messages; removed hardcoded `ananya`.
  - `server/procurement-voice.ts`: Added `cubic feet`, `cu. ft`, `liters`, and `boxes` unit normalization.
- **300-Scenario Adversarial Dataset & Frozen Held-Out Evaluation**:
  - Generated `generalization_dataset.jsonl` (`seed=20261210`: `120` dev, `90` val, `90` held-out) across all 9 required categories against randomized counterfactual Postgres organizations.
  - Froze & SHA-256 hashed the `90` held-out scenarios in `artifacts/eval/heldout-manifest.json` (`51a66216f6fa327ab5e4a0c3d2705c41020c415464b7d0168a615b871cff6873`) prior to code edits.
  - Ran the frozen `90`-scenario held-out evaluation once (`generalization_results.json`, `generalization_results.csv`): **`61/90` passed (`67.78%`)**, **`29/90` failed** (primarily `22P02` in `business_ops`, `PROVIDER_BUDGET_EXHAUSTED` on uncached/unmapped materials & tasks when Groq budget is expired, and `"Tell me about <Worker>..."` task-vs-directory routing).
- **76-Scenario Live Evaluation (`questions2.md`)**: Executed all 76 scenarios (`C01–C10`, `W01–W12`, `T01–T10`, `P01–P10`, `E01–E16`, `H01–H06`, `V01–V12` including `V06`, `V09`, `V10`). Fixed `E11` and `E15` (`403 DIRECTORY_FORBIDDEN` -> `200` localized wage summary / privacy refusal).
- **Multi-Viewport Visual Acceptance (`visual_acceptance.md`)**: `45` Playwright checks across `360×800`, `390×844`, `768×1024`, `1024×768`, `1440×900`, `1920×1080` (`0` horizontal overflows, `0` page errors) with direct screenshot inspection.
- **Build & Secret Scan**: `npm run typecheck` passed; `npm run build` passed (`4.18s`); `npm run security:scan` passed (`570` files, `0` findings).
