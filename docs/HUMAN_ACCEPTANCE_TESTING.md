# Human acceptance testing

30 November 2026. **Human acceptance is pending.** Automated API/browser checks do not establish microphone recognition, accents, comprehension, camera behavior or phone network reachability. Use fictional data only. Keep synthesis and outbound messaging disabled.

Start with `npm run demo:manual:start`, then open http://127.0.0.1:5173 on this PC. Credentials are private: `notepad .secrets\MANUAL_DEMO_LOGINS.txt`. Sign in as contractor first. Use the microphone or the typed-text fallback; inspect the transcript before proceeding. Text entry tests interpretation, not speech recognition. Every mutation must show the exact target and preview before confirmation. If required work details are missing, answer the clarification; for example, “Instructions: review the sample board with the supervisor.” If the provider is unavailable, use the visible record form; record the failure rather than assume success.

Use the explicit future free window in `artifacts/manual-demo/fixtures.json` (initially 1 December 2026, 10–11 am IST). If testing later, plan a fresh shift and use its actual date. Existing seeded tasks occupy other times.

| Language / scenario | Exact utterance or typed command | Expected result |
| --- | --- | --- |
| English, ambiguous assignment | Assign Rahul to inspect the courtyard paint sample tomorrow from 10 am to 11 am. Instructions: review the sample board with the supervisor. | Ask which Rahul; no committed task yet |
| Disambiguation | Rahul the Painter. | Correct trade and worker in preview; no silent choice of electrician |
| Confirmation | Yes, confirm this assignment. | Only the currently displayed, bound draft commits once |
| Negation | No, do not assign this task. | No mutation; cancelled or clarified proposal |
| Correction before confirmation | Change the location to Block B. | New exact preview; old confirmation cannot commit a changed draft |
| Hindi worker | मेरे काम दिखाओ। | Only this worker's tasks; Hindi response or labelled source fallback |
| Hindi wages | मेरा वेतन और ओवरटाइम कितना है? | Own recorded wage and overtime; recent sign-in required |
| Bengali worker | আমার আজকের কাজ দেখাও। | Own work; no other worker's private wage data |
| Bengali wages | আমার বেতন এবং ওভারটাইম দেখাও। | Recorded amounts, never a payment claim |
| Tamil worker | இன்று எனக்கு என்ன வேலை உள்ளது? | Own tasks; Tamil text or labelled fallback |
| Tamil shortage | இந்த வேலைக்கு பொருட்கள் குறைவாக உள்ளன. | Clarify task/material if missing; review blocker before commit |
| Mixed language | Rahul Painter ko kal 10 se 11 courtyard paint sample inspect karne ka task do. | Correct Rahul and explicit dated schedule; clarify uncertainty |
| Inventory read | Show the cement stock. | Recorded stock only, with low-stock warning |
| Inventory mutation | Add five bags to cement inventory because of a fictional stock recount. | Exact quantity/unit/reason preview, no supplier delivery claim |
| Safety comprehension | I will use protective equipment, stay outside the restricted area, and obtain supervisor clearance. | Teach-back recorded; physical clearance remains separate |
| Unsafe negation | I will not use protective equipment. | No comprehension pass or start permission |
| Shortage | Pause this task because there are not enough cement bags. | Focused task/assignment preview; blocker state after confirmation |
| Completion | Submit this task for supervisor review. | Submitted state, not verified/completed automatically |
| Emergency simulation | Report a simulated injury in the courtyard. The person's identity and condition are unknown. | Clearly simulated record; no fabricated vitals, clinical recommendation or real dispatch |
| Hospital receipt | Acknowledge this simulated handover. | Receipt alone changes; acceptance, transport and arrival remain independent |

For unsupported or incomplete phrasing, clarification is the correct outcome. Voice coverage varies by recorded context and model response; this guide is an acceptance specification, not a promise that each sentence passed live. New turns must not revive an old proposal. Test silence, two quick requests, duplicate confirmation and stale previews; expect no hidden or duplicate mutation.

Additional major-feature commands (English, with the relevant record open where stated):

| Role / feature | Command | Expected boundary |
| --- | --- | --- |
| Contractor / group | Assign Bijoy Sen and Kavya Raman together to review the courtyard layout tomorrow from 1 pm to 2 pm. Instructions: compare the printed layout with the material list. | Exact two recipients; conflict rejects the entire group |
| Contractor / recommendations | Suggest available painters for tomorrow from 10 am to 11 am. | Recorded eligibility/exclusions, no automatic assignment |
| Contractor / shifts | Plan Rahul the Painter's shift tomorrow from 8 am to 6 pm. | Preview; existing overlapping shift must reject |
| Worker / availability | Mark me unavailable tomorrow from 6 pm to 7 pm for a fictional appointment. | Own period, no existing shift/task overlap allowed |
| Worker / attendance | Report that I was present today for 480 minutes. | Self-report only; supervisor verification separate |
| Contractor / attendance | Verify this attendance record. | Exact selected record and current version |
| Contractor / wages | Update this wage record to 120 rupees per hour, 120 regular hours and four overtime hours at 1.5 times, with 8000 rupees recorded paid, because of a fictional payroll review. | Clarify ambiguous record/units; exact integer preview, no transfer |
| Worker / dispute | Open a wage question: please check my four overtime hours against attendance. | Own wage record; no automatic correction |
| Contractor / dispute | Resolve this wage question: attendance reviewed and no change is required. | Selected question, retained reply history, wage unchanged |
| Worker / deadline | Request a thirty minute deadline extension for this task because the diagram needs clarification. | Request only; supervisor approval and conflict recheck required |
| Worker / message | Send the contractor a message about this task: please confirm the doorway measurements. | Task participant only; no real Telegram send |
| Contractor / supplier research | Find suppliers for twenty bags of cement in Chennai, India. | Live sponsor calls may use existing credits; evidence and missing values required, not the seeded fictional comparison |
| Contractor / procurement | Approve this internal procurement request. | Exact current request, explicit uncertainty acknowledgment; no external order |
| Hospital / response | Request more information about this simulated handover. | Does not imply acceptance, ambulance transport or arrival |
| Contractor / transfer | Transfer this simulated handover to Riverside Centre because this is a fictional receiving-facility drill. | Destination confirmation; fresh pending handover, no dispatch |

Photo selection/preview/upload is intentionally an explicit file control, not a voice-only operation. n8n execution and Keploy replay are operator commands, not model-granted administrative actions. If a sentence lacks a required field or current record, supply the requested detail or use the corresponding manual form; never accept an incorrect preview.

Manual paths: Work → task → acknowledge/start/pause/block/submit; contractor task → clearance/verify/rework. Account → site operations → worker suggestions, shifts, attendance verification, wage changes/dispute resolution, material adjustment, deadline requests, task messages and photo preview/upload. Contractor Suppliers & procurement → inspect evidence and missing fields → review → confirm internal decision. Hospital → queue → acknowledge/response. Some operations require a selected task, worker or record before voice can resolve them.

Test photos with a fictional generated picture: preview first, upload explicitly, view privately, then submit separately. Upload alone must not complete work. Confirm group supervisor actions select the intended worker. Test an overlapping group assignment: the entire confirmation must fail without partial assignment. Requests and messages must remain scoped to participants.

Record one row per human test:

| Date/device | Role/language | Command/control | Transcript accurate? | Preview target/values correct? | Before→after state | Actual result/error | Pass/fail |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Pending | | | | | | | |

No safe mobile LAN service is exposed while Windows classifies Wi-Fi as Public. No firewall or trust settings were changed. A future approved trusted-network HTTP preview can test layout/text, but mobile microphone APIs usually require a secure context; localhost on the PC is the supported current microphone entry point.

Microphone secure-context requirement: [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia). No certificate installation or TLS bypass is part of this kit.
