import {approvalCopy} from '../workspace/approval-copy.ts';
import {procurementCopy} from '../procurement/copy.ts';
import {BusinessText} from '../workspace/BusinessText.tsx';
import {SupplierCards,type ResearchView} from '../procurement/ProcurementScreen.tsx';
import {formatPaise} from '../../services/money.ts';
import type {Workspace} from '../../hooks/useWorkspace.ts';
import type {Voice} from './useVoice.ts';
import type {Copy} from '../../i18n-v2.ts';

// Only known data shapes from authenticated services select components. Model
// text never supplies markup, URLs to execute, or a component name.
export function ConversationResults({voice,w,c,navigate}:{voice:Voice;w:Workspace;c:Copy;navigate:(screen:string,id?:string)=>void}){
 const value=voice.reply?.records;
 if(value&&typeof value==='object'&&!Array.isArray(value)&&'suppliers'in value)return <SupplierCards research={value as ResearchView} locale={w.locale} choose={(_supplier,index)=>void voice.send('Choose supplier '+(index+1))}/>;
 if(value&&typeof value==='object'&&!Array.isArray(value)&&'requirements'in value){const r=(value as any).requirements,pc=procurementCopy(w.locale);return <article className="record-card"><h3>{r.quantity} {r.unit} · {r.material}</h3><p>{pc.location}: {r.location}</p><p>{r.requiredDate||r.requiredAt} · {r.deliveryWindow||''}</p>{r.specification&&<p>{r.specification}</p>}</article>;}
 if(!Array.isArray(value))return null;
 return <div className="conversation-results">{value.map((row:any,index:number)=>{
  const key=row.id||row.user_id||index;
  if(row.kind==='site')return <button className="secondary" key={key} onClick={()=>void voice.send(row.name)}>{row.name}</button>;
  if(row.current_revision_id&&Array.isArray(row.assignments))return <article className="record-card conversation-task" key={key}><h3><BusinessText api={w.api} kind="task" id={row.id} revision={row.version} field="title" source={row.localized_fields?.title||row.title} locale={w.locale} siteId={row.site_id}/></h3><p>{row.localized_fields?.site||row.site_name||row.location}</p><p>{new Intl.DateTimeFormat(w.locale,{dateStyle:'medium',timeStyle:'short',timeZone:row.timezone||w.identity?.principal.timezone||'Asia/Kolkata'}).format(new Date(row.scheduled_end))}</p><button className="secondary" onClick={()=>navigate('tasks',row.id)}>{c.details}</button></article>;
  if(typeof row.earned_paise==='number'&&typeof row.balance_paise==='number')return <article className="record-card" key={key}><h3>{c.wagesTitle} · {row.period}</h3><p>{c.earned}: {formatPaise(row.earned_paise,w.locale)}</p><p>{c.paid}: {formatPaise(row.paid_recorded_paise,w.locale)}</p><p>{c.balance}: {formatPaise(row.balance_paise,w.locale)}</p></article>;
  if((row.display_name||row.name)&&(row.trade||Array.isArray(row.reasons)))return <article className="record-card" key={key}><h3>{row.display_name||row.name}</h3><p>{row.trade} · {row.site_name||row.siteName||''}</p><button className="secondary" onClick={()=>void voice.send((row.display_name||row.name)+' '+(row.trade||''))}>{c.details}</button></article>;
  if(row.work_date)return <article className="record-card" key={key}><h3>{({en:'Attendance and leave',hi:'उपस्थिति और छुट्टी',bn:'হাজিরা ও ছুটি',ta:'வருகை மற்றும் விடுப்பு'} as const)[w.locale]} · {String(row.work_date).slice(0,10)}</h3><p>{row.reported_minutes} min · {row.verification==='supervisor_verified'?c.verified:c.pending}</p></article>;
  if(row.period&&Array.isArray(row.task_ids)){const ac=approvalCopy[w.locale];return <article className="record-card" key={key}><h3>{ac.wages} · {row.period}</h3><p>{ac[row.state as keyof typeof ac]||ac.needs_review}</p><p>{ac.noPayment}</p></article>;}
  if(row.starts_at&&row.ends_at)return <article className="record-card" key={key}><h3>{row.display_name||row.label||row.site_name||c.details}</h3><p>{new Date(row.starts_at).toLocaleString(w.locale)} — {new Date(row.ends_at).toLocaleString(w.locale)}</p><p>{row.reason||row.response||''}</p></article>;
  if(row.summary&&'acknowledgement'in row)return <article className="record-card" key={key}><h3>{row.summary.patient||c.reports}</h3><p>{row.summary.reportedFacts||row.summary.facts}</p><button className="secondary" onClick={()=>navigate('handovers',row.id)}>{c.details}</button></article>;
  if(row.original_text||row.question)return <article className="record-card" key={key}><p>{row.original_text||row.question}</p><p>{row.translated_text||row.reply||''}</p></article>;
  return null;
 })}</div>;
}
