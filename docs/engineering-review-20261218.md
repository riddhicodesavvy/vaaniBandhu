# Engineering review checkpoint — 18 December 2026

This branch preserves accumulated VaaniBandhu work for review. It is not a production release. The current operator instruction is repository-only: no deployments/provisioning, additional tool installations, paid-provider calls, force pushes, protection bypasses or merge into main. `vercel.json` disables automatic Vercel Git deployments.

## Changes to review

- Existing task, attendance, wage, leave, procurement and genuine internal incident workflows are retained with their confirmation, privacy, integer-paise and history safeguards. Prior local engineering history remains reachable alongside the original published main history.
- Production-mode startup now validates listener/origin configuration, rejects emulator credentials, validates Firebase configuration and requires an explicit maintained FFprobe path. Liveness is separate from restricted-role/TLS/forced-RLS readiness.
- Dedicated compiled API/worker image excludes development/Python/test/private inputs. A checksum-pinned minimal FFprobe9.1 replaces the legacy production decoder; source/license/build recipe are retained. Its source-only named build context supports already-verified local archives without admitting private workspace artifacts. Final image security/hosting acceptance remains incomplete.
- Two reviewed generated migrations avoid repeated locale-record construction and row-correlated role checks. Scope predicates, own-membership visibility, revocation behavior and forced RLS remain enforced;fresh replay/isolation/performance evidence is preserved.
- New task/revision drafts derive written instruction provenance before payload hashing;unchanged revisions retain their previous source metadata. Historical data is not rewritten. Script-based source labels do not establish Romanized/mixed-language comprehension.
- Worker attendance controls expose pending state and localized loading/retry feedback. Controlled provider fixtures now model strict JSON selection/action-slot stages;existing business questions/assertions remain, with operator-approved replacement of obsolete request counts by exact stage and budget assertions.
- Guarded fixture backup/restore, runtime/decoder checks and isolated local Graphify runner are included. These scripts require their documented local fixtures/tooling;raw evidence and credentials are excluded from Git. Earlier status chronology is preserved in `docs/history/update1-through-20261218.md`.

## Verification

Current remediation: **bulk015 1,038 PASS / 8 FAIL / 0 SKIP**,1,046tests/123files. Of the prior43failures,35nowpass and8live-provider checks remain blocked;0missingoriginalIDs and0newfailingIDs. See [detailed corrections and fixture evidence](test-remediation-20261218.md). The historical checks below retain their original scope and dates.

| Check | Actual result |
| --- | --- |
| Complete bulk015 (current) |1,038passed,8failed,0skipped;1,046tests/123files;exit1 |
| Complete bulk013 (baseline) |996 passed,43 failed,0 skipped;1,039tests/121files;exit1 |
| Comparison with bulk012 |3 resolved failing IDs;0 new failing IDs |
| Full workload cold/warm/concurrentp95 |396.98/415.80/1848.19ms;unchanged3000/1000/3000ms targets |
| Root and web TypeScript |PASS |
| Frontend Vite build |PASS;entry455.27kB,not total transfer |
| Compiled API/worker build |PASS;113source inputs |
| Restricted RLS/directory focused |14/14PASS |
| Fresh migration replay/security advisors |51migrationsPASS;0issues locally |
| New instruction-source regression |pre-fix0/1,corrected focused55/55including related checks |
| Controlled JSON fixtures |27PASS/2FAIL;3 prior failures resolved |
| Settled browser layout/accessibility |49captures,0failures/overflow/axeviolations/consoleerrors |
| Browser recovery |6/6PASS;chunk recovery0APIwrites |
| Four-language customer/task/incident UI |4/4PASS,588captures;before final source-language correction |
| Native decoder actual application checks |8/8PASS in image003;synthetic WAV/Ogg/WebM/M4A,silence/duration/video/malformed cases |
| New image packaging |image005buildPASS;predates final domain change;current image scan/smokeNOTcertified |
| Local logical restore |71/71table fingerprints/security checks match;later51migration checkpoint retained |

Bulk013 resolved the reviewed-draft amendment, multi-turn exact-confirmation and plural Rahul group-reference fixtures. The original complete result and all earlier failures are retained locally. Relevant commands include `npm run typecheck`, `npm run build`, `npm run build:server`, and the guarded `scripts/release/run-isolated-tests.mjs` runner. Full test execution requires the owned restricted TLS database and official synthetic Auth emulator;ordinary local `vitest` without those fixtures is not equivalent. No dependency installation or provider activation is part of this publication task.

The remaining eight live-provider failures are listed in `../update1.md`. Obsolete controlled protocol mocks, missing fixture prerequisites and the underlying instruction/context/procurement defects have been corrected and regression-checked. Real semantic/audio acceptance remains blocked by the pending fresh allowance; passing controlled plans do not establish language understanding. No business assertion,security guard,financial rule,latency target or frozen operator scoring was relaxed. Only obsolete transport expectations were migrated under explicit operator approval, with stricter stage/budget checks.

## Evidence and limits

Raw artifacts live under ignored `artifacts/production-release-20261213` and `artifacts/production-release-20261218` on the operator's machine. They are not available in a fresh public clone. Public source contains the check scripts and this summary;private credentials,account fixtures,recordings,backups and generated reports are not uploaded. Graphify's point-in-time source hashes,commands and limitations are documented separately;its graph is navigation evidence,not correctness proof.

The previous scoped SAST/secret scans and image002 scan are historical checkpoints. Exact staged publication contents and reachable Git history are rescanned for credentials before push. Hosted CI results must be assessed on this draft PR;local checks do not establish hosted CI/CodeQL/DAST or production readiness. Existing CI fixture/setup limitations may still fail and are not bypassed.

No live model,speech,supplier or outbound Telegram verification was performed in this continuation. Budgets/ledgers were not reset. Provider authorization,full human linguistic/device acceptance,durable multi-tenant operations,email delivery,managed backup/PITR,hosting and commercial rollout remain outside this repository-only task.
