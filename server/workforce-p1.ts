import {periodBounds} from '../web/src/services/wage-period.ts';
import {demoListQuery,visibleDemoData} from './demo-state.ts';
import {randomUUID} from 'node:crypto';
import {transaction,type Db,type Principal} from './db.ts';
import {requireCondition} from './errors.ts';
import {audit,notify} from './domain.ts';

const todayInZone=(zone='Asia/Kolkata')=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

async function findApplicableWagePolicy(db:Db,workerId:string,workDate:string){
 const candidates=(await db.query('SELECT * FROM vb.wages WHERE id NOT IN (SELECT record_id FROM vb.operational_exclusions) AND worker_user_id=$1 ORDER BY period DESC',[workerId])).rows;
 const matching=candidates.filter(w=>{const b=periodBounds(w.period);return b&&b.from<=workDate&&b.to>=workDate&&w.basis!=='task';});
 if(matching.length===1)return matching[0];
 const hourlyOrDaily=candidates.filter(w=>w.basis==='hourly'||w.basis==='daily');
 return hourlyOrDaily.length===1?hourlyOrDaily[0]:null;
}

function calculateAttendanceWagePaise(wage:any,minutes:number):string|null{
 if(!wage||minutes<0)return null;
 if(wage.basis==='hourly'){
  const std=Number(wage.standard_day_minutes||480);
  const reg=Math.min(minutes,std),ot=Math.max(0,minutes-std);
  const regPaise=Math.round((reg/60)*Number(wage.rate_paise));
  const otPaise=Math.round((ot/60)*Number(wage.rate_paise)*(Number(wage.overtime_multiplier_bps||10000)/10000));
  return String(regPaise+otPaise);
 }
 if(wage.basis==='daily')return String(minutes>0?Number(wage.rate_paise):0);
 return null;
}

export async function workforceSummary(p:Principal,type:string,v:any){return transaction(p,async db=>{
 if(type==='clock_in_attendance'){
  const today=todayInZone(p.timezone);
  const active=(await db.query("SELECT site_id FROM vb.attendance WHERE organization_id=$1 AND worker_user_id=$2 AND session_state='working'",[p.organizationId,p.id])).rows[0];
  requireCondition(!active,409,'ATTENDANCE_ALREADY_ACTIVE','You already have an active working session. Finish it before starting another.');
  return `Start today's work at ${p.name} (${today}) for ${p.displayName}. Server-authoritative clock-in time will be recorded.`;
 }
 if(type==='clock_out_attendance'){
  const active=(await db.query("SELECT * FROM vb.attendance WHERE organization_id=$1 AND worker_user_id=$2 AND session_state='working'",[p.organizationId,p.id])).rows[0];
  requireCondition(active,404,'NO_ACTIVE_ATTENDANCE','No active working attendance session found. Submit a manual attendance correction if you forgot to clock in.');
  const mins=active.clock_in_at?Math.max(1,Math.round((Date.now()-Date.parse(active.clock_in_at))/60000)-(v.breakMinutes??active.break_minutes??0)):0;
  return `Finish today's work at ${p.name} for ${p.displayName} (recorded working time ~${mins} minutes). This submits attendance for supervisor verification.`;
 }
 let row:any;
 if(type==='open_wage_dispute'){requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again to review the wage period.');row=(await db.query('SELECT * FROM vb.wages WHERE id=$1 AND worker_user_id=$2',[v.wageId,p.id])).rows[0];requireCondition(row,404,'WAGE_NOT_FOUND','Choose your recorded wage period.');return `Wage question for ${p.displayName}, recorded period ${row.period}. ${v.statement}. Recorded wages will not change.`;}
 if(type==='reply_wage_dispute'){requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again to review the wage question.');row=(await db.query('SELECT d.*,w.period FROM vb.wage_disputes d JOIN vb.wages w ON w.id=d.wage_id WHERE d.id=$1',[v.disputeId])).rows[0];}
 else if(type==='verify_attendance')row=(await db.query('SELECT * FROM vb.attendance WHERE id=$1',[v.attendanceId])).rows[0];
 else row=(await db.query('SELECT * FROM vb.availability_periods WHERE id=$1',[v.availabilityId])).rows[0];
 requireCondition(row,404,'WORKFORCE_RECORD_UNAVAILABLE','Choose a record in your current workspace.');
 requireCondition(row.version===v.expectedVersion,409,'VERSION_CONFLICT','Review the current workforce record.');
 const worker=(await db.query('SELECT display_name FROM vb.worker_profiles WHERE user_id=$1 AND organization_id=$2 AND site_id=$3',[row.worker_user_id,p.organizationId,p.siteId])).rows[0];
 requireCondition(worker,404,'WORKER_UNAVAILABLE','The record owner is unavailable.');
 if(type==='reply_wage_dispute')return `Reply to ${worker.display_name}, recorded wage period ${row.period}. Question: ${row.statement}. Response: ${v.response}. Recorded wages will not change.`;
 if(type==='verify_attendance'){
  const decision=v.decision||'approve';
  const mins=v.verifiedMinutes??row.reported_minutes;
  return `Attendance ${decision} for ${worker.display_name}: ${String(row.work_date).slice(0,10)}, reported ${row.reported_minutes} min${decision==='adjust'?`, adjusted to ${mins} min`:''}${v.reason?`. Reason: ${v.reason}`:''}.`;
 }
 return `Cancel unavailability for ${worker.display_name}, from ${new Date(row.starts_at).toISOString()} until ${new Date(row.ends_at).toISOString()}. Reason: ${row.reason}.`;
});}

export async function workforceData(p:Principal){
 requireCondition(p.role!=='hospital',403,'WORKFORCE_FORBIDDEN','Facility accounts cannot access workforce records.');
 return transaction(p,async db=>{
  const availability=(await demoListQuery(db,p,'SELECT * FROM vb.availability_periods ORDER BY starts_at DESC LIMIT 100')).rows;
  const attendance=(await demoListQuery(db,p,"SELECT *,CASE WHEN verification='supervisor_verified' AND session_state='submitted_for_verification' THEN 'verified' ELSE session_state END AS session_state FROM vb.attendance ORDER BY work_date DESC, created_at DESC LIMIT 100")).rows;
  const activeSession=p.role==='worker'?(await db.query("SELECT a.*,s.name AS site_name FROM vb.attendance a JOIN vb.sites s ON s.id=a.site_id WHERE a.organization_id=$1 AND a.worker_user_id=$2 AND a.session_state='working' LIMIT 1",[p.organizationId,p.id])).rows[0]||null:null;
  const disputes=Date.now()/1000-p.authTime<600?(await demoListQuery(db,p,'SELECT * FROM vb.wage_disputes ORDER BY updated_at DESC LIMIT 100')).rows:[];
  return {availability,attendance,activeSession,disputes,disputeRecentAuthRequired:Date.now()/1000-p.authTime>=600};
 }).then(data=>visibleDemoData(p,data));
}

async function supervisors(db:Db,p:Principal,event:string,id:string,version:number){const people=(await db.query("SELECT user_id FROM vb.site_memberships WHERE organization_id=$1 AND site_id=$2 AND role='contractor' AND status='active'",[p.organizationId,p.siteId])).rows;for(const person of people)await notify(db,p,person.user_id,event,id,event+':'+id+':'+version+':'+person.user_id);}

export async function executeWorkforce(db:Db,p:Principal,type:string,v:any,requestId:string){
 requireCondition(p.siteId&&p.role!=='hospital',403,'SITE_REQUIRED','A workforce site membership is required.');let record:any;
 if(type==='set_unavailability'){
  const workerId=v.workerUserId||p.id;requireCondition(p.role==='contractor'||workerId===p.id,403,'WORKER_SCOPE_REQUIRED','You can report only your own unavailability.');await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+workerId]);const worker=(await db.query('SELECT user_id FROM vb.worker_profiles WHERE user_id=$1 AND organization_id=$2 AND site_id=$3 AND vb.worker_active(organization_id,site_id,user_id)',[workerId,p.organizationId,p.siteId])).rows[0];requireCondition(worker,404,'WORKER_UNAVAILABLE','Choose an active worker in this site.');requireCondition(Date.parse(v.endsAt)>Date.parse(v.startsAt)&&Date.parse(v.endsAt)-Date.parse(v.startsAt)<=90*86400000,400,'INVALID_AVAILABILITY_PERIOD','Choose an unavailability period of at most 90 days.');const assigned=(await db.query("SELECT a.id FROM vb.task_assignments a JOIN vb.tasks t ON t.id=a.task_id WHERE a.worker_user_id=$1 AND NOT t.cancelled AND a.state NOT IN ('cancelled','completed') AND t.scheduled_start<$3 AND t.scheduled_end>$2 LIMIT 1",[workerId,v.startsAt,v.endsAt])).rows[0];const planned=(await db.query('SELECT 1 FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled AND starts_at<$3 AND ends_at>$2 LIMIT 1',[workerId,v.startsAt,v.endsAt])).rowCount;requireCondition(!planned,409,'SHIFT_CONFLICT','Resolve the planned shift before marking this period unavailable.');requireCondition(!assigned,409,'ASSIGNMENT_CONFLICT','Resolve the overlapping assignment before marking this period unavailable.');record=(await db.query('INSERT INTO vb.availability_periods(id,organization_id,site_id,worker_user_id,starts_at,ends_at,reason) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',[randomUUID(),p.organizationId,p.siteId,workerId,v.startsAt,v.endsAt,v.reason])).rows[0];
 }else if(type==='cancel_unavailability'){const current=(await db.query('SELECT * FROM vb.availability_periods WHERE id=$1 FOR UPDATE',[v.availabilityId])).rows[0];requireCondition(current,404,'AVAILABILITY_NOT_FOUND','Unavailability record unavailable.');requireCondition(current.version===v.expectedVersion&&!current.cancelled,409,'VERSION_CONFLICT','Review the current unavailability record.');await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+current.worker_user_id]);record=(await db.query('UPDATE vb.availability_periods SET cancelled=true,version=version+1 WHERE id=$1 RETURNING *',[current.id])).rows[0];
 }else if(type==='clock_in_attendance'){
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+p.id]);
  const active=(await db.query("SELECT id FROM vb.attendance WHERE organization_id=$1 AND worker_user_id=$2 AND session_state='working' LIMIT 1",[p.organizationId,p.id])).rows[0];
  requireCondition(!active,409,'ATTENDANCE_ALREADY_ACTIVE','An active attendance session is already running. Finish today\'s work before starting another.');
  const zone=p.timezone||'Asia/Kolkata',today=todayInZone(zone);
  const existingToday=(await db.query('SELECT id,session_state FROM vb.attendance WHERE organization_id=$1 AND site_id=$2 AND worker_user_id=$3 AND work_date=$4',[p.organizationId,p.siteId,p.id,today])).rows[0];
  requireCondition(!existingToday,409,'ATTENDANCE_ALREADY_RECORDED','Attendance for today at this site is already recorded.');
  const shift=(await db.query("SELECT id,starts_at,ends_at FROM vb.work_shifts WHERE organization_id=$1 AND site_id=$2 AND worker_user_id=$3 AND NOT cancelled AND (starts_at AT TIME ZONE $4)::date=$5::date ORDER BY starts_at LIMIT 1",[p.organizationId,p.siteId,p.id,zone,today])).rows[0];
  const lateMinutes=shift?Math.max(0,Math.floor((Date.now()-Date.parse(shift.starts_at))/60000)):0;
  const approvedLeave=(await db.query("SELECT id FROM vb.leave_requests WHERE organization_id=$1 AND worker_user_id=$2 AND state='approved' AND starts_at<=now() AND ends_at>=now() LIMIT 1",[p.organizationId,p.id])).rows[0];
  record=(await db.query("INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,session_state,clock_in_at,shift_id,late_minutes,break_minutes,review_reason,is_manual_claim) VALUES($1,$2,$3,$4,$5,'present',0,'working',now(),$6,$7,$8,$9,false) RETURNING *",[randomUUID(),p.organizationId,p.siteId,p.id,today,shift?.id??null,lateMinutes,v.breakMinutes??0,approvedLeave?'Overlaps approved leave; flagged for contractor review.':null])).rows[0];
  await supervisors(db,p,'attendance.clocked_in',record.id,1);
 }else if(type==='clock_out_attendance'){
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+p.id]);
  const active=(await db.query("SELECT * FROM vb.attendance WHERE organization_id=$1 AND worker_user_id=$2 AND session_state='working' FOR UPDATE",[p.organizationId,p.id])).rows[0];
  requireCondition(active,404,'NO_ACTIVE_ATTENDANCE','No active working attendance session found. Use manual attendance correction if you forgot to clock in.');
  requireCondition(active.site_id===p.siteId,409,'ATTENDANCE_SITE_MISMATCH','Return to the work site where you clocked in before finishing today\'s work.');
  const breakMins=v.breakMinutes??active.break_minutes??0;
  const elapsed=active.clock_in_at?Math.max(1,Math.round((Date.now()-Date.parse(active.clock_in_at))/60000)):1;
  const netMinutes=Math.max(1,Math.min(1440,elapsed-breakMins));
  record=(await db.query("UPDATE vb.attendance SET session_state='submitted_for_verification',clock_out_at=now(),reported_minutes=$1,break_minutes=$2,version=version+1 WHERE id=$3 RETURNING *",[netMinutes,breakMins,active.id])).rows[0];
  const workDate=String(record.work_date).slice(0,10);
  const wage=await findApplicableWagePolicy(db,p.id,workDate);
  const proposedPaise=calculateAttendanceWagePaise(wage,netMinutes);
  const period=wage?.period||workDate;
  const allocState=proposedPaise!==null?'pending':'needs_review';
  const evidence={workDate,attendanceId:record.id,reportedMinutes:netMinutes,breakMinutes:breakMins,wage:wage?{id:wage.id,version:wage.version,basis:wage.basis,rate_paise:wage.rate_paise,regular_minutes:Math.min(netMinutes,Number(wage.standard_day_minutes||480)),overtime_minutes:Math.max(0,netMinutes-Number(wage.standard_day_minutes||480)),standard_day_minutes:wage.standard_day_minutes}:null,reason:wage?null:'No saved hourly or daily wage rate covers this date; contractor review required.',attendance:[{work_date:workDate,reported_minutes:netMinutes,verification:'self_reported'}]};
  await db.query(`INSERT INTO vb.wage_allocations(id,organization_id,site_id,worker_user_id,period,wage_id,wage_version,task_ids,state,evidence,earned_paise,paid_recorded_paise,original_earned_paise,agreement_task_id)
   VALUES($1,$2,$3,$4,$5,$6,$7,'[]'::jsonb,$8,$9,$10,$11,$10,NULL)
   ON CONFLICT ON CONSTRAINT wage_allocation_period_agreement_key DO UPDATE SET state=CASE WHEN vb.wage_allocations.state='approved' THEN 'approved' ELSE excluded.state END,evidence=CASE WHEN vb.wage_allocations.state='approved' THEN vb.wage_allocations.evidence ELSE excluded.evidence END,earned_paise=CASE WHEN vb.wage_allocations.state='approved' THEN vb.wage_allocations.earned_paise ELSE excluded.earned_paise END,original_earned_paise=CASE WHEN vb.wage_allocations.state='approved' THEN vb.wage_allocations.original_earned_paise ELSE excluded.original_earned_paise END,wage_id=COALESCE(vb.wage_allocations.wage_id,excluded.wage_id),wage_version=COALESCE(vb.wage_allocations.wage_version,excluded.wage_version),version=vb.wage_allocations.version+1`,[randomUUID(),p.organizationId,p.siteId,p.id,period,wage?.id||null,wage?.version||null,allocState,JSON.stringify(evidence),proposedPaise,wage?.paid_recorded_paise??null]);
  await supervisors(db,p,'attendance.submitted',record.id,record.version);
 }else if(type==='report_attendance'){const today=todayInZone(p.timezone);requireCondition(v.workDate<=today&&Date.parse(today)-Date.parse(v.workDate)<=31*86400000,400,'ATTENDANCE_DATE_REQUIRED','Report a date within the last 31 days.');record=(await db.query("INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,session_state,review_reason,is_manual_claim) VALUES($1,$2,$3,$4,$5,$6,$7,'submitted_for_verification',$8,$9) RETURNING *",[randomUUID(),p.organizationId,p.siteId,p.id,v.workDate,v.status,v.reportedMinutes,v.reason||null,v.isManualClaim??true])).rows[0];await supervisors(db,p,'attendance.self_reported',record.id,1);
 }else if(type==='verify_attendance'){
  const current=(await db.query('SELECT * FROM vb.attendance WHERE id=$1 FOR UPDATE',[v.attendanceId])).rows[0];requireCondition(current,404,'ATTENDANCE_NOT_FOUND','Attendance record unavailable.');
  requireCondition(current.version===v.expectedVersion&&['self_reported'].includes(current.verification)&&current.session_state!=='working',409,'VERSION_CONFLICT','Review the latest submitted attendance report.');
  const decision=v.decision||'approve';
  if(['adjust','needs_correction','reject'].includes(decision))requireCondition(v.reason&&String(v.reason).trim().length>0,400,'REASON_REQUIRED','Provide a clear reason for adjusting or rejecting attendance.');
  if(decision==='approve'||decision==='adjust'){
   const verifiedMins=decision==='adjust'?(requireCondition(v.verifiedMinutes!==undefined&&v.verifiedMinutes>=0&&v.verifiedMinutes<=1440,400,'INVALID_MINUTES','Specify valid verified working minutes.'),v.verifiedMinutes):current.reported_minutes;
   record=(await db.query("UPDATE vb.attendance SET verification='supervisor_verified',session_state='verified',verified_minutes=$1,review_reason=$2,reviewed_at=now(),verifier_id=$3,version=version+1 WHERE id=$4 RETURNING *",[verifiedMins,v.reason||null,p.id,current.id])).rows[0];
   const workDate=String(record.work_date).slice(0,10);
   const wage=await findApplicableWagePolicy(db,record.worker_user_id,workDate);
   const earned=calculateAttendanceWagePaise(wage,verifiedMins);
   const origEarned=calculateAttendanceWagePaise(wage,current.reported_minutes);
   const alloc=(await db.query('SELECT * FROM vb.wage_allocations WHERE organization_id=$1 AND site_id=$2 AND worker_user_id=$3 AND (period=$4 OR period=$5) AND agreement_task_id IS NULL FOR UPDATE',[p.organizationId,p.siteId,record.worker_user_id,wage?.period||workDate,workDate])).rows[0];
   if(alloc&&alloc.state!=='approved'){
    const ev={...(alloc.evidence||{}),verifiedMinutes:verifiedMins,originalMinutes:current.reported_minutes,adjustmentReason:v.reason||null,attendance:[{work_date:workDate,reported_minutes:verifiedMins,verification:'supervisor_verified'}]};
    await db.query("UPDATE vb.wage_allocations SET state=$1,earned_paise=$2,original_earned_paise=COALESCE(original_earned_paise,$3),adjusted_minutes=$4,adjustment_reason=$5,evidence=$6,reviewer_id=$7,reviewed_at=now(),version=version+1 WHERE id=$8",[earned!==null?'approved':'pending',earned??alloc.earned_paise,origEarned??alloc.earned_paise,decision==='adjust'?verifiedMins:null,v.reason||null,JSON.stringify(ev),earned!==null?p.id:null,alloc.id]);
   }
   await notify(db,p,record.worker_user_id,decision==='adjust'?'attendance.adjusted':'attendance.verified',record.id,'attendance-'+decision+':'+record.id+':'+record.version,v.reason||null);
  }else{
   record=(await db.query("UPDATE vb.attendance SET session_state=$1,review_reason=$2,reviewed_at=now(),verifier_id=$3,version=version+1 WHERE id=$4 RETURNING *",[decision,v.reason,p.id,current.id])).rows[0];
   await notify(db,p,record.worker_user_id,'attendance.'+decision,record.id,'attendance-'+decision+':'+record.id+':'+record.version,v.reason);
  }
 }else if(type==='open_wage_dispute'){requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again before opening a wage dispute.');const wage=(await db.query('SELECT id FROM vb.wages WHERE id=$1 AND worker_user_id=$2',[v.wageId,p.id])).rows[0];requireCondition(wage,404,'WAGE_NOT_FOUND','Choose your own recorded wage period.');record=(await db.query('INSERT INTO vb.wage_disputes(id,organization_id,site_id,worker_user_id,wage_id,statement) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[randomUUID(),p.organizationId,p.siteId,p.id,v.wageId,v.statement])).rows[0];await supervisors(db,p,'wage_dispute.opened',record.id,1);
 }else if(type==='reply_wage_dispute'){requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again before responding to a wage dispute.');const current=(await db.query('SELECT * FROM vb.wage_disputes WHERE id=$1 FOR UPDATE',[v.disputeId])).rows[0];requireCondition(current,404,'DISPUTE_NOT_FOUND','Wage dispute unavailable.');requireCondition(current.version===v.expectedVersion&&current.state==='open',409,'VERSION_CONFLICT','Review the current dispute.');record=(await db.query("UPDATE vb.wage_disputes SET response=$1,state='responded',version=version+1,updated_at=now() WHERE id=$2 RETURNING *",[v.response,current.id])).rows[0];await notify(db,p,record.worker_user_id,'wage_dispute.responded',record.id,'wage-dispute:'+record.id+':'+record.version);
 }else return null;
 await audit(db,p,type,record.id,requestId,{version:record.version,wagesUnchanged:type!=='verify_attendance'||v.decision==='needs_correction'||v.decision==='reject'});
 return {record,recordType:'attendance',actionStatus:'committed',wagesUnchanged:type!=='verify_attendance',notificationStatus:'queued'};
}
