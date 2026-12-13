import {querySequence} from './query-sequence.ts';
import {agreementReviewText,automaticAttendanceTime,attendanceDecisionText,attendanceReviewSections} from './attendance-review-copy.ts';
import {wageLabels} from '../web/src/services/business-labels.ts';
import {labels,attendanceState} from '../web/src/services/attendance-copy.ts';
import {randomUUID} from 'node:crypto';
import {transaction,type Db,type Principal} from './db.ts';
import {AppError,requireCondition} from './errors.ts';
import {audit,notify,wageCalculation} from './domain.ts';
import {attendanceAmount,recordedDuration} from './attendance-calculation.ts';
import {formatDuration} from '../web/src/services/duration.ts';
import {formatPaise} from '../web/src/services/money.ts';
export const attendanceActions=['set_worker_wage_agreement','clock_in_attendance','pause_attendance','resume_attendance','clock_out_attendance','verify_attendance'];
export const attendanceDay=(p:Principal)=>new Intl.DateTimeFormat('en-CA',{timeZone:p.timezone||'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const activeStates=['working','on_break'];
// json_agg combines round trips; restore pg's top-level timestamp wire types.
// Nested JSON evidence remains untouched and calendar DATE fields stay strings.
const hydratedRows=(rows:any[]):any[]=>rows.map(row=>Object.fromEntries(Object.entries(row).map(([key,value])=>[key,/_at$/.test(key)&&typeof value==='string'&&Number.isFinite(Date.parse(value))?new Date(value):value])));
async function lock(db:Db,id:string){await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['attendance:'+id]);}
async function agreement(db:Db,worker:string,date:string,at:Date|string){return (await db.query("SELECT * FROM vb.worker_wage_agreements WHERE worker_user_id=$1 AND site_id=current_setting('app.site_id')::uuid AND effective_date<=$2 AND created_at<=$3 ORDER BY effective_date DESC,version DESC LIMIT 1",[worker,date,at])).rows[0]||null;}
async function events(db:Db,id:string){return (await db.query(`SELECT * FROM vb.attendance_events WHERE attendance_id=$1 ORDER BY occurred_at,CASE WHEN jsonb_typeof(snapshot->'version')='number' THEN (snapshot->>'version')::numeric END NULLS LAST,id`,[id])).rows;}
export async function attendanceStatement(db:Db,row:any){
 const snapshot=(await db.query(`SELECT now() AS time,
 COALESCE((SELECT json_agg(e ORDER BY e.occurred_at,CASE WHEN jsonb_typeof(e.snapshot->'version')='number' THEN (e.snapshot->>'version')::numeric END NULLS LAST,e.id) FROM vb.attendance_events e WHERE attendance_id=$1),'[]') events,
 (SELECT row_to_json(x) FROM (SELECT a.*,a.earned_paise::text AS earned_paise,CASE WHEN a.state='approved' AND w.attendance_id IS NOT DISTINCT FROM a.attendance_id THEN COALESCE(w.paid_recorded_paise,a.paid_recorded_paise) ELSE a.paid_recorded_paise END::text AS paid_recorded_paise FROM vb.wage_allocations a LEFT JOIN vb.wages w ON w.id=a.wage_id WHERE a.attendance_id=$1 LIMIT 1) x) allocation,
 COALESCE((SELECT json_agg(x ORDER BY x.created_at) FROM vb.attendance_adjustments x WHERE attendance_id=$1),'[]') adjustments`,[row.id])).rows[0];
 const a=row.agreement_snapshot,live=activeStates.includes(row.session_state),breaks=snapshot.events.filter((e:any)=>['pause','resume'].includes(e.kind));
 const duration=row.clock_in_at?recordedDuration(row.clock_in_at,row.clock_out_at||snapshot.time,breaks,a?.paid_breaks===true):{elapsedMinutes:row.reported_minutes,breakMinutes:row.break_minutes,workingMinutes:row.reported_minutes};
 const proposed=live?(duration.elapsedMinutes>1440?null:attendanceAmount(a,duration.workingMinutes)?.earnedPaise):row.original_calculated_paise;
 return {...row,kind:'attendance_statement',recorded_minutes:live?duration.workingMinutes:row.reported_minutes,break_intervals:hydratedRows(breaks),proposed_paise:proposed??null,allocation:snapshot.allocation?hydratedRows([snapshot.allocation])[0]:null,adjustments:hydratedRows(snapshot.adjustments)};
}
function statementLines(row:any,p:Principal){
 const l=p.locale,d=(n:number)=>formatDuration(n,l),money=(n:any)=>n==null?labels[l].pending:formatPaise(n,l),a=row.agreement_snapshot,adjusted=row.verified_minutes??row.recorded_minutes;
 return [`${row.display_name||''} · ${String(row.work_date).slice(0,10)}.`,`${labels[l].recorded}: ${d(row.recorded_minutes)}.`,`${labels[l].breaks}: ${d(row.break_minutes||0)}.`,`${labels[l].rate}: ${a?money(a.rate_paise)+' · '+wageLabels[l][a.basis as 'hourly'|'daily'|'task']:labels[l].pending}.`,`${labels[l].original}: ${money(row.proposed_paise)}.`,`${labels[l].payable}: ${d(adjusted)}.`,`${labels[l].approved}: ${row.allocation?.state==='approved'?money(row.allocation.earned_paise):labels[l].pending}.`,...(row.review_reason?[`${labels[l].reason}: ${row.review_reason}.`]:[]),...(row.adjustments||[]).map((r:any)=>`${labels[l].adjustment}: ${d(r.original_minutes-r.revised_minutes)}; ${money(r.adjustment_paise)}.`),`${labels[l].paid}: ${money(row.allocation?.paid_recorded_paise)}.`,`${labels[l].balance}: ${row.allocation?.state==='approved'?money(BigInt(row.allocation.earned_paise)-BigInt(row.allocation.paid_recorded_paise||0)):labels[l].pending}.`,`${labels[l].status}: ${attendanceState(row.session_state,l)}.`,labels[l].unpaid];
}
export function statementText(row:any,p:Principal){return statementLines(row,p).join(' ');}
const recent=(p:Principal)=>requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again to review wage details.');
export const privateRecord=(p:Principal,r:any)=>Date.now()/1000-p.authTime<600?r:{...r,wageRecentAuthRequired:true,agreement_snapshot:null,agreement_id:null,original_calculated_paise:null,proposed_paise:null,allocation:null,adjustments:[]};
export async function attendanceSummary(p:Principal,type:string,v:any,existingDb?:Db){const run=async(db:Db)=>{
 if(type==='set_worker_wage_agreement'){recent(p);
  const worker=(await db.query('SELECT display_name FROM vb.worker_profiles WHERE organization_id=$1 AND site_id=$2 AND user_id=$3 AND vb.worker_active(organization_id,site_id,user_id)',[p.organizationId,p.siteId,v.workerUserId])).rows[0];requireCondition(worker,404,'WORKER_UNAVAILABLE','Choose an authorized worker.');
  const latest=(await db.query('SELECT max(version) AS version FROM vb.worker_wage_agreements WHERE organization_id=$1 AND site_id=$2 AND worker_user_id=$3',[p.organizationId,p.siteId,v.workerUserId])).rows[0];
  requireCondition(Number(latest.version||0)===v.expectedVersion,409,'AGREEMENT_CHANGED','Review the current wage agreement.');requireCondition(v.effectiveDate>=attendanceDay(p),422,'RETROACTIVE_RATE_FORBIDDEN','Use a separately authorized correction for earlier work.');
  return agreementReviewText(p,worker.display_name,v);
 }
 if(type==='clock_in_attendance')return labels[p.locale].start+'. '+attendanceDay(p)+'. '+automaticAttendanceTime(p.locale);
 const row=(await db.query('SELECT a.*,w.display_name FROM vb.attendance a JOIN vb.worker_profiles w ON w.user_id=a.worker_user_id AND w.organization_id=a.organization_id AND w.site_id=a.site_id WHERE a.id=$1',[v.attendanceId])).rows[0];requireCondition(row,404,'ATTENDANCE_NOT_FOUND','Choose the attendance session.');
 requireCondition(v.expectedVersion===row.version,409,'VERSION_CONFLICT','Review the latest attendance version.');
 if(type==='verify_attendance'){recent(p);
  requireCondition(['submitted_for_verification','needs_correction'].includes(row.session_state),409,'ATTENDANCE_NOT_REVIEWABLE','Only submitted attendance can be reviewed.');
  const revised=v.decision==='adjust'?v.verifiedMinutes:row.reported_minutes;
  if(v.decision!=='approve')requireCondition(v.reason?.trim().length>=5,422,'REASON_REQUIRED','State the actual reason for the correction or rejection.');
  if(v.decision==='adjust'){requireCondition(!/punish|penalty|fine|damage|सजा|জরিমানা|அபராத/iu.test(v.reason||'')&&/break|away|absen|late|non.working|not work|unrecorded|left early|off site|विराम|अनुपस्थित|देर|বিরতি|অনুপস্থিত|দেরি|இடைவேளை|தாமத/iu.test(v.reason||''),422,'UNSUPPORTED_ADJUSTMENT','Only a factual non-working-time correction (e.g. unrecorded break or away from site) is supported. Other deductions remain pending review.');}if(v.decision==='adjust')requireCondition(v.adjustmentCategory==='unrecorded_non_working_time'&&Number.isInteger(revised)&&revised>=0&&revised<row.reported_minutes,422,'UNSUPPORTED_ADJUSTMENT','Adjustment time must be positive and less than recorded working time.');
  const snap=row.agreement_snapshot||await agreement(db,row.worker_user_id,String(row.work_date).slice(0,10),row.created_at);
  const statement=await attendanceStatement(db,{...row,agreement_snapshot:snap}),next=attendanceAmount(snap,revised);
  if(v.decision==='adjust'){const origPaise=row.original_calculated_paise??attendanceAmount(snap,row.reported_minutes)?.earnedPaise??null;const cut=formatDuration(row.reported_minutes-revised,p.locale),before=origPaise==null?labels[p.locale].pending:formatPaise(origPaise,p.locale),after=next?formatPaise(next.earnedPaise,p.locale):labels[p.locale].pending;return `${row.display_name}: ${labels[p.locale].recorded}: ${formatDuration(row.reported_minutes,p.locale)}. ${labels[p.locale].reason}: ${v.reason}. ${labels[p.locale].adjustment}: ${cut}; ${origPaise!=null&&next?formatPaise(BigInt(origPaise)-BigInt(next.earnedPaise),p.locale):labels[p.locale].pending}. ${labels[p.locale].payable}: ${formatDuration(revised,p.locale)}. ${labels[p.locale].original}: ${before}; ${labels[p.locale].approved}: ${after}. ${labels[p.locale].unpaid}`;}
  const headings=attendanceReviewSections(p.locale);
  const proposed=v.decision==='reject'?`${attendanceDecisionText(p.locale,v.decision)}. ${headings.rejected}`:`${attendanceDecisionText(p.locale,v.decision)}: ${formatDuration(revised,p.locale)}; ${next?formatPaise(next.earnedPaise,p.locale):labels[p.locale].pending}.`;
  return [headings.recorded,...statementLines(statement,p),'',headings.proposed,proposed,...(v.reason?[`${labels[p.locale].reason}: ${v.reason}`]:[])].join('\n');
 }
 requireCondition(row.worker_user_id===p.id&&activeStates.includes(row.session_state),409,'NO_ACTIVE_ATTENDANCE','No active attendance session.');
 requireCondition(type!=='pause_attendance'||row.session_state==='working',409,'ALREADY_ON_BREAK','Already on break.');requireCondition(type!=='resume_attendance'||row.session_state==='on_break',409,'NOT_ON_BREAK','No break is active.');
 return (type==='pause_attendance'?labels[p.locale].pause:type==='resume_attendance'?labels[p.locale].resume:labels[p.locale].finish)+'. '+statementText(privateRecord(p,await attendanceStatement(db,row)),p);
 };return existingDb?run(existingDb):transaction(p,run);}
async function signal(db:Db,p:Principal,row:any,event:string){
 await db.query('INSERT INTO vb.attendance_events(organization_id,site_id,worker_user_id,attendance_id,actor_id,kind,snapshot) VALUES($1,$2,$3,$4,$5,$6,$7)',[p.organizationId,p.siteId,row.worker_user_id,row.id,p.id,event,JSON.stringify(row)]);
 const people=p.role==='worker'?(await db.query("SELECT user_id FROM vb.site_memberships WHERE organization_id=$1 AND site_id=$2 AND role='contractor' AND status='active'",[p.organizationId,p.siteId])).rows:[{user_id:row.worker_user_id}];
 for(const person of people)await notify(db,p,person.user_id,'attendance.'+event,row.id,`attendance:${row.id}:${row.version}:${person.user_id}`);
}
export async function executeAttendance(db:Db,p:Principal,type:string,v:any,requestId:string){
 let row:any,wageAllocation:any=null;
 if(type==='open_attendance_dispute'){recent(p);
  requireCondition(p.role==='worker',403,'WORKER_REQUIRED','Only the attendance owner can dispute it.');
  const att=(await db.query('SELECT * FROM vb.attendance WHERE id=$1 AND worker_user_id=$2',[v.attendanceId,p.id])).rows[0];requireCondition(att,404,'ATTENDANCE_NOT_FOUND','Choose your attendance statement.');
  row=(await db.query('INSERT INTO vb.wage_disputes(id,organization_id,site_id,worker_user_id,attendance_id,statement) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[randomUUID(),p.organizationId,p.siteId,p.id,att.id,v.statement])).rows[0];
  await audit(db,p,'wage_dispute.opened',row.id,requestId);return {record:row,recordType:'wage_dispute',actionStatus:'committed',paymentRecorded:false};
 }
 if(type==='set_worker_wage_agreement'){
  requireCondition(p.role==='contractor',403,'CONTRACTOR_REQUIRED','Only a contractor configures wage agreements.');await lock(db,v.workerUserId);requireCondition((await db.query('SELECT vb.worker_active($1,$2,$3) active',[p.organizationId,p.siteId,v.workerUserId])).rows[0]?.active,409,'WORKER_UNAVAILABLE','Worker membership changed; review the current worker.');
  const latest=(await db.query('SELECT max(version) AS version FROM vb.worker_wage_agreements WHERE organization_id=$1 AND site_id=$2 AND worker_user_id=$3',[p.organizationId,p.siteId,v.workerUserId])).rows[0];
  requireCondition(Number(latest.version||0)===v.expectedVersion,409,'AGREEMENT_CHANGED','Review the current agreement.');requireCondition(v.effectiveDate>=attendanceDay(p),422,'RETROACTIVE_RATE_FORBIDDEN','Earlier work requires a separate correction.');
  row=(await db.query('INSERT INTO vb.worker_wage_agreements(organization_id,site_id,worker_user_id,version,basis,rate_paise,currency,standard_day_minutes,overtime_multiplier_bps,paid_breaks,effective_date,agreed_task_id,actor_id,original_text) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *',[p.organizationId,p.siteId,v.workerUserId,v.expectedVersion+1,v.basis,v.ratePaise,'INR',v.standardDayMinutes,v.overtimeMultiplierBps,v.paidBreaks,v.effectiveDate,v.agreedTaskId||null,p.id,v.originalText])).rows[0];
  await audit(db,p,'wage_agreement.created',row.id,requestId);return {record:row,recordType:'wage_agreement',actionStatus:'committed',paymentRecorded:false};
 }
 await lock(db,p.role==='worker'?p.id:(await db.query('SELECT worker_user_id FROM vb.attendance WHERE id=$1',[v.attendanceId])).rows[0]?.worker_user_id||p.id);
 if(type==='clock_in_attendance'){
  requireCondition(p.role==='worker',403,'WORKER_REQUIRED','Only workers start their own attendance.');
  const existing=(await db.query("SELECT id FROM vb.attendance WHERE worker_user_id=$1 AND session_state IN ('working','on_break')",[p.id])).rows[0];requireCondition(!existing,409,'ATTENDANCE_ALREADY_ACTIVE','An attendance session is already active.');
  const now=(await db.query('SELECT now() AS time')).rows[0].time,date=attendanceDay(p),a=await agreement(db,p.id,date,now);
  const duplicate=(await db.query('SELECT id FROM vb.attendance WHERE worker_user_id=$1 AND site_id=$2 AND work_date=$3',[p.id,p.siteId,date])).rows[0];requireCondition(!duplicate,409,'ATTENDANCE_ALREADY_RECORDED','Today is already recorded. Use the correction workflow.');
  try{
   row=(await db.query("INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,session_state,clock_in_at,agreement_id,agreement_snapshot) VALUES($1,$2,$3,$4,$5,'present',0,'working',now(),$6,$7) RETURNING *",[randomUUID(),p.organizationId,p.siteId,p.id,date,a?.id||null,a?JSON.stringify(a):null])).rows[0];
  }catch(error){
   // The global index sees an active session even when the selected site's RLS
   // cannot expose its row. Preserve that safeguard and disclose no other site's
   // details; the surrounding transaction rolls back the losing confirmation.
   const conflict=error as {code?:string;constraint?:string};
   if(conflict.code==='23505'&&conflict.constraint==='attendance_one_active_session_idx')throw new AppError(409,'ATTENDANCE_ALREADY_ACTIVE','An attendance session is already active. Finish or review that session before starting another.');
   throw error;
  }
  await signal(db,p,row,'start');
 }else{
  row=(await db.query('SELECT * FROM vb.attendance WHERE id=$1 FOR UPDATE',[v.attendanceId])).rows[0];requireCondition(row&&row.site_id===p.siteId,404,'ATTENDANCE_NOT_FOUND','Session unavailable in this site.');requireCondition(row.version===v.expectedVersion,409,'VERSION_CONFLICT','Review the current attendance version.');
  if(type==='verify_attendance'){
   requireCondition(p.role==='contractor'&&row.worker_user_id!==p.id,403,'CONTRACTOR_REQUIRED','Workers cannot review their own attendance.');requireCondition(['submitted_for_verification','needs_correction'].includes(row.session_state),409,'ATTENDANCE_NOT_REVIEWABLE','Only submitted attendance is reviewable.');
   if(v.decision!=='approve')requireCondition(v.reason?.trim().length>=5,422,'REASON_REQUIRED','State the actual reason.');
   const original=row.reported_minutes,revised=v.decision==='adjust'?v.verifiedMinutes:original;
   if(v.decision==='adjust')requireCondition(v.adjustmentCategory==='unrecorded_non_working_time'&&Number.isInteger(revised)&&revised>=0&&revised<original,422,'UNSUPPORTED_ADJUSTMENT','Invalid or unsupported time correction.');
   const snap=row.agreement_snapshot||await agreement(db,row.worker_user_id,String(row.work_date).slice(0,10),row.created_at);
   // Older manual claims have no clock evidence or captured agreement. Resolve
   // only an agreement that already existed when the claim was made, then pin
   // that same previewed basis before the wage INSERT policy validates it.
   if(!row.agreement_snapshot&&snap&&!row.clock_in_at&&!row.clock_out_at){
    await db.query('UPDATE vb.attendance SET agreement_id=$1,agreement_snapshot=$2,original_calculated_paise=$3 WHERE id=$4 AND agreement_snapshot IS NULL',[snap.id,JSON.stringify(snap),attendanceAmount(snap,row.reported_minutes)?.earnedPaise??null,row.id]);
    await audit(db,p,'attendance.manual_agreement_resolved',row.id,requestId,{agreementId:snap.id,agreementVersion:snap.version});
   }
   const origPaise=row.original_calculated_paise??attendanceAmount(snap,original)?.earnedPaise??null;
   const calc=revised>0?attendanceAmount(snap,revised):null,approved=['approve','adjust'].includes(v.decision),state=approved?'verified':v.decision==='reject'?'rejected':'needs_correction';
   if(row.clock_in_at&&row.clock_out_at&&+new Date(row.clock_out_at)-+new Date(row.clock_in_at)>86400000&&v.decision==='approve')requireCondition(false,422,'LONG_SESSION_REVIEW_REQUIRED','A session over 24 hours requires an explicit time correction.');
   if(approved&&v.decision==='adjust')await db.query('INSERT INTO vb.attendance_adjustments(organization_id,site_id,worker_user_id,attendance_id,reviewer_id,original_minutes,revised_minutes,original_paise,final_paise,adjustment_paise,category,reason,original_text,agreement_snapshot,review_status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)',[p.organizationId,p.siteId,row.worker_user_id,row.id,p.id,original,revised,origPaise,calc?.earnedPaise??null,calc&&origPaise!=null?Number(origPaise)-calc.earnedPaise:null,v.adjustmentCategory,v.reason,v.originalText||v.reason,JSON.stringify(snap),state]);
   let wage:any=null;
   if(approved&&calc){const date=String(row.work_date).slice(0,10);const overlapping=(await db.query("SELECT id FROM vb.wages WHERE worker_user_id=$1 AND site_id=$2 AND attendance_id IS NULL AND basis<>'task' AND (period=$3 OR period=$4) LIMIT 1",[row.worker_user_id,p.siteId,date,date.slice(0,7)])).rows[0];requireCondition(!overlapping,409,'WAGE_RECONCILIATION_REQUIRED','An existing period wage statement overlaps this work. Reconcile it through the authorized correction workflow before adding attendance wages.');const a=snap;wage=(await db.query('INSERT INTO vb.wages(organization_id,site_id,worker_user_id,period,rate_paise,regular_minutes,overtime_minutes,overtime_multiplier_bps,paid_recorded_paise,policy_label,basis,standard_day_minutes,attendance_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,0,$9,$10,$11,$12) RETURNING *',[p.organizationId,p.siteId,row.worker_user_id,String(row.work_date).slice(0,10),a.rate_paise,calc.regularMinutes,calc.overtimeMinutes,a.overtime_multiplier_bps,'Attendance agreement '+a.id+' version '+a.version,a.basis,a.standard_day_minutes,row.id])).rows[0];}
   wageAllocation=(await db.query("UPDATE vb.wage_allocations SET state=$1,earned_paise=$2,adjusted_minutes=$3,adjustment_reason=$4,wage_id=$5,wage_version=$6,reviewer_id=$7,reviewed_at=now(),version=version+1 WHERE attendance_id=$8 RETURNING *",[approved&&calc?'approved':state==='rejected'?'rejected':'needs_review',approved?calc?.earnedPaise??null:origPaise,approved?revised:null,v.reason||null,wage?.id||null,wage?.version||null,p.id,row.id])).rows[0]||null;
   row=(await db.query('UPDATE vb.attendance SET session_state=$1,verification=$2,verified_minutes=$3,review_reason=$4,verifier_id=$5,reviewed_at=now(),version=version+1 WHERE id=$6 RETURNING *',[state,approved?'supervisor_verified':'self_reported',approved?revised:null,v.reason||null,p.id,row.id])).rows[0];
   const wp=(await db.query('SELECT display_name FROM vb.worker_profiles WHERE organization_id=$1 AND site_id=$2 AND user_id=$3',[p.organizationId,p.siteId,row.worker_user_id])).rows[0];
   if(wp)row.display_name=wp.display_name;
   await signal(db,p,row,'review');
  }else{
   requireCondition(p.role==='worker'&&row.worker_user_id===p.id&&activeStates.includes(row.session_state),409,'NO_ACTIVE_ATTENDANCE','No active attendance session.');
   requireCondition(type!=='pause_attendance'||row.session_state==='working',409,'ALREADY_ON_BREAK','Already on break.');requireCondition(type!=='resume_attendance'||row.session_state==='on_break',409,'NOT_ON_BREAK','No break is active.');
   if(type==='clock_out_attendance'){
    const now=(await db.query('SELECT now() AS time')).rows[0].time,ds=recordedDuration(row.clock_in_at,now,(await events(db,row.id)).filter(e=>['pause','resume'].includes(e.kind)),row.agreement_snapshot?.paid_breaks===true);
    requireCondition(ds.workingMinutes<=525600,422,'LONG_SESSION_CORRECTION_REQUIRED','Session exceeds 24 hours. Ask your supervisor for an attendance correction; recorded events remain intact.');
    const calc=ds.elapsedMinutes>1440||ds.workingMinutes===0?null:attendanceAmount(row.agreement_snapshot,ds.workingMinutes);
    const reason=ds.workingMinutes===0?'Sub-minute session (under 1 minute); requires supervisor review.':calc?null:'Saved wage agreement required; task basis uses verified task completion.';
    row=(await db.query("UPDATE vb.attendance SET session_state='submitted_for_verification',clock_out_at=now(),reported_minutes=$1,break_minutes=$2,original_calculated_paise=$3,version=version+1 WHERE id=$4 RETURNING *",[ds.workingMinutes,ds.breakMinutes,calc?.earnedPaise??null,row.id])).rows[0];
    await db.query("INSERT INTO vb.wage_allocations(organization_id,site_id,worker_user_id,period,state,evidence,earned_paise,original_earned_paise,paid_recorded_paise,attendance_id) VALUES($1,$2,$3,$4,$5,$6,$7,$7,0,$8)",[p.organizationId,p.siteId,p.id,String(row.work_date).slice(0,10),calc?'pending':'needs_review',JSON.stringify({attendanceId:row.id,agreement:row.agreement_snapshot,workDate:row.work_date,reason}),calc?.earnedPaise??null,row.id]);await signal(db,p,row,'finish');
   }else{row=(await db.query('UPDATE vb.attendance SET session_state=$1,version=version+1 WHERE id=$2 RETURNING *',[type==='pause_attendance'?'on_break':'working',row.id])).rows[0];await signal(db,p,row,type==='pause_attendance'?'pause':'resume');}
  }
 }
 await audit(db,p,'attendance.'+type,row.id,requestId);return {record:privateRecord(p,row),...(wageAllocation?{wageAllocation}:{}),recordType:'attendance',actionStatus:'committed',paymentRecorded:false,notificationStatus:'queued'};
}
export async function attendanceData(p:Principal,existingDb?:Db){
 const run=async(db:Db)=>{
  const recentAuth=Date.now()/1000-p.authTime<600;
  const snapshot=(await db.query(`SELECT
   COALESCE((SELECT json_agg(x) FROM (SELECT a.*,w.display_name,w.trade FROM vb.worker_wage_agreements a JOIN vb.worker_profiles w ON w.user_id=a.worker_user_id AND w.organization_id=a.organization_id AND w.site_id=a.site_id WHERE $1::boolean ORDER BY a.effective_date DESC,a.version DESC) x),'[]') agreements,
   COALESCE((SELECT json_agg(x) FROM (SELECT a.*,a.original_calculated_paise::text AS original_calculated_paise,w.display_name,s.name site_name FROM vb.attendance a JOIN vb.worker_profiles w ON w.user_id=a.worker_user_id AND w.organization_id=a.organization_id AND w.site_id=a.site_id JOIN vb.sites s ON s.id=a.site_id ORDER BY a.work_date DESC LIMIT 100) x),'[]') attendance,
   COALESCE((SELECT json_agg(x) FROM (SELECT user_id,display_name,trade FROM vb.worker_profiles ORDER BY display_name) x),'[]') workers,
   COALESCE((SELECT json_agg(x) FROM (SELECT w.* FROM vb.wages w WHERE $1::boolean AND id NOT IN (SELECT record_id FROM vb.operational_exclusions)) x),'[]') wages,
   COALESCE((SELECT json_agg(x) FROM (SELECT DISTINCT worker_user_id FROM vb.leave_requests WHERE state='approved' AND starts_at<=now() AND ends_at>=now()) x),'[]') leaves,now() time`,[recentAuth])).rows[0];
  const agreementsRes={rows:snapshot.agreements},rowsRes={rows:snapshot.attendance},workersRes={rows:snapshot.workers},wagesRes={rows:snapshot.wages},leavesRes={rows:snapshot.leaves},nowRes={rows:[{time:snapshot.time}]};
  const agreements:any[]=hydratedRows(agreementsRes.rows),rows:any[]=hydratedRows(rowsRes.rows),workers:any[]=workersRes.rows,wages:any[]=wagesRes.rows,onLeave=new Set(leavesRes.rows.map((l:any)=>l.worker_user_id)),now=nowRes.rows[0].time;
  const ids=rows.map((r:any)=>r.id);
  const related=ids.length?(await db.query(`SELECT
   COALESCE((SELECT json_agg(x) FROM (SELECT * FROM vb.attendance_events WHERE attendance_id=ANY($1::uuid[]) ORDER BY occurred_at,id) x),'[]') events,
   COALESCE((SELECT json_agg(x) FROM (SELECT a.*,CASE WHEN a.state='approved' AND w.id IS NOT NULL AND w.attendance_id IS NOT DISTINCT FROM a.attendance_id THEN COALESCE(w.paid_recorded_paise,a.paid_recorded_paise) ELSE COALESCE(a.paid_recorded_paise,0) END AS paid_recorded_paise FROM vb.wage_allocations a LEFT JOIN vb.wages w ON w.id=a.wage_id WHERE a.attendance_id=ANY($1::uuid[])) x),'[]') allocations,
   COALESCE((SELECT json_agg(x) FROM (SELECT * FROM vb.attendance_adjustments WHERE attendance_id=ANY($1::uuid[]) ORDER BY created_at) x),'[]') adjustments`,[ids])).rows[0]:{events:[],allocations:[],adjustments:[]};
  const eventsRes={rows:related.events},allocsRes={rows:related.allocations},adjRes={rows:related.adjustments};
  const allEvents:any[]=hydratedRows(eventsRes.rows),allocs:any[]=hydratedRows(allocsRes.rows),adjustments:any[]=hydratedRows(adjRes.rows);
  const isoDay=(v:any)=>v instanceof Date?new Intl.DateTimeFormat('en-CA',{timeZone:p.timezone||'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(v):String(v).slice(0,10);
  const todayDay=attendanceDay(p);
  const result={wageRecentAuthRequired:!recentAuth,agreements,statements:rows.map((row:any)=>{const es=allEvents.filter((e:any)=>e.attendance_id===row.id&&['pause','resume'].includes(e.kind)),live=activeStates.includes(row.session_state),duration=row.clock_in_at?recordedDuration(row.clock_in_at,row.clock_out_at||now,es,row.agreement_snapshot?.paid_breaks===true):null;return privateRecord(p,{...row,kind:'attendance_statement',recorded_minutes:live?duration?.workingMinutes||0:row.reported_minutes,break_intervals:es,proposed_paise:live?(duration&&duration.elapsedMinutes>1440?null:attendanceAmount(row.agreement_snapshot,duration?.workingMinutes||0)?.earnedPaise??null):row.original_calculated_paise,allocation:allocs.find((a:any)=>a.attendance_id===row.id)||null,adjustments:adjustments.filter((a:any)=>a.attendance_id===row.id)});})};
  return {...result,overview:result.wageRecentAuthRequired?[]:workers.map((w:any)=>{const today=result.statements.filter((s:any)=>s.worker_user_id===w.user_id&&isoDay(s.work_date)===todayDay),current=result.agreements.find((a:any)=>a.worker_user_id===w.user_id&&isoDay(a.effective_date)<=todayDay);const status_kind=today.some((s:any)=>s.session_state==='working')?'working':today.some((s:any)=>s.session_state==='on_break')?'on_break':today.some((s:any)=>s.session_state==='needs_correction'||s.allocation?.state==='needs_review')?'incomplete_evidence':today.some((s:any)=>s.session_state==='submitted_for_verification')?'awaiting_verification':today.some((s:any)=>s.session_state==='verified')?'completed':onLeave.has(w.user_id)?'on_leave':!current?'no_agreement':'not_clocked_in';const pendingCount=today.filter((s:any)=>s.session_state==='submitted_for_verification').length;return {...w,kind:'worker_wage_overview',has_attendance:today.length>0,status_kind,clock_in_at:today[today.length-1]?.clock_in_at||null,clock_out_at:today[0]?.clock_out_at||null,break_minutes:today.reduce((n:number,s:any)=>n+Number(s.break_minutes||0),0),payable_minutes:today.some((s:any)=>s.verified_minutes!=null)?today.reduce((n:number,s:any)=>n+Number(s.verified_minutes??s.recorded_minutes??0),0):null,agreement:current||null,recorded_minutes:today.reduce((n:number,s:any)=>n+s.recorded_minutes,0),proposed_paise:today.length&&today.every((s:any)=>s.proposed_paise!=null)?today.reduce((n:number,s:any)=>n+Number(s.proposed_paise),0):null,pending_verification:pendingCount,approved_paise:today.filter((s:any)=>s.allocation?.state==='approved').reduce((n:number,s:any)=>n+Number(s.allocation.earned_paise),0),outstanding_paise:result.wageRecentAuthRequired?null:wages.filter((a:any)=>a.worker_user_id===w.user_id).reduce((n:bigint,a:any)=>n+BigInt(wageCalculation(a).balance_paise),0n).toString()};})};
 };
 return existingDb?run(existingDb):transaction(p,run);
}
