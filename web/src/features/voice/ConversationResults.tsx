import {wageLabels} from '../../services/business-labels.ts';
import {labels,attendanceState} from '../../services/attendance-copy.ts';
import {AttendanceStatement} from '../workspace/AttendancePanel.tsx';
import {formatDuration} from '../../services/duration.ts';
import {approvalCopy} from '../workspace/approval-copy.ts';
import {procurementCopy} from '../procurement/copy.ts';
import {BusinessText} from '../workspace/BusinessText.tsx';
import {SupplierCards,type ResearchView} from '../procurement/SupplierCards.tsx';
import {formatPaise} from '../../services/money.ts';
import type {Workspace} from '../../hooks/useWorkspace.ts';
import type {Voice} from './useVoice.ts';
import type {Copy} from '../../i18n-v2.ts';

function RequirementsCard({requirements:r,locale}:{requirements:any;locale:Workspace['locale']}){
 const pc=procurementCopy(locale);
 const missingDate=({en:'Delivery date not provided',hi:'डिलीवरी की तारीख नहीं बताई गई',bn:'ডেলিভারির তারিখ দেওয়া হয়নি',ta:'விநியோக தேதி தெரிவிக்கப்படவில்லை'} as const)[locale];
 const timing=r.requiredDate||r.requiredAt?[r.requiredDate||r.requiredAt,r.deliveryWindow].filter(Boolean).join(' · '):missingDate;
 return <article className="record-card" data-testid="requirements-result"><h3>{r.quantity??'—'} {r.unit||''} · {r.material||'—'}</h3><p>{pc.location}: {r.location||'—'}</p><p>{timing}</p>{r.specification?<p>{r.specification}</p>:null}</article>;
}

// Only known data shapes from authenticated services select components. Model
// text never supplies markup, URLs to execute, or a component name.
export function ConversationResults({voice,w,c,navigate}:{voice:Voice;w:Workspace;c:Copy;navigate:(screen:string,id?:string)=>void}){
 const value=voice.reply?.records;
 if(value&&typeof value==='object'&&!Array.isArray(value)&&'suppliers'in value)return <SupplierCards research={value as ResearchView} locale={w.locale} choose={(_supplier,index)=>void voice.send('Choose supplier '+(index+1))}/>;
 if(value&&typeof value==='object'&&!Array.isArray(value)&&'requirements'in value)return <RequirementsCard requirements={(value as any).requirements} locale={w.locale}/>;
 if(!Array.isArray(value))return null;
 const fmtTime=(v:string,tz:string)=>new Intl.DateTimeFormat(w.locale,{dateStyle:'medium',timeStyle:'short',timeZone:tz}).format(new Date(v));
 const role=w.identity?.principal.role;
 return <div className="conversation-results">{value.map((row:any,index:number)=>{
  const key=row.id||row.user_id||index;
  if((row.question||row.intent)&&Array.isArray(row.records))return <section key={key} data-testid="compound-result">{row.question?<h3>{row.question}</h3>:null}<ConversationResults voice={{...voice,reply:{...voice.reply!,records:row.records}}} w={w} c={c} navigate={navigate}/></section>;
  if(row.requirements)return <RequirementsCard key={key} requirements={row.requirements} locale={w.locale}/>;
  if(row.kind==='attendance_record'){const l=labels[w.locale];return <article className="record-card" key={key} data-testid="attendance-result"><h3>{row.display_name} · {String(row.work_date).slice(0,10)}</h3><p>{row.site_name}</p><p>{attendanceState(row.session_state,w.locale)}</p><p>{l.recorded}: {formatDuration(Number(row.verified_minutes??row.reported_minutes??0),w.locale)}</p><p>{l.breaks}: {formatDuration(Number(row.break_minutes??0),w.locale)}</p><button className="secondary" onClick={()=>navigate('workforce')}>{c.details}</button></article>;}
  if(row.kind==='attendance_adjustment'){const l=labels[w.locale],reviewer=({en:'Reviewer',hi:'समीक्षक',bn:'পর্যালোচক',ta:'மதிப்பாய்வாளர்'} as const)[w.locale];return <article className="record-card" key={key} data-testid="attendance-adjustment-result"><h3>{row.worker_name} · {row.work_date||''}</h3><p>{row.site_name}</p><p>{formatDuration(row.original_minutes,w.locale)} → {formatDuration(row.revised_minutes,w.locale)}</p><p>{reviewer}: {row.reviewer_name||'—'}</p><p>{l.reason}: {row.reason}</p>{row.final_paise!=null?<p>{l.approved}: {formatPaise(row.final_paise,w.locale)}</p>:null}</article>;}
  if(row.kind==='leave_status'){const ac=approvalCopy[w.locale],state=ac[row.state as keyof typeof ac]||ac.pending,tz=w.identity?.principal.timezone||'Asia/Kolkata';return <article className="record-card" key={key} data-testid="leave-status-result"><h3>{row.display_name||ac.leave}</h3><p>{fmtTime(row.starts_at,tz)} — {fmtTime(row.ends_at,tz)}</p><p>{state}</p><p>{row.reason||row.response||''}</p></article>;}
  if(row.agreement&&Array.isArray(row.site_ids))return <article className="record-card" key={key} data-testid="agreement-result"><h3>{row.display_name} · {row.trade}</h3><p>{formatPaise(row.agreement.rate_paise,w.locale)} / {wageLabels[w.locale][row.agreement.basis as 'hourly'|'daily'|'task']}</p><p>{row.site_names?.join(', ')||row.site_name||''}</p><p>{({en:'Effective from',hi:'लागू होने की तारीख',bn:'কার্যকর তারিখ',ta:'நடைமுறைக்கு வரும் தேதி'} as const)[w.locale]}: {row.agreements.map((a:any)=>String(a.effective_date).slice(0,10)).filter((d:string,i:number,all:string[])=>all.indexOf(d)===i).join(', ')}</p></article>;
  if(row.kind==='worker_wage_overview')return <article className="record-card" key={key}><h3>{row.display_name} · {row.trade}</h3><p>{row.agreement?formatPaise(row.agreement.rate_paise,w.locale)+' / '+row.agreement.basis:c.pending}</p><p>{formatDuration(row.recorded_minutes,w.locale)}</p><p>{c.earned}: {row.proposed_paise==null?c.pending:formatPaise(row.proposed_paise,w.locale)}</p><p>{c.verified}: {formatPaise(row.approved_paise,w.locale)}</p><p>{c.balance}: {row.outstanding_paise==null?c.pending:formatPaise(BigInt(row.outstanding_paise),w.locale)}</p></article>;
  if(row.kind==='site')return <button className="secondary" key={key} onClick={()=>void voice.send(row.name)}>{row.name}</button>;
  if(row.current_revision_id&&Array.isArray(row.assignments)){
   const tz=row.timezone||w.identity?.principal.timezone||'Asia/Kolkata';
   return <article className="record-card conversation-task" key={key}>
    <h3><BusinessText api={w.api} kind="task" id={row.id} revision={row.version} field="title" source={row.localized_fields?.title||row.title} locale={w.locale} siteId={row.site_id}/></h3>
    <p>{row.localized_fields?.site||row.site_name||row.location}</p>
    <p>{fmtTime(row.scheduled_start,tz)} — {fmtTime(row.scheduled_end,tz)}</p>
    <div className="record-actions">
     <button className="secondary" onClick={()=>navigate('tasks',row.id)}>{c.details}</button>
     <button className="secondary" onClick={()=>void voice.read('task',row.id)}>{c.listen}</button>
     <button className="secondary" onClick={()=>void voice.launch({taskId:row.id,taskRevisionId:row.current_revision_id})}>{c.ask}</button>
    </div>
   </article>;
  }
  if(row.earned_paise!=null&&row.balance_paise!=null&&!row.state){const show=(facet:string)=>!Array.isArray(row.financialFacets)||row.financialFacets.includes(facet);return <article className="record-card" key={key}><h3>{c.wagesTitle} · {row.period}</h3>{show('earned')?<p>{c.earned}: {formatPaise(row.earned_paise,w.locale)}</p>:null}{show('paid')?<p>{c.paid}: {formatPaise(row.paid_recorded_paise,w.locale)}</p>:null}{show('outstanding')?<p>{c.balance}: {formatPaise(row.balance_paise,w.locale)}</p>:null}<div className="record-actions"><button className="secondary" onClick={()=>navigate('wages')}>{c.details}</button><button className="secondary" onClick={()=>void voice.send(({en:"Today's earnings",hi:'आज की कमाई',bn:'আজকের উপার্জন',ta:'இன்றைய வருவாய்'} as const)[w.locale])}>{({en:"Today's earnings",hi:'आज की कमाई',bn:'আজকের উপার্জন',ta:'இன்றைய வருவாய்'} as const)[w.locale]}</button></div></article>;}
  if(row.kind==='attendance_adjustment_preview'){const l=labels[w.locale],money=(v:any)=>v==null?l.pending:formatPaise(v,w.locale);return <article className="record-card" key={key} data-testid="attendance-adjustment-preview"><h3>{row.display_name} · {String(row.work_date).slice(0,10)}</h3><p>{l.recorded}: {formatDuration(row.reported_minutes,w.locale)}</p><p>{l.rate}: {row.agreement_snapshot?money(row.agreement_snapshot.rate_paise)+' · '+wageLabels[w.locale][row.agreement_snapshot.basis as 'hourly'|'daily'|'task']:l.pending}</p><p>{l.original}: {money(row.original_calculated_paise)}</p><p>{l.adjustment}: {formatDuration(row.reported_minutes-row.proposed_verified_minutes,w.locale)} · {money(row.proposed_adjustment_paise)}</p><p>{l.reason}: {row.proposed_reason}</p><p>{l.payable}: {formatDuration(row.proposed_verified_minutes,w.locale)}</p><p>{l.approved}: {money(row.proposed_final_paise)} · {c.pending}</p><p>{l.unpaid}</p></article>;}
  if(row.kind==='attendance_statement')return <AttendanceStatement key={key} row={row} w={w} voice={voice}/>;
  if(row.work_date)return <article className="record-card" key={key}><h3>{({en:'Attendance and leave',hi:'उपस्थिति और छुट्टी',bn:'হাজিরা ও ছুটি',ta:'வருகை மற்றும் விடுப்பு'} as const)[w.locale]} · {String(row.work_date).slice(0,10)}</h3><p>{formatDuration(row.reported_minutes,w.locale)} · {row.session_state==='working'?({en:'Working',hi:'काम जारी',bn:'কাজ চলছে',ta:'பணி நடைபெறுகிறது'} as const)[w.locale]:row.verification==='supervisor_verified'?c.verified:c.pending}</p><div className="record-actions"><button className="secondary" onClick={()=>navigate('workforce')}>{c.details}</button>{role==='worker'&&row.session_state==='working'&&<button className="secondary" onClick={()=>void w.stage('clock_out_attendance',{attendanceId:row.id,expectedVersion:row.version})}>{({en:"Finish today's work",hi:'आज का काम समाप्त करें',bn:'আজকের কাজ শেষ করুন',ta:'இன்றைய வேலையை முடிக்கவும்'} as const)[w.locale]}</button>}</div></article>;
  if(row.period&&Array.isArray(row.task_ids)){const ac=approvalCopy[w.locale];return <article className="record-card" key={key}><h3>{ac.wages} · {row.period}</h3><p>{ac[row.state as keyof typeof ac]||ac.needs_review}</p><p>{ac.noPayment}</p><button className="secondary" onClick={()=>navigate('workforce')}>{c.details}</button></article>;}
  if(row.starts_at&&row.ends_at)return <article className="record-card" key={key}><h3>{row.display_name||row.label||row.site_name||c.details}</h3><p>{new Date(row.starts_at).toLocaleString(w.locale)} — {new Date(row.ends_at).toLocaleString(w.locale)}</p><p>{row.reason||row.response||''}</p><button className="secondary" onClick={()=>navigate('workforce')}>{c.details}</button></article>;
  if(row.summary&&'acknowledgement'in row)return <article className="record-card" key={key}><h3>{row.summary.patient||c.reports}</h3><p>{row.summary.reportedFacts||row.summary.facts}</p><button className="secondary" onClick={()=>navigate('handovers',row.id)}>{c.details}</button></article>;
  if(row.original_text||row.question)return <article className="record-card" key={key}><p>{row.original_text||row.question}</p><p>{row.translated_text||row.reply||''}</p></article>;
  if((row.display_name||row.name)&&(row.trade||Array.isArray(row.reasons)))return <article className="record-card" key={key}><h3>{row.display_name||row.name}</h3><p>{row.trade} · {row.site_name||row.siteName||''}</p>{typeof row.availabilityText==='string'&&<p>{row.availabilityText}</p>}<button className="secondary" onClick={()=>void voice.send((row.display_name||row.name)+' '+(row.trade||''))}>{c.details}</button></article>;
  return null;
 })}</div>;
}
