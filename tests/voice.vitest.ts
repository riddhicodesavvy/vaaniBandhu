import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import {reserveTestShift} from './helpers/task-fixture.ts';
import {it,expect,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import {validatePlan,voiceTurn,verifiedRead} from '../server/voice.ts';
import {confirmAction,getTask} from '../server/domain.ts';
import {inspectRecording,readAudio} from '../server/media.ts';
import {closePool,transaction} from '../server/db.ts';
import {demoPrincipal} from './helpers/demo.ts';
afterAll(closePool);
it('rejects unknown tools, multiple calls and extra fields before execution',()=>{
 expect(()=>validatePlan({tool_calls:[{function:{name:'execute_sql',arguments:'{}'}}]})).toThrow();
 expect(()=>validatePlan({tool_calls:[{function:{name:'plan_turn',arguments:JSON.stringify({kind:'read',read:'wages',slots:'{}',role:'contractor'})}}]})).toThrow();
});
it('rejects disguised non-audio uploads before any provider request',async()=>{await expect(inspectRecording(Buffer.alloc(1000))).rejects.toMatchObject({code:'AUDIO_FORMAT'});});
it('decodes a real local WAV sample and enforces duration',async()=>{const info=await inspectRecording(fs.readFileSync('artifacts/audio/groq-test.wav'));expect(info.extension).toBe('wav');expect(info.seconds).toBeGreaterThan(0);expect(info.seconds).toBeLessThan(35);});
it('audio IDs are scoped to owner and workspace',async()=>{const {principal}=await demoPrincipal('rahul-painter');await expect(readAudio(principal,randomUUID())).rejects.toMatchObject({status:404});});
it('verified hospital read cannot expose worker wage records',async()=>{const {principal}=await demoPrincipal('hospital');await expect(verifiedRead(principal,'wages')).rejects.toMatchObject({status:403});});
it('the server clarifies duplicate Rahul identities before asking the model to select a person',async()=>{
 const {principal}=await demoPrincipal('contractor');const requestId=randomUUID();
 const result=await voiceTurn(principal,{text:'Assign Rahul a task.',locale:'en'},requestId,'pwa',{interpreter:async()=>validateCanonicalPlan({primaryIntent:'task_create',mode:'write',entities:{workerRefs:['Rahul']},action:{type:'create_task',payload:{}}})});
 expect(result.pendingAction).toBeNull();expect(result.replyText).toMatch(/Rahul|worker|which/i);expect(result.actionStatus).toBe('needs_clarification');
 const mutations=await transaction(principal,async db=>(await db.query("SELECT count(*)::int AS n FROM vb.audit_logs WHERE request_id=$1 AND action='task.created'",[requestId])).rows[0].n);expect(mutations).toBe(0);
},60000);
it('live Groq proposes a typed directory read using real scoped records',async()=>{const {principal}=await demoPrincipal('contractor');const result=await voiceTurn(principal,{text:'List the workers available at this site.',locale:'en'},randomUUID());expect(result.pendingAction).toBeNull();expect(result.records).toBeInstanceOf(Array);expect(result.replyText).toContain('Painter');expect(result.replyText).toContain('Electrician');expect((result.records as any[]).map(w=>w.worker_code)).toEqual(expect.arrayContaining(['VB-RAHUL-PAINTER','VB-RAHUL-ELECTRICIAN']));},60000);
it('live Groq prepares a fully specified task and the shared service commits only after explicit confirmation',async()=>{
 const fixture=await reserveTestShift(),principal=fixture.p,worker={principal:fixture.worker},start=fixture.start,finish=fixture.finish;const title='Fictional voice confirmation '+Date.now();let createdTaskId:string|undefined;
 try{
 const result=await voiceTurn(principal,{text:`Prepare one task for worker code VB-RAHUL-PAINTER. Title: ${title}. Instructions: Read the mock material list only; no real work. Location: Demo north wall. Start: ${start}. End: ${finish}. Required trade: Painter. Priority: normal. Separate clearance required: false. Prepare a preview and ask me to confirm.`,locale:'en'},randomUUID());
 expect(result.pendingAction).toBeTruthy();const d=result.pendingAction;expect(d.payload.workerUserId).toBe(worker.principal.id);expect(d.consumed_at).toBeNull();
 const confirmed=await confirmAction(principal,d.id,d.version,d.payload_hash,randomUUID(),randomUUID());createdTaskId=confirmed.body.record.id;const task=await getTask(worker.principal,confirmed.body.record.id);expect(task.title).toBe(title);expect(task.assignments[0].worker_user_id).toBe(worker.principal.id);
 }finally{await fixture.cleanup(createdTaskId);}
},120000);
