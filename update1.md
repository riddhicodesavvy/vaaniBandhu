# VaaniBandhu — GitHub review status

Updated 19 December 2026. **35 of the original 43 failing tests now pass. Eight live-provider tests still fail because live verification is not authorized. Not production ready.**

Draft PR: https://github.com/riddhicodesavvy/vaaniBandhu/pull/1

Branch: `codex/review-current-changes-20261218`. GitHub updates only; no deployment, provisioning, new tools, paid provider traffic, force push or merge into main. Automatic Vercel Git deployments remain disabled.

Code/fix checkpoint: `35e193259254659db625c2b4b7042ad6719371be`, pushed to the same open draft PR. Exact publication scan:778Gitblobs/0findings;reachable history:67commits/0leaks. Final documentation receipt is scanned separately before push.

## Local database repair —19 December

The hosted application schema now has49applied migrations. Five existing functional migrations were applied atomically after a private57.99MB checkpoint. All pre-existing business fields/rows across69tables were preserved;the ledger gained5expected versions and132existing incidents gained matching initial history events. Two unrelated directory-performance/policy migrations remain pending. No data reset or destructive migration.

Readiness now verifies the actual app TLS socket, certificate identity and verification settings;only the configured project session-pooler route can use a separate backend TLS termination. Direct TLS,restricted-role/no-bypass and six forced-RLS requirements remain. Controlled tests5/5 and TypeScript pass. Hosted empty-scope RLS reads expose0records;history UPDATE is denied42501. New functions have pinned search paths and no PUBLIC execution.

App restarted: [localhost:5173](http://localhost:5173/),frontend/APIhealth/database-readiness allHTTP200. Paid providers and outbound integrations remain off. Docker is unavailable,so the local direct-database integration/full suite was not rerun;the earlier full-suite result below retains its original scope.

## Current verified result

- Complete final-source **bulk015:1,038 PASS / 8 FAIL / 0 SKIP**, 1,046 tests across123files, exit1. Baseline bulk013:996PASS/43FAIL/0SKIP. Comparison maps every original failure, including two documented transport-only test-title changes:35resolved,8remaining,0missing,0newfailingIDs. Seven new regression cases also pass.
- Root/web TypeScript, frontend Vite build and compiled API/worker build pass. All656non-Markdown files in the frozen test snapshot match the working source; documentation receipts were updated afterward.
- Full-run workspace p95 cold634.90/warm436.47/concurrent2158.17ms, within unchanged3000/1000/3000ms limits. Owned local TLS database, restricted role, official Auth emulator; synthetic20workers/3sites/12requests/3SSE/pool4. This does not certify hosted or large historical-volume performance.
- Focused checks:61/61 initial controller/domain closure;114/114 edited safeguards;84/84 replay compatibility. Counts overlap and are not summed. Transcript evidence reproduces1PASS/3FAIL before correction and passes4/4 afterward; related speech suite17/17PASS.

## Changes

Fixed inherited task focus, exact instruction passage edits with scoped/versioned review and immutable history, bounded repair of omitted instructions, authorized ambiguity candidates, procurement site/exact-time preservation and corrected-day consistency, honest provider-disabled replies, and idempotent saved research replay including older sessions. Added dominant-script contradiction rejection without rewriting detected language.

Obsolete controlled transport fixtures now use strict selection/action-slot stages with explicit per-request budget assertions. Mutation count expectations were migrated with operator approval; business, privacy, financial, confirmation, performance and scoring assertions remain. Missing prerequisites use real isolated shifts/tasks/facility memberships. Injected semantic plans prove state-machine behavior, not live language understanding. Original external questions/datasets/scoring are unchanged.

See [remediation evidence](docs/test-remediation-20261218.md), [earlier engineering review](docs/engineering-review-20261218.md) and [Graphify scope](docs/graphify-analysis-20261218.md). Failed reproductions, full results, comparison and source manifests remain in ignored local artifacts; private recordings, accounts, credentials and database backups are not published.

## Remaining eight failures / external blocker

- `multilingual.vitest.ts`: live en STT decodes the labelled synthetic Sarvam sample.
- `multilingual.vitest.ts`: live hi STT decodes the labelled synthetic Sarvam sample.
- `multilingual.vitest.ts`: live bn STT decodes the labelled synthetic Sarvam sample.
- `multilingual.vitest.ts`: live ta STT decodes the labelled synthetic Sarvam sample.
- `multilingual.vitest.ts`: Bengali machine wage readback preserves exact verified INR values and supplies real speech.
- `multilingual.vitest.ts`: the earlier Tamil default-persona sample cannot forward incompatible-script text into tools.
- `voice.vitest.ts`: live Groq proposes a typed directory read using real scoped records.
- `voice.vitest.ts`: live Groq prepares a fully specified task and the shared service commits only after explicit confirmation.

The offline runner intentionally disables real providers. Actual failures include disabled semantic interpretation, TRANSCRIPTION_BUDGET_REQUIRED, and Bengali translation fallback failing the unchanged exact-amount/speech assertions. These are failures, not skips or accepted passes. The new transcript guard has offline evidence; it does not substitute for the real Tamil-provider check. Additional defects may appear when live verification becomes authorized.

A fresh separately bounded allowance was requested and remains unanswered: up to10Groqchat calls/12,000outputtokens,8transcriptions/35secondseach,12Sarvamchunks/4,800characters. No live calls were made and no existing ledger was reset. The supplied new primary key is confined to ignored local configuration; it has not been live-tested.

## Other unchanged limitations

Native-human/device and independent linguistic acceptance, hosted CI/DAST, final-current-source container scan/smoke, durable multi-tenant operations/storage/quotas, complete email/customer lifecycle, managed recovery and hosting remain incomplete. Earlier browser and decoder evidence is historical and does not certify these latest changes. No hosting deployment or production-readiness claim. Your separate README edit remains local and is excluded from this fix commit. Publication contents/history are secret-scanned before push; final receipts are in work1.md and the draft PR.
