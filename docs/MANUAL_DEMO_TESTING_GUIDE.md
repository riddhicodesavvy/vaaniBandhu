# Manual demonstration testing guide

Use only the eight accounts in the private local guide `.secrets/PERMANENT_DEMO_ACCOUNTS.md`. Start at http://127.0.0.1:5173/. Choose the matching preset, enter its private password and sign in normally. All actions below use fictional data. Sign out between roles; the browser never impersonates another role.

Before a new rehearsal, run `npm run demo:seed` to resume unchanged scenarios, or explicitly reset as documented in `PERMANENT_DEMO_ENVIRONMENT.md` when fresh dates/decisions are needed. Seed never runs at startup. Do not reset during judging or while another person is editing. The current run/record IDs are in ignored `artifacts/permanent-demo/manifest.json`.

Text commands may use Groq; microphone transcription and live supplier research may use existing provider credits. For a zero-provider rehearsal use the visible forms and controls. Sarvam and all live synthesis remain off until the owner manually activates both gates. Do not interpret text fallback as generated audio. No live calls are needed to explore the prepared prerequisites.

## Session 1 — Contractor account

Sign in as Ananya (`ananya@demo.com`, English).

1. Check the organization/site heading, fictional-environment notice and exactly four workers. The directory must distinguish Rahul Sharma/Painter and Rahul Kumar/Electrician. No older cohort should appear in scope navigation.
2. Open Work. Inspect the seven prepared tasks. Leave the main paint assignment actionable and the electrical assignment uncleared. The separate paint sample is submitted, ready for verification/rework.
3. For optional voice/typed-model testing, say “Assign Rahul a painting sample inspection tomorrow from 10 to 11.” Expect a worker clarification. Specify “Rahul Sharma, the Painter”; supply “Block A courtyard; inspect the fictional sample with the supervisor.” Check exact identity, local date/time, location and instruction before confirming. Cancel if any value is wrong. Repeating confirmation must not duplicate the assignment. The new-task form is the zero-provider fallback.
4. In site operations, request Painter recommendations for tomorrow 10–11. Before step 3 is committed, Rahul Sharma is eligible; afterward, an assignment-conflict reason is the correct result. The recorded reasons should be visible. A second overlapping task or shift must reject. Kavya's unavailable window is two days after the run's date, 08:00–12:00 Chennai time.
5. Review Bijoy's blocked masonry task and cement stock. Open Suppliers & procurement; inspect cement and cable comparisons. Both must say fictional fixture, with no verified price/contact. Approve cement only after acknowledging uncertainties; reject cable with a reason. Both decisions are internal; neither purchases anything. Use reset before replaying consumed decisions or stale snapshots.
6. Review Kavya's Block C extension request. Approve or reject with a reason; extension approval must recheck scheduling conflicts. Inspect her Tamil message and use the explicitly labelled translation control only if approved to use provider credits.
7. Review Rahul Kumar's wrong-assignment request. Resolve it with a reason. Confirm the workflow does not silently transfer the task to another worker; a corrected assignment would be a separate action.
8. Open attendance. Bijoy's report records 600 minutes and should await supervisor verification unless an earlier same-day rehearsal already verified it. Other completed attendance is separate from wages.
9. Open wages after a fresh sign-in if asked. Hourly equivalents are ₹100, ₹125, ₹106.25 and ₹112.50. Bijoy's recorded one overtime hour conflicts with two reported overtime hours. Reply, review attendance, then correct the wage using a new confirmed version if appropriate. Resolve the dispute separately. Read the version history; recorded payment is bookkeeping, not a transfer.
10. Open the submitted paint sample. Choose verify or rework and review the exact recipient. On the group task, explicitly switch between Bijoy and Kavya; actions must apply only to the selected assignment.
11. Leave electrical clearance unapproved until Rahul Kumar completes comprehension in Session 3. Then return as Ananya, review the actual training record and give separate physical-clearance confirmation. Comprehension alone must not enable start.

## Session 2 — Rahul Sharma, Painter

Sign in as `rahul1@demo.com`, English. Open the Block A courtyard sample/preparation task. Acknowledge, start and report progress using the existing controls. Select an entirely fictional PNG, preview it, upload explicitly and view it privately. The existing generated local sample `artifacts/manual-demo/fictional-colour-board.png` can be used; never upload a real person's photo. Upload must not submit or complete the task. Submit separately; Ananya then verifies/reworks it. Check own attendance and wages. Another worker's wage or facility queue must remain unavailable.

## Session 3 — Rahul Kumar, Electrician

Sign in as `rahul2@demo.com`, Hindi. Open the electrical observation task. Acknowledge, read the approved checklist and explain use of protective equipment, staying outside the restricted area and obtaining supervisor clearance. Record comprehension using the existing teach-back control. Attempt start before Ananya's clearance: expect rejection. After her independent approval, start may succeed for the current revision. Change/revoke/revise tests require renewed comprehension/clearance as appropriate. This is an observation-only fictional drill; do not perform electrical work.

Read the separate wrong-assignment request and its contractor response. If replayed from a clean scenario, report the mismatch without attempting another trade. Test Hindi transcript/meaning only under approved voice use; use forms for the no-provider route.

## Session 4 — Bijoy, Mason

Sign in as `bijoy@demo.com`, Bengali. The Block B task starts blocked by a cement shortage. Review the recorded blocker and ask the supervisor for assistance through a task clarification/message. In a clean new task, pause/report a shortage using the same existing lifecycle controls; do not make duplicate blocker records solely to populate a dashboard. Check attendance, overtime and the open wage dispute. After Ananya's review, inspect the response/correction history. Wages must remain own-scope only.

Open the common-area group task. Acknowledge and progress only Bijoy's assignment. Submit independently; Kavya's assignment must remain unchanged.

## Session 5 — Kavya, Carpenter

Sign in as `kavya@demo.com`, Tamil. Inspect the active Block C formwork-preparation task, existing extension request and Tamil task message. Read Ananya's decision. Request another extension only with a current task/revision and a nonconflicting schedule; every mutation requires its exact preview. Check the later unavailable period. Progress and submit Kavya's group assignment independently. Inspect the unpaid fictional wage balance; no money moves.

## Session 6 — Lotus Care Hospital

Sign in as `lotus@demo.com`, English. Open the simulated handover queue. Record receipt; acceptance, transport and arrival must remain unchanged. Then record acceptance separately, transport only as a fictional verified drill, and arrival as a separate event. Unknown identity, diagnosis and vital signs must stay unknown. Request additional information through the supported control.

Transfer initiation is currently contractor-only. Sign out, return as Ananya, open site operations and transfer the chosen Lotus handover to Riverside with a fictional reason. A hospital account cannot initiate this operation directly; do not present it as implemented. No dispatch or hospital contact occurs.

## Session 7 — Riverside Medical Centre

Sign in as `riverside@demo.com`. Review its prepared scenario or the new transfer, acknowledge and accept separately. Confirm transport/arrival do not update merely because receipt was acknowledged. A direct request for an unrelated Eastgate-only handover must be denied or absent; inherited incident visibility follows existing facility-transfer rules, so previously assigned related records are not automatically unrelated.

## Session 8 — Eastgate Clinic

Sign in as `eastgate@demo.com`. Review the alternative fictional receiving scenario. Check the facility name and simulation labels. Ananya can inspect recorded simulated availability when considering another transfer. Availability is a seed fixture, not a live capacity check. Verify isolation from unrelated facility records and workforce/payroll controls.

## Sponsor and reliability demonstration

- Crustdata: Ananya → Suppliers & procurement → requirements for cement in Chennai. Explain discovery criteria and stored evidence. Use the prepared fixture without calling the provider; current live discovery is a separate, credit-consuming step.
- Olostep: show supplier evidence/missing values and source timestamps. Do not call a seeded fixture a scraped site. A live verified website research run requires separate authorization.
- n8n: inspect the existing local UI at http://127.0.0.1:5678/. Keep the P1 schedules inactive and preserve the existing active P0 dispatcher. Existing P1 internal workflows are `vbP1procurement`, `vbP1materials`, `vbP1assignments`, `vbP1wages`, `vbP1hospital` and `vbP1internal`. Under an approved internal manual run, execute the relevant reminder and then internal dispatch, inspect sanitized stored-in-app results and repeat to show deduplication. Do not activate external sending or schedules.
- Keploy: show `docs/KEPLOY_INTEGRATION_REPORT.md` and retained `artifacts/p1/docker/` evidence. Historical latest accepted replay was 29/29; no fresh replay is claimed by showing that report. To reproduce in the isolated Docker environment use `npm run keploy:setup`, then `npm run keploy:replay`. Preserve accepted cases; do not record over them or change host trust. Setup builds local test images and starts an isolated real TLS database; it is not a provider/live-delivery test.
- Sarvam: explain Sarvam → supported authorized browser voice → text. No automatic key test. Only after manual owner activation, use one short fictional sentence per approved language and listen for the full response. Stop/reset both live flags afterward. This guide does not authorize calls or credit consumption.
Telegram long polling is active in linking-only mode. Paid AI and outbound remain disabled until separately authorized.

## Record results and reset

For each case record date/device, account/language, screen, transcript (if used), expected preview, before/after record state, actual error and pass/fail. Keep screenshots and IDs under ignored `artifacts/permanent-demo/`; never record passwords, access tokens or real people. Test keyboard/focus, 320/390/768px layouts, microphone denial, speech stop/repeat and missing local voices. Automated layout success does not establish physical Android/iOS, human pronunciation or accessibility acceptance.

At the end, use the explicit reset command only when a fresh scenario is wanted. It keeps the eight identities and all histories. A reset is not needed merely to restart API/web/worker. Manual testing is allowed to discover bugs: record them before resetting, then fix within the feature freeze.
