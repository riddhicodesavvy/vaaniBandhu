import {applyInstructionEdits} from './instruction-edit.ts';
import {hospitalSimulationEnabled,assertHospitalSimulation} from './hospital-simulation.ts';
import {writtenContentLocale} from './speech-language.ts';
import {projectIncidentHistory,reportIncidentRecord,reviewIncidentRecord,incidentReviewSummary} from './incidents.ts';
import {attendanceActions,attendanceSummary,executeAttendance} from './attendance-wages.ts';
import {bindSourceRecordings,validateSourceRecordings} from './source-recordings.ts';
import {leaveWageActions,leaveWageSummary,executeLeaveWage,queueWageAllocation} from './leave-wages.ts';
import {inspectWorker,availabilityExplanation} from './worker-availability.ts';
import {authorizedSites,principalAtSite} from './sites.ts';
import {recipientNotificationStates} from './telegram-status.ts';
import {demoListQuery,visibleDemoData,demoArchive} from './demo-state.ts';
import {assignmentVoiceJob,withMessageDeliveries} from './channel-jobs.ts';
import {randomUUID} from 'node:crypto';
import type {Db,Principal} from './db.ts';
import {transaction} from './db.ts';
import {AppError,requireCondition} from './errors.ts';
import {actionSchemas,incidentInput,type ActionType} from './contracts.ts';
import {hash,idempotent} from './idempotency.ts';
import {assessTeachback} from './safety.ts';
import {executeWorkforce,workforceSummary} from './workforce-p1.ts';
import {getProcurement,procurementSummary,executeProcurement} from './procurement.ts';
import {P1_ACTION_TYPES,p1Summary,executeP1,shiftConflict} from './p1-operations.ts';

const contractorActions=new Set(['set_worker_wage_agreement','correct_worker_language','review_leave','review_wage_allocation','create_group_task','verify_attendance','reply_wage_dispute','approve_procurement','reject_procurement','cancel_procurement','create_task','revise_task','cancel_task','verify_completion','request_rework','approve_clearance','revoke_clearance','send_site_alert']);
const workerActions=new Set(['open_attendance_dispute','pause_attendance','resume_attendance','reply_leave_clarification','apply_leave','cancel_leave','report_attendance','clock_in_attendance','clock_out_attendance','open_wage_dispute','acknowledge_task','start_task','pause_task','report_blocker','submit_completion','assess_safety']);
export function roleGate(p:Principal,type:ActionType){
 if(type==='handover_event'||type==='transfer_handover')assertHospitalSimulation();
 requireCondition(type!=='correct_worker_language',403,'PROFILE_LANGUAGE_MANAGED','Registered language corrections require separately authorized administrative recovery outside ordinary workflows.');
 if(P1_ACTION_TYPES.includes(type)){
  if(type==='request_task_change')requireCondition(p.role==='worker',403,'WORKER_REQUIRED','Only the assigned worker may request a change.');
  else if(type==='send_task_message')requireCondition(p.role!=='hospital',403,'SITE_REQUIRED','Task messages require a site membership.');
  else requireCondition(p.role==='contractor',403,'CONTRACTOR_REQUIRED','Only a site supervisor can perform this action.');
 }
 if(['set_unavailability','cancel_unavailability'].includes(type)&&p.role==='hospital')throw new AppError(403,'SITE_REQUIRED','A workforce account is required.');
 if(type==='report_incident'&&p.role==='hospital')throw new AppError(403,'SITE_REPORTER_REQUIRED','A site membership is required to report a site incident.');
 if(type==='review_incident'&&p.role!=='contractor')throw new AppError(403,'CONTRACTOR_REQUIRED','Only an authorized site supervisor may review an incident.');
 if(contractorActions.has(type)&&p.role!=='contractor')throw new AppError(403,'CONTRACTOR_REQUIRED','Only an authorized site supervisor can perform this action.');
 if(workerActions.has(type)&&p.role!=='worker')throw new AppError(403,'WORKER_REQUIRED','This action belongs to the assigned worker.');
 if(type==='handover_event'&&p.role!=='hospital')throw new AppError(403,'FACILITY_REQUIRED','Only assigned facility staff can update a handover.');
}
export async function audit(db:Db,p:Principal,action:string,id:string,requestId:string,metadata:unknown={}){
 await db.query('INSERT INTO vb.audit_logs(organization_id,site_id,actor_id,action,record_id,request_id,metadata) VALUES($1,$2,$3,$4,$5,$6,$7)',[p.organizationId,p.siteId,p.id,action,id,requestId,JSON.stringify(metadata)]);
}
export async function notify(db:Db,p:Principal,userId:string,eventType:string,recordId:string,eventKey:string,message:string|null=null,facilityId:string|null=null,options:{internalOnly?:boolean;simulated?:boolean}={}){
 if((await db.query('SELECT 1 FROM vb.operational_exclusions WHERE organization_id=$1 AND record_id=$2',[p.organizationId,recordId])).rowCount)return;
 const internalOnly=options.internalOnly===true||/^(p1\.|procurement\.|wage_dispute\.|attendance\.|availability\.|leave\.|wage_allocation\.)/.test(eventType);
 const voiceJob=['task.assigned','task.revised'].includes(eventType)?await assignmentVoiceJob(db,p,recordId,userId):undefined;
 await db.query("INSERT INTO vb.outbox(organization_id,site_id,recipient_id,event_key,event_type,payload,facility_id,transport) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[p.organizationId,p.siteId,userId,eventKey,eventType,JSON.stringify({recordId,eventType,simulated:options.simulated??true,...(voiceJob?{voiceJob}:{}),...(internalOnly?{internalOnly:true}:{}),...(message?{replyText:'Site safety alert: '+message}:{})}),facilityId,internalOnly||facilityId?'internal':'telegram']);
 await db.query('INSERT INTO vb.notifications(organization_id,site_id,user_id,record_ref,event_type,message) VALUES($1,$2,$3,$4,$5,$6)',[p.organizationId,p.siteId,userId,recordId,eventType,message]);
}
async function taskForUpdate(db:Db,p:Principal,id:string,version?:number){
 requireCondition(!demoArchive(p).has(id),409,'TASK_ARCHIVED','This archived task is read-only. Choose an active task.');
 // Worker transitions must serialize with revisions without granting workers
 // UPDATE privilege over the task definition. Every domain path uses this lock.
 await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['task:'+id]);
 const task=(await db.query('SELECT * FROM vb.tasks WHERE id=$1 AND organization_id=$2',[id,p.organizationId])).rows[0];
 requireCondition(task,404,'TASK_NOT_FOUND','Task is not available in your scope.');
 if(version!==undefined&&task.version!==version)throw new AppError(409,'VERSION_CONFLICT','The task changed; review its latest revision and confirm again.');
 return task;
}
const taskSelect=`SELECT t.*,
 COALESCE((SELECT v.snapshot->>'sourceLocale' FROM vb.task_versions v WHERE v.id=t.current_revision_id AND v.task_id=t.id),'en') source_locale,
 COALESCE((SELECT jsonb_agg(to_jsonb(a)||jsonb_build_object('display_name',w.display_name,'worker_code',w.worker_code,'trade',w.trade,'locale',w.locale)) FROM vb.task_assignments a LEFT JOIN vb.worker_profiles w ON w.user_id=a.worker_user_id AND w.organization_id=a.organization_id AND w.site_id=a.site_id WHERE a.task_id=t.id),'[]'::jsonb) assignments,
 COALESCE((SELECT jsonb_agg(to_jsonb(c)||jsonb_build_object('task_id',t.id,'supervisor_active',vb.supervisor_active(c.organization_id,t.site_id,c.supervisor_id))) FROM vb.safety_clearances c JOIN vb.task_assignments a ON a.id=c.assignment_id WHERE a.task_id=t.id),'[]'::jsonb) clearances,
 COALESCE((SELECT jsonb_agg(to_jsonb(s)||jsonb_build_object('task_id',t.id)) FROM vb.safety_assessments s JOIN vb.task_assignments a ON a.id=s.assignment_id WHERE a.task_id=t.id),'[]'::jsonb) assessments,
 (SELECT to_jsonb(c) FROM vb.safety_checklist_versions c WHERE c.id=t.checklist_version_id) checklist FROM vb.tasks t`;
async function taskDetail(db:Db,id:string){return (await db.query(taskSelect+' WHERE t.id=$1',[id])).rows[0]||null;}
export async function listTasks(p:Principal,existingDb?:Db){requireCondition(p.role!=='hospital',403,'TASK_SCOPE_FORBIDDEN','Facility staff do not have access to workforce tasks.');const read=async(db:Db)=>(await demoListQuery(db,p,taskSelect+' WHERE t.operational AND t.organization_id=$1 AND t.site_id=$2 ORDER BY t.created_at DESC',[p.organizationId,p.siteId])).rows;return visibleDemoData(p,await(existingDb?read(existingDb):transaction(p,read)));}
export async function getTaskActivity(p:Principal,id:string){
 await getTask(p,id);
 const activity=await transaction(p,async db=>(await db.query(`SELECT
 COALESCE((SELECT jsonb_agg(v) FROM(SELECT id,version,snapshot,actor_id,created_at FROM vb.task_versions WHERE task_id=$1 ORDER BY version DESC)v),'[]'::jsonb) history,
 COALESCE((SELECT jsonb_agg(v) FROM(SELECT e.id,e.actor_id,e.event_type,e.payload,e.created_at FROM vb.task_events e JOIN vb.task_assignments a ON a.id=e.assignment_id WHERE a.task_id=$1 ORDER BY e.created_at DESC)v),'[]'::jsonb) events,
 COALESCE((SELECT jsonb_agg(v) FROM(SELECT * FROM vb.task_requests WHERE task_id=$1 ORDER BY created_at DESC)v),'[]'::jsonb) requests,
 COALESCE((SELECT jsonb_agg(v) FROM(SELECT * FROM vb.clarification_requests WHERE task_id=$1 ORDER BY created_at,id)v),'[]'::jsonb) clarifications,
 COALESCE((SELECT jsonb_agg(v) FROM(SELECT * FROM vb.task_messages WHERE task_id=$1 ORDER BY created_at,id)v),'[]'::jsonb) messages,
 COALESCE((SELECT jsonb_agg(v) FROM(SELECT id,task_revision_id,message_id,locale,consent_at,expires_at,created_at FROM vb.source_recordings WHERE task_id=$1 AND expires_at>now() ORDER BY created_at)v),'[]'::jsonb) recordings,
 COALESCE((SELECT jsonb_agg(v) FROM(SELECT id,caption,created_at FROM vb.completion_photos WHERE task_id=$1 ORDER BY created_at DESC)v),'[]'::jsonb) photos,
 COALESCE((SELECT jsonb_agg(v) FROM(SELECT id,recipient_id,event_type,dispatch_status,delivery_status,last_error FROM vb.outbox WHERE (payload->>'recordId'=$2 OR payload->'voiceJob'->>'taskId'=$2) AND transport='telegram' ORDER BY created_at DESC)v),'[]'::jsonb) jobs`,[id,id])).rows[0]);
 const actorIds=[...new Set([...(activity.history||[]).map((r:any)=>r.actor_id),...(activity.events||[]).map((r:any)=>r.actor_id),...(activity.messages||[]).flatMap((r:any)=>[r.sender_id,r.recipient_id]),...(activity.clarifications||[]).flatMap((r:any)=>[r.requester_id,r.responder_id])].filter(Boolean))];activity.actors=await transaction(p,async db=>(await db.query("SELECT user_id,display_name,'worker' role FROM vb.worker_profiles WHERE organization_id=$1 AND site_id=$2 AND user_id=ANY($3::uuid[]) UNION SELECT user_id,display_name,'contractor' role FROM vb.contractor_profiles WHERE organization_id=$1 AND site_id=$2 AND user_id=ANY($3::uuid[])",[p.organizationId,p.siteId,actorIds])).rows);const {jobs,...visible}=activity;const [messages,notifications]=await Promise.all([withMessageDeliveries(p,visible.messages),recipientNotificationStates(p,jobs)]);return {...visible,messages,notifications};
}

export async function getTask(p:Principal,id:string){return transaction(p,async db=>{const task=await taskDetail(db,id);requireCondition(task,404,'TASK_NOT_FOUND','Task unavailable.');return {...task,site_name:p.name,timezone:p.timezone};});}
export async function getTaskAcrossSites(p:Principal,id:string):Promise<{task:any;principal:Principal}>{
 try{return {task:await getTask(p,id),principal:p};}catch(error){
  if(!(error instanceof AppError&&error.code==='TASK_NOT_FOUND')||p.role==='hospital')throw error;
  for(const site of await authorizedSites(p)){if(site.id===p.siteId)continue;const candidate=await principalAtSite(p,site.id);try{return {task:await getTask(candidate,id),principal:candidate};}catch(e){if(!(e instanceof AppError&&e.code==='TASK_NOT_FOUND'))throw e;}}
  throw error;
 }
}
export async function listWorkers(p:Principal,query='',existingDb?:Db){const read=async(db:Db)=>{
 requireCondition(p.role==='contractor',403,'DIRECTORY_FORBIDDEN','Only site supervisors can search the worker directory.');
 // The authorized directory already verifies active site/org memberships,
 // account status and contractor scope. Reuse that SQL result for the active
 // flag instead of repeating the same security-definer checks for every field.
 // Profile/member RLS remains in force; pending enrollment stays visibly pending.
 return (await demoListQuery(db,p,`SELECT w.id,w.user_id,w.worker_code,w.display_name,w.trade,COALESCE(d.locale,w.locale) locale,w.qualifications,w.available,w.site_id,m.status AS membership_status,(d.id IS NOT NULL) AS membership_active,
 CASE WHEN d.id IS NULL THEN 'SITE_MEMBERSHIP_REQUIRED'
 WHEN NOT w.available THEN 'EXPLICITLY_UNAVAILABLE'
 WHEN EXISTS(SELECT 1 FROM vb.worker_allocation_conflicts(w.organization_id,w.site_id,w.user_id,now(),now()+interval '1 minute',null)) THEN 'EXISTING_TASK_CONFLICT'
 WHEN EXISTS(SELECT 1 FROM vb.availability_periods a WHERE a.organization_id=w.organization_id AND a.worker_user_id=w.user_id AND NOT a.cancelled AND a.starts_at<now()+interval '1 minute' AND a.ends_at>now()) THEN 'EXPLICITLY_UNAVAILABLE'
 WHEN EXISTS(SELECT 1 FROM vb.work_shifts s WHERE s.organization_id=w.organization_id AND s.site_id=w.site_id AND s.worker_user_id=w.user_id AND NOT s.cancelled AND s.starts_at<=now() AND s.ends_at>=now()+interval '1 minute') THEN 'AVAILABLE'
 WHEN EXISTS(SELECT 1 FROM vb.work_shifts s WHERE s.organization_id=w.organization_id AND s.site_id=w.site_id AND s.worker_user_id=w.user_id AND NOT s.cancelled AND (s.starts_at AT TIME ZONE $4)::date=(now() AT TIME ZONE $4)::date) THEN 'OUTSIDE_WORK_SHIFT'
 ELSE 'AVAILABILITY_UNKNOWN' END AS availability_code,now() availability_checked_at
 FROM vb.worker_profiles w LEFT JOIN vb.authorized_worker_directory() d ON d.id=w.id JOIN vb.site_memberships m ON m.organization_id=w.organization_id AND m.site_id=w.site_id AND m.user_id=w.user_id AND m.role='worker'
 WHERE w.organization_id=$1 AND w.site_id=$2 AND (m.status='pending' OR d.id IS NOT NULL) AND (w.display_name ILIKE $3 OR w.worker_code ILIKE $3 OR w.trade ILIKE $3) ORDER BY w.display_name,w.worker_code`,[p.organizationId,p.siteId,'%'+query+'%',p.timezone||'Asia/Kolkata'])).rows;
};return visibleDemoData(p,await(existingDb?read(existingDb):transaction(p,read)));}
export async function listChecklists(p:Principal,existingDb?:Db){const read=async(db:Db)=>(await db.query('SELECT v.*,t.name,t.site_id FROM vb.safety_checklist_versions v JOIN vb.safety_templates t ON t.id=v.template_id AND t.organization_id=v.organization_id WHERE v.organization_id=$1 AND t.organization_id=$1 AND t.site_id=$2 ORDER BY t.name,v.version DESC',[p.organizationId,p.siteId])).rows;return existingDb?read(existingDb):transaction(p,read);}
export async function workspaceSummary(p:Principal){const {workspaceSnapshot}=await import('./live-workspace.ts');return (await workspaceSnapshot(p,false)).data.summary;}
export function wageCalculation(row:{rate_paise:number;regular_minutes:number;overtime_minutes:number;overtime_multiplier_bps:number;paid_recorded_paise:number;basis?:string;standard_day_minutes?:number|null;agreed_task_id?:string|null}){
 requireCondition([row.rate_paise,row.regular_minutes,row.overtime_minutes,row.overtime_multiplier_bps,row.paid_recorded_paise].every(value=>Number.isSafeInteger(value)&&value>=0),422,'INVALID_WAGE_VALUE','Wage inputs must be nonnegative safe integers.');
 const basis=row.basis||'hourly';requireCondition(['hourly','daily','task'].includes(basis),422,'WAGE_BASIS_REQUIRED','Review the saved wage agreement basis.');if(basis==='daily')requireCondition(Number.isInteger(row.standard_day_minutes)&&Number(row.standard_day_minutes)>0,422,'DAILY_POLICY_REQUIRED','A saved daily working-time policy is required.');if(basis==='task')requireCondition(row.agreed_task_id&&row.regular_minutes===0&&row.overtime_minutes===0,422,'TASK_AGREEMENT_REQUIRED','A task wage requires an explicit linked agreement and no hourly minutes.');
 const divisor=BigInt(basis==='daily'?row.standard_day_minutes!:60)*10000n;
 const numerator=BigInt(row.rate_paise)*(BigInt(row.regular_minutes)*10000n+BigInt(row.overtime_minutes)*BigInt(row.overtime_multiplier_bps));
 const rounded=basis==='task'?BigInt(row.rate_paise):(numerator+divisor/2n)/divisor,balance=rounded-BigInt(row.paid_recorded_paise),maximum=BigInt(Number.MAX_SAFE_INTEGER);
 requireCondition(rounded<=maximum&&balance<=maximum&&balance>=-maximum,422,'WAGE_RANGE','The recorded wage exceeds the supported exact integer range.');
 const earned=Number(rounded);
 return {earned_paise:earned,balance_paise:earned-row.paid_recorded_paise,currency:'INR',calculation:'Integer paise; '+basis+' saved rate; overtime multiplier in basis points; nearest-paisa rounding'};
}
export async function listWages(p:Principal,existingDb?:Db){const read=async(db:Db)=>{
 requireCondition(p.role!=='hospital',403,'WAGES_FORBIDDEN','Facility staff cannot access wage records.');
 requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again to view wages securely.');
 return (await demoListQuery(db,p,'SELECT w.*,s.name site_name,profile.display_name,profile.trade,profile.worker_code FROM vb.wages w JOIN vb.sites s ON s.id=w.site_id AND s.organization_id=w.organization_id LEFT JOIN vb.worker_profiles profile ON profile.organization_id=w.organization_id AND profile.site_id=w.site_id AND profile.user_id=w.worker_user_id WHERE w.organization_id=$1 AND w.site_id=$2 ORDER BY w.period DESC,w.id',[p.organizationId,p.siteId])).rows.map(row=>({...row,...wageCalculation(row)}));
};return visibleDemoData(p,await(existingDb?read(existingDb):transaction(p,read)));}
export async function draftAction(p:Principal,type:ActionType,input:unknown,requestId:string,replacesId?:string){
 if(type==='revise_task'&&input&&typeof input==='object'&&'instructionEdits' in input){
  roleGate(p,type);const valid=actionSchemas.revise_task.parse(input),resolved=await getTaskAcrossSites(p,valid.taskId);p=resolved.principal;
  requireCondition(resolved.task.version===valid.expectedVersion,409,'VERSION_CONFLICT','Review the current task before editing instructions.');
  requireCondition(valid.instructions===undefined,422,'INSTRUCTION_PATCH_AMBIGUOUS','Supply either exact passage edits or complete instructions, not both.');
  const {instructionEdits,...fields}=valid;input={...fields,instructions:applyInstructionEdits(resolved.task.instructions,instructionEdits!)};
 }
 // Source bookkeeping follows the instruction text, independently of the
 // account's reply language. Normalize before hashing/review, never after a
 // confirmation and never for a location/schedule-only revision.
 if(['create_task','create_group_task','revise_task'].includes(type)&&input&&typeof input==='object'&&'instructions' in input&&typeof input.instructions==='string')input={...input,sourceLocale:writtenContentLocale(input.instructions)};
 if(input&&typeof input==='object'&&'taskId' in input&&typeof input.taskId==='string'){const resolved=await getTaskAcrossSites(p,input.taskId);p=resolved.principal;}
 if(type==='send_task_message'){
  const v=actionSchemas.send_task_message.parse(input),task=await getTask(p,v.taskId);
  requireCondition(!v.expectedVersion||v.expectedVersion===task.version,409,'VERSION_CONFLICT','Review the current task before messaging.');
  requireCondition(!v.taskRevisionId||v.taskRevisionId===task.current_revision_id,409,'VERSION_CONFLICT','Task revision changed; review a new message preview.');
  input={...v,expectedVersion:task.version,taskRevisionId:task.current_revision_id};
 }
 if(attendanceActions.includes(type))return transaction(p,async db=>{roleGate(p,type);if(replacesId)await cancelDraftInTransaction(db,p,replacesId);const valid=actionSchemas[type].parse(input);const payload=actionSchemas[type].parse({...valid,summary:await attendanceSummary(p,type,valid,db)});const digest=hash(payload);const row=(await db.query('INSERT INTO vb.pending_actions(organization_id,site_id,actor_id,action_type,payload,payload_hash,target_version,facility_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',[p.organizationId,p.siteId,p.id,type,JSON.stringify(payload),digest,'expectedVersion' in payload?payload.expectedVersion:null,p.facilityId])).rows[0];await audit(db,p,'draft.created',row.id,requestId,{actionType:type});return {...row,site_name:p.name,timezone:p.timezone};});
 roleGate(p,type);let payload:any=actionSchemas[type].parse(input);if(type==='report_incident'){payload=incidentInput.parse(payload);if(payload.simulated)assertHospitalSimulation();}if(type==='review_incident')payload=actionSchemas.review_incident.parse({...payload,summary:await incidentReviewSummary(p,payload)});if(attendanceActions.includes(type))payload=actionSchemas[type].parse({...payload,summary:await attendanceSummary(p,type,payload)});if(leaveWageActions.includes(type)&&type!=='apply_leave')payload=actionSchemas[type].parse({...payload,summary:await leaveWageSummary(p,type,payload)});if(P1_ACTION_TYPES.includes(type))payload=actionSchemas[type].parse({...payload,summary:await p1Summary(p,type,payload)});if('procurementId' in payload){const record=await getProcurement(p,payload.procurementId);requireCondition(record.version===payload.expectedVersion,409,'VERSION_CONFLICT','Review the current procurement version.');payload=actionSchemas[type].parse({...payload,summary:procurementSummary(record)});}if(['cancel_unavailability','open_wage_dispute','reply_wage_dispute'].includes(type))payload=actionSchemas[type].parse({...payload,summary:await workforceSummary(p,type,payload)});if('sourceRecordingIds' in payload&&payload.sourceRecordingIds?.length)await validateSourceRecordings(p,payload.sourceRecordingIds);const digest=hash(payload);
 return transaction(p,async db=>{
  if(replacesId)await cancelDraftInTransaction(db,p,replacesId);
  if('taskId' in payload&&payload.taskId)await taskForUpdate(db,p,payload.taskId,'expectedVersion'in payload?payload.expectedVersion:undefined);
  const row=(await db.query('INSERT INTO vb.pending_actions(organization_id,site_id,actor_id,action_type,payload,payload_hash,target_version,facility_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',[p.organizationId,p.siteId,p.id,type,JSON.stringify(payload),digest,'expectedVersion'in payload?payload.expectedVersion:null,p.facilityId])).rows[0];
  await audit(db,p,'draft.created',row.id,requestId,{actionType:type});return {...row,site_name:p.name,timezone:p.timezone};
 });
}
async function cancelDraftInTransaction(db:Db,p:Principal,id:string){
 const existing=(await db.query('SELECT id,consumed_at,cancelled_at,expires_at FROM vb.pending_actions WHERE id=$1 AND actor_id=$2 FOR UPDATE',[id,p.id])).rows[0];
 requireCondition(existing,404,'DRAFT_NOT_FOUND','Active draft unavailable.');
 requireCondition(!existing.consumed_at,409,'ALREADY_COMMITTED','This action was already confirmed and saved. Use revision or correction controls to change it.');
 const already=!!existing.cancelled_at||Date.parse(existing.expires_at)<=Date.now();
 if(!already)await db.query('UPDATE vb.pending_actions SET cancelled_at=now() WHERE id=$1 AND actor_id=$2 AND consumed_at IS NULL',[id,p.id]);
 const sessions=(await db.query("SELECT id,context FROM vb.conversation_sessions WHERE actor_id=$1 AND context->>'pendingActionId'=$2",[p.id,id])).rows;
 for(const s of sessions){const ctx={...s.context};delete ctx.pendingActionId;delete ctx.pendingBinding;ctx.eligibleActionIds=[];if(ctx.proposal?.actionType)delete ctx.proposal;await db.query('UPDATE vb.conversation_sessions SET context=$1,updated_at=now() WHERE id=$2',[JSON.stringify(ctx),s.id]);}
 return {cancelled:true,alreadyCancelled:already,id};
}
export async function cancelDraft(p:Principal,id:string){return transaction(p,db=>cancelDraftInTransaction(db,p,id));}
async function assignableWorker(db:Db,p:Principal,v:any){
 requireCondition(p.siteId,403,'SITE_REQUIRED','A site membership is required.');
 await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+v.workerUserId]);
 const eligibility=await inspectWorker(db,p,v.workerUserId,v.scheduledStart,v.scheduledEnd,v.requiredTrade||'');
 if(!eligibility.eligible)throw Object.assign(new AppError(409,eligibility.reasons[0],availabilityExplanation(eligibility,p.timezone)),{availability:eligibility});
 const worker={user_id:eligibility.userId};
 if(v.clearanceRequired){requireCondition(v.checklistVersionId,400,'CHECKLIST_REQUIRED','Select an approved checklist for clearance-required work.');const list=(await db.query('SELECT id FROM vb.safety_checklist_versions WHERE id=$1 AND organization_id=$2',[v.checklistVersionId,p.organizationId])).rows[0];requireCondition(list,400,'CHECKLIST_UNAVAILABLE','Approved checklist is unavailable.');}
 return worker;
}
export async function validateAssignment(p:Principal,type:'create_task'|'create_group_task',input:unknown){
 const payload=actionSchemas[type].parse(input);
 return transaction(p,async db=>{for(const workerUserId of [...(type==='create_task'?[(payload as any).workerUserId]:(payload as any).workerUserIds)].sort())await assignableWorker(db,p,{...payload,workerUserId});});
}
async function createTask(db:Db,p:Principal,v:any,requestId:string){
 const worker=await assignableWorker(db,p,v);
 const id=randomUUID(),revision=randomUUID(),assignment=randomUUID();
 await db.query('INSERT INTO vb.tasks(id,organization_id,site_id,creator_id,title,instructions,location,scheduled_start,scheduled_end,priority,clearance_required,checklist_version_id,current_revision_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',[id,p.organizationId,p.siteId,p.id,v.title,v.instructions,v.location,v.scheduledStart,v.scheduledEnd,v.priority,v.clearanceRequired,v.checklistVersionId??null,revision]);
 await db.query('INSERT INTO vb.task_versions(id,organization_id,task_id,version,snapshot,actor_id) VALUES($1,$2,$3,1,$4,$5)',[revision,p.organizationId,id,JSON.stringify(v),p.id]);
 await db.query('INSERT INTO vb.task_assignments(id,organization_id,site_id,task_id,worker_user_id) VALUES($1,$2,$3,$4,$5)',[assignment,p.organizationId,p.siteId,id,worker.user_id]);
 await audit(db,p,'task.created',id,requestId,{version:1,assignmentId:assignment});
 await notify(db,p,worker.user_id,'task.assigned',id,'task:'+id+':v1:'+worker.user_id);
 return {record:await taskDetail(db,id),recordType:'task',actionStatus:'committed',notificationStatus:'queued'};
}
async function createGroupTask(db:Db,p:Principal,v:any,requestId:string){for(const id of [...v.workerUserIds].sort())await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+id]);for(const id of v.workerUserIds)await assignableWorker(db,p,{...v,workerUserId:id});const first=await createTask(db,p,{...v,workerUserId:v.workerUserIds[0]},requestId);for(const id of v.workerUserIds.slice(1)){await db.query('INSERT INTO vb.task_assignments(id,organization_id,site_id,task_id,worker_user_id) VALUES($1,$2,$3,$4,$5)',[randomUUID(),p.organizationId,p.siteId,first.record.id,id]);await notify(db,p,id,'task.assigned',first.record.id,'task:'+first.record.id+':v1:'+id);}await audit(db,p,'task.group_assigned',first.record.id,requestId,{workerUserIds:v.workerUserIds,recipientCount:v.workerUserIds.length});return {...first,record:await taskDetail(db,first.record.id),groupAssignment:true};}
async function executeAction(db:Db,p:Principal,type:ActionType,v:any,requestId:string):Promise<any>{
 roleGate(p,type);
 if(['approve_procurement','reject_procurement','cancel_procurement'].includes(type))return executeProcurement(db,p,type,v,requestId);
 if(leaveWageActions.includes(type))return executeLeaveWage(db,p,type,v,requestId);
 if(P1_ACTION_TYPES.includes(type))return executeP1(db,p,type,v,requestId,payload=>executeAction(db,p,'revise_task',payload,requestId));
 if(attendanceActions.includes(type)||type==='open_attendance_dispute')return executeAttendance(db,p,type,v,requestId);
 if(type==='create_group_task')return createGroupTask(db,p,v,requestId);
 if(['set_unavailability','cancel_unavailability','report_attendance','clock_in_attendance','clock_out_attendance','verify_attendance','open_wage_dispute','reply_wage_dispute'].includes(type))return executeWorkforce(db,p,type,v,requestId);
 if(type==='create_task')return createTask(db,p,v,requestId);
 if(type==='report_incident')return reportIncidentInDb(db,p,v,requestId);
 if(type==='review_incident')return reviewIncidentRecord(db,p,v,requestId);
 if(type==='send_site_alert'){
  const recipients=(await db.query('SELECT user_id FROM vb.worker_profiles WHERE organization_id=$1 AND site_id=$2',[p.organizationId,p.siteId])).rows;
  const alert=randomUUID();for(const row of recipients)await notify(db,p,row.user_id,'site.safety_alert',alert,'alert:'+alert+':'+row.user_id,v.message);
  await audit(db,p,'site.alert',alert,requestId,{recipientCount:recipients.length,message:v.message});return {recordId:alert,recordType:'alert',actionStatus:'committed',notificationStatus:'queued',message:v.message};
 }
 if(type==='handover_event'){
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['handover:'+v.handoverId]);
  const h=(await db.query('SELECT * FROM vb.hospital_handovers WHERE id=$1 FOR UPDATE',[v.handoverId])).rows[0];
  requireCondition(h,404,'HANDOVER_NOT_FOUND','Handover unavailable to this facility.');requireCondition(h.facility_id===p.facilityId,403,'FACILITY_FORBIDDEN','Only the assigned facility may respond.');requireCondition(h.version===v.expectedVersion,409,'VERSION_CONFLICT','The handover changed; reload and confirm.');
  const change:Record<string,string>={acknowledge:'acknowledgement',accept:'acceptance',decline:'acceptance',record_transport:'transport',record_arrival:'arrival'};
  const value:Record<string,string>={acknowledge:'acknowledged',accept:'accepted',decline:'declined',record_transport:'verified',record_arrival:'verified'};
  if(v.event==='accept'||v.event==='decline')requireCondition(h.transport==='unknown'&&h.arrival==='unknown',409,'HANDOVER_LOCKED','Transport or arrival is already verified for this handover.');
  if(v.event==='accept')requireCondition(h.acceptance!=='declined',409,'INVALID_HANDOVER_TRANSITION','A declined handover cannot be accepted.');
  if(v.event==='decline')requireCondition(h.acceptance!=='accepted',409,'INVALID_HANDOVER_TRANSITION','An accepted handover cannot be declined.');
  if(v.event==='record_transport')requireCondition(h.acceptance==='accepted'&&v.note,409,'TRANSPORT_EVIDENCE_REQUIRED','Accept the simulated handover and record the verified source before recording transport.');
  if(v.event==='record_arrival')requireCondition(h.transport==='verified'&&v.note,409,'ARRIVAL_EVIDENCE_REQUIRED','Record verified transport and arrival evidence first.');
  if(change[v.event])await db.query(`UPDATE vb.hospital_handovers SET ${change[v.event]}=$1,version=version+1 WHERE id=$2`,[value[v.event],h.id]);
  else requireCondition(v.note,400,'QUESTION_REQUIRED','Enter the information requested.');
  await db.query('INSERT INTO vb.handover_events(organization_id,handover_id,actor_id,event_type,payload) VALUES($1,$2,$3,$4,$5)',[p.organizationId,h.id,p.id,v.event,JSON.stringify({note:v.note??null,simulated:true})]);
  const incident=(await db.query('SELECT reporter_id FROM vb.incidents WHERE id=$1',[h.incident_id])).rows[0];
  const recipients=new Set<string>(incident?[incident.reporter_id]:[]);
  const coordinators=(await db.query('SELECT user_id FROM vb.contractor_profiles WHERE organization_id=$1 AND site_id=$2',[p.organizationId,h.site_id])).rows;
  for(const coordinator of coordinators)recipients.add(coordinator.user_id);
  for(const recipient of recipients)await notify(db,{...p,siteId:h.site_id},recipient,'handover.'+v.event,h.id,'handover:'+h.id+':'+(h.version+1)+':'+v.event+':'+recipient);
  await audit(db,p,'handover.'+v.event,h.id,requestId,{simulated:true});return {record:(await db.query('SELECT * FROM vb.hospital_handovers WHERE id=$1',[h.id])).rows[0],recordType:'handover',actionStatus:'committed'};
 }
 if(type==='request_clarification'){
  const recipients=new Set<string>();
  if(v.taskId){const t=await taskForUpdate(db,p,v.taskId);requireCondition(t.site_id===p.siteId,403,'SITE_FORBIDDEN','Task is outside the active site.');if(p.role==='worker')recipients.add(t.creator_id);else for(const a of (await db.query('SELECT worker_user_id FROM vb.task_assignments WHERE task_id=$1',[t.id])).rows)recipients.add(a.worker_user_id);}
  else{const incident=(await db.query('SELECT id,reporter_id FROM vb.incidents WHERE id=$1',[v.incidentId])).rows[0];requireCondition(incident,404,'INCIDENT_NOT_FOUND','Incident unavailable.');recipients.add(incident.reporter_id);}
  const scopeSite=p.siteId??(v.incidentId?(await db.query('SELECT site_id FROM vb.incidents WHERE id=$1',[v.incidentId])).rows[0]?.site_id:null);
  const row=(await db.query('INSERT INTO vb.clarification_requests(organization_id,site_id,task_id,incident_id,requester_id,question,requester_facility_id,source_locale) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',[p.organizationId,scopeSite,v.taskId??null,v.incidentId??null,p.id,v.question,p.facilityId,p.locale])).rows[0];
  const supervisors=(await db.query('SELECT user_id FROM vb.contractor_profiles WHERE organization_id=$1 AND site_id=$2',[p.organizationId,scopeSite])).rows;for(const supervisor of supervisors)recipients.add(supervisor.user_id);recipients.delete(p.id);
  for(const recipient of recipients)await notify(db,{...p,siteId:scopeSite},recipient,'clarification.requested',row.id,'clarification:'+row.id+':requested:'+recipient);
  await audit(db,p,'clarification.requested',row.id,requestId);return {record:row,recordType:'clarification',actionStatus:'committed'};
 }
 if(type==='reply_clarification'){
  const row=(await db.query("UPDATE vb.clarification_requests SET response=$1,responder_id=$2,state='answered',responded_at=now(),response_locale=$4 WHERE id=$3 AND state='open' RETURNING *",[v.response,p.id,v.clarificationId,p.locale])).rows[0];
  requireCondition(row,404,'QUESTION_UNAVAILABLE','Open question unavailable to your scope.');await notify(db,{...p,siteId:row.site_id},row.requester_id,'clarification.answered',row.id,'clarification:'+row.id+':answered',null,row.requester_facility_id);await audit(db,p,'clarification.answered',row.id,requestId);return {record:row,recordType:'clarification',actionStatus:'committed'};
 }
 const task=await taskForUpdate(db,p,v.taskId,v.expectedVersion);
 requireCondition(!task.cancelled,409,'TASK_CANCELLED','This task is cancelled.');
 if(type==='revise_task'||type==='cancel_task'){
  const previous=(await db.query('SELECT snapshot FROM vb.task_versions WHERE id=$1',[task.current_revision_id])).rows[0]?.snapshot;
  const snapshot={sourceUtterance:v.sourceUtterance||previous?.sourceUtterance,originalSchedule:v.originalSchedule||previous?.originalSchedule,sourceLocale:v.instructions?(v.sourceLocale||'en'):(previous?.sourceLocale||'en'),title:v.title??task.title,instructions:v.instructions??task.instructions,location:v.location??task.location,scheduledStart:v.scheduledStart??task.scheduled_start,scheduledEnd:v.scheduledEnd??task.scheduled_end,checklistVersionId:v.checklistVersionId??task.checklist_version_id,cancelled:type==='cancel_task'};
  requireCondition(Date.parse(snapshot.scheduledEnd)>Date.parse(snapshot.scheduledStart),400,'INVALID_SCHEDULE','End time must be after start time.');
  if(type==='revise_task'){
   requireCondition(!(await db.query("SELECT 1 FROM vb.task_assignments WHERE task_id=$1 AND state IN ('submitted','completed') LIMIT 1",[task.id])).rowCount,409,'TASK_LIFECYCLE_LOCKED','Submitted or completed work requires review or rework before an instruction revision.');
   const workers=(await db.query('SELECT worker_user_id FROM vb.task_assignments WHERE task_id=$1 ORDER BY worker_user_id',[task.id])).rows;
   for(const worker of workers){
    if(+new Date(snapshot.scheduledStart)!==+new Date(task.scheduled_start)||+new Date(snapshot.scheduledEnd)!==+new Date(task.scheduled_end)){const eligible=await inspectWorker(db,p,worker.worker_user_id,snapshot.scheduledStart,snapshot.scheduledEnd,'',task.id);if(!eligible.eligible)throw Object.assign(new AppError(409,eligible.reasons[0],availabilityExplanation(eligible,p.timezone)),{availability:eligible});}
    await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[p.organizationId+':'+worker.worker_user_id]);
    const conflict=(await db.query("SELECT a.id FROM vb.task_assignments a JOIN vb.tasks t ON t.id=a.task_id WHERE a.organization_id=$1 AND a.worker_user_id=$2 AND t.id<>$5 AND a.state NOT IN ('cancelled','completed') AND NOT t.cancelled AND t.scheduled_start<$4::timestamptz AND t.scheduled_end>$3::timestamptz LIMIT 1",[p.organizationId,worker.worker_user_id,snapshot.scheduledStart,snapshot.scheduledEnd,task.id])).rows[0];
    requireCondition(!conflict,409,'SCHEDULE_CONFLICT','This revision overlaps another active assignment.');
    const unavailable=(await db.query('SELECT 1 FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled AND starts_at<$3 AND ends_at>$2 LIMIT 1',[worker.worker_user_id,snapshot.scheduledStart,snapshot.scheduledEnd])).rowCount;
    requireCondition(!unavailable,409,'WORKER_UNAVAILABLE_PERIOD','This revision overlaps an unavailable period.');
    requireCondition(!await shiftConflict(db,p,worker.worker_user_id,snapshot.scheduledStart,snapshot.scheduledEnd),409,'OUTSIDE_SHIFT','This revision is outside the planned shift.');
   }
  }
  const revision=randomUUID();
  await db.query('INSERT INTO vb.task_versions(id,organization_id,task_id,version,snapshot,actor_id) VALUES($1,$2,$3,$4,$5,$6)',[revision,p.organizationId,task.id,task.version+1,JSON.stringify(snapshot),p.id]);
  await db.query('UPDATE vb.tasks SET title=$1,instructions=$2,location=$3,scheduled_start=$4,scheduled_end=$5,checklist_version_id=$6,cancelled=$7,current_revision_id=$8,version=version+1,updated_at=now() WHERE id=$9',[snapshot.title,snapshot.instructions,snapshot.location,snapshot.scheduledStart,snapshot.scheduledEnd,snapshot.checklistVersionId,snapshot.cancelled,revision,task.id]);
  if(type==='cancel_task')await db.query("UPDATE vb.task_assignments SET state='cancelled',version=version+1 WHERE task_id=$1 AND state NOT IN ('completed','cancelled')",[task.id]);
  const recipients=(await db.query('SELECT worker_user_id FROM vb.task_assignments WHERE task_id=$1',[task.id])).rows;
  for(const row of recipients)await notify(db,p,row.worker_user_id,type==='cancel_task'?'task.cancelled':'task.revised',task.id,'task:'+task.id+':v'+(task.version+1)+':'+row.worker_user_id);
  await audit(db,p,type,task.id,requestId,{version:task.version+1});return {record:await taskDetail(db,task.id),recordType:'task',actionStatus:'committed',notificationStatus:'queued'};
 }
 const assignment=(await db.query('SELECT * FROM vb.task_assignments WHERE id=$1 AND task_id=$2 FOR UPDATE',[v.assignmentId,task.id])).rows[0];
 requireCondition(assignment,404,'ASSIGNMENT_NOT_FOUND','Assignment unavailable.');
 if(workerActions.has(type))requireCondition(assignment.worker_user_id===p.id,403,'ASSIGNMENT_FORBIDDEN','Only the assigned worker can perform this action.');
 if(type==='assess_safety'){
  const checklist=(await db.query('SELECT * FROM vb.safety_checklist_versions WHERE id=$1',[task.checklist_version_id])).rows[0];requireCondition(checklist,409,'CHECKLIST_REQUIRED','No approved checklist is attached.');
  const assessment=assessTeachback(v.statement,checklist.required_concepts as string[]);
  await db.query('INSERT INTO vb.safety_assessments(organization_id,assignment_id,task_revision_id,checklist_version_id,concepts_found,result,statement,evidence,review_status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[p.organizationId,assignment.id,task.current_revision_id,task.checklist_version_id,JSON.stringify(assessment.found),assessment.result,v.statement,JSON.stringify(assessment.evidence),assessment.reviewStatus]);
  await audit(db,p,'safety.comprehension',assignment.id,requestId,{result:assessment.result,statementHash:assessment.statementHash});return {recordType:'assessment',actionStatus:'committed',result:assessment.result,missingConcepts:assessment.missing,reviewStatus:assessment.reviewStatus,physicalClearanceGranted:false};
 }
 if(type==='approve_clearance'){
  requireCondition(v.taskRevisionId===task.current_revision_id&&v.checklistVersionId===task.checklist_version_id,409,'STALE_CLEARANCE','Review the latest task and approved checklist before approval.');
  await db.query('INSERT INTO vb.safety_clearances(organization_id,assignment_id,task_revision_id,checklist_version_id,supervisor_id) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[p.organizationId,assignment.id,task.current_revision_id,task.checklist_version_id,p.id]);
  await audit(db,p,'safety.clearance_approved',assignment.id,requestId,{taskRevisionId:task.current_revision_id,checklistVersionId:task.checklist_version_id});return {record:await taskDetail(db,task.id),recordType:'task',actionStatus:'committed'};
 }
 if(type==='revoke_clearance'){
  await db.query("UPDATE vb.safety_clearances SET status='revoked',revoked_at=now(),revocation_reason=$1 WHERE assignment_id=$2 AND status='approved'",[v.reason,assignment.id]);
  if(assignment.state==='in_progress')await db.query("UPDATE vb.task_assignments SET state='paused',version=version+1 WHERE id=$1",[assignment.id]);
  await audit(db,p,'safety.clearance_revoked',assignment.id,requestId);return {record:await taskDetail(db,task.id),recordType:'task',actionStatus:'committed'};
 }
 const target:Record<string,string>={acknowledge_task:'acknowledged',start_task:'in_progress',pause_task:'paused',report_blocker:'blocked',submit_completion:'submitted',verify_completion:'completed',request_rework:'in_progress'};
 requireCondition(target[type],400,'UNKNOWN_ACTION','Unknown task action.');
 const next=target[type];
 const allowed:Record<string,string[]>={acknowledge_task:['assigned','paused','blocked','acknowledged'],start_task:['acknowledged','paused','blocked'],pause_task:['in_progress'],report_blocker:['in_progress'],submit_completion:['in_progress'],verify_completion:['submitted'],request_rework:['submitted']};
 requireCondition(allowed[type].includes(assignment.state),409,'INVALID_STATE_TRANSITION','This action is not valid for the current assignment state.');
 await db.query('UPDATE vb.task_assignments SET state=$1,acknowledged_version=$2,version=version+1 WHERE id=$3',[next,type==='acknowledge_task'?task.version:assignment.acknowledged_version,assignment.id]);
 let wageAllocation:any=null;if(type==='submit_completion'||type==='verify_completion'){const allocation=await queueWageAllocation(db,p,task,assignment.worker_user_id,requestId);if(allocation)wageAllocation={id:allocation.id,state:allocation.state};}
 await db.query('INSERT INTO vb.task_events(organization_id,assignment_id,event_type,actor_id,payload) VALUES($1,$2,$3,$4,$5)',[p.organizationId,assignment.id,type,p.id,JSON.stringify({note:v.reason??v.note??null,taskVersion:task.version})]);
 await audit(db,p,type,assignment.id,requestId,{taskVersion:task.version});
 const recipient=p.role==='worker'?task.creator_id:assignment.worker_user_id;
 await notify(db,p,recipient,'task.'+next,task.id,'assignment:'+assignment.id+':'+(assignment.version+1));
 return {record:await taskDetail(db,task.id),recordType:'task',actionStatus:'committed',notificationStatus:'queued',wageAllocation};
}
type ConfirmationContext={sessionId:string;generation?:number;originSiteId?:string|null};
const confirming=new Map<string,{digest:string;work:Promise<Awaited<ReturnType<typeof confirmActionOnce>>>}>();
export async function confirmAction(p:Principal,id:string,version:number,payloadHash:string,key:string|undefined,requestId:string,conversation?:ConfirmationContext){
 // Coalesce identical in-process retries instead of using another connection
 // to wait on our own transaction. PostgreSQL remains authoritative across
 // processes and after restart. Scope/conversation checks are never shared
 // between different authorization contexts.
 const scopeKey=JSON.stringify([p.id,p.organizationId,p.siteId,p.facilityId,p.role,key,conversation||null]);
 if(!key)return confirmActionOnce(p,id,version,payloadHash,key,requestId,conversation);
 const digest=hash({id,version,payloadHash}),existing=confirming.get(scopeKey);
 if(existing){requireCondition(existing.digest===digest,409,'IDEMPOTENCY_PAYLOAD_MISMATCH','This key was already used for a different request.');return {...await existing.work,replayed:true};}
 const work=confirmActionOnce(p,id,version,payloadHash,key,requestId,conversation);confirming.set(scopeKey,{digest,work});
 try{return await work;}finally{if(confirming.get(scopeKey)?.work===work)confirming.delete(scopeKey);}
}
async function confirmActionOnce(p:Principal,id:string,version:number,payloadHash:string,key:string|undefined,requestId:string,conversation?:ConfirmationContext){const outcome=await transaction(p,async db=>{
  const authorizationDraft=(await db.query('SELECT action_type,site_id,facility_id FROM vb.pending_actions WHERE id=$1 AND actor_id=$2',[id,p.id])).rows[0];
 requireCondition(authorizationDraft,404,'DRAFT_NOT_FOUND','Draft unavailable in your scope.');
 if(authorizationDraft.site_id!==p.siteId&&authorizationDraft.site_id){p=await principalAtSite(p,authorizationDraft.site_id,db);await db.query("SELECT set_config('app.site_id',$1,true)",[p.siteId||'']);}requireCondition(authorizationDraft.facility_id===p.facilityId,403,'DRAFT_SCOPE_CHANGED','Return to the reviewed workspace.');
 // Keep the reviewed conversation binding stable until the business commit.
 if(conversation){if(conversation.originSiteId&&conversation.originSiteId!==p.siteId){await principalAtSite(p,conversation.originSiteId,db);await db.query("SELECT set_config('app.site_id',$1,true)",[conversation.originSiteId]);}const row=(await db.query('SELECT context FROM vb.conversation_sessions WHERE id=$1 AND actor_id=$2 AND organization_id=$3 AND site_id IS NOT DISTINCT FROM $4 AND facility_id IS NOT DISTINCT FROM $5 AND expires_at>now() FOR UPDATE',[conversation.sessionId,p.id,p.organizationId,conversation.originSiteId===undefined?p.siteId:conversation.originSiteId,p.facilityId])).rows[0];const c=row?.context;requireCondition(c&&(conversation.originSiteId===undefined||conversation.originSiteId===p.siteId||c.assignmentSiteId===p.siteId)&&c.pendingActionId===id&&c.pendingBinding?.id===id&&c.pendingBinding?.version===version&&c.pendingBinding?.payloadHash===payloadHash&&new Set(c.eligibleActionIds||[id]).size===1&&(conversation.generation===undefined||c.turnGeneration===conversation.generation),409,'PREVIEW_CHANGED','The preview changed. Review it again.');await db.query("SELECT set_config('app.site_id',$1,true)",[p.siteId||'']);}

 roleGate(p,authorizationDraft.action_type as ActionType);
 return idempotent(db,p,'action.confirm',key,{id,version,payloadHash},async()=>{
 const draft=(await db.query('SELECT * FROM vb.pending_actions WHERE id=$1 AND actor_id=$2 FOR UPDATE',[id,p.id])).rows[0];
 requireCondition(draft,404,'DRAFT_NOT_FOUND','Draft unavailable in your scope.');
 requireCondition(!draft.consumed_at&&!draft.cancelled_at&&Date.parse(draft.expires_at)>Date.now(),409,'STALE_CONFIRMATION','This draft is consumed, cancelled or expired. Create a new preview.');
 requireCondition(draft.version===version&&draft.payload_hash===payloadHash,409,'DRAFT_CHANGED','Draft changed; review the current preview.');
 const type=draft.action_type as ActionType;requireCondition(type in actionSchemas,400,'UNKNOWN_ACTION','Action type is not allowed.');
 const payload=actionSchemas[type].parse(draft.payload);
 const body=await executeAction(db,p,type,payload,requestId);
 if('sourceRecordingIds' in payload&&payload.sourceRecordingIds?.length){const record=(body as any).record;const task=(body as any).recordType==='task'?record:(body as any).recordType==='task_message'?await taskDetail(db,record.task_id):null;if(task)await bindSourceRecordings(db,p,payload.sourceRecordingIds,task,(body as any).recordType==='task_message'?record.id:undefined);}
 await db.query('UPDATE vb.pending_actions SET consumed_at=now() WHERE id=$1',[id]);return {status:200,body:{...body,actionType:type,pendingActionId:id}};
});});return {...outcome,commitObservedAt:Date.now()};}
export async function listClarifications(p:Principal,existingDb?:Db){const read=async(db:Db)=>{
 // Bound the scan before evaluating joined record policies. Forced RLS still
 // decides visibility, including facility-bound incident questions.
 const clarifications=(await demoListQuery(db,p,"SELECT c.*,COALESCE(wp.display_name,cp.display_name) AS requester_name,t.title AS task_title,s.name AS site_name,'clarification'::text AS source_kind,NULL::int AS task_version,t.current_revision_id AS task_revision_id,NULL::int AS dispute_version,NULL::uuid AS recording_id,NULL::uuid AS reply_id FROM vb.clarification_requests c LEFT JOIN vb.worker_profiles wp ON wp.organization_id=c.organization_id AND wp.site_id=c.site_id AND wp.user_id=c.requester_id LEFT JOIN vb.contractor_profiles cp ON cp.organization_id=c.organization_id AND cp.site_id=c.site_id AND cp.user_id=c.requester_id LEFT JOIN vb.tasks t ON t.id=c.task_id LEFT JOIN vb.sites s ON s.id=c.site_id WHERE c.organization_id=$1"+(p.role==='hospital'?'':' AND c.site_id=$2')+" ORDER BY c.created_at DESC",p.role==='hospital'?[p.organizationId]:[p.organizationId,p.siteId])).rows;
 const taskMessages=(await demoListQuery(db,p,"SELECT tm.id,tm.organization_id,tm.site_id,tm.task_id,NULL::uuid AS incident_id,tm.sender_id AS requester_id,tm.text AS question,reply.text AS response,CASE WHEN reply.id IS NOT NULL THEN 'answered' ELSE 'open' END AS state,tm.created_at,reply.created_at AS responded_at,COALESCE(tm.sender_name,wp.display_name) AS requester_name,t.title AS task_title,s.name AS site_name,'task_message'::text AS source_kind,t.version AS task_version,t.current_revision_id AS task_revision_id,NULL::int AS dispute_version,sr.id AS recording_id,reply.id AS reply_id FROM vb.task_messages tm JOIN vb.tasks t ON t.id=tm.task_id LEFT JOIN vb.sites s ON s.id=tm.site_id LEFT JOIN vb.worker_profiles wp ON wp.organization_id=tm.organization_id AND wp.site_id=tm.site_id AND wp.user_id=tm.sender_id LEFT JOIN LATERAL (SELECT id FROM vb.source_recordings r WHERE r.message_id=tm.id ORDER BY r.created_at DESC LIMIT 1) sr ON true LEFT JOIN LATERAL (SELECT m2.id,m2.text,m2.created_at FROM vb.task_messages m2 WHERE m2.task_id=tm.task_id AND m2.sender_id<>tm.sender_id AND m2.created_at>tm.created_at ORDER BY m2.created_at DESC LIMIT 1) reply ON true WHERE tm.organization_id=$1 AND tm.site_id=$2 AND tm.sender_id<>t.creator_id ORDER BY tm.created_at DESC LIMIT 50",[p.organizationId,p.siteId])).rows;
 const wageDisputes=p.role==='hospital'?[]:(await demoListQuery(db,p,"SELECT wd.id,wd.organization_id,wd.site_id,NULL::uuid AS task_id,NULL::uuid AS incident_id,wd.worker_user_id AS requester_id,wd.statement AS question,wd.response,CASE WHEN wd.state='open' THEN 'open' ELSE 'answered' END AS state,wd.created_at,wd.updated_at AS responded_at,wp.display_name AS requester_name,NULL::text AS task_title,s.name AS site_name,'wage_dispute'::text AS source_kind,NULL::int AS task_version,NULL::uuid AS task_revision_id,wd.version AS dispute_version,NULL::uuid AS recording_id,NULL::uuid AS reply_id FROM vb.wage_disputes wd LEFT JOIN vb.worker_profiles wp ON wp.organization_id=wd.organization_id AND wp.site_id=wd.site_id AND wp.user_id=wd.worker_user_id LEFT JOIN vb.sites s ON s.id=wd.site_id WHERE wd.organization_id=$1 AND wd.site_id=$2 ORDER BY wd.created_at DESC LIMIT 50",[p.organizationId,p.siteId])).rows;
 return [...clarifications,...taskMessages,...wageDisputes].sort((a,b)=>Date.parse(String(b.created_at))-Date.parse(String(a.created_at)));
};return visibleDemoData(p,await(existingDb?read(existingDb):transaction(p,read)));}
export async function listNotifications(p:Principal){return transaction(p,async db=>({notifications:(await demoListQuery(db,p,'SELECT * FROM vb.notifications ORDER BY created_at DESC LIMIT 100')).rows,deliveries:(await demoListQuery(db,p,"SELECT id,payload->>'recordId' AS record_ref,event_type,dispatch_status,delivery_status,provider_message_id,CASE WHEN provider_message_id LIKE 'inapp:%' THEN 'in_app' WHEN transport='telegram' THEN 'telegram' ELSE 'historical' END AS channel,attempt_count,last_error,created_at FROM vb.outbox ORDER BY created_at DESC LIMIT 100")).rows})).then(data=>visibleDemoData(p,data));}
export async function listIncidents(p:Principal,existingDb?:Db){const read=async(db:Db)=>{
 // Facility accounts have no selected site; retain their facility-scoped queue.
 const incidents=(await demoListQuery(db,p,"SELECT i.*,s.name AS site_name,s.timezone AS timezone FROM vb.incidents i JOIN vb.sites s ON s.id=i.site_id AND s.organization_id=i.organization_id WHERE i.organization_id=$1"+(p.role==='hospital'?'':' AND i.site_id=$2')+" ORDER BY i.created_at DESC",p.role==='hospital'?[p.organizationId]:[p.organizationId,p.siteId])).rows,handovers=hospitalSimulationEnabled()?(await demoListQuery(db,p,"SELECT * FROM vb.hospital_handovers WHERE organization_id=$1 AND "+(p.role==='hospital'?'facility_id':'site_id')+"=$2 ORDER BY created_at DESC",[p.organizationId,p.role==='hospital'?p.facilityId:p.siteId])).rows:[];
 if(handovers.length){const ids=handovers.map(h=>h.id),events=(await db.query('SELECT id,handover_id,event_type,payload,created_at FROM vb.handover_events WHERE handover_id=ANY($1::uuid[]) ORDER BY created_at,id',[ids])).rows,facilities=(await db.query('SELECT id,name FROM vb.facilities WHERE id=ANY($1::uuid[])',[handovers.map(h=>h.facility_id)])).rows,transfers=(await db.query('SELECT * FROM vb.handover_transfers WHERE source_handover_id=ANY($1::uuid[]) OR destination_handover_id=ANY($1::uuid[]) ORDER BY created_at',[ids])).rows;
 for(const h of handovers){h.facility_name=facilities.find(f=>f.id===h.facility_id)?.name||null;h.events=events.filter(e=>e.handover_id===h.id);h.transfers=transfers.filter(t=>t.source_handover_id===h.id||t.destination_handover_id===h.id);}}
 return {incidents:await projectIncidentHistory(db,p,incidents),handovers};};return visibleDemoData(p,await(existingDb?read(existingDb):transaction(p,read)));}
export async function reportIncident(p:Principal,input:any,key:string|undefined,requestId:string){const value=incidentInput.parse(input);if(value.simulated)assertHospitalSimulation();return transaction(p,async db=>idempotent(db,p,'incident.report',key,value,async()=>({status:201,body:await reportIncidentInDb(db,p,value,requestId)})));}
async function reportIncidentInDb(db:Db,p:Principal,input:any,requestId:string){return reportIncidentRecord(db,p,input,requestId);}
