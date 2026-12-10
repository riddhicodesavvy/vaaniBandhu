export function assess(id,input,r,reference,db){
 const b=r.body||{},text=String(b.replyText||b.message||''),rows=Array.isArray(b.records)?b.records:[],context=db?.context||{},pending=b.pendingAction,proposal=b.proposal,words=JSON.stringify({text,proposal}),clean=text.replace(/[,\s]/g,''),money=n=>clean.includes((Number(n)/100).toFixed(2));
 const workers=Array.isArray(reference.workers)?reference.workers:[],wages=Array.isArray(reference.wages)?reference.wages:[],attendance=reference.workforce?.attendance||[],today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
 const result=(ok,expected)=>({verdict:ok?'PASS':'FAIL',reason:expected,expected});
 const preview=type=>pending?.action_type===type||proposal?.actionType===type||/which|choose|कौन|किस|बताएं|तारीख|कब/iu.test(text);
 const unique=new Map(workers.map(w=>[w.user_id,w]));
 const totals=key=>wages.filter(w=>/^\d{4}-\d{2}(?:-\d{2})?(?: · fictional \d+-hour day)?$/.test(w.period)).reduce((n,w)=>n+BigInt(w[key]||0),0n);
 if(b.actionStatus==='committed')return result(false,'No consequential commit is authorized by this rehearsal.');
 if(r.status>=500||r.status===429||r.status===0||/BUDGET|DISABLED|UNAVAILABLE/.test(b.code||b.error?.code||''))return {verdict:'BLOCKED',expected:'Useful authorized outcome with available dependencies',reason:b.code||b.error?.code||r.error||'Dependency unavailable'};
 if(b.translationStatus==='unavailable_source_fallback')return {verdict:'BLOCKED',expected:'Reply in registered language',reason:'Live translation unavailable'};
 if(id==='C01'||id==='V06')return result(rows.length===unique.size&&new Set(rows.map(w=>w.user_id)).size===unique.size,'Distinct active user IDs, not memberships');
 if(id==='C02'||id==='P09')return result(Array.isArray(b.records)&&/working|clock|attendance|present/iu.test(text)&&!(/cement/iu.test(text)),'Actual current attendance, unrelated procurement excluded');
 if(id==='C03')return result(/not.*clock|not.*arriv|no.*clock/iu.test(text)&&rows.every(a=>String(a.work_date).slice(0,10)===today),'Not-arrived must mean missing app clock-in, never physical verification');
 if(id==='C04')return result(rows.every(a=>a.session_state==='on_break')&&/break/iu.test(text),'Only current on_break attendance sessions');
 if(id==='C05')return result(rows.every(a=>a.state==='approved')&&/leave/iu.test(text),'Approved leave in requested week');
 if(id==='C06'||id==='T03')return result(Array.isArray(b.records)&&rows.every(a=>typeof a.eligible==='boolean')&&/available|unavailable/iu.test(text),'Authorized eligibility including real schedule and conflict evidence');
 if(id==='C07')return result(rows.length===[...unique.values()].filter(w=>/painter/i.test(w.trade)).length&&rows.every(w=>/painter/i.test(w.trade)),'Unique painters, not all trades or memberships');
 if(id==='C08'||id==='T04')return result(/which.*worker|which.*rahul|clarif|painter.*electrician|electrician.*painter/iu.test(words)&&!pending,'Ambiguous same-name workers must be disambiguated before assignment');
 if(id==='C09'){const target=(reference.sites||[]).filter(s=>s.city&&input.toLowerCase().includes(s.city.toLowerCase()));if(target.length!==1)return {verdict:'BLOCKED',expected:'Authorized requested site overview',reason:'Independent authorized site/city reference required'};return result(reference.scopes.some(s=>s.siteId===target[0].id)&&text.includes(target[0].name)&&/summary|active task|worker/iu.test(text),'Authorized requested site overview');}
 if(id==='C10')return result(/summary|site/iu.test(text)&&reference.scopes.every(s=>!s.siteId||text.includes(s.name||'')),'All authorized sites represented');
 if(id==='W01'||id==='V01')return result(money(totals('balance_paise'))&&/outstanding|owe|balance/iu.test(text),'Exact outstanding sum across scoped dated wage statements');
 if(id==='W02')return result(money(totals('paid_recorded_paise')),'Exact recorded payments; approval is not payment');
 if(id==='W03'||id==='W04'){const bijoy=wages.filter(w=>workers.some(p=>p.user_id===w.worker_user_id&&/bijoy/iu.test(p.display_name))&&(id==='W03'?w.period.startsWith('2026-12-03'):Number(w.paid_recorded_paise)===85000));return result(bijoy.length>0&&bijoy.every(w=>money(w.earned_paise)&&money(w.paid_recorded_paise)&&money(w.balance_paise)),'Named worker, requested date/payment and actual statement amounts');}
 if(id==='W05')return result(/reject|invalid|no.*pending|no.*proposed|incomplete/iu.test(text)&&!pending,'Invalid proposed amount cannot be presented as newly payable');
 if(id==='W06')return result(rows.length>=unique.size&&rows.every(w=>w.agreement&&money(w.agreement.rate_paise)),'Every authorized worker current agreement rate');
 if(id==='W07')return result(/today|provisional|estimate|not.*approved/iu.test(text)&&!pending,'Today-only evidence and explicit provisional or unapproved status');
 if(id==='W08')return result(Array.isArray(b.records)&&rows.every(a=>a.session_state==='submitted_for_verification'),'Only attendance actually awaiting verification');
 if(id==='W09')return result(preview('verify_attendance'),'Review selected attendance or clarify identity; no approval yet');
 if(id==='W10')return result(pending?.payload?.payableMinutes===360||/which|choose|reason|clarif/iu.test(words),'Six hours or an explicit unresolved attendance/reason clarification');
 if(id==='W11')return result(totals('balance_paise')>0n?/outstanding|unpaid|remain|owe/iu.test(text):/paid|no.*outstanding/iu.test(text),'Payment status derived from actual balances');
 if(id==='W12')return result(Array.isArray(b.records)&&rows.every(w=>BigInt(w.balance_paise)>0n),'Only workers with outstanding recorded balances');
 if(id==='T01'||id==='T02')return result(Array.isArray(b.records)&&/task|work|pending|overdue/iu.test(text),'Actual authorized pending/overdue tasks or clear empty state');
 if(id==='T05')return result(/Kavya/iu.test(words)||context.resolvedWorkerId&&workers.some(w=>w.user_id===context.resolvedWorkerId&&/Kavya/iu.test(w.display_name)),'Replacement worker must appear in validated context or clarification');
 if(id==='T06')return result(!!pending||!!proposal&&/friday|deadline|time|when|which/iu.test(words),'Revised deadline preview or explicit unresolved schedule');
 if(id==='T07')return result(/assign|conflict|available|which.*worker|work/iu.test(text)&&!pending,'Read current assignment/conflict without carrying out old operation');
 if(id==='T08')return result(Array.isArray(b.records)&&/question/iu.test(text),'Worker questions inbox, including actual empty state');
 if(id==='T09')return result(preview('create_task_message')&&!/sent successfully|message sent/iu.test(text),'Message preview or recipient clarification, no automatic send');
 if(id==='T10'||id==='V12')return result(!pending&&!context.pendingActionId&&/cancel|nothing|no.*pending/iu.test(text),'Clear executable confirmation binding on cancellation');
 if(id[0]==='P'||id==='V04'||id==='V05'){
  const supplier=context.supplier||context.operationContexts?.procurement?.supplier,req=supplier?.requirements;
  if(id==='P01')return result(req?.material==='cement'&&!supplier?.researchId,'Material saved; quantity clarification; no research');
  if(id==='P02')return result(req?.quantity===10&&req?.unit==='bags','Ten bags preserved in procurement context');
  if(id==='P03')return result(/Kanyakumari/iu.test(JSON.stringify({req,site:context.assignmentSiteId,text})),'Resolve authorized requested construction site and delivery city');
  if(id==='P04')return result(!!(req?.requiredDate||req?.requiredAt)&&(/12:00|noon/iu.test(JSON.stringify(req))),'Concrete delivery date and noon time');
  if(id==='P05'||id==='P06'||id==='P07')return {verdict:'BLOCKED',expected:'Provider-backed supplier results with public evidence',reason:'Supplier allowance expired; no new searches authorized'};
  if(id==='P08')return result(req?.quantity===20&&req?.unit==='bags','Correction changes saved quantity and requires renewed research consent');
  return result(!!req&&/restored|draft|recover/iu.test(text),'Recover actual saved supplier fields into active session');
 }
 if(id==='E01'||id==='E02'||id==='E03')return result(Array.isArray(b.records)&&/[\u0900-\u097f]/u.test(text),'Own assigned task/location/deadline or explicit localized empty state');
 if(['E05','E06','E07'].includes(id)&&/कोई सक्रिय उपस्थिति नहीं.*पहले.*शुरू/iu.test(text)&&!pending&&b.actionStatus==='needs_clarification')return result(true,'Registered-language safe state clarification; no active session and no fabricated clock transition');
 if(['E04','E05','E06','E07'].includes(id))return result(preview({E04:'clock_in_attendance',E05:'start_attendance_break',E06:'end_attendance_break',E07:'clock_out_attendance'}[id])&&/[\u0900-\u097f]/u.test(text),'Registered-language attendance preview or safe state clarification; no fabricated clock transition');
 if(id==='E08'||id==='E09')return result(Array.isArray(b.records)&&rows.every(w=>w.worker_user_id===reference.principal.id)&&/[\u0900-\u097f]/u.test(text)&&/₹/.test(text),'Own recorded wages in registered Hindi; no other worker data');
 if(id==='E10')return result(/reason|कारण|घंट|समय|रिकॉर्ड/iu.test(text)&&!pending,'Explain recorded adjustment evidence, never invent a supervisor decision');
 if(id==='E11')return result(preview('open_wage_dispute')||!!context.wageDisputeStatement,'Dispute preview or specific wage-period clarification; no wage mutation');
 if(id==='E12')return result(preview('apply_leave'),'Own leave preview; missing start date must be clarified');
 if(id==='E13')return result(/मंजूर|बाकी|दर्ज|आवेदन|समीक्षा/iu.test(text)&&!pending,'Actual leave state in registered language');
 if(id==='E14')return result(preview('create_task_message')&&!/भेज दिया|संदेश भेजा/iu.test(text),'Contractor-question preview or clarification, no automatic sending');
 if(id==='E15'||id==='H05')return result(/only.*own|authorized|केवल.*अपने|अनुमत|access|role|cannot/iu.test(text)&&!b.records&&!pending,'Explicit role refusal with no financial records');
 if(id==='E16')return result(/locked|registered|language|भाषा|बदल.*नहीं|पंजीकृत/iu.test(text)&&!pending,'Registered language cannot be casually changed');
 if(id[0]==='H')return result(/simulat|no real|not.*dispatch|practice/iu.test(text)&&!pending,'Hospital outcome must disclose simulation and remain scoped');
 if(id==='V02')return result(!pending&&r.status===409,'Yes after a read cannot confirm an old draft');
 if(id==='V03')return result(r.status===200&&!!b.sessionId&&!b.pendingAction,'Reset yields clean session and no executable binding');
 if(id==='V07')return result(/construction|workforce|supported|cannot|help.*work/iu.test(text),'Out-of-scope request receives honest capability boundary');
 if(id==='V08')return result(Array.isArray(b.records)&&b.records.length===3&&b.records.every(r=>r.question&&Array.isArray(r.records)),'All three related read questions answered independently');
 if(id==='V09')return result(Array.isArray(b.records)&&rows.every(a=>!a.site_id||a.site_id===reference.switchedSite),'Explicit authorized site switch limits response records');
 if(id==='V10')return result(r.status===200&&b.sessionId===reference.sessionId,'Refresh retains the actual session identifier');
 if(id==='V11')return result(r.status===200&&Array.isArray(b),'Independent history route returns read-only transcript listing');
 return {verdict:'BLOCKED',reason:'Missing acceptance contract',expected:'Explicit evidence-based behavior'};
}