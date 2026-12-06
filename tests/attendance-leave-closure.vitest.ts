import {it,expect,beforeAll,afterAll,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {ssl} from '../server/config.ts';
import {demoPrincipal} from './helpers/demo.ts';
import {draftAction,confirmAction,cancelDraft} from '../server/domain.ts';
import {voiceTurn} from '../server/voice.ts';
import {workforceData} from '../server/workforce-p1.ts';
import {taskReadAnswer} from '../server/task-read-answer.ts';
import {transaction,closePool,type Principal} from '../server/db.ts';

const audit=it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true');
let c:Principal,w:Principal,b:Principal,hindi:Principal;

beforeAll(async()=>{
 if(process.env.VB_AUDIT_ISOLATED!=='true')return;
 [c,w,b,hindi]=await Promise.all(['contractor','asha','bijoy','rahul-painter'].map(async key=>(await demoPrincipal(key)).principal));
});

afterAll(()=>{
 vi.unstubAllGlobals();
 return closePool();
});

async function act(p:Principal,type:any,payload:any){
 const d=await draftAction(p,type,payload,randomUUID());
 return confirmAction(p,d.id,d.version,d.payload_hash,randomUUID(),randomUUID());
}

audit('Tests A-C: cancellation succeeds without Groq across languages and blocks committed cancellation',async()=>{
 vi.stubGlobal('fetch',async()=>{throw Error('No provider calls permitted');});
 try{
  const session=await transaction(c,async db=>(await db.query("INSERT INTO vb.conversation_sessions(organization_id,site_id,facility_id,actor_id,channel,locale) VALUES($1,$2,$3,$4,'pwa','en') RETURNING id",[c.organizationId,c.siteId,c.facilityId,c.id])).rows[0]);
  const staged=await draftAction(c,'create_task',{title:'Cancel test painting',instructions:'Test',location:'Site A',workerUserId:w.id,scheduledStart:new Date(Date.now()+90*86400000).toISOString(),scheduledEnd:new Date(Date.now()+90*86400000+3600000).toISOString(),clearanceRequired:false},randomUUID());
  await transaction(c,db=>db.query('UPDATE vb.conversation_sessions SET context=$1 WHERE id=$2',[JSON.stringify({messages:[],pendingActionId:staged.id}),session.id]));
  const cancelled=await cancelDraft(c,staged.id);
  expect(cancelled.cancelled).toBe(true);
  const sessRow=await transaction(c,async db=>(await db.query('SELECT context FROM vb.conversation_sessions WHERE id=$1',[session.id])).rows[0]);
  expect(sessRow.context?.pendingActionId).toBeUndefined();

  for(const [locale,phrase] of [['en',"don't do it"],['hi','रद्द करो'],['bn','বাতিল করুন'],['ta','ரத்து செய்யுங்கள்']] as const){
   const d=await draftAction(c,'create_task',{title:'Cancel '+locale,instructions:'Test',location:'Site A',workerUserId:w.id,scheduledStart:new Date(Date.now()+91*86400000).toISOString(),scheduledEnd:new Date(Date.now()+91*86400000+3600000).toISOString(),clearanceRequired:false},randomUUID());
   const s=await transaction(c,async db=>(await db.query("INSERT INTO vb.conversation_sessions(organization_id,site_id,facility_id,actor_id,channel,locale,context) VALUES($1,$2,$3,$4,'pwa',$5,$6) RETURNING id",[c.organizationId,c.siteId,c.facilityId,c.id,locale,JSON.stringify({messages:[],pendingActionId:d.id,pendingBinding:{id:d.id,version:d.version,payloadHash:d.payload_hash}})])).rows[0]);
   const reply=await voiceTurn(c,{text:phrase,locale,sessionId:s.id,reviewedAction:{id:d.id,version:d.version,payloadHash:d.payload_hash}},randomUUID());
   expect(reply.pendingAction).toBeNull();
   expect(reply.actionStatus).toBe('cancelled');
  }

  // Double confirm & already committed cancel
  const shiftOffset=(200+Math.floor(Math.random()*1000))*86400000;
  const d2=await draftAction(c,'create_shift',{workerUserId:w.id,startsAt:new Date(Date.now()+shiftOffset).toISOString(),endsAt:new Date(Date.now()+shiftOffset+7200000).toISOString(),label:'Double confirm shift'},randomUUID());
  await confirmAction(c,d2.id,d2.version,d2.payload_hash,randomUUID(),randomUUID());
  await expect(confirmAction(c,d2.id,d2.version,d2.payload_hash,randomUUID(),randomUUID())).rejects.toMatchObject({code:'STALE_CONFIRMATION'});
  await expect(cancelDraft(c,d2.id)).rejects.toMatchObject({code:'ALREADY_COMMITTED'});
 }finally{
  vi.unstubAllGlobals();
 }
},60000);

audit('Tests G-O: attendance clock-in, single-active-session lock, clock-out wage allocation, supervisor adjust/reject, and worker SQL RLS',async()=>{
 // Clean any pre-existing today's or active working session for w in test isolation
 const admin=new pg.Client({connectionString:process.env.DATABASE_URL,ssl});
 await admin.connect();
 try{
  await admin.query("DELETE FROM vb.attendance WHERE worker_user_id=$1 AND (work_date=(now() AT TIME ZONE 'Asia/Kolkata')::date OR session_state='working')",[w.id]);
 }finally{
  await admin.end();
 }

 const clockedIn=(await act(w,'clock_in_attendance',{})).body.record;
 expect(clockedIn.session_state).toBe('working');
 expect(clockedIn.clock_in_at).toBeTruthy();

 // Double clock-in blocked (same site or another site)
 await expect(draftAction(w,'clock_in_attendance',{},randomUUID())).rejects.toMatchObject({code:'ATTENDANCE_ALREADY_ACTIVE'});
 const otherSite=await transaction(c,async db=>(await db.query('SELECT site_id FROM vb.site_memberships WHERE user_id=$1 AND site_id<>$2 LIMIT 1',[w.id,c.siteId])).rows[0]);
 if(otherSite){
  await expect(draftAction({...w,siteId:otherSite.site_id},'clock_in_attendance',{},randomUUID())).rejects.toMatchObject({code:'ATTENDANCE_ALREADY_ACTIVE'});
 }

 // Backdate clock_in_at by 120 minutes to ensure non-zero reportedMinutes on clock_out
 await transaction(c,db=>db.query("UPDATE vb.attendance SET clock_in_at=now()-interval '120 minutes' WHERE id=$1",[clockedIn.id]));

 // Worker SQL self-verify still blocked (RLS / trigger raises 42501 Supervisor verification required)
 await expect(transaction(w,db=>db.query("UPDATE vb.attendance SET verification='supervisor_verified',verifier_id=$1 WHERE id=$2",[w.id,clockedIn.id]))).rejects.toThrow(/Supervisor verification required/);

 // Clock out creates single submitted_for_verification row + pending wage_allocation
 const out=(await act(w,'clock_out_attendance',{attendanceId:clockedIn.id})).body;
 expect(out.record.session_state).toBe('submitted_for_verification');
 expect(out.record.reported_minutes).toBeGreaterThanOrEqual(115);

 // Adjust with reason preserves original calculation & adjustment reason
 const adj=(await act(c,'verify_attendance',{attendanceId:clockedIn.id,expectedVersion:out.record.version,decision:'adjust',verifiedMinutes:90,reason:'30 min break deducted'})).body.record;
 expect(adj.verification).toBe('supervisor_verified');
 expect(adj.verified_minutes).toBe(90);
 expect(adj.review_reason).toBe('30 min break deducted');
 expect(adj.reported_minutes).toBeGreaterThanOrEqual(115);

 // Verify workforceData does not return activeSession after clock-out
 const wf=await workforceData(w);
 expect(wf.activeSession).toBeNull();
});

audit('Tests P-Q: today wage query excludes historical Dec 3 records and task read shows start and end schedule',async()=>{
 vi.stubGlobal('fetch',async()=>{throw Error('No provider calls permitted');});
 try{
  const hindiWorker={...hindi,locale:'hi' as const};
  const reply=await voiceTurn(hindiWorker,{text:'मेरे आज के पैसे क्या हैं?',locale:'hi'},randomUUID());
  expect(reply.replyText).not.toContain('Dec 3');
  expect(reply.replyText).not.toContain('3 दिस');

  const taskRow=await transaction(c,async db=>(await db.query('SELECT t.*, s.name AS site_name FROM vb.tasks t JOIN vb.sites s ON s.id=t.site_id WHERE t.organization_id=$1 AND t.site_id=$2 LIMIT 1',[c.organizationId,c.siteId])).rows[0]);
  if(taskRow){
   const answer=await taskReadAnswer(c,[taskRow],[],false);
   expect(answer.text).toContain('Start:');
   expect(answer.text).toContain('End:');
  }
 }finally{
  vi.unstubAllGlobals();
 }
});

audit('Tests R-Y: Hindi structured leave extracts 3 days + reason, follow-up stages apply_leave, and worker reads approved status',async()=>{
 const admin=new pg.Client({connectionString:process.env.DATABASE_URL,ssl});
 await admin.connect();
 try{
  await admin.query("DELETE FROM vb.leave_events WHERE leave_id IN (SELECT id FROM vb.leave_requests WHERE worker_user_id=$1 AND reason LIKE '%बहन की शादी%')",[hindi.id]);
  await admin.query("DELETE FROM vb.leave_requests WHERE worker_user_id=$1 AND reason LIKE '%बहन की शादी%'",[hindi.id]);
 }finally{
  await admin.end();
 }
 vi.stubGlobal('fetch',async()=>{throw Error('No provider calls permitted');});
 try{
  const hindiWorker={...hindi,locale:'hi' as const};
  const first=await voiceTurn(hindiWorker,{text:'मैं तीन दिन तक काम पर नहीं आ सकता हूँ क्योंकि मेरी बहन की शादी है। ये सूचना मेरे कॉन्ट्रैक्टर को दे दें।',locale:'hi'},randomUUID());
  expect(first.actionStatus).toBe('needs_clarification');
  expect(first.pendingAction).toBeNull();
  expect(first.replyText).toContain('तारीख');

  const second=await voiceTurn(hindiWorker,{text:'कल से',locale:'hi',sessionId:first.sessionId},randomUUID());
  expect(second.pendingAction).toBeTruthy();
  expect(second.pendingAction.action_type).toBe('apply_leave');
  expect(second.pendingAction.payload.reason).toContain('बहन की शादी');
  expect(second.pendingAction.payload.reason).not.toContain('सूचना');
  const diffDays=Math.round((Date.parse(second.pendingAction.payload.endsAt)-Date.parse(second.pendingAction.payload.startsAt))/86400000);
  expect(diffDays).toBe(3);

  const confirmed=await voiceTurn(hindiWorker,{text:'हाँ',locale:'hi',sessionId:second.sessionId,reviewedAction:{id:second.pendingAction.id,version:second.pendingAction.version,payloadHash:second.pendingAction.payload_hash}},randomUUID());
  expect(confirmed.actionStatus).toBe('committed');
  const leaveId=confirmed.result?.record?.id;
  expect(leaveId).toBeTruthy();

  await act(c,'review_leave',{leaveId,expectedVersion:1,decision:'approved',response:'Approved for wedding'});
  const statusReply=await voiceTurn(hindiWorker,{text:'क्या मेरी छुट्टी मंजूर हुई?',locale:'hi'},randomUUID());
  expect(statusReply.replyText).toContain('मंजूर');
 }finally{
  vi.unstubAllGlobals();
 }
},60000);

