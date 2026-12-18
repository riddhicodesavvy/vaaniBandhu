import {randomUUID} from 'node:crypto';
import {demoPrincipal} from './demo.ts';
import {transaction} from '../../server/db.ts';
import {draftAction,confirmAction,getTask} from '../../server/domain.ts';

/** Real domain fixtures, never a substitute task returned by a mock. */
export async function reserveTestShift(workerKey='rahul-painter'){
 const p=(await demoPrincipal('contractor')).principal,worker=(await demoPrincipal(workerKey)).principal;
 const target=new URL(process.env.APP_DATABASE_URL||'invalid:');
 if(process.env.NODE_ENV!=='test'||process.env.VB_AUDIT_ISOLATED!=='true'||target.hostname!=='127.0.0.1'||target.pathname!=='/vb_release_20261213'||!/^vb-demo-[a-f0-9]{16}/.test(p.firebaseUid))throw Error('Owned synthetic fixture required');
 const last=await transaction(p,async db=>(await db.query('SELECT max(at) last FROM (SELECT scheduled_end at FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1 UNION ALL SELECT ends_at FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled UNION ALL SELECT ends_at FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled) occupied',[worker.id])).rows[0].last);
 const startMs=Math.max(Date.now()+5*86400000,last?+new Date(last)+86400000:0);
 if(!Number.isFinite(startMs))throw Error('Invalid fixture schedule');
 const start=new Date(startMs).toISOString(),finish=new Date(startMs+3600000).toISOString();
 const act=async(type:any,payload:any)=>{const draft=await draftAction(p,type,payload,randomUUID());return (await confirmAction(p,draft.id,draft.version,draft.payload_hash,randomUUID(),randomUUID())).body.record;};
 const shift=await act('create_shift',{workerUserId:worker.id,startsAt:new Date(startMs-900000).toISOString(),endsAt:new Date(startMs+4500000).toISOString(),label:'Synthetic test coverage shift'});
 return {p,worker,start,finish,act,cleanup:async(taskId?:string)=>{if(taskId){const task=await getTask(p,taskId);if(!task.cancelled)await act('cancel_task',{taskId,expectedVersion:task.version,reason:'Synthetic test complete; retain history.'});}await act('cancel_shift',{shiftId:shift.id,expectedVersion:shift.version,reason:'Synthetic test complete; retain history.'});}};
}
export async function createWorkerTestTask(workerKey='rahul-painter'){
 const fixture=await reserveTestShift(workerKey);
 try{
  const task=await fixture.act('create_task',{workerUserId:fixture.worker.id,title:'Synthetic stale-revision fixture',instructions:'Read the marked synthetic sample.',location:'Synthetic test room',scheduledStart:fixture.start,scheduledEnd:fixture.finish});
  return {...fixture,task,cleanup:()=>fixture.cleanup(task.id)};
 }catch(error){await fixture.cleanup();throw error;}
}
