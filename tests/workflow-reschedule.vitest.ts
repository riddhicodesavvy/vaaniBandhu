import {it,expect,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {securityPrincipal} from './helpers/audit-security.ts';
import {draftAction,confirmAction,getTask,getTaskActivity} from '../server/domain.ts';
import {voiceTurn} from '../server/voice.ts';
import {transaction,closePool} from '../server/db.ts';
import type {CanonicalInterpreter} from '../server/canonical-orchestrator.ts';
afterAll(closePool);
it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('reported ordinal reschedule travels through real preview and confirmation, retaining worker/instructions/history',async()=>{
 const p=await securityPrincipal(),worker=await securityPrincipal('rahul-painter');
 const occ=await transaction(p,async db=>(await db.query('SELECT max(last) last FROM (SELECT max(t.scheduled_end) last FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1 AND NOT t.cancelled UNION ALL SELECT max(ends_at) FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled UNION ALL SELECT max(ends_at) FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled) occupied',[worker.id])).rows[0].last);
 const year=Math.max(new Date().getUTCFullYear()+50,occ?new Date(occ).getUTCFullYear()+2:0);
 const at=(day:number,hour:number)=>`${year}-01-${String(day).padStart(2,'0')}T${String(hour).padStart(2,'0')}:00:00+05:30`;
 const act=async(type:any,v:any)=>{const d=await draftAction(p,type,v,randomUUID());return (await confirmAction(p,d.id,d.version,d.payload_hash,randomUUID(),randomUUID())).body.record;};
 const shifts:any[]=[];let task:any;
 try{for(const day of [7,9,10])shifts.push(await act('create_shift',{workerUserId:worker.id,startsAt:at(day,9),endsAt:at(day,18),label:'Isolated reschedule availability'}));
  task=await act('create_task',{workerUserId:worker.id,title:'Isolated schedule reference',instructions:'Retain these exact instructions and this worker.',location:'Isolated fixture',scheduledStart:at(7,9),scheduledEnd:at(7,18),clearanceRequired:false});
  const interpreter:CanonicalInterpreter=async()=>({schemaVersion:'1.0',primaryIntent:'task_revise',mode:'write',scope:'current',subIntents:[],facets:[],excludedFacets:[],positiveBalanceOnly:false,filters:{unfinishedOnly:false},negatedActions:[],temporal:{kind:'future',startsAt:new Date(at(9,9)).toISOString(),endsAt:new Date(at(10,18)).toISOString(),includeOverdueWhenTodayEmpty:false},entities:{workerRefs:['Rahul'],thirdPartyScope:'self',siteRefs:[],taskId:task.id},corrections:[],conversationRef:'new',requiredParams:[],missingParams:[],requiresConfirmation:false,confidence:1,action:{type:'revise_task',payload:{scheduledStart:new Date(at(9,9)).toISOString(),scheduledEnd:new Date(at(10,18)).toISOString()}}});
  const preview=await voiceTurn(p,{text:'The work I gave Rahul on 7th should be shifted to 9th and it should be completed the day after.',locale:'en',focus:{taskId:task.id}},randomUUID(),'pwa',{interpreter});expect(preview.actionStatus).toBe('awaiting_confirmation');const d=preview.pendingAction!;expect(d.payload.scheduledStart).toBe(new Date(at(9,9)).toISOString());expect(d.payload.scheduledEnd).toBe(new Date(at(10,18)).toISOString());expect(d.payload).not.toHaveProperty('workerUserId');expect(d.payload).not.toHaveProperty('instructions');
  const committed=await voiceTurn(p,{text:'yes',locale:'en',sessionId:preview.sessionId,reviewedAction:{id:d.id,version:d.version,payloadHash:d.payload_hash}},randomUUID());expect(committed.actionStatus).toBe('committed');task=await getTask(p,task.id);expect(task.version).toBe(2);expect(task.instructions).toBe('Retain these exact instructions and this worker.');expect(task.assignments.map((a:any)=>a.worker_user_id)).toEqual([worker.id]);expect((await getTaskActivity(p,task.id)).history).toHaveLength(2);
 }finally{if(task){const current=await getTask(p,task.id);await act('cancel_task',{taskId:task.id,expectedVersion:current.version,reason:'Isolated reschedule acceptance complete; preserve history.'});}for(const shift of shifts)await act('cancel_shift',{shiftId:shift.id,expectedVersion:shift.version,reason:'Isolated reschedule acceptance complete.'});}
},180000);
