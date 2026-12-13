import {approvalCopy} from './approval-copy.ts';
import {formatDuration} from '../../services/duration.ts';
import {periodBounds} from '../../services/wage-period.ts';
import {wageLabels,tradeLabel} from '../../services/business-labels.ts';
import type {Voice} from '../voice/useVoice.ts';
import {AllocationPanel} from './AllocationPanel.tsx';
import {useState} from 'react';
import type {Workspace} from '../../hooks/useWorkspace.ts';
import type {Copy} from '../../i18n-v2.ts';
import type {Wage} from '../../types/index.ts';
import {formatPaise} from '../../services/money.ts';
export {periodBounds} from '../../services/wage-period.ts';
export function wagePeriod(period:string,locale:string){
 const match=/^(\d{4}-\d{2}-\d{2})(?: · fictional (\d+)-hour day)?$/.exec(period);
 if(!match)return period;
 return new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(match[1]+'T00:00:00Z'))+(match[2]?' · '+match[2]+' h':'');
}
export function wageTotals(rows:Wage[]){return rows.reduce((total,r)=>({earned:total.earned+BigInt(r.earned_paise),paid:total.paid+BigInt(r.paid_recorded_paise),balance:total.balance+BigInt(r.balance_paise),overtime:total.overtime+r.overtime_minutes}),{earned:0n,paid:0n,balance:0n,overtime:0});}
export default function WagesScreen({w,c,voice}:{w:Workspace;c:Copy;voice:Voice}){
 const [worker,setWorker]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState('');
 if(w.identity!.principal.role==='hospital')return <p role="alert">{c.roleDenied}</p>;
 const money=(paise:number|bigint)=>formatPaise(paise,w.locale);
 const identity=(id:string,wage?:Wage)=>{
  const profile=w.data.workers.find(worker=>worker.user_id===id),record=wage||w.wages.find(row=>row.worker_user_id===id);
  const name=record?.display_name||profile?.display_name||(id===w.identity!.principal.id?w.identity!.principal.displayName:c.worker);
  const trade=record?.trade||profile?.trade,code=record?.worker_code||profile?.worker_code;
  return {name,detail:[trade?tradeLabel(trade,w.locale):'',code].filter(Boolean).join(' · ')};
 };
 const rows=w.wages.filter(row=>{const bounds=periodBounds(row.period);return (!worker||row.worker_user_id===worker)&&(!from||!!bounds&&bounds.to>=from)&&(!to||!!bounds&&bounds.from<=to);}),totals=wageTotals(rows);
 return <section aria-busy={w.wageState==='loading'||w.wageState==='refreshing'}><AllocationPanel voice={voice} w={w} worker={worker} from={from} to={to}/><h2>{({en:'Recorded wage totals',hi:'दर्ज मजदूरी का कुल',bn:'নথিভুক্ত মজুরির মোট',ta:'பதிவு செய்யப்பட்ட ஊதிய மொத்தம்'} as const)[w.locale]}</h2><p className="notice">{c.recordedWages}</p>{(from||to)&&w.wages.some(row=>!periodBounds(row.period))&&<p className="notice">{c.periodDateMissing}</p>}<div className="page-toolbar">{w.identity!.principal.role==='contractor'&&<label>{c.worker}<select aria-label={c.worker} value={worker} onChange={e=>setWorker(e.target.value)}><option value="">{c.allWorkers}</option>{[...new Set(w.wages.map(r=>r.worker_user_id))].map(id=><option key={id} value={id}>{[identity(id).name,identity(id).detail].filter(Boolean).join(' · ')}</option>)}</select></label>}<label>{c.periodFrom}<input type="date" value={from} max={to||undefined} onChange={e=>setFrom(e.target.value)}/></label><label>{c.periodTo}<input type="date" value={to} min={from||undefined} onChange={e=>setTo(e.target.value)}/></label><button className="secondary" onClick={()=>void w.loadWages()}>{c.refresh}</button></div>
 {w.wageState==='error'?<div role="alert"><p>{w.wageError==='RECENT_AUTH_REQUIRED'?c.recentAuth:c.wageFailed}</p><button className="primary" onClick={()=>w.wageError==='RECENT_AUTH_REQUIRED'?w.logout():void w.loadWages()}>{w.wageError==='RECENT_AUTH_REQUIRED'?c.signIn:c.retry}</button></div>:(w.wageState==='loading'||w.wageState==='refreshing'&&!w.wages.length)?<p role="status">{c.loading}</p>:<>{w.wageState==='refreshing'&&<p role="status">{c.refreshing}</p>}<dl className="wage-breakdown" data-wage-summary>{[[c.earned,money(totals.earned)],[c.paid,money(totals.paid)],[totals.balance<0n?approvalCopy[w.locale].overpayment:c.balance,money(totals.balance<0n?-totals.balance:totals.balance)],[c.overtime,formatDuration(totals.overtime,w.locale)]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><div className="record-grid">{rows.map(wage=>{const bal=BigInt(wage.balance_paise);return <article className="record-card" key={wage.id} data-wage-id={wage.id}><h2>{identity(wage.worker_user_id,wage).name}</h2>{identity(wage.worker_user_id,wage).detail&&<p>{identity(wage.worker_user_id,wage).detail}</p>}<p>{wage.site_name}</p><p>{wagePeriod(wage.period,w.locale)}</p><p>{wageLabels[w.locale].rate}: {money(wage.rate_paise)} · {wageLabels[w.locale][wage.basis||'hourly']}{wage.standard_day_minutes?' · '+formatDuration(wage.standard_day_minutes,w.locale)+' / '+wageLabels[w.locale].daily:''}</p><p>{c.earned}</p><div className="wage-total">{money(wage.earned_paise)}</div><dl className="wage-breakdown">{[[c.regular,formatDuration(wage.regular_minutes,w.locale)],[c.overtime,formatDuration(wage.overtime_minutes,w.locale)+' · '+wage.overtime_multiplier_bps/10000+'×'],[c.paid,money(wage.paid_recorded_paise)],[bal<0n?approvalCopy[w.locale].overpayment:c.balance,money(bal<0n?-bal:bal)]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></article>;})}</div>{!rows.length&&<p>{c.empty}</p>}</>}
 </section>;
}
