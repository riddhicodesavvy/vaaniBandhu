import {randomUUID} from 'node:crypto';
import {afterAll,expect,it} from 'vitest';
import {demoPrincipal} from './helpers/demo.ts';
import {transaction,closePool} from '../server/db.ts';
import {draftAction,confirmAction,getTask} from '../server/domain.ts';

afterAll(closePool);
it('new instruction provenance follows written content before review, survives commit and preserves unchanged historical revisions',async()=>{
 const p=(await demoPrincipal('contractor')).principal,w=(await demoPrincipal('rahul-painter')).principal;
 const last=await transaction(p,async db=>(await db.query('SELECT max(at) last FROM (SELECT scheduled_end at FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1 UNION ALL SELECT ends_at FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled UNION ALL SELECT ends_at FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled) occupied',[w.id])).rows[0].last);
 const base=Math.max(Date.now()+900*86400000,last?+new Date(last)+86400000:0),iso=(offset:number)=>new Date(base+offset*3600000).toISOString();
 const act=async(type:any,payload:any)=>{const d=await draftAction(p,type,payload,randomUUID());return (await confirmAction(p,d.id,d.version,d.payload_hash,randomUUID(),randomUUID())).body.record;};
 const shift=await act('create_shift',{workerUserId:w.id,startsAt:iso(0),endsAt:iso(8),label:'Synthetic multilingual source provenance'});
 const tasks:any[]=[];
 try{
  for(const [index,[locale,instructions]]of ([['en','Check the marked railing.'],['hi','चिह्नित रेलिंग की जाँच करें।'],['bn','চিহ্নিত রেলিং পরীক্ষা করুন।'],['ta','குறிக்கப்பட்ட கைப்பிடியைச் சரிபார்க்கவும்.']] as const).entries()){
   const d=await draftAction(p,'create_task',{workerUserId:w.id,title:'Synthetic source provenance '+locale,instructions,location:'Synthetic landing',scheduledStart:iso(index*2),scheduledEnd:iso(index*2+1),sourceLocale:locale==='en'?'ta':'en'},randomUUID());
   expect(d.payload.sourceLocale).toBe(locale);expect(d.payload.instructions).toBe(instructions);expect(d.consumed_at).toBeNull();
   const task=(await confirmAction(p,d.id,d.version,d.payload_hash,randomUUID(),randomUUID())).body.record;tasks.push(task);
   const read=await getTask(w,task.id);expect(read.source_locale).toBe(locale);expect(read.instructions).toBe(instructions);
  }
  let task=tasks[2];const originalRevision=task.current_revision_id;
  task=await act('revise_task',{taskId:task.id,expectedVersion:task.version,location:'Another synthetic landing'});tasks[2]=task;
  expect((await getTask(w,task.id)).source_locale).toBe('bn');
  task=await act('revise_task',{taskId:task.id,expectedVersion:task.version,instructions:'Check the replacement railing.',sourceLocale:'bn'});tasks[2]=task;
  expect((await getTask(w,task.id)).source_locale).toBe('en');
  const old=await transaction(p,async db=>(await db.query('SELECT snapshot FROM vb.task_versions WHERE id=$1',[originalRevision])).rows[0]);
  expect(old.snapshot.sourceLocale).toBe('bn');expect(old.snapshot.instructions).toBe('চিহ্নিত রেলিং পরীক্ষা করুন।');
 }finally{
  for(const task of tasks)await act('cancel_task',{taskId:task.id,expectedVersion:task.version,reason:'Synthetic provenance verification finished; retain history.'});
  await act('cancel_shift',{shiftId:shift.id,expectedVersion:shift.version,reason:'Synthetic provenance verification finished; retain history.'});
 }
},120000);
