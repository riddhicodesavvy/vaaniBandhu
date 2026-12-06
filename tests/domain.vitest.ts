import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {demoPrincipal,fixture} from './helpers/demo.ts';
import {closePool,transaction,type Principal} from '../server/db.ts';
import {listWorkers,listWages,listTasks,draftAction,confirmAction,getTask,reportIncident,listIncidents,wageCalculation} from '../server/domain.ts';
import {hash,idempotent} from '../server/idempotency.ts';
let contractor:Principal,worker:Principal,hospital:Principal,outsider:Principal;
let created:any;
const request=()=>randomUUID();
const workerId=fixture.users.find((x:any)=>x.key==='rahul-painter').userId;
const base={workerUserId:workerId,title:'Fictional painting task',instructions:'Use the approved demonstration checklist; do not perform real work.',location:'Demo north wall',scheduledStart:new Date(Date.now()+86400000+Math.random()*864000000).toISOString(),scheduledEnd:new Date(Date.now()+86400000+20*864000000).toISOString(),requiredTrade:'Painter',clearanceRequired:true,checklistVersionId:fixture.checklistVersionId};
beforeAll(async()=>{
 contractor=(await demoPrincipal('contractor')).principal;worker=(await demoPrincipal('rahul-painter')).principal;hospital=(await demoPrincipal('hospital')).principal;outsider=(await demoPrincipal('other-contractor')).principal;
 const latest=await transaction(contractor,async db=>(await db.query('SELECT max(end_at) AS latest FROM (SELECT t.scheduled_end end_at FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1 UNION ALL SELECT ends_at FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled UNION ALL SELECT ends_at FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled) occupied',[worker.id])).rows[0].latest);
 base.scheduledStart=new Date(Math.max(Date.now()+86400000,latest?Date.parse(latest)+86400000:0)).toISOString();base.scheduledEnd=new Date(Date.parse(base.scheduledStart)+3600000).toISOString();
 await act(contractor,'create_shift',{workerUserId:worker.id,startsAt:new Date(Date.parse(base.scheduledStart)-3600000).toISOString(),endsAt:new Date(Date.parse(base.scheduledStart)+5*3600000).toISOString(),label:'Domain test shift'});
});
afterAll(closePool);
async function act(p:Principal,type:any,payload:any,key=request()){
 const draft=await draftAction(p,type,payload,request());return confirmAction(p,draft.id,draft.version,draft.payload_hash,key,request());
}
describe('identity and tenant isolation',()=>{
 it('A01 global identity has different verified roles in two organizations',async()=>{const second=await demoPrincipal('contractor',fixture.otherOrganizationId);expect(second.principal.id).toBe(contractor.id);expect(second.principal.role).toBe('worker');});
 it('T01 scoped directory distinguishes two Rahuls by ID/trade',async()=>{const rows=await listWorkers(contractor,'Rahul');expect(rows).toHaveLength(2);expect(new Set(rows.map(x=>x.user_id)).size).toBe(2);expect(new Set(rows.map(x=>x.trade))).toEqual(new Set(['Painter','Electrician']));});
 it('T06 worker cannot request contractor mutation',async()=>{await expect(draftAction(worker,'create_task',base,request())).rejects.toMatchObject({status:403});});
 it('T08 hospital cannot read wages or task directory',async()=>{await expect(listWages(hospital)).rejects.toMatchObject({status:403});await expect(listWorkers(hospital)).rejects.toMatchObject({status:403});});
 it('A02 SQL RLS is tested as restricted runtime, not postgres',async()=>{await transaction(worker,async db=>{const role=(await db.query('SELECT current_user')).rows[0].current_user;expect(role).toBe('vb_runtime');const rows=(await db.query('SELECT organization_id FROM vb.worker_profiles')).rows;expect(rows.every(x=>x.organization_id===worker.organizationId)).toBe(true);const leaked=(await db.query('SELECT * FROM vb.wages WHERE organization_id=$1',[fixture.otherOrganizationId])).rows;expect(leaked).toHaveLength(0);});});
});
describe('persistent idempotency and atomic tasks',()=>{
 it('I01 concurrent confirmations create one task and replay original response',async()=>{
  base.scheduledEnd=new Date(Date.parse(base.scheduledStart)+3600000).toISOString();
  const draft=await draftAction(contractor,'create_task',base,request());const key=request();
  const results=await Promise.all(Array.from({length:5},()=>confirmAction(contractor,draft.id,1,draft.payload_hash,key,request())));
  expect(new Set(results.map(r=>r.body.record.id)).size).toBe(1);expect(results.filter(r=>!r.replayed)).toHaveLength(1);created=results[0].body.record;
 });
 it('I02 hash mismatch under same scoped key returns 409',async()=>{const key=request();await transaction(contractor,db=>idempotent(db,contractor,'test.hash',key,{a:1},async()=>({status:200,body:{ok:true}})));await expect(transaction(contractor,db=>idempotent(db,contractor,'test.hash',key,{a:2},async()=>({status:200,body:{ok:true}})))).rejects.toMatchObject({code:'IDEMPOTENCY_PAYLOAD_MISMATCH'});});
 it('I03 failed transaction reservation rolls back and retries safely',async()=>{const key=request();await expect(transaction(contractor,db=>idempotent(db,contractor,'test.rollback',key,{a:1},async()=>{throw new Error('simulated precommit failure');}))).rejects.toThrow();const result=await transaction(contractor,db=>idempotent(db,contractor,'test.rollback',key,{a:1},async()=>({status:201,body:{recovered:true}})));expect(result.replayed).toBe(false);});
 it('T07 other tenant cannot retrieve the task',async()=>{await expect(getTask(outsider,created.id)).rejects.toMatchObject({status:404});});
 it('T02 wrong trade is blocked',async()=>{await expect(act(contractor,'create_task',{...base,requiredTrade:'Electrician'})).rejects.toMatchObject({code:'SKILL_MISMATCH'});});
 it('S04 comprehension does not grant physical clearance',async()=>{
  const a=created.assignments[0];await act(worker,'acknowledge_task',{taskId:created.id,assignmentId:a.id,expectedVersion:1});
  const assessment=await act(worker,'assess_safety',{taskId:created.id,assignmentId:a.id,expectedVersion:1,concepts:['protective equipment','restricted area','supervisor clearance'],statement:'I will use protective equipment, respect the restricted area and obtain supervisor clearance.'});expect(assessment.body.physicalClearanceGranted).toBe(false);
  await expect(act(worker,'start_task',{taskId:created.id,assignmentId:a.id,expectedVersion:1})).rejects.toMatchObject({code:'23514'});
 });
 it('S06 unauthorized supervisor cannot approve',async()=>{await expect(draftAction(worker,'approve_clearance',{taskId:created.id,expectedVersion:1,assignmentId:created.assignments[0].id,taskRevisionId:created.current_revision_id,checklistVersionId:fixture.checklistVersionId},request())).rejects.toMatchObject({status:403});});
 it('S05 revision revokes clearance, pauses work and requires reacknowledgement',async()=>{
  const a=created.assignments[0];await act(contractor,'approve_clearance',{taskId:created.id,expectedVersion:1,assignmentId:a.id,taskRevisionId:created.current_revision_id,checklistVersionId:fixture.checklistVersionId});
  await act(worker,'start_task',{taskId:created.id,assignmentId:a.id,expectedVersion:1});
  await act(contractor,'revise_task',{taskId:created.id,expectedVersion:1,instructions:'Revised demonstration-only instructions. Reapproval is required.'});
  const updated=await getTask(worker,created.id);expect(updated.version).toBe(2);expect(updated.assignments[0].state).toBe('paused');expect(updated.clearances[0].status).toBe('revoked');
  await expect(act(worker,'start_task',{taskId:created.id,assignmentId:a.id,expectedVersion:2})).rejects.toMatchObject({code:'23514'});
 });
 it('T05 a stale revision draft fails without mutation',async()=>{await expect(draftAction(worker,'acknowledge_task',{taskId:created.id,assignmentId:created.assignments[0].id,expectedVersion:1},request())).rejects.toMatchObject({status:409});});
 it('S07 reapproval preserves history and permits review/rework/completion on the current revision',async()=>{
  let task=await getTask(worker,created.id);const common={taskId:task.id,assignmentId:task.assignments[0].id,expectedVersion:task.version};
  await act(worker,'acknowledge_task',common);await act(worker,'assess_safety',{...common,concepts:['protective equipment','restricted area','supervisor clearance'],statement:'I will use protective equipment, respect the restricted area and obtain supervisor clearance.'});
  await act(contractor,'approve_clearance',{...common,taskRevisionId:task.current_revision_id,checklistVersionId:task.checklist_version_id});await act(worker,'start_task',common);await act(worker,'submit_completion',common);
  await act(contractor,'request_rework',{...common,reason:'Fictional review: reread the demonstration instructions.'});await act(worker,'submit_completion',common);await act(contractor,'verify_completion',common);
  task=await getTask(worker,created.id);expect(task.assignments[0].state).toBe('completed');expect(task.clearances.some((c:any)=>c.status==='revoked')).toBe(true);expect(task.clearances.some((c:any)=>c.status==='approved'&&c.task_revision_id===task.current_revision_id)).toBe(true);
 },120000);
 it('wage math is deterministic in integer paise',()=>{expect(wageCalculation({rate_paise:9000,regular_minutes:480,overtime_minutes:60,overtime_multiplier_bps:15000,paid_recorded_paise:50000})).toMatchObject({earned_paise:85500,balance_paise:35500});});
});
describe('simulated hospital coordination',()=>{
 it('T13 unknown-person incident creates a scoped handover without invented clinical values',async()=>{const result=await reportIncident(worker,{kind:'injury',reportedFacts:'Fictional person reported injured in a demonstration.',patientLabel:'Unknown person',simulated:true},request(),request());expect(result.body.incident.simulated).toBe(true);expect(result.body.handover.summary.assessment).toContain('unknown');const queue=await listIncidents(hospital);expect(queue.handovers.some(h=>h.id===result.body.handover.id)).toBe(true);const other=await listIncidents(outsider);expect(other.handovers.some(h=>h.id===result.body.handover.id)).toBe(false);});
});
