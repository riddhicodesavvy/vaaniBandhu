import {querySequence} from './query-sequence.ts';
import {formatDuration} from '../web/src/services/duration.ts';
import {attendanceData,privateRecord,attendanceActions,attendanceSummary,executeAttendance} from './attendance-wages.ts';
import {periodBounds} from '../web/src/services/wage-period.ts';
import {demoListQuery,visibleDemoData} from './demo-state.ts';
import {randomUUID} from 'node:crypto';
import {transaction,type Db,type Principal} from './db.ts';
import {requireCondition} from './errors.ts';
import {audit,notify} from './domain.ts';

const todayInZone=(zone='Asia/Kolkata')=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

export async function workforceSummary(p:Principal,type:string,v:any){return transaction(p,async db=>{
 if(attendanceActions.includes(type))return attendanceSummary(p,type,v);
 let row:any;
 if(type==='open_wage_dispute'){requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again to review the wage period.');row=(await db.query('SELECT * FROM vb.wages WHERE id=$1 AND worker_user_id=$2',[v.wageId,p.id])).rows[0];requireCondition(row,404,'WAGE_NOT_FOUND','Choose your recorded wage period.');return `Wage question for ${p.displayName}, recorded period ${row.period}. ${v.statement}. Recorded wages will not change.`;}
 if(type==='reply_wage_dispute'){requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again to review the wage question.');row=(await db.query('SELECT d.*,w.period FROM vb.wage_disputes d LEFT JOIN vb.wages w ON w.id=d.wage_id WHERE d.id=$1',[v.disputeId])).rows[0];}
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
  return `Attendance ${decision} for ${worker.display_name}: ${String(row.work_date).slice(0,10)}, reported ${formatDuration(row.reported_minutes,p.locale)}${decision==='adjust'?`, adjusted to ${formatDuration(mins,p.locale)}`:''}${v.reason?`. Reason: ${v.reason}`:''}.`;
 }
 return `Cancel unavailability for ${worker.display_name}, from ${new Date(row.starts_at).toISOString()} until ${new Date(row.ends_at).toISOString()}. Reason: ${row.reason}.`;
});}

export async function workforceData(p:Principal){
 requireCondition(p.role!=='hospital',403,'WORKFORCE_FORBIDDEN','Facility accounts cannot access workforce records.');
 return transaction(p,async db=>{
  const recentAuth=Date.now()/1000-p.authTime<600;
  const [availRes,attRes,activeRes,disputesRes,attExtras]=await querySequence([
   ()=>demoListQuery(db,p,'SELECT * FROM vb.availability_periods ORDER BY starts_at DESC LIMIT 100'),
   ()=>demoListQuery(db,p,"SELECT *,CASE WHEN verification='supervisor_verified' AND session_state='submitted_for_verification' THEN 'verified' ELSE session_state END AS session_state FROM vb.attendance ORDER BY work_date DESC, created_at DESC LIMIT 100"),
   ()=>p.role==='worker'?db.query("SELECT a.*,s.name AS site_name FROM vb.attendance a JOIN vb.sites s ON s.id=a.site_id WHERE a.organization_id=$1 AND a.worker_user_id=$2 AND a.session_state IN ('working','on_break') LIMIT 1",[p.organizationId,p.id]):Promise.resolve({rows:[] as any[]}),
   ()=>recentAuth?demoListQuery(db,p,'SELECT * FROM vb.wage_disputes ORDER BY updated_at DESC LIMIT 100'):Promise.resolve({rows:[] as any[]}),
   ()=>attendanceData(p,db)
  ]);
  const view=visibleDemoData(p,{availability:availRes.rows,attendance:attRes.rows,activeSession:activeRes.rows[0]||null,disputes:disputesRes.rows,disputeRecentAuthRequired:!recentAuth});
  return {...view,attendance:view.attendance.map(r=>privateRecord(p,r)),activeSession:view.activeSession?privateRecord(p,view.activeSession):null,...attExtras};
 });
}

async function supervisors(db:Db,p:Principal,event:string,id:string,version:number){const people=(await db.query("SELECT user_id FROM vb.site_memberships WHERE organization_id=$1 AND site_id=$2 AND role='contractor' AND status='active'",[p.organizationId,p.siteId])).rows;for(const person of people)await notify(db,p,person.user_id,event,id,event+':'+id+':'+version+':'+person.user_id);}

export async function executeWorkforce(db:Db,p:Principal,type:string,v:any,requestId:string){
 if(attendanceActions.includes(type))return executeAttendance(db,p,type,v,requestId);
 requireCondition(p.siteId&&p.role!=='hospital',403,'SITE_REQUIRED','A workforce site membership is required.');let record:any;
 if(type==='set_unavailability'){
  const workerId=v.workerUserId||p.id;requireCondition(p.role==='contractor'||workerId===p.id,403,'WORKER_SCOPE_REQUIRED','You can report only your own unavailability.');await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+workerId]);const worker=(await db.query('SELECT user_id FROM vb.worker_profiles WHERE user_id=$1 AND organization_id=$2 AND site_id=$3 AND vb.worker_active(organization_id,site_id,user_id)',[workerId,p.organizationId,p.siteId])).rows[0];requireCondition(worker,404,'WORKER_UNAVAILABLE','Choose an active worker in this site.');requireCondition(Date.parse(v.endsAt)>Date.parse(v.startsAt)&&Date.parse(v.endsAt)-Date.parse(v.startsAt)<=90*86400000,400,'INVALID_AVAILABILITY_PERIOD','Choose an unavailability period of at most 90 days.');const assigned=(await db.query("SELECT a.id FROM vb.task_assignments a JOIN vb.tasks t ON t.id=a.task_id WHERE a.worker_user_id=$1 AND NOT t.cancelled AND a.state NOT IN ('cancelled','completed') AND t.scheduled_start<$3 AND t.scheduled_end>$2 LIMIT 1",[workerId,v.startsAt,v.endsAt])).rows[0];const planned=(await db.query('SELECT 1 FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled AND starts_at<$3 AND ends_at>$2 LIMIT 1',[workerId,v.startsAt,v.endsAt])).rowCount;requireCondition(!planned,409,'SHIFT_CONFLICT','Resolve the planned shift before marking this period unavailable.');requireCondition(!assigned,409,'ASSIGNMENT_CONFLICT','Resolve the overlapping assignment before marking this period unavailable.');record=(await db.query('INSERT INTO vb.availability_periods(id,organization_id,site_id,worker_user_id,starts_at,ends_at,reason) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',[randomUUID(),p.organizationId,p.siteId,workerId,v.startsAt,v.endsAt,v.reason])).rows[0];
 }else if(type==='cancel_unavailability'){const current=(await db.query('SELECT * FROM vb.availability_periods WHERE id=$1 FOR UPDATE',[v.availabilityId])).rows[0];requireCondition(current,404,'AVAILABILITY_NOT_FOUND','Unavailability record unavailable.');requireCondition(current.version===v.expectedVersion&&!current.cancelled,409,'VERSION_CONFLICT','Review the current unavailability record.');await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+current.worker_user_id]);record=(await db.query('UPDATE vb.availability_periods SET cancelled=true,version=version+1 WHERE id=$1 RETURNING *',[current.id])).rows[0];
 }else if(type==='report_attendance'){const today=todayInZone(p.timezone);requireCondition(v.workDate<=today&&Date.parse(today)-Date.parse(v.workDate)<=31*86400000,400,'ATTENDANCE_DATE_REQUIRED','Report a date within the last 31 days.');record=(await db.query("INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,session_state,review_reason,is_manual_claim) VALUES($1,$2,$3,$4,$5,$6,$7,'submitted_for_verification',$8,$9) RETURNING *",[randomUUID(),p.organizationId,p.siteId,p.id,v.workDate,v.status,v.reportedMinutes,v.reason||null,v.isManualClaim??true])).rows[0];await supervisors(db,p,'attendance.self_reported',record.id,1);
 }else if(type==='open_wage_dispute'){requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again before opening a wage dispute.');const wage=(await db.query('SELECT id FROM vb.wages WHERE id=$1 AND worker_user_id=$2',[v.wageId,p.id])).rows[0];requireCondition(wage,404,'WAGE_NOT_FOUND','Choose your own recorded wage period.');record=(await db.query('INSERT INTO vb.wage_disputes(id,organization_id,site_id,worker_user_id,wage_id,statement) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[randomUUID(),p.organizationId,p.siteId,p.id,v.wageId,v.statement])).rows[0];await supervisors(db,p,'wage_dispute.opened',record.id,1);
 }else if(type==='reply_wage_dispute'){requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again before responding to a wage dispute.');const current=(await db.query('SELECT * FROM vb.wage_disputes WHERE id=$1 FOR UPDATE',[v.disputeId])).rows[0];requireCondition(current,404,'DISPUTE_NOT_FOUND','Wage dispute unavailable.');requireCondition(current.version===v.expectedVersion&&current.state==='open',409,'VERSION_CONFLICT','Review the current dispute.');record=(await db.query("UPDATE vb.wage_disputes SET response=$1,state='responded',version=version+1,updated_at=now() WHERE id=$2 RETURNING *",[v.response,current.id])).rows[0];await notify(db,p,record.worker_user_id,'wage_dispute.responded',record.id,'wage-dispute:'+record.id+':'+record.version);
 }else return null;
 await audit(db,p,type,record.id,requestId,{version:record.version,wagesUnchanged:true});
 return {record,recordType:'attendance',actionStatus:'committed',wagesUnchanged:true,notificationStatus:'queued'};
}
