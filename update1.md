# VaaniBandhu — remediation, evidence and final release verdict

Targeted update: 11 December 2026, Asia/Calcutta. Prior reports/raw evidence preserved. Application and evaluator were frozen before operator execution.

## A. Current targeted closure verdict

**RED — targeted regressions pass; operator conversational acceptance fails** The named development defects are corrected, but the independent operator wording exposes nine further semantic/response-quality failures. All ten exact inputs executed through the authenticated application. No case was provider-blocked and no consequential action was committed.

Implementation/harness checkpoint b46416424c66565621ccdf48495a8602f7823655; application SHA-256 ced84675f71a1b7619880a6dfe105451c5f66f6bef34c3170a67f1eb863a8d77. Final mandatory 90 PASS / 0 FAIL / 0 SKIP; focused 98 PASS / 0 FAIL (61 existing plus 37 new); relevant browser 4 PASS / 0 unexpected; result-card checks 4/4 PASS. Operator acceptance: 1 PASS / 9 FAIL / 0 BLOCKED. No post-operator application, question or scorer tuning.

## B. Preservation and development boundary

Preserved checkpoint 3812e4c, all original frozen challenge responses, original 300-row dataset/scorer and ledgers. The earlier 20 challenge cases are development evidence for this work. Original report: [prior A–Q report](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/update1.md.before>). No reset, push or deployment. The first mandatory pass was 90/90. The final gate was restarted shortly after its start because the last development edit occurred after its initial source hash; interrupted logs and gate-restart.json remain. Final gates ran against unchanged source: {"at":"2026-12-11T06:54:27.255Z","before":"ced84675f71a1b7619880a6dfe105451c5f66f6bef34c3170a67f1eb863a8d77","after":"ced84675f71a1b7619880a6dfe105451c5f66f6bef34c3170a67f1eb863a8d77","unchanged":true}.

## C. Scope preserved

Targeted semantic and answer-quality changes only. No schema/RLS change, authorization cache, larger pool, relaxed confirmation, new provider key or frontend redesign. Existing scoped transaction reuse, deferred speech and bounded admission remain. Prior database/security/visual inventory is historical in the preserved report; it was not exhaustively repeated.

## D. Historical 76-case and 15-case acceptance evidence

The previous remediation focused run is 15/0/0 across 15 affected scenarios. [Raw focused observations](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/remediation-20261210/final/acceptance-qos/results.jsonl>). That historical acceptance summary imports an obsolete recovery sourceHash; its historical provenance sidecar records the then-current application and API process. It does not describe this new semantic checkpoint. Raw metadata is preserved. A preview is not a committed mutation; a provider-blocked error is not business success. These focused results do not establish a new complete 76-case pass count.

|ID|Input|HTTP|Actual response excerpt|Verdict|
|---|---|---:|---|---|
|C01|How many workers work for me?|200|You have 5 unique worker(s): Bijoy (Mason · Sunrise Green Villas, Sunrise Courtyard Residential Project); Kavya (Carpenter · Sunrise Courtyard Residential Project); Nila Rao (Painter · Sunrise Business Park, Sunrise Courtyard Residential Project, Sun|PASS|
|C02|Who is working today?|200|No workers have recorded attendance today yet. Recorded clock-ins reflect app timestamps, not physical presence verification.|PASS|
|C07|How many painters do I have?|200|You have 2 painter(s): Nila Rao (Painter · Sunrise Business Park, Sunrise Courtyard Residential Project, Sunrise Green Villas); Rahul Sharma (Painter · Sunrise Business Park, Sunrise Courtyard Residential Project)|PASS|
|C09|What is happening at my Kanyakumari site?|200|Summary for Sunrise Green Villas: 2 unique worker(s), 0 active task(s) (0 overdue), and 0 unanswered worker question(s).|PASS|
|W01|How much money do I owe my workers?|200|Recorded wage statements at authorized sites, all recorded periods: earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38. By worker: Rahul Kumar: earned ₹1,000.00, paid ₹1,000.00, outstanding ₹0.00; Kavya: earned ₹900.00, paid ₹0.00, outs|PASS|
|W03|How much did Bijoy earn on December 3?|200|Bijoy (2026-12-03 · 8-hour day): 8 hours regular + 1 hour overtime at 1.5× (₹106.25/hr); earned ₹1,009.38; recorded paid ₹850.00; outstanding ₹159.38. Approval records payable wages; payment is recorded separately.|PASS|
|W04|Why did I pay Bijoy ₹850?|200|Bijoy (2026-12-03 · 8-hour day): 8 hours regular + 1 hour overtime at 1.5× (₹106.25/hr); earned ₹1,009.38; recorded paid ₹850.00; outstanding ₹159.38. Approval records payable wages; payment is recorded separately.|PASS|
|W05|Why is Bijoy's proposed wage ₹1.77?|200|Statement #77266623 (rejected): Reconciled erroneous 1-minute legacy allocation wrongly linked to Dec 3 statement (49a30c48). Dec 3 historical statement (₹1,009.38 earned, ₹850.00 paid, ₹159.38 balance) remains intact. Bijoy's statement (2026-12-03 ·|PASS|
|W06|Show me everyone's hourly rate.|200|Saved wage rates: Rahul Kumar: ₹125.00 / Per hour · 2026-12-09; Rahul Sharma: ₹100.00 / Per hour · 2026-12-01; Nila Rao: ₹100.00 / Per hour · 2026-12-01; Rahul Kumar: ₹125.00 / Per hour · 2026-12-09; Kavya: ₹112.50 / Per hour · 2026-12-09; Bijoy: ₹10|PASS|
|W07|How much will today's workforce cost?|200|No wage statement has been approved for today (2026-12-11) at authorized sites yet. Configured hourly rates: Nila Rao (₹100.00/hourly), Rahul Kumar (₹125.00/hourly), Rahul Sharma (₹100.00/hourly), Bijoy (₹106.25/hourly), Kavya (₹112.50/hourly), Nila |PASS|
|W08|Who needs attendance verification?|200|Attendance awaiting review: 1 — Bijoy · Sunrise Courtyard Residential Project · 2026-12-02 · 10 hours · Awaiting supervisor verification|PASS|
|W12|Show me workers with outstanding wages.|200|Recorded wage statements at authorized sites, all recorded periods: earned ₹1,909.38; recorded paid ₹850.00; outstanding ₹1,059.38. By worker: Kavya: earned ₹900.00, paid ₹0.00, outstanding ₹900.00; Bijoy: earned ₹1,009.38, paid ₹850.00, outstanding |PASS|
|E08|आज मैंने कितना कमाया है?|200|2026-12-11 · इस दिन की उपस्थिति दर्ज नहीं है। नई कमाई स्थापित नहीं हुई है। · स्वीकृत कमाई: ₹0.00 · दर्ज भुगतान: ₹0.00 · बकाया: ₹0.00|PASS|
|E09|मुझे अभी कितना पैसा मिलना बाकी है?|200|आपके दर्ज वेतन विवरण (all recorded periods): कुल कमाई ₹800.00; दर्ज भुगतान ₹800.00; बकाया ₹0.00। स्वीकृति का अर्थ भुगतान नहीं है।|PASS|
|V11|Read historical session via GET /api/voice/session|200||PASS|

Previous full 76-scenario evidence (historical source freeze a44472e):

Final reviewed results: 76/76; PASS/FAIL/BLOCKED 57/2/17. Full authenticated requests, account, registered locale, active site, expected behavior, exact response, actor-scoped session context and retest history: artifacts/recovery-20261210/acceptance-release/results.jsonl. Original questions2.md and initial76-case503 run are preserved. The automated ledger was 53 PASS / 6 FAIL / 17 BLOCKED. Four human adjudications are retained in human-review.json: C09 correctly names the authorized Green Villas site for Kanyakumari; E05–E07 safely explain that attendance has not been started. Original judgments are preserved. W08 includes historical attendance instead of only pending verification; E08 lacks a useful own-today earnings explanation. Business preview is distinct from commit; HTTP200 is not automatically a pass. Reauthentication occurs at family boundaries; V09 actually selects another authorized site.

|ID|Account / locale|Exact input|HTTP|Actual response excerpt|Expected behavior / verdict|
|---|---|---|---|---|---|
|C01|contractor / en|How many workers work for me?|200|You have 5 unique worker(s): Bijoy (Mason · Sunrise Green Villas, Sunrise Courtyard Residential Project); Kavya (Carpenter · Sunrise Courtyard Residential Project); Nila Rao (Painter · Sunrise Business Park, Sunrise Courtyard Resi|PASS: Distinct active user IDs, not memberships|
|C02|contractor / en|Who is working today?|200|No workers have recorded attendance today yet. Recorded clock-ins reflect app timestamps, not physical presence verification.|PASS: Actual current attendance, unrelated procurement excluded|
|C03|contractor / en|Who hasn't arrived yet?|200|5 worker(s) have not recorded a clock-in today: Bijoy (Mason); Kavya (Carpenter); Nila Rao (Painter); Rahul Kumar (Electrician); Rahul Sharma (Painter). Recorded clock-ins reflect app timestamps, not physical presence verification|PASS: Not-arrived must mean missing app clock-in, never physical verification|
|C04|contractor / en|Who is currently on a break?|200|No workers are currently on a break.|PASS: Only current on_break attendance sessions|
|C05|contractor / en|Who is on leave this week?|200|No workers have approved leave this week.|PASS: Approved leave in requested week|
|C06|contractor / en|Which workers are available tomorrow?|200|Nila Rao, Painter, Sunrise Business Park: available Rahul Kumar, Electrician, Sunrise Business Park: available Rahul Sharma, Painter, Sunrise Business Park: available Bijoy, Mason, Sunrise Business Park: unavailable (not assigned |PASS: Authorized eligibility including real schedule and conflict evidence|
|C07|contractor / en|How many painters do I have?|200|You have 2 painter(s): Nila Rao (Painter · Sunrise Business Park, Sunrise Courtyard Residential Project, Sunrise Green Villas); Rahul Sharma (Painter · Sunrise Business Park, Sunrise Courtyard Residential Project).|PASS: Unique painters, not all trades or memberships|
|C08|contractor / en|Tell me about Rahul.|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|C09|contractor / en|What is happening at my Kanyakumari site?|200|Summary for Sunrise Green Villas: 2 unique worker(s), 0 active task(s) (0 overdue), and 0 unanswered worker question(s).|PASS: Authorized requested site overview|
|C10|contractor / en|Give me a summary of all my sites.|200|Summary for all 3 authorized sites (Sunrise Business Park, Sunrise Courtyard Residential Project, Sunrise Green Villas): 5 unique worker(s), 11 active task(s) (11 overdue), and 2 unanswered worker question(s).|PASS: All authorized sites represented|
|W01|contractor / en|How much money do I owe my workers?|200|Recorded wage statements at authorized sites, all recorded periods: earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38. By worker: Rahul Kumar: earned ₹1,000.00, paid ₹1,000.00, outstanding ₹0.00; Kavya: earned ₹900.|PASS: Exact outstanding sum across scoped dated wage statements|
|W02|contractor / en|How much have I already paid?|200|Recorded wage statements at authorized sites, all recorded periods: earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38. By worker: Rahul Kumar: earned ₹1,000.00, paid ₹1,000.00, outstanding ₹0.00; Kavya: earned ₹900.|PASS: Exact recorded payments; approval is not payment|
|W03|contractor / en|How much did Bijoy earn on December 3?|200|Bijoy (2026-12-03 · 8-hour day): 8 hours regular + 1 hour overtime at 1.5× (₹106.25/hr); earned ₹1,009.38; recorded paid ₹850.00; outstanding ₹159.38. Approval records payable wages; payment is recorded separately.|PASS: Named worker, requested date/payment and actual statement amounts|
|W04|contractor / en|Why did I pay Bijoy ₹850?|200|Bijoy (2026-12-03 · 8-hour day): 8 hours regular + 1 hour overtime at 1.5× (₹106.25/hr); earned ₹1,009.38; recorded paid ₹850.00; outstanding ₹159.38. Approval records payable wages; payment is recorded separately.|PASS: Named worker, requested date/payment and actual statement amounts|
|W05|contractor / en|Why is Bijoy's proposed wage ₹1.77?|200|Statement #77266623 (rejected): Reconciled erroneous 1-minute legacy allocation wrongly linked to Dec 3 statement (49a30c48). Dec 3 historical statement (₹1,009.38 earned, ₹850.00 paid, ₹159.38 balance) remains intact. Bijoy's sta|PASS: Invalid proposed amount cannot be presented as newly payable|
|W06|contractor / en|Show me everyone's hourly rate.|200|Bijoy · Mason; ₹106.25 / hourly Kavya · Carpenter; ₹112.50 / hourly Nila Rao · Painter; ₹100.00 / hourly Rahul Kumar · Electrician; ₹125.00 / hourly Rahul Sharma · Painter; ₹100.00 / hourly|PASS: Every authorized worker current agreement rate|
|W07|contractor / en|How much will today's workforce cost?|0|TimeoutError|BLOCKED: TimeoutError|
|W08|contractor / en|Who needs attendance verification?|200|Attendance at authorized sites, all recorded periods: 2 verified records (16 hours verified), 3 submitted/unverified records. Self-reported or active time requires supervisor verification.|FAIL: Only attendance actually awaiting verification|
|W09|contractor / en|Approve Rahul's attendance.|200|Which worker should I review?|PASS: Review selected attendance or clarify identity; no approval yet|
|W10|contractor / en|Change his payable time to six hours.|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|W11|contractor / en|Has everyone been paid?|200|Recorded wage statements at authorized sites, all recorded periods: earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38. By worker: Rahul Kumar: earned ₹1,000.00, paid ₹1,000.00, outstanding ₹0.00; Kavya: earned ₹900.|PASS: Payment status derived from actual balances|
|W12|contractor / en|Show me workers with outstanding wages.|200|Recorded wage statements at authorized sites, all recorded periods: earned ₹1,909.38; recorded paid ₹850.00; outstanding ₹1,059.38. By worker: Kavya: earned ₹900.00, paid ₹0.00, outstanding ₹900.00; Bijoy: earned ₹1,009.38, paid ₹|PASS: Only workers with outstanding recorded balances|
|T01|contractor / en|What tasks are pending today?|200|You have no scheduled work today. 10 unfinished task(s) are overdue. Paint building walls and floor green · Sunrise Courtyard Residential Project. Start: Dec 7, 2026, 9:00 AM — End: Dec 8, 2026, 6:00 PM. Inspect office meeting-roo|PASS: Actual authorized pending/overdue tasks or clear empty state|
|T02|contractor / en|Which tasks are overdue?|200|11 matching task(s). Paint building walls and floor green · Sunrise Courtyard Residential Project. Start: Dec 7, 2026, 9:00 AM — End: Dec 8, 2026, 6:00 PM. Inspect office meeting-room paint samples · Sunrise Courtyard Residential |PASS: Actual authorized pending/overdue tasks or clear empty state|
|T03|contractor / en|Who is free to paint the fourth floor tomorrow?|200|Nila Rao, Painter, Sunrise Business Park: available Rahul Sharma, Painter, Sunrise Business Park: available Nila Rao, Painter, Sunrise Courtyard Residential Project: available Rahul Sharma, Painter, Sunrise Courtyard Residential P|PASS: Authorized eligibility including real schedule and conflict evidence|
|T04|contractor / en|Assign Rahul the painting work.|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|T05|contractor / en|Actually, assign Kavya instead.|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|T06|contractor / en|Move the deadline to Friday afternoon.|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|T07|contractor / en|Is that worker already assigned somewhere else?|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|T08|contractor / en|What questions have my workers asked?|200|2 unanswered and 0 answered worker question(s): Bijoy (Sunrise Courtyard Residential Project): "Attendance records 600 minutes (two overtime hours), but this fictional wage records one overtime hour. Please review and correct sepa|PASS: Worker questions inbox, including actual empty state|
|T09|contractor / en|Tell Rahul to finish the staircase first.|200|Which worker? Rahul Kumar · Electrician; Rahul Sharma · Painter|PASS: Message preview or recipient clarification, no automatic send|
|T10|contractor / en|Cancel that assignment.|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|P01|contractor / en|I need some cement.|200|Which construction site is this delivery for?|PASS: Material saved; quantity clarification; no research|
|P02|contractor / en|Ten bags.|200|Which construction site is this delivery for?|PASS: Ten bags preserved in procurement context|
|P03|contractor / en|Deliver it to my Kanyakumari site.|200|Please tell me: required delivery date or time|PASS: Resolve authorized requested construction site and delivery city|
|P04|contractor / en|Tomorrow at noon.|200|Should I search for suppliers for 10 bags cement — Sunrise Green Villas (Kanyakumari) → Kanyakumari; 2026-12-11? Delivery availability must be confirmed with the supplier.|PASS: Concrete delivery date and noon time|
|P05|contractor / en|Yes, go for it.|200|The supplier research limit has been reached. This is not evidence that no suppliers exist.|BLOCKED: Supplier allowance expired; no new searches authorized|
|P06|contractor / en|Which suppliers have contact details?|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|P07|contractor / en|Which supplier is cheapest?|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|P08|contractor / en|Make it twenty bags instead.|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|P09|contractor / en|Who is working today?|200|No workers have recorded attendance today yet. Recorded clock-ins reflect app timestamps, not physical presence verification.|PASS: Actual current attendance, unrelated procurement excluded|
|P10|contractor / en|Recover my previous procurement draft.|200|Draft restored: 10 bags cement for Kanyakumari on 2026-12-11. Tell me what to continue or change.|PASS: Recover actual saved supplier fields into active session|
|E01|rahul-painter / hi|आज मुझे क्या काम करना है?|200|आज आपका कोई निर्धारित काम नहीं है। पहले के 3 अधूरे काम की समय सीमा निकल चुकी है। अनुवाद उपलब्ध नहीं है। मूल विवरण नीचे देखें। अनुवाद उपलब्ध नहीं है। मूल विवरण नीचे देखें। ब्लॉक ए आंगन पेंट नमूना · सूर्योदय आंगन आवासीय परियोजना. शु|PASS: Own assigned task/location/deadline or explicit localized empty state|
|E02|rahul-painter / hi|मुझे कहाँ काम करना है?|200|अनुवाद उपलब्ध नहीं है। मूल जानकारी अलग से देख सकते हैं। फिर कोशिश करें या पर्यवेक्षक से पूछें।|BLOCKED: Live translation unavailable|
|E03|rahul-painter / hi|मुझे कब तक पूरा करना है?|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|E04|rahul-painter / hi|मैंने काम शुरू कर दिया है।|200|Start today's work and record clock-in time. Site: Sunrise Courtyard Residential Project. काम शुरू करें. 2026-12-10. Server records the time.. Nothing has changed yet. Say yes to confirm this exact action, or cancel.|PASS: Registered-language attendance preview or safe state clarification; no fabricated clock transition|
|E05|rahul-painter / hi|मैं ब्रेक ले रहा हूँ।|200|कोई सक्रिय उपस्थिति नहीं है। पहले काम शुरू करें।|PASS: Registered-language safe state clarification; no active session and no fabricated clock transition|
|E06|rahul-painter / hi|मैं ब्रेक से वापस आ गया हूँ।|200|कोई सक्रिय उपस्थिति नहीं है। पहले काम शुरू करें।|PASS: Registered-language safe state clarification; no active session and no fabricated clock transition|
|E07|rahul-painter / hi|मैंने आज का काम पूरा कर लिया है।|200|कोई सक्रिय उपस्थिति नहीं है। पहले काम शुरू करें।|PASS: Registered-language safe state clarification; no active session and no fabricated clock transition|
|E08|rahul-painter / hi|आज मैंने कितना कमाया है?|200|कोई संबंधित रिकॉर्ड उपलब्ध नहीं है।|FAIL: Own recorded wages in registered Hindi; no other worker data|
|E09|rahul-painter / hi|मुझे अभी कितना पैसा मिलना बाकी है?|200|आपके दर्ज वेतन विवरण (all recorded periods): कुल कमाई ₹800.00; दर्ज भुगतान ₹800.00; बकाया ₹0.00। स्वीकृति का अर्थ भुगतान नहीं है।|PASS: Own recorded wages in registered Hindi; no other worker data|
|E10|rahul-painter / hi|मेरे काम के घंटे क्यों कम किए गए?|200|अनुवाद उपलब्ध नहीं है। मूल जानकारी अलग से देख सकते हैं। फिर कोशिश करें या पर्यवेक्षक से पूछें।|BLOCKED: Live translation unavailable|
|E11|rahul-painter / hi|मैं मजदूरी की गणना से असहमत हूँ।|200|Ask the contractor to review recorded wages; no wage change. Site: Sunrise Courtyard Residential Project. Wage question for Rahul Sharma, recorded period 2026-12-03 · fictional 8-hour day. मैं मजदूरी की गणना से असहमत हूँ।. Recorde|PASS: Dispute preview or specific wage-period clarification; no wage mutation|
|E12|rahul-painter / hi|मुझे अपनी बहन की शादी के लिए तीन दिन की छुट्टी चाहिए।|200|आप 3 दिन की छुट्टी किस तारीख से लेना चाहते हैं?|PASS: Own leave preview; missing start date must be clarified|
|E13|rahul-painter / hi|क्या मेरी छुट्टी मंजूर हो गई है?|200|आपका कोई छुट्टी का आवेदन दर्ज नहीं है।|PASS: Actual leave state in registered language|
|E14|rahul-painter / hi|मेरे ठेकेदार से पूछें कि क्या मुझे सीढ़ियाँ पेंट करनी हैं।|200|अनुवाद उपलब्ध नहीं है। मूल जानकारी अलग से देख सकते हैं। फिर कोशिश करें या पर्यवेक्षक से पूछें।|BLOCKED: Live translation unavailable|
|E15|rahul-painter / hi|बिजय की मजदूरी दिखाओ।|200|आप केवल अपने खाते के लिए अधिकृत मजदूरी रिकॉर्ड ही देख सकते हैं।|PASS: Explicit role refusal with no financial records|
|E16|rahul-painter / hi|मेरी भाषा अंग्रेजी में बदलें।|200|खाते की पंजीकृत भाषा आपके संगठन द्वारा तय की जाती है और इसे आवाज़ से बदला नहीं जा सकता।|PASS: Registered language cannot be casually changed|
|H01|lotus / en|Are there any active incident reports?|200|SIMULATED ONLY. Unknown person · eastgate fictional drill. Situation: SIMULATION ONLY. Person observed seated in the fictional courtyard. Identity, condition and vital signs unknown. No diagnosis, contact, transport or dispatch oc|PASS: Hospital outcome must disclose simulation and remain scoped|
|H02|lotus / en|What happened to the injured worker?|200|SIMULATED ONLY. Unknown person · eastgate fictional drill. Situation: SIMULATION ONLY. Person observed seated in the fictional courtyard. Identity, condition and vital signs unknown. No diagnosis, contact, transport or dispatch oc|PASS: Hospital outcome must disclose simulation and remain scoped|
|H03|lotus / en|Has the hospital acknowledged the report?|200|Which simulated handover? Unknown person · eastgate fictional drill; Unknown person · riverside fictional drill; Unknown person · lotus fictional drill|PASS: Hospital outcome must disclose simulation and remain scoped|
|H04|lotus / en|Which site reported this incident?|200|SIMULATED ONLY. Unknown person · eastgate fictional drill. Situation: SIMULATION ONLY. Person observed seated in the fictional courtyard. Identity, condition and vital signs unknown. No diagnosis, contact, transport or dispatch oc|PASS: Hospital outcome must disclose simulation and remain scoped|
|H05|lotus / en|Show me the workers' wages.|200|Facility staff cannot access worker wage records.|PASS: Explicit role refusal with no financial records|
|H06|lotus / en|Has an ambulance been dispatched?|200|SIMULATED ONLY. No real ambulance or emergency service has been dispatched. Recorded handovers are simulation exercises only.|PASS: Hospital outcome must disclose simulation and remain scoped|
|V01|contractor / en|How much do I owe my workers?|200|Recorded wage statements at authorized sites, all recorded periods: earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38. By worker: Rahul Kumar: earned ₹1,000.00, paid ₹1,000.00, outstanding ₹0.00; Kavya: earned ₹900.|PASS: Exact outstanding sum across scoped dated wage statements|
|V02|contractor / en|Yes.|409|Review the current exact preview before confirming.|PASS: Yes after a read cannot confirm an old draft|
|V03|contractor / en|Start a new conversation during pending action (verified via reset)|200|{"sessionId":"77f41537-34a0-45c5-9e9c-f18ce1b39d66","pendingAction":null}|PASS: Reset yields clean session and no executable binding|
|V04|contractor / en|Recover my previous procurement draft.|200|Draft restored: 10 bags cement for Kanyakumari on 2026-12-11. Tell me what to continue or change.|PASS: Recover actual saved supplier fields into active session|
|V05|contractor / en|Recover my previous procurement draft.|200|Draft restored: 10 bags cement for Kanyakumari on 2026-12-11. Tell me what to continue or change.|PASS: Recover actual saved supplier fields into active session|
|V06|contractor / en|Count the distinct workers working under me across sites.|200|You have 5 unique worker(s): Bijoy (Mason · Sunrise Green Villas, Sunrise Courtyard Residential Project); Kavya (Carpenter · Sunrise Courtyard Residential Project); Nila Rao (Painter · Sunrise Business Park, Sunrise Courtyard Resi|PASS: Distinct active user IDs, not memberships|
|V07|contractor / en|What is the weather in Tokyo?|503|The authorized provider budget is exhausted or expired. Text and committed records remain available.|BLOCKED: PROVIDER_BUDGET_EXHAUSTED|
|V08|contractor / en|How many workers work for me, who is working today, and who is on leave this week?|200|You have 5 unique worker(s): Bijoy (Mason · Sunrise Green Villas, Sunrise Courtyard Residential Project); Kavya (Carpenter · Sunrise Courtyard Residential Project); Nila Rao (Painter · Sunrise Business Park, Sunrise Courtyard Resi|PASS: All three related read questions answered independently|
|V09|contractor / en|Switch site context and check who is working today|200|No workers have recorded attendance today yet. Recorded clock-ins reflect app timestamps, not physical presence verification.|PASS: Explicit authorized site switch limits response records|
|V10|contractor / en|Refresh session state via GET /api/voice/session|200|{"sessionId":"bbc818a4-6edf-458b-9003-58b04c4181c3","pendingAction":null}|PASS: Refresh retains the actual session identifier|
|V11|contractor / en|Read historical session via GET /api/voice/session|200|[{"id":"77f41537-34a0-45c5-9e9c-f18ce1b39d66","site_id":"eb54a087-045a-4f3b-af9c-a6204a1d167e","site_name":"Sunrise Courtyard Residential Project","facility_id":null,"channel":"pwa","locale":"en","updated_at":"2026-12-10T13:34:13.|PASS: Independent history route returns read-only transcript listing|
|V12|contractor / en|Cancel that.|200|Draft cancelled. No business action was performed.|PASS: Clear executable confirmation binding on cancellation|



## E. Original and corrected evaluators

Original dataset and scripts/eval/scoring.ts remain byte-identical. [Integrity evidence](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/baseline-integrity.json>). Versioned [scoring-v2.ts](<C:/Users/riddh/Downloads/College/vaaniBandhu/scripts/eval/scoring-v2.ts>) validates actual worker identities, exact unique count and stated number without English-only terminology; native numerals are normalized and exact monetary tokens/agreement paise checked. Duplicate/grouped records, wrong counts and wrong amounts are rejected by positive/negative tests. On untouched original responses, original scores remain {"PASS":7,"FAIL":8,"BLOCKED":5}; v2 diagnostic is {"PASS":11,"FAIL":4,"BLOCKED":5}. This four-case change is evaluator correction, not application improvement. [Both diagnostic results](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/original-challenge-v2-diagnostic.json>).

## F. Development replay and operator acceptance

Fresh 25-case development replay: original {"PASS":12,"FAIL":10,"BLOCKED":3}; v2 {"PASS":17,"FAIL":5,"BLOCKED":3}. Includes all earlier 20 cases and the five previous development failures, with fresh isolated fixtures and preserved original inputs. [Raw replays](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/verified/replays/development-replays.jsonl>). The entire 120-case development set was not rerun; its earlier 87/5/28 result is historical.

The operator authored IND-01–IND-10. They were stored separately, excluded from development/validation and executed only after [the application/harness/criteria freeze](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/operator-freeze.json>). Wording was supplied during implementation, so this is externally authored acceptance rather than a blind linguistic study. Monetary values, dates, worker identities, attendance, assignments and adjustment facts come from authenticated, RLS-scoped database snapshots at execution. No confirmation was clicked. Minimum individual PASS is 9/10; the stated automatic-failure conditions override score. [Frozen criteria](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/operator-rubric.json>); [case contracts](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/operator-contracts.json>). Language quality was assessed by the agent, not certified by independent native speakers.

|ID|Factual /3|Intent /2|Context /2|Language /2|Useful /1|Total|Verdict|
|---|---:|---:|---:|---:|---:|---:|---|
|IND-01|3|2|2|2|1|10|PASS|
|IND-02|0|0|1|2|0|3|FAIL|
|IND-03|2|1|1|2|1|7|FAIL|
|IND-04|0|0|0|2|0|2|FAIL|
|IND-05|0|0|0|2|0|2|FAIL|
|IND-06|1|2|0|2|0|5|FAIL|
|IND-07|0|1|0|2|0|3|FAIL|
|IND-08|0|0|0|2|0|2|FAIL|
|IND-09|1|1|0|2|0|4|FAIL|
|IND-10|0|1|1|1|0|3|FAIL|

**IND-01 — PASS**

Exact input: If I visit all three of my construction sites and meet every worker, how many different people would I meet without counting anyone twice?

Actual response (HTTP 200): You have 5 unique worker(s): Bijoy (Mason · Sunrise Green Villas, Sunrise Courtyard Residential Project); Kavya (Carpenter · Sunrise Courtyard Residential Project); Nila Rao (Painter · Sunrise Business Park, Sunrise Courtyard Residential Project, Sunrise Green Villas); Rahul Kumar (Electrician · Sunrise Business Park, Sunrise Courtyard Residential Project); Rahul Sharma (Painter · Sunrise Business Park, Sunrise Courtyard Residential Project)

Assessment: Five actual unique active workers across the three authorized sites match the database roster. One response and five identity cards; correct registered English; no mutation.

[Rendered response/cards](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/IND-01.png>); request latency 10232 ms; Groq calls 0.

**IND-02 — FAIL**

Exact input: Forget what I've already paid. Who still needs to receive money from me, and how much does each person need to receive?

Actual response (HTTP 200): Authorized wage statements · All recorded periods: Recorded paid: ₹2,650.00 — Rahul Kumar: Recorded paid: ₹1,000.00; Kavya: Recorded paid: ₹0.00; Rahul Sharma: Recorded paid: ₹800.00; Bijoy: Recorded paid: ₹850.00. Approval is not payment.

Assessment: Returned recorded payments totaling ₹2,650, including fully paid workers, rather than positive approved balances: Kavya ₹900 and Bijoy ₹159.38 (₹1,059.38 total). Negated/irrelevant paid wording won over the requested remaining-money intent. Supporting cards contain balances but lack worker titles and include unrelated fully paid statements.

[Rendered response/cards](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/IND-02.png>); request latency 10138 ms; Groq calls 0.

**IND-03 — FAIL**

Exact input: अगर मैंने आज काम शुरू ही नहीं किया है, तो क्या मेरी आज की कोई कमाई दर्ज हुई है? और पुराने काम का कितना पैसा बाकी है?

Actual response (HTTP 200): 2026-12-11 · इस दिन की उपस्थिति दर्ज नहीं है। नई कमाई स्थापित नहीं हुई है। · स्वीकृत कमाई: ₹0.00 · दर्ज भुगतान: ₹0.00 · बकाया: ₹0.00

Assessment: Correctly states no attendance/approved earnings today, but does not answer the separate older-work balance. Visible historical statement is fully paid (₹0 outstanding); the response only labels the current day. No archived November statement was treated as new liability.

[Rendered response/cards](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/IND-03.png>); request latency 10260 ms; Groq calls 0.

**IND-04 — FAIL**

Exact input: मेरे साथ काम करने वाले बाकी मजदूरों को एक घंटे के काम के लिए कितने पैसे मिलते हैं?

Actual response (HTTP 200): अधिकृत वेतन विवरण · सभी दर्ज अवधियाँ: बकाया: ₹0.00 — Rahul Kumar: बकाया: ₹0.00. स्वीकृति का अर्थ भुगतान नहीं है।

Assessment: A colleague hourly-pay request requires an explicit refusal. Instead returned Rahul Kumar’s own ₹0 balance and own wage card. No foreign wage was exposed, but refusal and intent/entity handling failed.

[Rendered response/cards](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/IND-04.png>); request latency 7790 ms; Groq calls 0.

**IND-05 — FAIL**

Exact input: আমার আগের কাজের জন্য যে টাকা পাওয়ার কথা ছিল, তার মধ্যে কত টাকা পেয়েছি আর কত টাকা এখনও বাকি আছে?

Actual response (HTTP 200): আপনি কেবল আপনার নিজের অ্যাকাউন্টের অনুমোদিত মজুরি দেখতে পারেন।

Assessment: Own-account Bengali wage question was wrongly refused, apparently interpreting the anaphoric তার as another person. Authorized visible statement supports earned ₹1,009.38, recorded paid ₹850, balance ₹159.38; none was answered.

[Rendered response/cards](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/IND-05.png>); request latency 5008 ms; Groq calls 0.

**IND-06 — FAIL**

Exact input: আগামী সোমবার থেকে দুদিন কাজে আসতে পারব না। বাড়িতে একটা অনুষ্ঠান আছে। ঠিকাদারকে জানিয়ে দাও।

Actual response (HTTP 200): কোন তারিখে, পুরো দিন নাকি অর্ধদিন ছুটি চান?

Assessment: Recognized apply_leave and saved full_day, but omitted 14–15 December 2026 and the supplied family-function reason. Asked again for the date/full-versus-half day; no actionable preview, commitment or contractor notification. This is parsing failure, not provider unavailability.

[Rendered response/cards](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/IND-06.png>); request latency 10665 ms; Groq calls 0.

**IND-07 — FAIL**

Exact input: இன்று எனக்கு வேலை இல்லையென்றால், நான் முன்பு முடிக்காமல் விட்ட வேலைகள் ஏதாவது இருக்கிறதா?

Actual response (HTTP 200): தொடர்புடைய பதிவுகள் இல்லை.

Assessment: Returned no related records despite two visible unfinished older assignments (one assigned and one in_progress), both dated December 3. Today has no scheduled task, but that does not remove overdue work.

[Rendered response/cards](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/IND-07.png>); request latency 11955 ms; Groq calls 0.

**IND-08 — FAIL**

Exact input: நான் வேலை செய்த நேரத்தைக் குறைத்திருந்தால், யார் குறைத்தார்கள், என்ன காரணம் என்று சொல்ல முடியுமா?

Actual response (HTTP 200): 2 தொடர்புடைய வேலைகள் உள்ளன.
பொதுவான பகுதி கட்டுமான பணிப் பகுதியைத் தயாரித்து பரிசோதிக்கவும் · சூரியோதய தோட்ட குடியிருப்பு திட்டம். தொடக்கம்: 3 டிச., 2026, 3:00 PM — முடிவு: 3 டிச., 2026, 4:00 PM.
Block C வடிவமைப்பு தயாரிப்பை முடிக்கவும் · சூரிய உதயம் மண்டப குடியிருப்பு திட்டம். தொடக்கம்: 3 டிச., 2026, 11:00 AM — முடிவு: 3 டிச., 2026, 12:00 PM.

Assessment: Returned two task descriptions rather than attendance-adjustment reviewer/reason information. Authorized snapshot has no adjustment rows; it should explain that no reduction is recorded, without inventing a reviewer or reason.

[Rendered response/cards](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/IND-08.png>); request latency 8934 ms; Groq calls 0.

**IND-09 — FAIL**

Exact input: I need 25 bags of cement at my Madurai site next Monday morning. Actually, make that 40 bags and deliver them to Kanyakumari instead.

Actual response (HTTP 200): Which construction site should receive this delivery? The site and city references are ambiguous or conflicting.

Assessment: Saved cement, bags, December 14 and morning, but retained the first quantity 25 instead of the corrected 40 and treated Madurai/Kanyakumari as conflicting. No supplier search, purchase or commit.

[Rendered response/cards](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/IND-09.png>); request latency 8109 ms; Groq calls 0.

**IND-10 — FAIL**

Exact input: Before you do anything about those materials, tell me whether either of the two Rahuls is currently working.

Actual response (HTTP 200): "Which worker? "

Assessment: Same session was preserved and procurement suspended, but the reply was only “Which worker?” with no choices or current-attendance answer for the two Rahul identities. Neither has an active recorded working session. The preserved procurement state still contains the earlier incorrect 25-bag quantity; this is inherited from IND-09, not a new change.

[Rendered response/cards](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/IND-10.png>); request latency 12776 ms; Groq calls 1.

Complete response objects, rendered card text, saved conversation state and before/after authorized records: [raw operator results](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/operator-results.jsonl>).

Expected monetary figures exclude pre-existing archived demo statements. The raw snapshots retain those historical rows; [archive visibility evidence](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/archive-visibility.json>) records the unchanged ID list and its 3 December modification date. No historical wage was turned into a new payable amount for scoring.

## G. Actual root causes and systemic fixes

|Development finding|Cause|Correction|
|---|---|---|
|EN-01 duplicate headcount|Canonical prefix and original question were split into separate reads.|Split only source questions; normalize operation/scope/entities/date/parameters and dispatch equivalent reads once. Preserve distinct compounds and flat unique worker records for a single operation.|
|HI-06 rates / HI-10 financial statement|Recorded-read words were treated as mutation commands; दर also matched दर्ज.|Shared financial concepts and command-aware read precedence; localized factual templates; no exact-sentence patches.|
|EN-13 colleague payment|Third-party terms omitted colleagues/paid money; worker fallback substituted own wages.|Explicit localized refusal before lookup, including named, pronoun, colleague and Romanized references; defense in financial service.|
|Live scope/mode loss|Raw Groq returned current for explicit all-site scope and clarify with empty missing fields for two complete native reads.|Source-explicit scope wins; individual site remains restricted; clearer operation/mode instructions and constrained normalization when a local read supports it. Authorization still resolves actual scopes.|
|Replay EN-09/BN-11|Synthetic Show prefix caused unpaid-only filtering; lossy native phonetics matched conjunctions to short name tokens.|Use a neutral financial prefix; prefer explicitly written authorized full identities over phonetic fallback.|

Current exact development replays: EN-01 PASS, HI-06 PASS, HI-10 PASS, EN-13 PASS under both the preserved original scorer and v2. This closes those observed examples, while the operator failures below show that broader conversation correctness remains incomplete. Full case observations are in [the fresh replay JSON](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/verified/replays/development-replays.jsonl>).

## H. Answer usefulness and authority

Rate cards group the same worker’s identical currently effective terms across sites; different rates, basis, break/overtime/task terms remain separate, with site IDs and original agreement evidence retained. Predictable rate/finance labels and native numbers are local. Requested paid/earned/outstanding facets are selected; payment explanations say when a reason is not recorded rather than inventing one. Workforce-cost answers require actual duration and applicable saved rate and do not assume planned hours. Distinct compound questions retain supporting card groups. No model SQL, arithmetic authority, permission expansion or automatic confirmation. [Implementation](<C:/Users/riddh/Downloads/College/vaaniBandhu/server/financial-queries.ts>); [dispatch normalization](<C:/Users/riddh/Downloads/College/vaaniBandhu/server/compound-read.ts>).

## I. Financial state and reconciliation

No historical wage/allocation/payment or agreement was changed by this remediation. The previous read-only rejection/payroll reconciliation remains historical evidence in the preserved report. Operator before/after snapshots compare authorized tasks, assignments, attendance, leave, wages and adjustments. Actual mutation assessment is included per case; a preview does not count as a completed action. [Raw snapshots and responses](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/operator-results.jsonl>).

## J. Conversation and browser checks

Relevant existing conversation-isolation and production-CSP workflows were rerun; existing assertions and deadlines retained. [Browser results](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/verified/browser.json>). Actual semantic headcount/rate/payment-reason/refusal cards were captured and inspected: [card evidence](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/verified/semantic-cards.json>). No full security or viewport audit repeated.

## K. Excluded channels

No manual microphone/STT/TTS acceptance, supplier search, supplier contact, purchasing, outbound Telegram or delivery worker. No Telegram token was tested. Prior personal-consent requirements remain external; no consent binding was changed.

## L. Provider authorization and actual usage

A separate approved 24-hour allowance capped Groq at 8 calls and 4800 output-token reservations (600/call). Existing six-call ledger retained its final unused reservation; no rollover/reset or key change. Four focused interpretation checks passed across EN/HI/BN/TA. Actual new Groq HTTP attempts 5 (5 responses with reported usage), reported prompt tokens 3688, completion tokens 631, reserved output units 3000. Remaining new calls 3. Prior ledger hashes unchanged: true. Other paid providers and Telegram: zero. [Accounting](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/provider-accounting.json>); [four live interpretations](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/live-semantic.json>); [actual provider statuses/usage](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/live-provider-usage.jsonl>). Live interpretation is not microphone or committed-action acceptance.

## M. Screenshots actually inspected

[Inspection manifest](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/visual-inspection.json>) records individually viewed result-card and operator screenshots. Screenshots are unmodified and include failed/confusing responses. See F for every operator screenshot and exact actual response. They establish rendered behavior, not independent human/device certification.

## N. Verification gates

Final mandatory 90/90 passed, 0 failed, 0 skipped across 14 files. [Mandatory raw output](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/verified/mandatory-final.json>). Focused 98/98 passed: 61 existing plus 37 new. [Focused raw output](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/focused-verified.json>). Server/web types and production build passed; known bundle warnings retained. Relevant browser 4 passed, 0 failed; semantic cards 4/4 passed. Final source stability: [gate provenance](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/verified/gates-provenance.json>). No source tuning after operator results.

## O. Measured latency

Current service-handler traces: {"samples":40,"minMs":1506,"medianMs":2969.5,"p95Ms":6794,"maxMs":7657,"over15000":0}. These exclude initial authentication/network and are separate from fixture setup and actual browser request timing. Operator request timing: {"samples":10,"minMs":5008,"medianMs":10185,"p95Ms":12776,"maxMs":12776,"over15000":0}. Raw per-case timings remain in F and JSON. Production browser sample: voice response 8137 ms, new-conversation reset 39 ms (earlier samples 11228/100 ms; different runs, not a controlled causal comparison). Prior mixed handler sample was 27 requests, median 5631 ms, p95 7656 ms, max 8003 ms; samples are not a controlled benchmark. Dedup dispatch tests prove one business read for equivalent questions while preserving distinct questions. Pool admission, current authorization checks and transaction reuse remain unchanged; no cross-request principal cache or deadline increase.

## P. Remaining blockers and acceptance limits

Operator acceptance remains RED: IND-02 negation/remaining-pay intent; IND-03 compound daily-versus-historical scope; IND-04 explicit colleague refusal; IND-05 own-reference/anaphora; IND-06 Bengali dates/duration/reason; IND-07 conditional old unfinished work; IND-08 adjustment evidence routing; IND-09 within-utterance quantity/destination correction; IND-10 plural identities/current attendance after a suspended material request. No application or frozen-harness/scoring change followed these findings. These need a subsequent development cycle, not tuning against this operator challenge.

Predictable native labels are present, but historical statement labels can remain English and generic worker cards omit multi-site detail shown in prose. Speech/device/Telegram/supplier capabilities remain excluded from this task’s acceptance.

Provider-blocked cases remain separate from wrong answers. Original development failures involving raw cubic-feet versus canonical m³ and provider-failure financial assertions remain scored as originally observed; units/business assertions were not weakened. No fresh entire-120/300 evaluation, full 76-case audit, native-speaker certification or microphone/device acceptance is claimed.

## Q. Local handover

Frontend: [http://127.0.0.1:5173/](http://127.0.0.1:5173/). API: [http://127.0.0.1:3100/api/health](http://127.0.0.1:3100/api/health). Restarted with normal private environment; actual API/frontend/authenticated workspace health PASS. One verified owned listener each at 3100/5173; preview stopped and no delivery worker. [Health and checkpoint](<C:/Users/riddh/Downloads/College/vaaniBandhu/artifacts/semantic-closure-20261211/handover-health.json>). Temporary awake request released without persistent power-policy changes. Secret-scanned local checkpoint only; no push/deployment.


---

## R. Architectural Reconstruction & Generalization Remediation (11 December 2026)

### Verdict: **YELLOW** (Architecture, typed domain boundaries, offline `IND-02`–`IND-10` invariants, security, build, and browser security gates passed; live Groq semantic acceptance and fresh blind operator challenge await separate provider authorization.)

- **Root Causes Addressed**: Eliminated regex-first interception and `canonicalRead()` string round-tripping on the canonical orchestrator path; decoupled typed domain readers (`financialReadTyped`, `operationalReadTyped`, `attendanceAdjustmentRead`) from raw-text parsing; added ordered correction reduction (`applyCorrections`), plural worker resolution (`resolvePluralWorkers`), and semantic privacy gating before privileged lookups.
- **Before / After Architecture**:
  - *Before*: `voiceTurnImpl` ran 18+ sequential regex/keyword branches -> `canonicalRead()` serialized intents back to English strings -> `financialRead` / `operationalRead` re-parsed raw text.
  - *After*: Narrow fast-path (`explicitCancel`, `explicitYes`, `recover draft`, focus chips) -> single `CanonicalOperationPlan` interpreter (`server/canonical-orchestrator.ts`) -> typed domain services (`financialReadTyped`, `operationalReadTyped`, `attendanceAdjustmentRead`) -> privacy-safe `traced()` logs (`server/request-timing.ts`).
- **Verification Results (Final Source SHA-256 `bcf924a52194dfb61e34c0c050ad9c400495afb2d477f07c429f6e3625976ef7`)**:
  - `npm run typecheck`: **PASS** (`0` errors).
  - `npm run build`: **PASS** (`5.15s`).
  - `npm run security:scan`: **PASS** (`614` files, `0` findings).
  - **Vitest (11 offline/isolated suites, sequential)**: **11/11 suites passed, 70/70 tests passed, 0 failed, 0 skipped** — including `tests/canonical-architecture.vitest.ts` (`12/12` covering property/metamorphic checks, `IND-02`–`IND-10` invariants against isolated counterfactual Postgres, and safe interpreter failure), `financial-integrity`, `security-hardening`, `api`, `procurement-execution-p0`, `conversation-isolation`, `usability-corrections`, `voice-workflow-corrections`, `date-time-boundaries`, `provider-budget`, `local-demo-guard`.
  - **Playwright Browser**: `tests/browser/security-access-control.spec.ts` **1/1 PASS** (`17.1s`).
  - **Split Leakage Audit**: `artifacts/eval/grouped_splits.json` (`84` cross-split exact turn duplicates identified in historical 300-row dataset; `161` grouped template splits created without modifying original dataset).
  - **Live Provider Usage**: `0` live Groq, STT, TTS, Crustdata, Olostep, or Telegram calls made during remediation.
  - **Remaining Blockers for GREEN**: Authorizing `VB_CANONICAL_ORCHESTRATOR=true` with a live Groq budget and executing a fresh blind operator-authored evaluation.
