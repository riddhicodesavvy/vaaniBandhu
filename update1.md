# VaaniBandhu — GitHub review status

Updated 18 December 2026. **Development snapshot; 43 tests still fail. Not production ready.**

The operator changed the goal to **GitHub updates only**. No deployment, infrastructure provisioning, new tool installation or paid-provider use is authorized for this task. Automatic Vercel Git deployments are disabled in `vercel.json`. Do not merge into `main` without approval.

Review branch: `codex/review-current-changes-20261218` in `riddhicodesavvy/vaaniBandhu`. Both the existing local history and remote `main` history are preserved. See [detailed verification and limitations](docs/engineering-review-20261218.md), [Graphify analysis](docs/graphify-analysis-20261218.md) and [historical status archive](docs/history/update1-through-20261218.md).

## Verified results

- Complete current-source **bulk013: 996 PASS / 43 FAIL / 0 SKIP**, 1,039 tests,121 files. Compared with bulk012:3 failures resolved,0 new failing IDs. This is a failing full run, not a release PASS.
- Unchanged full-run workspace workload: cold396.98/warm415.80/concurrent1848.19ms; targets3000/1000/3000ms. Local synthetic20workers/3sites/12concurrentrequests/3SSE/pool4;not hosted or large historical-volume certification.
- Root/web TypeScript, Vite production frontend build and compiled API/worker build pass. `git diff --check` passes.
- RLS/directory focused14/14;51migration fresh replayPASS;local security advisors0issues. No hosted migrations.
- Source-language regression fails against hash-verified pre-fix code and passes after correction;related real-DB/audio/canonical checks55/55. New drafts record instruction script independently of reply language before review/hash;prior revisions are retained. Romanized/mixed-language identification is not established by script counting.
- Updated UI:49/49 settled captures,0overflow/axeviolations/JavaScript errors;6/6 recovery checks. Four-language local onboarding/manual first-task/genuine-incident journeys:4/4,588captures. These browser snapshots predate the final source-language change;not native-human, live-provider or hosted acceptance.
- Decoder: officialFFmpeg9.1 source signature/checksum verified;actual application validator8/8 synthetic cases in nonroot/network-none image003. Source-context image005 builds. Latest domain source was compiled afterward;final-current-source image vulnerability scan/container smoke remains unverified. Historical image002 clean scan does not certify the new image.
- Credential scans:working-copy773files0findings;first exact staged Git-blob snapshot773files0Gitleaks findings. Reachable publication-history Gitleaks scan also reports0findings. Documentation updates are rescanned before publication;detailed receipts are in work1.md/PR.

## Remaining failures and limitations

| Test file | Failed |
| --- | ---: |
| acceptance-remediation | 18 |
| conversation-isolation | 4 |
| held-out-generalization | 6 |
| multilingual | 6 |
| p1-remaining | 2 |
| procurement-execution-p0 | 2 |
| v2-voice | 2 |
| voice | 3 |

Failures include obsolete controlled fixtures, disabled/unauthorized live semantic/audio paths, a simulation fixture providing one facility where three are asserted, and an unchanged legacy one-request assertion observing the current two-stage mutation protocol. They remain failures;not all are proven fixture-only defects. Frozen operator questions/scoring were not changed in this continuation.

Live linguistic/STT/TTS/supplier acceptance, native-human/device review, per-tenant durable quotas/jobs/uploads, complete email/customer lifecycle, hosted CI/DAST, managed recovery/retention and hosting remain incomplete. Optional local Python speech dependencies have historical findings and are excluded from the new runtime image;not certified safe. No Groq key is requested and no expired usage ledger was reset.

Local recovery restored the verified16December backup plus later migrations;newer unbacked tmpfs records are not claimed recovered. New checkpoint and restore rehearsal matched71/71tables;subsequent51migration checkpoint is preserved. Raw private fixtures,credentials,databases,backups,browser captures and generated Graphify outputs remain ignored/local and are not published.
