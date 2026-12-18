import {TtsEngine} from '../server/tts/engine.ts';
import {it,expect,afterAll,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {explicitYes,explicitCancel,startConversation,bindDraft} from '../server/voice-actions.ts';
import {assessTeachback} from '../server/safety.ts';
import {validatePlan,voiceTurn} from '../server/voice.ts';
import {wageCalculation,draftAction,confirmAction} from '../server/domain.ts';
import {demoPrincipal,fixture} from './helpers/demo.ts';
import {applySyntheticTestProviderEnv,canonicalJsonResponse} from './helpers/canonical-test-harness.ts';
import {closePool,transaction} from '../server/db.ts';
import {transcribe,synthesize} from '../server/media.ts';

afterAll(()=>{vi.unstubAllGlobals();return closePool();});
const audit=it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true');
const required=['protective equipment','restricted area','supervisor clearance'];
it('audit: explicit reviewed-consent wording is supported without accepting questions or qualifications',()=>{
 for(const input of ['Yes.','Confirm.','Go ahead.','Okay, do it.','हाँ, कर दो।','হ্যাঁ, করে দাও।','ஆம், செய்யுங்கள்.','Yes, yes, yes.'])expect(explicitYes(input),input).toBe(true);
 for(const input of ['Yes, but change the time.',"I don't think you should confirm it.",'Did I say yes?','Maybe.'])expect(explicitYes(input),input).toBe(false);
});
it('audit: a clear stop instruction cancels rather than preserving an executable preview',()=>{for(const input of ['No.','Cancel that.',"Wait, don't assign it."])expect(explicitCancel(input),input).toBe(true);});
it('audit: contradictory concept mentions are not recorded as understanding',()=>{
 const result=assessTeachback('I will remove protective equipment, enter the restricted area, and avoid supervisor clearance.',required);
 expect(result.result).toBe('incomplete');expect(result.reviewStatus).toBe('human_review_required');expect(result.physicalClearanceGranted).toBe(false);
});
it('audit: a valid plain-language paraphrase either matches approved meaning or requests human review',()=>{
 const result=assessTeachback("I will put on my hard hat and hand protection, keep out of the cordoned-off zone, and wait for the foreman's permission.",required);
 expect(result.result==='comprehension_recorded'||result.reviewStatus==='human_review_required').toBe(true);
});
it('audit: unknown tool names, malformed arguments and multi-tool payloads fail closed',()=>{
 for(const message of [{tool_calls:[{function:{name:'execute_sql',arguments:'{"sql":"DELETE FROM vb.tasks"}'}}]},{tool_calls:[{function:{name:'prepare_create_task',arguments:'{bad'}}]},{tool_calls:[{function:{name:'read_records',arguments:'{"read":"wages"}'}},{function:{name:'read_records',arguments:'{"read":"tasks"}'}}]}])expect(()=>validatePlan(message)).toThrow();
});
it('audit: integer-paise results agree with an independent rational arithmetic oracle',()=>{
 for(const [rate,minutes,overtime,multiplier,paid]of [[0,0,0,15000,0],[9000,480,60,15000,50000],[12345,37,23,17500,1000],[8000,60,0,15000,3000]]){
  const regular=BigInt(rate)*BigInt(minutes)*10000n,extra=BigInt(rate)*BigInt(overtime)*BigInt(multiplier);const expected=Number((regular+extra+300000n)/600000n);
  expect(wageCalculation({rate_paise:rate,regular_minutes:minutes,overtime_minutes:overtime,overtime_multiplier_bps:multiplier,paid_recorded_paise:paid})).toMatchObject({earned_paise:expected,balance_paise:expected-paid});
 }
});
it('audit: earnings outside safe integer paise are rejected instead of silently rounding',()=>{expect(()=>wageCalculation({rate_paise:2147483647,regular_minutes:2147483647,overtime_minutes:2147483647,overtime_multiplier_bps:2147483647,paid_recorded_paise:0})).toThrow();});
audit('audit: invalid synthesized audio is unavailable, never a claimed playable asset',async()=>{
 const p=(await demoPrincipal('bijoy')).principal;const ledger=applySyntheticTestProviderEnv(vi.stubEnv,{sarvam:true});const provider=vi.fn(async()=>new Response(JSON.stringify({audios:[Buffer.from('not an audio recording').toString('base64')]}),{status:200,headers:{'Content-Type':'application/json'}}));vi.stubGlobal('fetch',provider);try{const engine=new TtsEngine({...process.env,SARVAM_SYNTHESIS_ENABLED:'true',TTS_LIVE_CALLS_ENABLED:'true',TTS_PRIMARY_PROVIDER:'sarvam',TTS_FALLBACK_PROVIDER:'indic_parler',INDIC_PARLER_ENABLED:'false'},provider,Date.now,'artifacts/p0-audit/tts-invalid-'+randomUUID()+'.json',()=>{});expect(await engine.synthesize('Fictional test','en')).toBeNull();expect(provider).toHaveBeenCalledOnce();}finally{ledger.cleanup();vi.unstubAllGlobals();vi.unstubAllEnvs();}
});
it('audit: silence cannot be accepted as yes even if the STT provider hallucinates consent',async()=>{
 const bytes=Buffer.alloc(44+16000*2);bytes.write('RIFF',0);bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVE',8);bytes.write('fmt ',12);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(16000,24);bytes.writeUInt32LE(32000,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(bytes.length-44,40);
 vi.stubGlobal('fetch',async()=>new Response('{"text":"Yes."}',{status:200,headers:{'Content-Type':'application/json'}}));try{await expect(transcribe(bytes,'en')).rejects.toBeTruthy();}finally{vi.unstubAllGlobals();}
});
audit('audit: current task guards reject non-owner and invalid lifecycle transitions',async()=>{
 const c=(await demoPrincipal('contractor')).principal,w=(await demoPrincipal('asha')).principal,other=(await demoPrincipal('bijoy')).principal;
 const last=await transaction(c,async db=>(await db.query('SELECT max(end_at) last FROM (SELECT t.scheduled_end end_at FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1 UNION ALL SELECT ends_at FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled UNION ALL SELECT ends_at FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled) occupied',[w.id])).rows[0].last);const start=new Date(Math.max(Date.now()+86400000,Date.parse(last||'2000-01-01')+86400000));
 const shiftDraft=await draftAction(c,'create_shift',{workerUserId:w.id,startsAt:new Date(+start-3600000).toISOString(),endsAt:new Date(+start+2*3600000).toISOString(),label:'P0 audit lifecycle shift'},randomUUID());await confirmAction(c,shiftDraft.id,shiftDraft.version,shiftDraft.payload_hash,randomUUID(),randomUUID());
 const d=await draftAction(c,'create_task',{workerUserId:w.id,title:'Fictional adversarial lifecycle',instructions:'No real work. Test only.',location:'Audit area',scheduledStart:start.toISOString(),scheduledEnd:new Date(+start+1800000).toISOString(),clearanceRequired:false},randomUUID());const t=(await confirmAction(c,d.id,d.version,d.payload_hash,randomUUID(),randomUUID())).body.record;const common={taskId:t.id,assignmentId:t.assignments[0].id,expectedVersion:t.version};
 async function attempt(actor:any,type:any){const action=await draftAction(actor,type,common,randomUUID());return confirmAction(actor,action.id,action.version,action.payload_hash,randomUUID(),randomUUID());}
 await expect(attempt(w,'start_task')).rejects.toBeTruthy();await expect(attempt(w,'submit_completion')).rejects.toBeTruthy();await expect(attempt(w,'verify_completion')).rejects.toBeTruthy();await expect(attempt(other,'submit_completion')).rejects.toBeTruthy();
});

audit('audit: changing a reviewed draft preserves its other fields and retires its old confirmation',async()=>{const c=(await demoPrincipal('contractor')).principal,workerId=fixture.users.find((u:any)=>u.key==='rahul-painter').userId;const occ=await transaction(c,async db=>(await db.query('SELECT max(end_at) last FROM (SELECT t.scheduled_end end_at FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1 UNION ALL SELECT ends_at FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled UNION ALL SELECT ends_at FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled) occupied',[workerId])).rows[0].last);const s=new Date(Math.max(Date.now()+100*86400000,Date.parse(occ||'2000-01-01')+86400000));const sd=await draftAction(c,'create_shift',{workerUserId:workerId,startsAt:new Date(+s-3600000).toISOString(),endsAt:new Date(+s+2*3600000).toISOString(),label:'P0 draft amendment shift'},randomUUID());await confirmAction(c,sd.id,sd.version,sd.payload_hash,randomUUID(),randomUUID());const original=await draftAction(c,'create_task',{workerUserId:workerId,title:'Fictional amendment',instructions:'Review mock paint only.',location:'Block A',scheduledStart:s.toISOString(),scheduledEnd:new Date(+s+3600000).toISOString(),clearanceRequired:false},randomUUID());const session=await startConversation(c,true);await bindDraft(c,session.sessionId,original.id);const ledger=applySyntheticTestProviderEnv(vi.stubEnv);vi.stubGlobal('fetch',async(_input:any,init:any)=>{const body=JSON.parse(init?.body||'{}');if(body.response_format?.type==='json_schema')return canonicalJsonResponse({primaryIntent:'task_create',mode:'write',conversationRef:'correct',action:{type:'create_task',payload:{location:'Block B'}}},body);return new Response('{}',{status:503});});try{const changed=await voiceTurn(c,{text:'Actually, change the location to Block B.',locale:'en',sessionId:session.sessionId},randomUUID());expect(changed.pendingAction?.payload).toMatchObject({...original.payload,location:'Block B'});expect(changed.pendingAction?.id).not.toBe(original.id);const state=await transaction(c,async db=>(await db.query('SELECT cancelled_at FROM vb.pending_actions WHERE id=$1',[original.id])).rows[0]);expect(state.cancelled_at).toBeTruthy();}finally{ledger.cleanup();vi.unstubAllGlobals();vi.unstubAllEnvs();}});
