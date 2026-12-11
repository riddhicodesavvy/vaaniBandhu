import {periodBounds} from '../web/src/services/wage-period.ts';
import {randomUUID} from 'node:crypto';
import {transaction,type Db,type Principal} from './db.ts';
import {requireCondition} from './errors.ts';
import {audit,notify,wageCalculation} from './domain.ts';
export const leaveWageActions=['reply_leave_clarification','correct_worker_language','apply_leave','cancel_leave','review_leave','review_wage_allocation'];
const recent=(p:Principal)=>requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again to review wage records.');
async function supervisors(db:Db,p:Principal,event:string,id:string,version:number){for(const {user_id} of (await db.query("SELECT user_id FROM vb.site_memberships WHERE organization_id=$1 AND site_id=$2 AND role='contractor' AND status='active'",[p.organizationId,p.siteId])).rows)await notify(db,p,user_id,event,id,event+':'+id+':'+version+':'+user_id);}
export async function listLeave(p:Principal){return transaction(p,async db=>{
 const rows=(await db.query('SELECT r.*,u.display_name FROM vb.leave_requests r JOIN vb.worker_profiles u ON u.organization_id=r.organization_id AND u.site_id=r.site_id AND u.user_id=r.worker_user_id ORDER BY r.created_at DESC LIMIT 200')).rows;
 for(const r of rows)r.conflicts=(await db.query('SELECT * FROM vb.worker_allocation_conflicts($1,$2,$3,$4,$5,NULL)',[p.organizationId,p.siteId,r.worker_user_id,r.starts_at,r.ends_at])).rows;
 return rows;
});}
export async function listAllocations(p:Principal,existingDb?:Db){requireCondition(p.role!=='hospital',403,'WAGES_FORBIDDEN','Facility staff cannot access wage records.');recent(p);const read=async(db:Db)=>(await db.query("SELECT a.*,w.display_name,CASE WHEN a.state='approved' AND pay.id IS NOT NULL AND pay.attendance_id IS NOT DISTINCT FROM a.attendance_id THEN COALESCE(pay.paid_recorded_paise,a.paid_recorded_paise) ELSE COALESCE(a.paid_recorded_paise,0) END AS paid_recorded_paise FROM vb.wage_allocations a JOIN vb.worker_profiles w ON w.organization_id=a.organization_id AND w.site_id=a.site_id AND w.user_id=a.worker_user_id LEFT JOIN vb.wages pay ON pay.id=a.wage_id AND pay.organization_id=a.organization_id AND pay.site_id=a.site_id ORDER BY a.created_at DESC")).rows;return existingDb?read(existingDb):transaction(p,read);}
async function allocationEvidence(db:Db,worker:string,date:string,taskId?:string){
 const candidates=(await db.query('SELECT * FROM vb.wages WHERE id NOT IN (SELECT record_id FROM vb.operational_exclusions) AND worker_user_id=$1 ORDER BY period DESC',[worker])).rows;const wages=candidates.filter(w=>{const bounds=periodBounds(w.period);return bounds&&bounds.from<=date&&bounds.to>=date&&(w.basis!=='task'||w.agreed_task_id===taskId);});
 if(wages.length!==1)return {wage:null,earned:null,paid:null,reason:wages.length?'Multiple wage records cover this period; contractor reconciliation is required.':'No saved wage rate and work-period statement covers this work date.',attendance:[]};
 const wage=wages[0];if(wage.basis==='task'){const verified=(await db.query("SELECT 1 FROM vb.task_assignments WHERE task_id=$1 AND worker_user_id=$2 AND state='completed'",[wage.agreed_task_id,worker])).rowCount;if(!verified)return {wage,earned:null,paid:null,reason:'The task-based agreement requires supervisor-verified completion.',attendance:[]};}
 const attendance=(await db.query("SELECT id,work_date,reported_minutes,verification,status FROM vb.attendance WHERE worker_user_id=$1 AND (work_date::text=$2 OR substring(work_date::text,1,7)=$2) ORDER BY work_date",[worker,wage.period])).rows;
 const verified=attendance.filter(a=>a.verification==='supervisor_verified'&&a.status==='present').reduce((sum,a)=>sum+a.reported_minutes,0);
 if(wage.basis==='task'&&!wage.agreed_task_id||wage.basis!=='task'&&verified<wage.regular_minutes+wage.overtime_minutes)return {wage,earned:null,paid:null,reason:'Verified attendance does not support all regular and overtime minutes in the saved wage statement.',attendance};
 return {wage,earned:wageCalculation(wage).earned_paise,paid:wage.paid_recorded_paise,reason:null,attendance};
}
export async function queueWageAllocation(db:Db,p:Principal,task:any,worker:string,requestId:string){
 const zone=p.timezone||'Asia/Kolkata',date=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(task.scheduled_start));
 await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+worker]);
 let evidence=await allocationEvidence(db,worker,date,task.id);const period=evidence.wage?.period||date;
 if(evidence.wage?.basis!=='task')return null; // Attendance is the only source of hourly/daily entitlement.
 const old=(await db.query('SELECT * FROM vb.wage_allocations WHERE organization_id=$1 AND site_id=$2 AND worker_user_id=$3 AND period=$4 AND agreement_task_id IS NOT DISTINCT FROM $5::uuid FOR UPDATE',[p.organizationId,p.siteId,worker,period,evidence.wage?.basis==='task'?evidence.wage.agreed_task_id:null])).rows[0];
 if(old?.state==='approved')evidence={...old.evidence,wage:old.evidence.wage,earned:old.earned_paise===null?null:Number(old.earned_paise),paid:old.paid_recorded_paise===null?null:Number(old.paid_recorded_paise)};
 const tasks=[...new Set<string>([...(old?.task_ids||[]),task.id])];
 const state=old?.state==='approved'?'approved':evidence.reason?'needs_review':'pending';
 const row=(await db.query(`INSERT INTO vb.wage_allocations(id,organization_id,site_id,worker_user_id,period,wage_id,wage_version,task_ids,state,evidence,earned_paise,paid_recorded_paise,agreement_task_id)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
 ON CONFLICT ON CONSTRAINT wage_allocation_period_agreement_key DO UPDATE SET task_ids=excluded.task_ids,state=excluded.state,evidence=excluded.evidence,earned_paise=excluded.earned_paise,paid_recorded_paise=excluded.paid_recorded_paise,wage_id=excluded.wage_id,wage_version=excluded.wage_version,version=vb.wage_allocations.version+1 RETURNING *`,[old?.id||randomUUID(),p.organizationId,p.siteId,worker,period,evidence.wage?.id||null,evidence.wage?.version||null,JSON.stringify(tasks),state,JSON.stringify(old?.state==='approved'?old.evidence:{...evidence,workDate:date,basis:'saved hourly wage statement; completing multiple tasks does not multiply entitlement'}),evidence.earned,evidence.paid,evidence.wage?.basis==='task'?evidence.wage.agreed_task_id:null])).rows[0];
 await allocationEvent(db,p,row);await audit(db,p,'wage_allocation.'+state,row.id,requestId);await supervisors(db,p,'wage_allocation.'+state,row.id,row.version);return row;
}
async function allocationEvent(db:Db,p:Principal,row:any){await db.query('INSERT INTO vb.wage_allocation_events(organization_id,site_id,allocation_id,actor_id,state,snapshot) VALUES($1,$2,$3,$4,$5,$6)',[p.organizationId,p.siteId,row.id,p.id,row.state,JSON.stringify(row)]);}
export async function leaveWageSummary(p:Principal,type:string,v:any){return transaction(p,async db=>{
 if(type==='correct_worker_language'){const worker=(await db.query('SELECT display_name,locale FROM vb.authorized_worker_directory() WHERE user_id=$1 AND site_id=$2',[v.workerUserId,p.siteId])).rows[0];requireCondition(worker&&worker.locale===v.expectedLocale,409,'PROFILE_CHANGED','Review the worker language preference again.');return `Correct the account language for ${worker.display_name} from ${v.expectedLocale} to ${v.locale}. Reason: ${v.reason}. This changes the worker profile across their authorized sites.`;}
 if(v.leaveId){const row=(await db.query('SELECT * FROM vb.leave_requests WHERE id=$1',[v.leaveId])).rows[0];requireCondition(row&&row.version===v.expectedVersion,409,'LEAVE_CHANGED','Review the current leave application.');return `${type}: ${row.starts_at.toISOString()} to ${row.ends_at.toISOString()}; ${row.scope}; reason: ${row.reason}; ${v.decision||'cancel'}; ${v.response||''}. Existing assignments remain recorded and may require rescheduling.`;}
 if(v.allocationId){recent(p);const row=(await db.query('SELECT * FROM vb.wage_allocations WHERE id=$1',[v.allocationId])).rows[0];requireCondition(row&&row.version===v.expectedVersion,409,'ALLOCATION_CHANGED','Review the current wage allocation.');return `Wage statement ${row.id}, period ${row.period}; ${v.decision}; proposed earned ${row.earned_paise??'unknown'} paise; recorded paid ${row.paid_recorded_paise??'unknown'} paise. Approval does not record payment. ${v.reason}`;}
 return '';
});}
export async function executeLeaveWage(db:Db,p:Principal,type:string,v:any,requestId:string){
 let row:any,recordType='leave';
 if(type==='correct_worker_language'){requireCondition(p.role==='contractor',403,'CONTRACTOR_REQUIRED','An authorized supervisor must correct this profile.');await db.query('SELECT vb.correct_worker_language($1,$2,$3,$4,$5)',[p.organizationId,p.siteId,v.workerUserId,v.expectedLocale,v.locale]);await audit(db,p,'profile.language_corrected',v.workerUserId,requestId,{from:v.expectedLocale,to:v.locale,reason:v.reason});return {record:{id:v.workerUserId,locale:v.locale},recordType:'profile',actionStatus:'committed'};}
 if(type==='apply_leave'){
  requireCondition(p.role==='worker',403,'WORKER_REQUIRED','Only the applicant can submit leave.');
  requireCondition(Date.parse(v.endsAt)>Date.parse(v.startsAt)&&Date.parse(v.endsAt)-Date.parse(v.startsAt)<=366*86400000,400,'INVALID_LEAVE_PERIOD','Choose a valid leave period of at most one year.');
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+p.id]);
  const duplicate=(await db.query("SELECT id FROM vb.leave_requests WHERE worker_user_id=$1 AND organization_id=$2 AND state IN ('pending','approved','clarification_requested') AND starts_at<$4 AND ends_at>$3 AND (scope='organization' OR $5='organization' OR site_id=$6)",[p.id,p.organizationId,v.startsAt,v.endsAt,v.scope,p.siteId])).rows[0];
  requireCondition(!duplicate,409,'LEAVE_ALREADY_REQUESTED','An overlapping active leave application already exists. Open the existing application.');
  row=(await db.query('INSERT INTO vb.leave_requests(organization_id,site_id,worker_user_id,scope,starts_at,ends_at,duration_kind,reason,original_text,locale) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *',[p.organizationId,p.siteId,p.id,v.scope,v.startsAt,v.endsAt,v.durationKind,v.reason,v.originalText,v.locale])).rows[0];
 }else if(type==='cancel_leave'||type==='review_leave'||type==='reply_leave_clarification'){
  row=(await db.query('SELECT * FROM vb.leave_requests WHERE id=$1 FOR UPDATE',[v.leaveId])).rows[0];requireCondition(row&&row.version===v.expectedVersion,409,'LEAVE_CHANGED','Review the current leave application.');
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+row.worker_user_id]);
  if(type==='cancel_leave'){requireCondition(p.role==='worker'&&row.worker_user_id===p.id&&['pending','clarification_requested'].includes(row.state),409,'LEAVE_CANNOT_CANCEL','Only your unapproved application may be cancelled.');}
  else if(type==='reply_leave_clarification')requireCondition(p.role==='worker'&&row.worker_user_id===p.id&&row.state==='clarification_requested',409,'LEAVE_NOT_AWAITING_REPLY','This application is not awaiting your clarification.');else requireCondition(p.role==='contractor'&&['pending','clarification_requested'].includes(row.state),409,'LEAVE_NOT_REVIEWABLE','This application has already been reviewed.');
  row=(await db.query('UPDATE vb.leave_requests SET state=$1,version=version+1,reviewer_id=$2,reviewed_at=CASE WHEN $1=\'pending\' THEN NULL ELSE now() END,response=$3 WHERE id=$4 RETURNING *',[type==='cancel_leave'?'cancelled':type==='reply_leave_clarification'?'pending':v.decision,type==='reply_leave_clarification'?null:p.id,v.response||null,row.id])).rows[0];
  await notify(db,p,row.worker_user_id,'leave.'+row.state,row.id,'leave:'+row.id+':'+row.version);
 }else{
  recent(p);recordType='wage_allocation';requireCondition(p.role==='contractor',403,'CONTRACTOR_REQUIRED','Only an authorized contractor may approve wages.');
  row=(await db.query('SELECT * FROM vb.wage_allocations WHERE id=$1 FOR UPDATE',[v.allocationId])).rows[0];requireCondition(row&&row.version===v.expectedVersion,409,'ALLOCATION_CHANGED','Review the current wage allocation.');
  requireCondition(row.state!=='approved'||v.decision==='refresh',409,'ALREADY_APPROVED','This wage statement is already approved. Corrections must use the saved wage revision workflow.');
  requireCondition(!row.attendance_id,409,'ATTENDANCE_REVIEW_REQUIRED','Review the linked attendance session instead of recalculating its saved agreement.');
  const evidence=await allocationEvidence(db,row.worker_user_id,row.evidence.workDate||row.period,row.agreement_task_id||undefined);
  if(v.decision==='approve')requireCondition(!evidence.reason&&evidence.wage?.id===row.wage_id&&evidence.wage?.version===row.wage_version&&String(evidence.earned)===String(row.earned_paise),409,'WAGE_EVIDENCE_CHANGED','Verified attendance and the saved wage version must support the exact preview. Refresh the allocation before approval.');
  const state=v.decision==='refresh'?(evidence.reason?'needs_review':'pending'):v.decision==='approve'?'approved':'rejected';
  row=(await db.query('UPDATE vb.wage_allocations SET state=$1,evidence=$2,wage_id=$3,wage_version=$4,earned_paise=$5,paid_recorded_paise=$6,reviewer_id=$7,reviewed_at=now(),version=version+1 WHERE id=$8 RETURNING *',[state,JSON.stringify({...evidence,workDate:row.evidence.workDate,reviewReason:v.reason}),evidence.wage?.id||null,evidence.wage?.version||null,evidence.earned,evidence.paid,p.id,row.id])).rows[0];await allocationEvent(db,p,row);await notify(db,p,row.worker_user_id,'wage_allocation.'+state,row.id,'wage-allocation:'+row.id+':'+row.version);
 }
 if(recordType==='leave'){await db.query('INSERT INTO vb.leave_events(organization_id,site_id,leave_id,actor_id,state,snapshot) VALUES($1,$2,$3,$4,$5,$6)',[p.organizationId,p.siteId,row.id,p.id,row.state,JSON.stringify(row)]);await supervisors(db,p,'leave.'+row.state,row.id,row.version);}
 await audit(db,p,recordType+'.'+row.state,row.id,requestId);return {record:row,recordType,actionStatus:'committed',notificationStatus:'queued',paymentRecorded:false};
}
