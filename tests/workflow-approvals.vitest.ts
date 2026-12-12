import fs from 'node:fs';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {afterAll,expect,it} from 'vitest';
import {securityPrincipal} from './helpers/audit-security.ts';
import {transaction,closePool} from '../server/db.ts';
import {env,ssl} from '../server/config.ts';
import {draftAction,confirmAction,getTask,getTaskActivity} from '../server/domain.ts';
import {startConversation} from '../server/voice-actions.ts';
import {appendConversation,conversationHistory} from '../server/conversation-history.ts';
import {retainRecording,originalRecording} from '../server/source-recordings.ts';
import {workerAvailability} from '../server/worker-availability.ts';
import {listAllocations,listLeave} from '../server/leave-wages.ts';
import {leaveVoicePlan} from '../server/leave-voice.ts';
afterAll(closePool);
it('Hindi two-day leave preserves dates while asking only for a reason; follow-up completes the proposal',()=>{
 const now=new Date('2026-12-06T07:00:00Z'),first=leaveVoicePlan('मुझे कल से दो दिन की छुट्टी चाहिए','hi','Asia/Kolkata',undefined,now)!;
 expect(first.question).toBe('छुट्टी का कारण क्या है?');expect(first.slots.startsAt).toBe('2026-12-06T18:30:00.000Z');expect(first.slots.endsAt).toBe('2026-12-08T18:30:00.000Z');
 const second=leaveVoicePlan('मेरी तबीयत ठीक नहीं है','hi','Asia/Kolkata',first,now)!;expect(second.slots.reason).toBe('मेरी तबीयत ठीक नहीं है');expect(second.slots.startsAt).toBe(first.slots.startsAt);expect(second.question).toBeUndefined();
});
it.skipIf(env.VB_AUDIT_ISOLATED!=='true')('private assistant history is permanent, attributable, idempotent and inaccessible to the task supervisor',async()=>{
 const p=await securityPrincipal('rahul-painter'),other=await securityPrincipal('contractor'),session=await startConversation(p,true),key=randomUUID();
 await Promise.all([appendConversation(p,session.sessionId,key,'user','hi','मेरे वेतन के बारे में निजी प्रश्न'),appendConversation(p,session.sessionId,key,'user','hi','मेरे वेतन के बारे में निजी प्रश्न')]);
 expect((await conversationHistory(p,session.sessionId)).filter(r=>r.role==='user')).toHaveLength(1);expect(await conversationHistory(other,session.sessionId)).toEqual([]);
 await transaction(p,db=>db.query("UPDATE vb.conversation_sessions SET expires_at=now()-interval '1 day',context='{}' WHERE id=$1",[session.sessionId]));expect(await conversationHistory(p,session.sessionId)).toHaveLength(1);
 await expect(transaction(p,db=>db.query("UPDATE vb.conversation_messages SET text='replacement' WHERE session_id=$1",[session.sessionId]))).rejects.toBeTruthy();
},90000);
it.skipIf(env.VB_AUDIT_ISOLATED!=='true')('approved leave preserves existing work, blocks future overlap, and concurrent duplicate requests cannot be committed',async()=>{
 const p=await securityPrincipal('contractor'),w=await securityPrincipal('rahul-painter'),other=await securityPrincipal('rahul-mason');
 const start=new Date(Date.now()+(9000+Math.floor(Math.random()*200))*86400000);start.setUTCHours(4,0,0,0);const end=new Date(+start+3600000);
 const act=async(actor:any,type:any,v:any)=>{const d=await draftAction(actor,type,v,randomUUID());return (await confirmAction(actor,d.id,d.version,d.payload_hash,randomUUID(),randomUUID())).body.record;};
 const shift=await act(p,'create_shift',{workerUserId:w.id,startsAt:start.toISOString(),endsAt:end.toISOString(),label:'Isolated leave conflict evidence'});let task:any;
 try{
  task=await act(p,'create_task',{workerUserId:w.id,title:'Isolated leave conflict',instructions:'Retain this assignment when leave is approved.',location:'Isolated fixture',scheduledStart:start.toISOString(),scheduledEnd:end.toISOString(),clearanceRequired:false});
  const input={startsAt:start.toISOString(),endsAt:end.toISOString(),scope:'organization',durationKind:'partial_day',reason:'Isolated leave acceptance',originalText:'Isolated leave acceptance',locale:'en'};
  const results=await Promise.allSettled([act(w,'apply_leave',input),act(w,'apply_leave',input)]);expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);let leave=(results.find(r=>r.status==='fulfilled') as PromiseFulfilledResult<any>).value;const clarification=await act(p,'review_leave',{leaveId:leave.id,expectedVersion:leave.version,decision:'clarification_requested',response:'Please confirm this is a personal absence.'});leave=await act(w,'reply_leave_clarification',{leaveId:leave.id,expectedVersion:clarification.version,response:'Confirmed: personal absence, original dates unchanged.'});expect(leave.state).toBe('pending');
  await expect(transaction(w,db=>db.query("UPDATE vb.leave_requests SET state='approved' WHERE id=$1",[leave.id]))).rejects.toBeTruthy();
  const approved=await act(p,'review_leave',{leaveId:leave.id,expectedVersion:leave.version,decision:'approved',response:'Existing assignment remains for explicit rescheduling.'});expect(approved.state).toBe('approved');expect((await getTask(p,task.id)).cancelled).toBe(false);
  expect((await listLeave(p)).find(r=>r.id===leave.id).conflicts.some((t:any)=>t.task_id===task.id)).toBe(true);
  expect((await workerAvailability(p,w.id,start.toISOString(),end.toISOString())).reasons).toContain('ON_LEAVE');expect((await listLeave(other)).some(r=>r.id===leave.id)).toBe(false);
 }finally{if(task)await act(p,'cancel_task',{taskId:task.id,expectedVersion:task.version,reason:'Isolated leave acceptance complete; preserve history.'});await act(p,'cancel_shift',{shiftId:shift.id,expectedVersion:shift.version,reason:'Isolated leave acceptance complete.'});}
},180000);
it.skipIf(env.VB_AUDIT_ISOLATED!=='true')('two completed hourly tasks do not multiply hourly entitlement, task agreement approval is distinct from payment, and original audio survives a revision privately',async()=>{
 const p=await securityPrincipal('contractor'),w=await securityPrincipal('rahul-painter'),other=await securityPrincipal('rahul-mason'),admin=new pg.Client({connectionString:env.DATABASE_URL,ssl});await admin.connect();
 const start=new Date(Date.now()+(7000+Math.floor(Math.random()*200))*86400000);start.setUTCHours(4,0,0,0);const date=new Intl.DateTimeFormat('en-CA',{timeZone:p.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(start),end=new Date(+start+2*3600000),taskStart=new Date(+start+86400000),taskDate=new Intl.DateTimeFormat('en-CA',{timeZone:p.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(taskStart),wageId=randomUUID();
 const act=async(actor:any,type:any,v:any)=>{const d=await draftAction(actor,type,v,randomUUID());return (await confirmAction(actor,d.id,d.version,d.payload_hash,randomUUID(),randomUUID())).body.record;};
 const tasks:any[]=[];const shifts:any[]=[];
 try{
  await admin.query("INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,verification,verifier_id) VALUES($1,$2,$3,$4,$5,'present',120,'self_reported',NULL)",[randomUUID(),p.organizationId,p.siteId,w.id,date]);
  const attendance=await transaction(w,async db=>(await db.query('SELECT id,version FROM vb.attendance WHERE work_date=$1 AND worker_user_id=$2',[date,w.id])).rows[0]);await act(p,'verify_attendance',{attendanceId:attendance.id,expectedVersion:attendance.version});
  shifts.push(await act(p,'create_shift',{workerUserId:w.id,startsAt:start.toISOString(),endsAt:end.toISOString(),label:'Isolated wage allocation evidence'}));
  shifts.push(await act(p,'create_shift',{workerUserId:w.id,startsAt:taskStart.toISOString(),endsAt:new Date(+taskStart+3600000).toISOString(),label:'Isolated piece-rate task shift'}));
  const source=await retainRecording(p,fs.readFileSync('artifacts/audio/groq-test.wav'),'en',true);
  for(let i=0;i<2;i++){
   let task=await act(p,'create_task',{workerUserId:w.id,title:'Isolated hourly task '+i,instructions:'Synthetic fixture instruction; no real work.',location:'Isolated room',scheduledStart:new Date(+start+i*3600000).toISOString(),scheduledEnd:new Date(+start+(i+1)*3600000).toISOString(),clearanceRequired:false,...(!i?{sourceRecordingIds:[source]}:{})});tasks.push(task);
   if(!i){expect((await originalRecording(w,source)).bytes.length).toBeGreaterThan(44);await expect(originalRecording(other,source)).rejects.toMatchObject({code:'RECORDING_UNAVAILABLE'});task=await act(p,'revise_task',{taskId:task.id,expectedVersion:task.version,instructions:'Revised synthetic instruction.'});tasks[i]=task;expect((await originalRecording(w,source)).bytes.length).toBeGreaterThan(44);expect((await getTaskActivity(w,task.id)).recordings.some((r:any)=>r.id===source&&r.task_revision_id!==task.current_revision_id)).toBe(true);}
   const assignment=task.assignments[0];await act(w,'acknowledge_task',{taskId:task.id,expectedVersion:task.version,assignmentId:assignment.id});await act(w,'start_task',{taskId:task.id,expectedVersion:task.version,assignmentId:assignment.id});await act(w,'submit_completion',{taskId:task.id,expectedVersion:task.version,assignmentId:assignment.id});
  }
  expect((await listAllocations(w)).filter(r=>r.period===date)).toHaveLength(0);
  const pieceTask=await act(p,'create_task',{workerUserId:w.id,title:'Isolated piece-rate task',instructions:'Synthetic piece-rate fixture.',location:'Isolated room',scheduledStart:taskStart.toISOString(),scheduledEnd:new Date(+taskStart+3600000).toISOString(),clearanceRequired:false});tasks.push(pieceTask);
  await admin.query("INSERT INTO vb.wages(id,organization_id,site_id,worker_user_id,period,basis,agreed_task_id,rate_paise,regular_minutes,overtime_minutes,paid_recorded_paise,policy_label) VALUES($1,$2,$3,$4,$5,'task',$6,20000,0,0,0,'Isolated piece-rate task agreement')",[wageId,p.organizationId,p.siteId,w.id,taskDate,pieceTask.id]);
  const pa=pieceTask.assignments[0];await act(w,'acknowledge_task',{taskId:pieceTask.id,expectedVersion:pieceTask.version,assignmentId:pa.id});await act(w,'start_task',{taskId:pieceTask.id,expectedVersion:pieceTask.version,assignmentId:pa.id});await act(w,'submit_completion',{taskId:pieceTask.id,expectedVersion:pieceTask.version,assignmentId:pa.id});await act(p,'verify_completion',{taskId:pieceTask.id,expectedVersion:pieceTask.version,assignmentId:pa.id});
  const rows=(await listAllocations(w)).filter(r=>r.period===taskDate);expect(rows).toHaveLength(1);expect(rows[0].state).toBe('pending');expect(String(rows[0].earned_paise)).toBe('20000');
  await expect(transaction(w,db=>db.query("UPDATE vb.wage_allocations SET state='approved' WHERE id=$1",[rows[0].id]))).rejects.toBeTruthy();
  const approved=await act(p,'review_wage_allocation',{allocationId:rows[0].id,expectedVersion:rows[0].version,decision:'approve',reason:'Verified completion and saved piece-rate task agreement reviewed.'});expect(approved.state).toBe('approved');expect(String(approved.paid_recorded_paise)).toBe('0');expect((await listAllocations(other)).some(r=>r.id===approved.id)).toBe(false);
 }finally{for(const task of tasks){const fresh=await getTask(p,task.id);if(fresh.assignments[0]?.state==='submitted')await act(p,'request_rework',{taskId:task.id,expectedVersion:task.version,assignmentId:fresh.assignments[0].id,reason:'Isolated acceptance complete.'});await act(p,'cancel_task',{taskId:task.id,expectedVersion:task.version,reason:'Isolated acceptance complete; preserve history.'});}for(const shift of shifts)await act(p,'cancel_shift',{shiftId:shift.id,expectedVersion:shift.version,reason:'Isolated acceptance complete.'});await admin.end();}
},180000);
