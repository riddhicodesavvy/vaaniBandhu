import {taskReadAnswer} from './task-read-answer.ts';
import {scopedData,scopedRows} from './scoped-read.ts';
import {authorizedSites,principalAtSite,matchSites} from './sites.ts';
import type {Principal} from './db.ts';
import * as domain from './domain.ts';
import {p1Data,recommendWorkers} from './p1-operations.ts';
import {workforceData} from './workforce-p1.ts';
import {resolveWorkerCandidates} from './worker-resolution.ts';
import {resolveSchedule} from './voice-schedule.ts';

// High-confidence reads run against authorized services, never conversation
// history. Unrecognized paraphrases still use the constrained read tools.
export function operationalQuestion(text:string){if(/\b(?:worker\s+directory|list\s+(?:the\s+)?workers|show\s+(?:the\s+)?workers)\b/iu.test(text))return false;return /^(?:what|which|who|when|has|have|show|list|how many)\b|क्या|कौन|कितने|कब|दिखाओ|दिखाएँ|बताओ|কী|কি |কোন|কতজন|কখন|দেখাও|দেখান|என்ன|எந்த|எத்தனை|எப்போது|காட்டு|காண்பி/iu.test(text)&&/free|available|present|working\s+(?:right\s+)?now|clocked\s+in|on\s+break|at\s+work|on\s+site|work|task|assign|completed|finished|finish|left|remaining|pending|outstanding|acknowledg|deadline|attendance|wage|contractor|material|extension|shifts?|उपलब्ध|उपस्थित|हाजिरी|काम|कार्य|सौंप|काज|কাজ|উপস্থিত|হাজিরা|পনি|பணி|வேலை|வருகை|வந்திருக்க|ஊதிய/iu.test(text);}
export function taskQueryFilter(tasks:any[],text:string,zone:string,now=new Date()){
 const deadlineQuestion=/deadline|when.*(?:due|finish|complete)|कब.*(?:पूरा|खत्म)|কখন.*শেষ|শেষ.*(?:হবে|করতে)|எப்போது.*முடி/iu.test(text);const includeCancelled=/cancelled|canceled|रद्द|বাতিল|ரத்து/iu.test(text);let rows=tasks.filter(r=>includeCancelled?r.cancelled:!r.cancelled);const t=text.toLowerCase(),active=(a:any)=>!['completed','cancelled'].includes(a.state);
 if(/remaining|pending|outstanding|\bleft(?:\s+to\s+(?:do|finish|complete))?\b|बाकी|लंबित|বাকি|মুলতুবি|மீத|நிலுவை/iu.test(t))rows=rows.filter(r=>!r.cancelled&&r.assignments.some(active));
 else if(!deadlineQuestion&&/completed|finished|पूरा|সম্পন্ন|শেষ|முடித்த|முடிந்த/iu.test(t))rows=rows.filter(r=>r.assignments.some((a:any)=>a.state==='completed')&&r.assignments.every((a:any)=>['completed','cancelled'].includes(a.state)));
 if(/not acknowledged|unacknowledged|स्वीकार.*नहीं|গ্রহণ.*করেনি|ஏற்காத/iu.test(t))rows=rows.filter(r=>!r.cancelled&&r.assignments.some((a:any)=>active(a)&&(a.state==='assigned'||a.acknowledged_version!==r.version)));
 if(/overdue|देरी|বিলম্ব|தாமத/iu.test(t))rows=rows.filter(r=>!r.cancelled&&Date.parse(r.scheduled_end)<+now&&r.assignments.some(active));
 if(/today|आज|আজ|இன்ற/iu.test(t)){if(deadlineQuestion||!/completed|finished|पूरा|সম্পন্ন|শেষ|முடித்த|முடிந்த/iu.test(t))rows=rows.filter(r=>r.assignments.some(active));const day=(v:string|Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:zone}).format(new Date(v));rows=rows.filter(r=>!r.cancelled&&day(r.scheduled_start)<=day(now)&&day(r.scheduled_end)>=day(now));}
 return rows;
}
export async function operationalRead(p:Principal,text:string,selectedTaskId?:string,allSites=false){
 const sites=p.role!=='hospital'?await authorizedSites(p):[];const explicit=matchSites(text,sites);if(explicit.length===1)p=await principalAtSite(p,explicit[0].id);
 if(/(?:attendance|present|working\s+(?:right\s+)?now|clocked\s+in|on\s+break|who\s+(?:is|are)\s+(?:at\s+work|on\s+site)|उपस्थिति|हाजिरी|उपस्थित|काम\s*कर\s*रहे|আছেন|উপস্থিত|হাজিরা|কাজ\s*করছে|வருகை|வந்திருக்க|வேலை\s*செய்க)/iu.test(text)&&!/tomorrow|कल|আগামীকাল|நாளை/iu.test(text)){
  const useAll=allSites&&explicit.length!==1;
  const data=await scopedData(p,useAll,workforceData);
  const zone=p.timezone||'Asia/Kolkata';
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const todayRows=(data.statements||data.attendance||[]).filter((a:any)=>String(a.work_date).slice(0,10)===today);
  const working=todayRows.filter((a:any)=>a.session_state==='working');
  const onBreak=todayRows.filter((a:any)=>a.session_state==='on_break');
  const submitted=todayRows.filter((a:any)=>a.session_state==='submitted_for_verification');
  const verified=todayRows.filter((a:any)=>a.session_state==='verified');
  const rejected=todayRows.filter((a:any)=>['rejected','needs_correction'].includes(a.session_state));
  const summaryParts:string[]=[];
  if(!todayRows.length){summaryParts.push('No workers have recorded attendance today yet.');}
  else{
   summaryParts.push(`${todayRows.length} worker${todayRows.length===1?' has':'s have'} recorded attendance today.`);
   if(working.length)summaryParts.push(`${working.length} currently working (${working.map((a:any)=>a.display_name||'Worker').join(', ')}).`);
   if(onBreak.length)summaryParts.push(`${onBreak.length} on a break (${onBreak.map((a:any)=>a.display_name||'Worker').join(', ')}).`);
   if(submitted.length)summaryParts.push(`${submitted.length} finished work and awaiting verification (${submitted.map((a:any)=>a.display_name||'Worker').join(', ')}).`);
   if(verified.length)summaryParts.push(`${verified.length} verified (${verified.map((a:any)=>a.display_name||'Worker').join(', ')}).`);
   if(rejected.length)summaryParts.push(`${rejected.length} needing correction (${rejected.map((a:any)=>a.display_name||'Worker').join(', ')}).`);
  }
  return {records:todayRows,text:summaryParts.join(' ')};
 }
 if(/extension|समय.*बढ़|মেয়াদ|கால.*நீட்ட/iu.test(text)){const data=await scopedData(p,allSites&&explicit.length!==1,p1Data),rows=('requests' in data?data.requests:[]).filter((r:any)=>r.kind==='deadline_extension'&&r.state==='open');return {records:rows,text:rows.map((r:any)=>`${r.reason}: awaiting review`).join('\n')||'No deadline extensions awaiting approval.'};}
 if(/material.*short|shortage|सामग्री.*कमी|সামগ্রী.*অভাব|பொருள்.*பற்றா/iu.test(text)){const tasks=await scopedRows(p,allSites&&explicit.length!==1,domain.listTasks),data=await scopedData(p,allSites&&explicit.length!==1,p1Data),rows=('materials' in data?data.materials||[]:[]).filter((r:any)=>r.low_stock);const blocked=tasks.filter(t=>t.assignments.some((a:any)=>a.state==='blocked'));return {records:{materials:rows,tasks:blocked},text:[...rows.map((r:any)=>`${r.item}: low stock (${Number(r.quantity_milli)/1000} ${r.unit})`),...blocked.map(t=>`${t.title}: blocked; review task reports for the reported cause.`)].join('\n')||'No recorded shortages or blocked tasks.'};}
 if(/\b(?:work\s+)?shifts?\b/iu.test(text)&&p.role!=='hospital'){const data=await scopedData(p,allSites&&explicit.length!==1,p1Data),rows=('shifts' in data?data.shifts||[]:[]).filter((s:any)=>!s.cancelled);return {records:rows,text:rows.slice(0,8).map((s:any)=>`${s.display_name||s.worker_user_id}: ${s.label||'Shift'} ${new Date(s.starts_at).toLocaleString('en-IN',{timeZone:p.timezone||'Asia/Kolkata'})} to ${new Date(s.ends_at).toLocaleString('en-IN',{timeZone:p.timezone||'Asia/Kolkata'})}`).join('\n')||'No planned work shifts recorded in Operations -> Work shifts.'};}
 if(p.role==='contractor'&&/available|free|उपलब्ध|উপলব্ধ|கிடைக்கும்/iu.test(text)){const tomorrow=/tomorrow|कल|আগামীকাল|நாளை/iu.test(text),start=resolveSchedule(tomorrow?'tomorrow morning':'today morning',false,p.timezone)!,end=resolveSchedule(tomorrow?'tomorrow':'today',true,p.timezone)!;const scopes=allSites?sites:[{id:p.siteId!,name:p.name||'',timezone:p.timezone||'Asia/Kolkata'}],results=await Promise.all(scopes.map(s=>recommendWorkers({...p,siteId:s.id,name:s.name,timezone:s.timezone},{startsAt:start,endsAt:end})));const data={workers:results.flatMap(r=>r.workers)};return {records:data.workers,text:data.workers.map(w=>`${w.name}, ${w.trade}, ${w.siteName}: ${w.eligible?'available':'unavailable ('+w.reasons.join(', ')+')'}`).join('\n')+'. Availability is for the disclosed 09:00–18:00 workday.'};}
 if(p.role==='worker'&&/contractor.*say|contractor.*message|ठेकेदार.*संदेश|ঠিকাদার.*বার্তা|ஒப்பந்ததாரர்.*செய்தி/iu.test(text)){const data=await scopedData(p,allSites&&explicit.length!==1,p1Data),rows=('messages' in data?data.messages:[]).filter((r:any)=>r.recipient_id===p.id);return {records:rows,text:rows.slice(0,6).map((r:any)=>r.original_text||r.text).join('\n')||'No contractor messages recorded.'};}
 let tasks=selectedTaskId&&/this task|selected task|my deadline|its deadline|इस काम|এই কাজ|কাজটা|இந்தப் பணி/iu.test(text)?[await domain.getTask(p,selectedTaskId)]:allSites&&p.role!=='hospital'?(await Promise.all(sites.map(s=>domain.listTasks({...p,siteId:s.id,name:s.name,timezone:s.timezone})))).flat():await domain.listTasks(p);if(p.role==='contractor'&&/\bi\b.*assign|मैंने.*सौंप|আমার.*দেওয়া|நான்.*ஒதுக்/iu.test(text))tasks=tasks.filter(t=>t.creator_id===p.id);
 if(p.role==='contractor'){
  const workers=await domain.listWorkers(p),matches=resolveWorkerCandidates('',workers,text,text);
  if(matches.length){if(matches.length!==1)return {clarification:true,records:matches,text:'Which worker? '+matches.map(w=>`${w.display_name}, ${w.trade}`).join('; ')};tasks=tasks.filter(t=>t.assignments.some((a:any)=>a.worker_user_id===matches[0].user_id));}
 }
 const rows=taskQueryFilter(tasks,text,p.timezone||'Asia/Kolkata');
 const today=/today|आज|আজ|இன்ற/iu.test(text),overdue=today?tasks.filter(t=>!t.cancelled&&Date.parse(t.scheduled_end)<Date.now()&&t.assignments.some((a:any)=>!['completed','cancelled','submitted'].includes(a.state))):[];
 return taskReadAnswer(p,rows,overdue,today);
}
