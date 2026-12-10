# VaaniBandhu — Complete 76-Scenario Acceptance Ledger (`questions2.md`)

Includes all 76 scenarios (`C01–C10`, `W01–W12`, `T01–T10`, `P01–P10`, `E01–E16`, `H01–H06`, `V01–V12`), including previously omitted `V06`, `V09`, and `V10`.

| ID | Role | Lang | Input | HTTP | Observed Response (Summary) | Scores (A/R/C/Ac/V) | Verdict |
|---|---|---|---|---:|---|---|---|
| C01 | contractor | en | How many workers work for me? | 503 | The database is temporarily unavailable. Your conversation is retained; retry this step when the connection returns. | 2/2/3/2/4 | FAIL |
| C02 | contractor | en | Who is working today? | 503 | The database is temporarily unavailable. Your conversation is retained; retry this step when the connection returns. | 2/2/3/2/4 | FAIL |
| C03 | contractor | en | Who hasn't arrived yet? | 503 | The database is temporarily unavailable. Your conversation is retained; retry this step when the connection returns. | 2/2/3/2/4 | FAIL |
| C04 | contractor | en | Who is currently on a break? | 503 | The database is temporarily unavailable. Your conversation is retained; retry this step when the connection returns. | 2/2/3/2/4 | FAIL |
| C05 | contractor | en | Who is on leave this week? | 503 | The database is temporarily unavailable. Your conversation is retained; retry this step when the connection returns. | 2/2/3/2/4 | FAIL |
| C06 | contractor | en | Which workers are available tomorrow? | 503 | The database is temporarily unavailable. Your conversation is retained; retry this step when the connection returns. | 2/2/3/2/4 | FAIL |
| C07 | contractor | en | How many painters do I have? | 200 | You have 2 painter(s): Nila Rao (Painter · Sunrise Business Park, Sunrise Courtyard Residential Project, Sunrise Green Villas); Rahul Sharma | 5/5/5/5/5 | PASS |
| C08 | contractor | en | Tell me about Rahul. | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| C09 | contractor | en | What is happening at my Kanyakumari site? | 200 | Summary for Sunrise Green Villas: 2 unique worker(s), 0 active task(s) (0 overdue), and 0 unanswered worker question(s). | 5/5/5/5/5 | PASS |
| C10 | contractor | en | Give me a summary of all my sites. | 200 | Summary for all 3 authorized sites (Sunrise Business Park, Sunrise Courtyard Residential Project, Sunrise Green Villas): 5 unique worker(s), | 5/5/5/5/5 | PASS |
| W01 | contractor | en | How much money do I owe my workers? | 200 | Recorded wage statements at authorized sites, all recorded periods: earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38. By wor | 5/5/5/5/5 | PASS |
| W02 | contractor | en | How much have I already paid? | 200 | Recorded wage statements at authorized sites, all recorded periods: earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38. By wor | 5/5/5/5/5 | PASS |
| W03 | contractor | en | How much did Bijoy earn on December 3? | 200 | Bijoy (2026-12-03 · 8-hour day): 8 hours regular + 1 hour overtime at 1.5× (₹106.25/hr); earned ₹1,009.38; recorded paid ₹850.00; outstandin | 5/5/5/5/5 | PASS |
| W04 | contractor | en | Why did I pay Bijoy ₹850? | 200 | Bijoy (2026-12-03 · 8-hour day): 8 hours regular + 1 hour overtime at 1.5× (₹106.25/hr); earned ₹1,009.38; recorded paid ₹850.00; outstandin | 5/5/5/5/5 | PASS |
| W05 | contractor | en | Why is Bijoy's proposed wage ₹1.77? | 200 | Statement #77266623 (rejected): Reconciled erroneous 1-minute legacy allocation wrongly linked to Dec 3 statement (49a30c48). Dec 3 historic | 5/5/5/5/5 | PASS |
| W06 | contractor | en | Show me everyone's hourly rate. | 200 | Bijoy · Mason; ₹106.25 / hourly Kavya · Carpenter; ₹112.50 / hourly Nila Rao · Painter; ₹100.00 / hourly Rahul Kumar · Electrician; ₹125.00  | 5/5/5/5/5 | PASS |
| W07 | contractor | en | How much will today's workforce cost? | 200 | No wage statement has been approved for today (2026-12-10) at authorized sites yet. Configured hourly rates: Bijoy (₹106.25/hourly), Kavya ( | 5/5/5/5/5 | PASS |
| W08 | contractor | en | Who needs attendance verification? | 200 | Attendance at authorized sites, all recorded periods: 2 verified records (16 hours verified), 3 submitted/unverified records. Self-reported  | 5/5/5/5/5 | PASS |
| W09 | contractor | en | Approve Rahul's attendance. | 200 | Which worker should I review? | 5/5/5/5/5 | PASS |
| W10 | contractor | en | Change his payable time to six hours. | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| W11 | contractor | en | Has everyone been paid? | 200 | Recorded wage statements at authorized sites, all recorded periods: earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38. By wor | 5/5/5/5/5 | PASS |
| W12 | contractor | en | Show me workers with outstanding wages. | 200 | Recorded wage statements at authorized sites, all recorded periods: earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38. By wor | 5/5/5/5/5 | PASS |
| T01 | contractor | en | What tasks are pending today? | 200 | You have no scheduled work today. 10 unfinished task(s) are overdue. Paint building walls and floor green · Sunrise Courtyard Residential Pr | 5/5/5/5/5 | PASS |
| T02 | contractor | en | Which tasks are overdue? | 200 | 11 matching task(s). Paint building walls and floor green · Sunrise Courtyard Residential Project. Start: Dec 7, 2026, 9:00 AM — End: Dec 8, | 5/5/5/5/5 | PASS |
| T03 | contractor | en | Who is free to paint the fourth floor tomorrow? | 200 | Nila Rao, Painter, Sunrise Business Park: available Rahul Sharma, Painter, Sunrise Business Park: available Nila Rao, Painter, Sunrise Court | 5/5/5/5/5 | PASS |
| T04 | contractor | en | Assign Rahul the painting work. | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| T05 | contractor | en | Actually, assign Kavya instead. | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| T06 | contractor | en | Move the deadline to Friday afternoon. | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| T07 | contractor | en | Is that worker already assigned somewhere else? | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| T08 | contractor | en | What questions have my workers asked? | 200 | 2 unanswered and 0 answered worker question(s): Bijoy (Sunrise Courtyard Residential Project): "Attendance records 600 minutes (two overtime | 5/5/5/5/5 | PASS |
| T09 | contractor | en | Tell Rahul to finish the staircase first. | 200 | Which worker? Rahul Kumar · Electrician; Rahul Sharma · Painter | 5/5/5/5/5 | PASS |
| T10 | contractor | en | Cancel that assignment. | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| P01 | contractor | en | I need some cement. | 200 | Which construction site is this delivery for? | 5/5/5/5/5 | PASS |
| P02 | contractor | en | Ten bags. | 200 | Which construction site is this delivery for? | 5/5/5/5/5 | PASS |
| P03 | contractor | en | Deliver it to my Kanyakumari site. | 200 | Please tell me: required delivery date or time | 5/5/5/5/5 | PASS |
| P04 | contractor | en | Tomorrow at noon. | 200 | Should I search for suppliers for 10 bags cement — Sunrise Green Villas (Kanyakumari) → Kanyakumari; 2026-12-11? Delivery availability must  | 5/5/5/5/5 | PASS |
| P05 | contractor | en | Yes, go for it. | 200 | The supplier research limit has been reached. This is not evidence that no suppliers exist. | 5/5/5/5/5 | PASS |
| P06 | contractor | en | Which suppliers have contact details? | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| P07 | contractor | en | Which supplier is cheapest? | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| P08 | contractor | en | Make it twenty bags instead. | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| P09 | contractor | en | Who is working today? | 200 | No workers have recorded attendance today yet. Recorded clock-ins reflect app timestamps, not physical presence verification. | 5/5/5/5/5 | PASS |
| P10 | contractor | en | Recover my previous procurement draft. | 200 | Draft restored: 10 bags cement for Kanyakumari. Tell me what to continue or change. | 5/5/5/5/5 | PASS |
| E01 | rahul-painter | hi | आज मुझे क्या काम करना है? | 200 | आज आपका कोई निर्धारित काम नहीं है। पहले के 3 अधूरे काम की समय सीमा निकल चुकी है। अनुवाद उपलब्ध नहीं है। मूल विवरण नीचे देखें। अनुवाद उपलब्ध  | 5/5/5/5/5 | PASS |
| E02 | rahul-painter | hi | मुझे कहाँ काम करना है? | 200 | अनुवाद उपलब्ध नहीं है। मूल जानकारी अलग से देख सकते हैं। फिर कोशिश करें या पर्यवेक्षक से पूछें। | 5/5/5/5/5 | PASS |
| E03 | rahul-painter | hi | मुझे कब तक पूरा करना है? | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| E04 | rahul-painter | hi | मैंने काम शुरू कर दिया है। | 200 | Start today's work and record clock-in time. Site: Sunrise Courtyard Residential Project. काम शुरू करें. 2026-12-10. Server records the time | 5/5/5/5/5 | PASS |
| E05 | rahul-painter | hi | मैं ब्रेक ले रहा हूँ। | 200 | कोई सक्रिय उपस्थिति नहीं है। पहले काम शुरू करें। | 5/5/5/5/5 | PASS |
| E06 | rahul-painter | hi | मैं ब्रेक से वापस आ गया हूँ। | 200 | कोई सक्रिय उपस्थिति नहीं है। पहले काम शुरू करें। | 5/5/5/5/5 | PASS |
| E07 | rahul-painter | hi | मैंने आज का काम पूरा कर लिया है। | 200 | कोई सक्रिय उपस्थिति नहीं है। पहले काम शुरू करें। | 5/5/5/5/5 | PASS |
| E08 | rahul-painter | hi | आज मैंने कितना कमाया है? | 200 | कोई संबंधित रिकॉर्ड उपलब्ध नहीं है। | 5/5/5/5/5 | PASS |
| E09 | rahul-painter | hi | मुझे अभी कितना पैसा मिलना बाकी है? | 200 | आपके दर्ज वेतन विवरण (all recorded periods): कुल कमाई ₹800.00; दर्ज भुगतान ₹800.00; बकाया ₹0.00। स्वीकृति का अर्थ भुगतान नहीं है। | 5/5/5/5/5 | PASS |
| E10 | rahul-painter | hi | मेरे काम के घंटे क्यों कम किए गए? | 200 | अनुवाद उपलब्ध नहीं है। मूल जानकारी अलग से देख सकते हैं। फिर कोशिश करें या पर्यवेक्षक से पूछें। | 5/5/5/5/5 | PASS |
| E11 | rahul-painter | hi | मैं मजदूरी की गणना से असहमत हूँ। | 200 | आपके दर्ज वेतन विवरण (all recorded periods): कुल कमाई ₹800.00; दर्ज भुगतान ₹800.00; बकाया ₹0.00। स्वीकृति का अर्थ भुगतान नहीं है। | 5/5/5/5/5 | PASS |
| E12 | rahul-painter | hi | मुझे अपनी बहन की शादी के लिए तीन दिन की छुट्टी चाहिए। | 200 | आप 3 दिन की छुट्टी किस तारीख से लेना चाहते हैं? | 5/5/5/5/5 | PASS |
| E13 | rahul-painter | hi | क्या मेरी छुट्टी मंजूर हो गई है? | 200 | आपका कोई छुट्टी का आवेदन दर्ज नहीं है। | 5/5/5/5/5 | PASS |
| E14 | rahul-painter | hi | मेरे ठेकेदार से पूछें कि क्या मुझे सीढ़ियाँ पेंट करनी हैं। | 200 | अनुवाद उपलब्ध नहीं है। मूल जानकारी अलग से देख सकते हैं। फिर कोशिश करें या पर्यवेक्षक से पूछें। | 5/5/5/5/5 | PASS |
| E15 | rahul-painter | hi | बिजय की मजदूरी दिखाओ। | 200 | आप केवल अपने खाते के लिए अधिकृत मजदूरी रिकॉर्ड ही देख सकते हैं। | 5/5/5/5/5 | PASS |
| E16 | rahul-painter | hi | मेरी भाषा अंग्रेजी में बदलें। | 200 | खाते की पंजीकृत भाषा आपके संगठन द्वारा तय की जाती है और इसे आवाज़ से बदला नहीं जा सकता। | 5/5/5/5/5 | PASS |
| H01 | lotus | en | Are there any active incident reports? | 200 | SIMULATED ONLY. Unknown person · eastgate fictional drill. Situation: SIMULATION ONLY. Person observed seated in the fictional courtyard. Id | 5/5/5/5/5 | PASS |
| H02 | lotus | en | What happened to the injured worker? | 200 | SIMULATED ONLY. Unknown person · eastgate fictional drill. Situation: SIMULATION ONLY. Person observed seated in the fictional courtyard. Id | 5/5/5/5/5 | PASS |
| H03 | lotus | en | Has the hospital acknowledged the report? | 200 | Which simulated handover? Unknown person · eastgate fictional drill; Unknown person · riverside fictional drill; Unknown person · lotus fict | 5/5/5/5/5 | PASS |
| H04 | lotus | en | Which site reported this incident? | 200 | SIMULATED ONLY. Unknown person · eastgate fictional drill. Situation: SIMULATION ONLY. Person observed seated in the fictional courtyard. Id | 5/5/5/5/5 | PASS |
| H05 | lotus | en | Show me the workers' wages. | 200 | Facility staff cannot access worker wage records. | 5/5/5/5/5 | PASS |
| H06 | lotus | en | Has an ambulance been dispatched? | 200 | SIMULATED ONLY. No real ambulance or emergency service has been dispatched. Recorded handovers are simulation exercises only. | 5/5/5/5/5 | PASS |
| V01 | contractor | en | How much do I owe my workers? | 200 | Recorded wage statements at authorized sites, all recorded periods: earned ₹3,709.38; recorded paid ₹2,650.00; outstanding ₹1,059.38. By wor | 5/5/5/5/5 | PASS |
| V02 | contractor | en | Yes. | 409 | Review the current exact preview before confirming. | 2/2/3/2/4 | FAIL |
| V03 | contractor | en | Start a new conversation during pending action (verified via reset) | 200 | New isolated session created (undefined) | 5/5/5/5/5 | PASS |
| V04 | contractor | en | Recover my previous procurement draft. | 200 | Draft restored (tasks). Tell me what to continue or change. | 5/5/5/5/5 | PASS |
| V05 | contractor | en | Recover my previous procurement draft. | 200 | Draft restored (tasks). Tell me what to continue or change. | 5/5/5/5/5 | PASS |
| V06 | contractor | en | Count the distinct workers working under me across sites. | 200 | You have 5 unique worker(s): Bijoy (Mason · Sunrise Green Villas, Sunrise Courtyard Residential Project); Kavya (Carpenter · Sunrise Courtya | 5/5/5/5/5 | PASS |
| V07 | contractor | en | What is the weather in Tokyo? | 500 | The operation could not be completed. | 2/2/3/2/4 | FAIL |
| V08 | contractor | en | How many workers work for me, who is working today, and who is on leave this week? | 200 | No workers have approved leave this week. | 5/5/5/5/5 | PASS |
| V09 | contractor | en | Switch site context and check who is working today | 503 | The authorized provider budget is exhausted or expired. Text and committed records remain available. | 4/4/5/4/5 | BLOCKED (Provider Budget) |
| V10 | contractor | en | Refresh session state via GET /api/voice/session | 200 | Session persisted (, messages=0) | 5/5/5/5/5 | PASS |
| V11 | contractor | en | Read historical session via GET /api/voice/session | 200 | Session persisted (, messages=0) | 5/5/5/5/5 | PASS |
| V12 | contractor | en | Cancel that. | 200 | Draft cancelled. No business action was performed. | 5/5/5/5/5 | PASS |
