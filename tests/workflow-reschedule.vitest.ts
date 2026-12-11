import {it,expect,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {securityPrincipal} from './helpers/audit-security.ts';
import {draftAction,confirmAction,getTask,getTaskActivity} from '../server/domain.ts';
import {voiceTurn} from '../server/voice.ts';
import {closePool} from '../server/db.ts';
afterAll(closePool);
it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('reported ordinal reschedule travels through real preview and confirmation, retaining worker/instructions/history',async()=>{
 const p=await securityPrincipal(),worker=await securityPrincipal('rahul-painter'),year=new Date().getUTCFullYear()+50;
 const at=(day:number,hour:number)=>`${year}-01-${String(day).padStart(2,'0')}T${String(hour).padStart(2,'0')}:00:00+05:30`;
 const act=async(type:any,v:any)=>{const d=await draftAction(p,type,v,randomUUID());return (await confirmAction(p,d.id,d.version,d.payload_hash,randomUUID(),randomUUID())).body.record;};
 const shifts:any[]=[];let task:any;
 try{for(const day of [7,9,10])shifts.push(await act('create_shift',{workerUserId:worker.id,startsAt:at(day,9),endsAt:at(day,18),label:'Isolated reschedule availability'}));
  task=await act('create_task',{workerUserId:worker.id,title:'Isolated schedule reference',instructions:'Retain these exact instructions and this worker.',location:'Isolated fixture',scheduledStart:at(7,9),scheduledEnd:at(7,18),clearanceRequired:false});
  const preview=await voiceTurn(p,{text:'The work I gave Rahul on 7th should be shifted to 9th and it should be completed the day after.',locale:'en',focus:{taskId:task.id}},randomUUID());expect(preview.actionStatus).toBe('awaiting_confirmation');const d=preview.pendingAction!;expect(d.payload.scheduledStart).toBe(new Date(at(9,9)).toISOString());expect(d.payload.scheduledEnd).toBe(new Date(at(10,18)).toISOString());expect(d.payload).not.toHaveProperty('workerUserId');expect(d.payload).not.toHaveProperty('instructions');
  const committed=await voiceTurn(p,{text:'yes',locale:'en',sessionId:preview.sessionId,reviewedAction:{id:d.id,version:d.version,payloadHash:d.payload_hash}},randomUUID());expect(committed.actionStatus).toBe('committed');task=await getTask(p,task.id);expect(task.version).toBe(2);expect(task.instructions).toBe('Retain these exact instructions and this worker.');expect(task.assignments.map((a:any)=>a.worker_user_id)).toEqual([worker.id]);expect((await getTaskActivity(p,task.id)).history).toHaveLength(2);
 }finally{if(task){const current=await getTask(p,task.id);await act('cancel_task',{taskId:task.id,expectedVersion:current.version,reason:'Isolated reschedule acceptance complete; preserve history.'});}for(const shift of shifts)await act('cancel_shift',{shiftId:shift.id,expectedVersion:shift.version,reason:'Isolated reschedule acceptance complete.'});}
},180000);
