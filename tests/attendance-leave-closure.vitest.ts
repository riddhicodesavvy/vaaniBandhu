import fs from 'node:fs';
import {it,expect,beforeAll,afterAll,beforeEach,afterEach,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {ssl} from '../server/config.ts';
import {demoPrincipal} from './helpers/demo.ts';
import {draftAction,confirmAction,cancelDraft} from '../server/domain.ts';
import {voiceTurn} from '../server/voice.ts';
import {workforceData} from '../server/workforce-p1.ts';
import {taskReadAnswer} from '../server/task-read-answer.ts';
import {transaction,closePool,type Principal} from '../server/db.ts';
import type {CanonicalInterpreter} from '../server/canonical-orchestrator.ts';
import {addCalendarDays,localCalendarDay} from '../server/temporal-contract.ts';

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

let eightHrId:string|undefined;
beforeEach(async context=>{if(process.env.VB_AUDIT_ISOLATED!=='true'||!context.task.name.startsWith('Tests G-O:'))return;const started=Date.now();
 // Clean any pre-existing today's or active working session for w in test isolation
 const admin=new pg.Client({connectionString:process.env.DATABASE_URL,ssl});
 await admin.connect();
 try{
  const attIds="SELECT id FROM vb.attendance WHERE worker_user_id=$1 AND (work_date=(now() AT TIME ZONE 'Asia/Kolkata')::date OR session_state IN ('working','on_break'))";
  await admin.query(`DELETE FROM vb.wage_allocations WHERE worker_user_id=$1 AND (attendance_id IN (${attIds}) OR period=(now() AT TIME ZONE 'Asia/Kolkata')::date::text)`,[w.id]);
  await admin.query(`DELETE FROM vb.wages WHERE attendance_id IN (${attIds})`,[w.id]);
  await admin.query(`DELETE FROM vb.attendance_adjustments WHERE attendance_id IN (${attIds})`,[w.id]);
  await admin.query(`DELETE FROM vb.attendance_events WHERE attendance_id IN (${attIds})`,[w.id]);
  await admin.query(`DELETE FROM vb.attendance WHERE id IN (${attIds})`,[w.id]);
 }finally{
  await admin.end();
 }

 // Seed an isolated 8-hour (480 min) submitted session for INR 100/hr adjustment check (8h - 2h20m = 5h40m = 340 min -> INR 566.67)
 const admin2=new pg.Client({connectionString:process.env.DATABASE_URL,ssl});
 await admin2.connect();
 eightHrId=randomUUID();
 try{
  const freeDay=(await admin2.query("SELECT ('2025-01-01'::date + g)::text AS d FROM generate_series(0,365) g WHERE NOT EXISTS (SELECT 1 FROM vb.attendance a WHERE a.worker_user_id=$1 AND a.work_date=('2025-01-01'::date + g)) LIMIT 1",[w.id])).rows[0].d;
  // This test explicitly agrees INR 100/hour. Enrollment deliberately creates
  // no default rate; do not borrow an unrelated historical agreement.
  const agr=(await admin2.query("INSERT INTO vb.worker_wage_agreements(organization_id,site_id,worker_user_id,version,basis,rate_paise,currency,standard_day_minutes,overtime_multiplier_bps,paid_breaks,effective_date,actor_id,original_text) SELECT $1,$2,$3,COALESCE(max(version),0)+1,'hourly',10000,'INR',480,15000,false,$4,$5,'Isolated fixture: explicitly agreed INR 100/hour' FROM vb.worker_wage_agreements WHERE organization_id=$1 AND site_id=$2 AND worker_user_id=$3 RETURNING *",[c.organizationId,c.siteId,w.id,freeDay,c.id])).rows[0];
  await admin2.query("INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,session_state,clock_in_at,clock_out_at,agreement_id,agreement_snapshot,original_calculated_paise) VALUES($1,$2,$3,$4,$5,'present',480,'submitted_for_verification',now()-interval '8 hours',now(),$6,$7,80000)",[eightHrId,c.organizationId,c.siteId,w.id,freeDay,agr?.id||null,agr?JSON.stringify(agr):null]);
  await admin2.query("INSERT INTO vb.wage_allocations(organization_id,site_id,worker_user_id,period,state,evidence,earned_paise,original_earned_paise,paid_recorded_paise,attendance_id) VALUES($1,$2,$3,$4,'pending','{}',80000,80000,0,$5)",[c.organizationId,c.siteId,w.id,freeDay,eightHrId]);
 }finally{
  await admin2.end();
 }

fs.mkdirSync('artifacts/remediation-20261210',{recursive:true});fs.appendFileSync('artifacts/remediation-20261210/fixture-timing.jsonl',JSON.stringify({phase:'setup',ms:Date.now()-started,at:new Date().toISOString()})+'\n');
});
afterEach(async context=>{if(process.env.VB_AUDIT_ISOLATED!=='true'||!context.task.name.startsWith('Tests G-O:')||!eightHrId)return;const started=Date.now();
 // Cleanup isolated 8h fixture
 const admin3=new pg.Client({connectionString:process.env.DATABASE_URL,ssl});
 await admin3.connect();
 try{
  await admin3.query('DELETE FROM vb.wage_allocations WHERE attendance_id=$1',[eightHrId]);
  await admin3.query('DELETE FROM vb.wages WHERE attendance_id=$1',[eightHrId]);
  await admin3.query('DELETE FROM vb.attendance_adjustments WHERE attendance_id=$1',[eightHrId]);
  await admin3.query('DELETE FROM vb.attendance_events WHERE attendance_id=$1',[eightHrId]);
  await admin3.query('DELETE FROM vb.attendance WHERE id=$1',[eightHrId]);
  // The live clock-in in this test also captures this explicit agreement.
  // Retain that fixture history rather than deleting a referenced agreement.
 }finally{
  await admin3.end();
 }

eightHrId=undefined;fs.appendFileSync('artifacts/remediation-20261210/fixture-timing.jsonl',JSON.stringify({phase:'cleanup',ms:Date.now()-started,at:new Date().toISOString()})+'\n');
});

audit('Tests G-O: attendance clock-in, single-active-session lock, clock-out wage allocation, supervisor adjust/reject, and worker SQL RLS',async()=>{
 const clockedIn=(await act(w,'clock_in_attendance',{})).body.record;
 expect(clockedIn.session_state).toBe('working');
 expect(clockedIn.clock_in_at).toBeTruthy();

 // Double clock-in blocked (same site or another site)
 await expect(act(w,'clock_in_attendance',{})).rejects.toMatchObject({code:'ATTENDANCE_ALREADY_ACTIVE'});
 const otherSite=await transaction(c,async db=>(await db.query('SELECT site_id FROM vb.site_memberships WHERE user_id=$1 AND site_id<>$2 LIMIT 1',[w.id,c.siteId])).rows[0]);
 if(otherSite){
  await expect(act({...w,siteId:otherSite.site_id},'clock_in_attendance',{})).rejects.toMatchObject({code:'ATTENDANCE_ALREADY_ACTIVE'});
 }

 // Worker SQL self-verify still blocked (RLS / trigger raises 42501 Supervisor verification required)
 await expect(transaction(w,db=>db.query("UPDATE vb.attendance SET verification='supervisor_verified',verifier_id=$1 WHERE id=$2",[w.id,clockedIn.id]))).rejects.toThrow(/Supervisor verification required/);

 // Clock out live session
 const out=(await act(w,'clock_out_attendance',{attendanceId:clockedIn.id,expectedVersion:clockedIn.version})).body;
 expect(out.record.session_state).toBe('submitted_for_verification');

 const adjRes=(await act(c,'verify_attendance',{attendanceId:eightHrId,expectedVersion:1,decision:'adjust',verifiedMinutes:340,adjustmentCategory:'unrecorded_non_working_time',reason:'Worker was away for 2h20m unrecorded break'})).body;
 const adj=adjRes.record;
 expect(adj.verification).toBe('supervisor_verified');
 expect(adj.verified_minutes).toBe(340);
 expect(adj.review_reason).toBe('Worker was away for 2h20m unrecorded break');
 expect(adj.reported_minutes).toBe(480);
 if(adjRes.wageAllocation)expect(Number(adjRes.wageAllocation.earned_paise)).toBe(56667);

 // Verify workforceData does not return activeSession after clock-out
 const wf=await workforceData(w);
 expect(wf.activeSession).toBeNull();
});

audit('Tests P-Q: today wage query excludes historical Dec 3 records and task read shows start and end schedule',async()=>{
 vi.stubGlobal('fetch',async()=>{throw Error('No provider calls permitted');});
 try{
  const hindiWorker={...hindi,locale:'hi' as const};
  const wageInterpreter:CanonicalInterpreter=async()=>({schemaVersion:'1.0',primaryIntent:'financial_query',mode:'read',scope:'current',subIntents:[],facets:['earned'],excludedFacets:[],positiveBalanceOnly:false,filters:{unfinishedOnly:false},negatedActions:[],temporal:{kind:'today',includeOverdueWhenTodayEmpty:false},entities:{workerRefs:[],thirdPartyScope:'self',siteRefs:[]},corrections:[],conversationRef:'new',requiredParams:[],missingParams:[],requiresConfirmation:false,confidence:1});
  const reply=await voiceTurn(hindiWorker,{text:'मेरे आज के पैसे क्या हैं?',locale:'hi'},randomUUID(),'pwa',{interpreter:wageInterpreter});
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
  const leaveInterpreter:CanonicalInterpreter=async(_text,ctx)=>{
   const tomorrow=addCalendarDays(localCalendarDay(ctx.timezone,new Date()),1);
   if(ctx.activeOperation==='leave'){
    return {schemaVersion:'1.0',primaryIntent:'leave_apply',mode:'write',scope:'current',subIntents:[],facets:[],excludedFacets:[],positiveBalanceOnly:false,filters:{unfinishedOnly:false},negatedActions:[],temporal:{kind:'relative',from:tomorrow,includeOverdueWhenTodayEmpty:false},entities:{workerRefs:[],thirdPartyScope:'self',siteRefs:[]},corrections:[],conversationRef:'continue',requiredParams:[],missingParams:[],requiresConfirmation:false,confidence:1};
   }
   return {schemaVersion:'1.0',primaryIntent:'leave_apply',mode:'write',scope:'current',subIntents:[],facets:[],excludedFacets:[],positiveBalanceOnly:false,filters:{unfinishedOnly:false},negatedActions:[],temporal:{kind:'all',includeOverdueWhenTodayEmpty:false},entities:{workerRefs:[],thirdPartyScope:'self',siteRefs:[],leaveReason:'मेरी बहन की शादी',leaveDays:3,leaveDurationKind:'full_day'},corrections:[],conversationRef:'new',requiredParams:[],missingParams:['startsAt'],requiresConfirmation:false,confidence:1};
  };
  const first=await voiceTurn(hindiWorker,{text:'मैं तीन दिन तक काम पर नहीं आ सकता हूँ क्योंकि मेरी बहन की शादी है। ये सूचना मेरे कॉन्ट्रैक्टर को दे दें।',locale:'hi'},randomUUID(),'pwa',{interpreter:leaveInterpreter});
  expect(first.actionStatus).toBe('needs_clarification');
  expect(first.pendingAction).toBeNull();
  expect(first.replyText).toContain('तारीख');

  const second=await voiceTurn(hindiWorker,{text:'कल से',locale:'hi',sessionId:first.sessionId},randomUUID(),'pwa',{interpreter:leaveInterpreter});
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
  const statusInterpreter:CanonicalInterpreter=async()=>({schemaVersion:'1.0',primaryIntent:'leave_status',mode:'read',scope:'current',subIntents:[],facets:[],excludedFacets:[],positiveBalanceOnly:false,filters:{unfinishedOnly:false},negatedActions:[],temporal:{kind:'all',includeOverdueWhenTodayEmpty:false},entities:{workerRefs:[],thirdPartyScope:'self',siteRefs:[]},corrections:[],conversationRef:'new',requiredParams:[],missingParams:[],requiresConfirmation:false,confidence:1});
  const statusReply=await voiceTurn(hindiWorker,{text:'क्या मेरी छुट्टी मंजूर हुई?',locale:'hi'},randomUUID(),'pwa',{interpreter:statusInterpreter});
  expect(statusReply.replyText).toMatch(/मंजूर|स्वीकृत/);
 }finally{
  vi.unstubAllGlobals();
 }
},60000);

