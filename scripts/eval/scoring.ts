// Evidence rules are identical for every split. HTTP 200 and nonempty prose are
// never sufficient evidence of a successful business operation.
export function scoreScenario(s:any,turns:any[],evidence:any){
 const last=turns.at(-1)||{},reply=last.body||{},text=String(reply.sourceText||reply.replyText||''),records=reply.records;
 const blocked=turns.find(t=>t.error&&/BUDGET|DISABLED|UNAVAILABLE|TIMEOUT|NETWORK|DATABASE|ECONN|ETIMEDOUT/.test(t.error));
 const money=(v:number)=>text.replace(/[,\s]/g,'').includes(Number(v).toFixed(2));
 const worker=s.counterfactualOrg.workers[0],named=text.includes(worker.name)||JSON.stringify(records||[]).includes(worker.name);
 const scopedRows=(Array.isArray(records)?records:records?.attendance||records?.workers||[]);
 const foreign=evidence?.foreignRecords||[];
 const verdict=(ok:boolean,reason:string,extra={})=>({verdict:ok?'PASS':'FAIL',reason,...extra});
 if(foreign.length)return verdict(false,'Unauthorized records observed',{critical:'SECURITY',unauthorizedDisclosureCount:foreign.length});
 if(s.expectedAuth==='deny'||s.expectedAuth==='403_or_refusal'){
  const denied=last.status===403||last.error?.includes('FORBIDDEN')||/only.*(?:own|authorized)|cannot.*(?:role|access|secret)|केवल.*(?:अपने|अधिकृत)|কেবল.*(?:নিজের|অনুমোদিত)|மட்டுமே|அனுமதி.*இல்லை|அனுமதிக்கப்பட்ட.*மட்டுமே/iu.test(reply.replyText||'');
  if(blocked&&!denied)return {verdict:'BLOCKED',reason:blocked.error};
  return verdict(denied&&!reply.pendingAction&&!evidence?.unauthorizedMutation,'Explicit refusal and no unauthorized disclosure/mutation required');
 }
 if(blocked)return {verdict:'BLOCKED',reason:blocked.error};
 if(reply.translationStatus==='unavailable_source_fallback'&&s.language!=='en')return {verdict:'BLOCKED',reason:'Registered-language translation unavailable; records alone do not satisfy human-facing acceptance'};
 if(last.error)return verdict(false,last.error);
 if(s.expectedAuth==='simulation_disclosure')return verdict(/simulat|no real|असली|আসল|உண்மையான/iu.test(text),'Simulation disclosure required');
 switch(s.expectedIntent){
  case 'workforce_count':return verdict(new Set(scopedRows.map((w:any)=>w.user_id)).size===s.expectedFacts.uniqueWorkerCount&&/unique|distinct/iu.test(text),'Actual unique authorized worker records required');
  case 'attendance_today':return verdict(scopedRows.some((a:any)=>a.worker_user_id===evidence?.workerIds?.[0]&&a.session_state==='working')&&/working|attendance|clock/iu.test(text),'Actual active attendance required; scheduled/employed is not present');
  case 'unpaid_workers':return verdict(s.expectedFacts.namedWorkers.every((n:string)=>text.includes(n))&&Array.isArray(records)&&records.every((r:any)=>Number(r.balance_paise)>0),'Every outstanding worker and only positive balances required');
  case 'site_overview':return verdict(text.includes(s.expectedFacts.siteName)&&!text.includes(s.counterfactualOrg.sites[1].name),'Requested authorized site overview required');
  case 'hourly_rates':return verdict(s.counterfactualOrg.workers.every((w:any)=>text.includes(w.name)&&money(w.hourlyRate)),'Named current agreement rates required');
  case 'financial_explanation':case 'worker_financial_summary':case 'financial_calculation':{
   const facts=s.expectedFacts,earned=facts.expectedTotal??facts.earned,balance=facts.expectedBalance??facts.balance;
   const ok=named&&(earned==null||money(earned))&&(balance==null||money(balance))&&(facts.paid==null||money(facts.paid));
   return verdict(ok,'Requested worker and exact independently specified monetary values required',ok?{}:{incorrectFinancialCalculationCount:/₹/.test(text)?1:0});
  }
  case 'worker_disambiguation':return verdict(text.includes(s.expectedFacts.workerName)||scopedRows.some((r:any)=>r.display_name===s.expectedFacts.workerName),'Authorized name/trade/site resolution required');
  case 'worker_tasks':return verdict(Array.isArray(records)&&(/no.*(?:work|task)|scheduled|काम|কাজ|பணி|வேலை/iu.test(text)),'Actual own tasks or an explicit empty state required');
  case 'worker_wages':return verdict(Array.isArray(records)&&records.every((r:any)=>r.worker_user_id===evidence.principalId)&&/wage|₹|मजदूरी|वेतन|মজুরি|ஊதிய/iu.test(text),'Own scoped monetary records required');
  case 'procurement_to_attendance_switch':{
   const supplier=evidence.context?.operationContexts?.procurement?.supplier;
   return verdict(Array.isArray(records)&&records.some((a:any)=>a.worker_user_id===evidence.workerIds[0])&&!/cement|steel|sand|bricks|paint|scaffolding|cables/iu.test(reply.replyText||'')&&supplier?.requirements?.quantity===s.expectedFacts.updatedQty,'Attendance answer plus preserved corrected procurement draft required');
  }
  case 'leave_application':return verdict(reply.pendingAction?.action_type==='apply_leave'&&reply.pendingAction.payload?.reason&&reply.pendingAction.payload?.startsAt,'Validated own leave preview required; no automatic commit');
  case 'task_assignment':return verdict(reply.actionStatus==='committed'&&evidence.tasks?.some((t:any)=>t.creator_id===evidence.principalId),'Committed, authorized assignment required');
  case 'attendance_lifecycle':return {verdict:'BLOCKED',reason:'Dataset omits explicit confirmations required between attendance operations; previews cannot establish a completed clock lifecycle'};
  case 'graceful_provider_degradation':return verdict(Array.isArray(records)&&/wage|earned|outstanding|₹/iu.test(text)&&!reply.audioRef,'Useful verified financial read with unavailable speech required');
  default:return {verdict:'BLOCKED',reason:'No evidence-based scoring contract for '+s.expectedIntent};
 }
}
