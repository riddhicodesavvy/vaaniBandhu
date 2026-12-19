import {it,expect,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {createWorkerTestTask} from './helpers/task-fixture.ts';
import {demoPrincipal} from './helpers/demo.ts';
import {draftAction,confirmAction,getTask} from '../server/domain.ts';
import {closePool,transaction} from '../server/db.ts';
afterAll(closePool);
it('exact passage revisions preserve unedited facts, immutable history, scope and reviewed version',async()=>{
 const fixture=await createWorkerTestTask();const {p}=fixture;
 try{
  const task=await getTask(p,fixture.task.id),old=task.instructions;
  const spaced=await draftAction(p,'revise_task',{taskId:task.id,expectedVersion:task.version,instructionEdits:[{oldText:' marked ',newText:' white '}]},randomUUID());
  expect(spaced.payload.instructions).toBe('Read the white synthetic sample.');
  const payload={taskId:task.id,expectedVersion:task.version,instructionEdits:[{oldText:old,newText:'Review white samples only. Keep the original location.'}]};
  const draft=await draftAction(p,'revise_task',payload,randomUUID());
  expect(draft.payload.instructions).toBe('Review white samples only. Keep the original location.');
  expect(draft.payload).not.toHaveProperty('instructionEdits');
  expect((await getTask(p,task.id)).instructions).toBe(old);
  const stranger=(await demoPrincipal('other-contractor')).principal;
  await expect(draftAction(stranger,'revise_task',payload,randomUUID())).rejects.toMatchObject({code:'TASK_NOT_FOUND'});
  await expect(draftAction(p,'revise_task',{...payload,instructions:'Conflicting whole replacement'},randomUUID())).rejects.toMatchObject({code:'INSTRUCTION_PATCH_AMBIGUOUS'});
  await expect(draftAction(p,'revise_task',{...payload,instructionEdits:[{oldText:'Missing passage',newText:'Replacement'}]},randomUUID())).rejects.toMatchObject({code:'INSTRUCTION_PATCH_AMBIGUOUS'});
  await confirmAction(p,draft.id,draft.version,draft.payload_hash,randomUUID(),randomUUID());
  const updated=await getTask(p,task.id);expect(updated.version).toBe(task.version+1);expect(updated.location).toBe(task.location);
  await expect(draftAction(p,'revise_task',payload,randomUUID())).rejects.toMatchObject({code:'VERSION_CONFLICT'});
  const history=await transaction(p,async db=>(await db.query('SELECT snapshot FROM vb.task_versions WHERE task_id=$1 AND version=$2',[task.id,task.version])).rows);
  expect(history[0].snapshot.instructions).toBe(old);
 }finally{await fixture.cleanup();}
});
