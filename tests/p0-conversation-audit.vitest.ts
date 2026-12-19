import {listTasks,draftAction,confirmAction} from '../server/domain.ts';
import fs from 'node:fs';
import {it,expect,afterAll,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {demoPrincipal,fixture} from './helpers/demo.ts';
import {applySyntheticTestProviderEnv,canonicalJsonResponse} from './helpers/canonical-test-harness.ts';
import {voiceTurn} from '../server/voice.ts';
import {startConversation,getConversation} from '../server/voice-actions.ts';
import {transaction,closePool} from '../server/db.ts';
const audit=it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true');
afterAll(()=>{vi.unstubAllGlobals();return closePool();});
audit('audit: exact multi-turn amendments, readback, recovery and five confirmations create one final assignment',async()=>{
 const p=(await demoPrincipal('contractor')).principal,rahulId=fixture.users.find((u:any)=>u.key==='rahul-painter').userId;const occ=await transaction(p,async db=>(await db.query('SELECT max(end_at) last FROM (SELECT t.scheduled_end end_at FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1 UNION ALL SELECT ends_at FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled UNION ALL SELECT ends_at FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled) occupied',[rahulId])).rows[0].last);const targetMs=Math.max(Date.now()+86400000,Date.parse(occ||'2000-01-01')+86400000);const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(targetMs));
 const sd=await draftAction(p,'create_shift',{workerUserId:rahulId,startsAt:new Date(today+'T08:00:00+05:30').toISOString(),endsAt:new Date(today+'T14:00:00+05:30').toISOString(),label:'Conversation audit shift'},randomUUID());await confirmAction(p,sd.id,sd.version,sd.payload_hash,randomUUID(),randomUUID());
 for(const old of (await listTasks(p)).filter(t=>t.title==='Fictional painting drill'&&!t.cancelled&&t.creator_id===p.id)){const cleanup=await draftAction(p,'cancel_task',{taskId:old.id,expectedVersion:old.version,reason:'Retire the earlier isolated audit reproduction; retain its history.'},randomUUID());await confirmAction(p,cleanup.id,cleanup.version,cleanup.payload_hash,randomUUID(),randomUUID());}
 const at=(hour:number)=>new Date(today+'T'+String(hour).padStart(2,'0')+':00:00+05:30').toISOString();
 const ledger=applySyntheticTestProviderEnv(vi.stubEnv);
 const argumentsQueue=[
  {primaryIntent:'task_create' as const,mode:'write' as const,entities:{workerRefs:['Rahul'],thirdPartyScope:'self' as const,siteRefs:[]},action:{type:'create_task' as const,payload:{title:'Fictional painting drill',instructions:'Review mock painting materials only. No real construction work.',clearanceRequired:false}}},
  {primaryIntent:'task_create' as const,mode:'write' as const,conversationRef:'continue' as const,entities:{workerRefs:['Rahul Painter'],thirdPartyScope:'self' as const,siteRefs:[]},action:{type:'create_task' as const,payload:{}}},
  {primaryIntent:'task_create' as const,mode:'write' as const,conversationRef:'continue' as const,action:{type:'create_task' as const,payload:{location:'Block A'}}},
  {primaryIntent:'task_create' as const,mode:'write' as const,conversationRef:'continue' as const,action:{type:'create_task' as const,payload:{scheduledStart:at(9),scheduledEnd:at(11)}}},
  {primaryIntent:'task_create' as const,mode:'write' as const,conversationRef:'correct' as const,action:{type:'create_task' as const,payload:{location:'Block B'}}},
  {primaryIntent:'task_create' as const,mode:'write' as const,conversationRef:'correct' as const,action:{type:'create_task' as const,payload:{scheduledStart:at(10),scheduledEnd:at(12)}}},
  {primaryIntent:'task_create' as const,mode:'write' as const,conversationRef:'continue' as const,action:{type:'create_task' as const,payload:{}}},
 ];
 let activePlan:typeof argumentsQueue[number]|undefined;
 vi.stubGlobal('fetch',async(_url:any,init:any)=>{const body=JSON.parse(init?.body||'{}');if(body.response_format?.type==='json_schema'){if(body.response_format.json_schema.name==='vaanibandhu_selection')activePlan=argumentsQueue.shift();if(!activePlan)throw Error('Unexpected model call in controlled conversation');return canonicalJsonResponse(activePlan,body);}return new Response('{}',{status:503});});
 const session=await startConversation(p,true),transcript:any[]=[];const count=()=>transaction(p,async db=>(await db.query('SELECT count(*)::int n FROM vb.tasks WHERE organization_id=$1',[p.organizationId])).rows[0].n);const before=await count();let final:any;
 try{for(const text of ['Assign Rahul painting work.','The painter.','Tomorrow morning at Block A.','Nine to eleven.','Actually, change the location to Block B.','Make it ten to twelve.','Read everything back to me.']){const result=await voiceTurn(p,{text,locale:'en',sessionId:session.sessionId},randomUUID());transcript.push({input:text,actualResponse:result.replyText,actionStatus:result.actionStatus,pendingAction:result.pendingAction});expect(await count()).toBe(before);final=result;}
 expect(argumentsQueue).toHaveLength(0);expect(final.pendingAction.payload).toMatchObject({workerUserId:fixture.users.find((u:any)=>u.key==='rahul-painter').userId,location:'Block B',scheduledStart:at(10),scheduledEnd:at(12)});
 expect((await getConversation(p)).pendingAction.id).toBe(final.pendingAction.id);
 const committed=await voiceTurn(p,{text:'Yes, confirm.',locale:'en',sessionId:session.sessionId},randomUUID());expect(committed.actionStatus).toBe('committed');transcript.push({input:'Yes, confirm.',actualResponse:committed.replyText,result:committed.result});for(let n=0;n<5;n++){const repeat=await voiceTurn(p,{text:'Yes.',locale:'en',sessionId:session.sessionId},randomUUID());expect(repeat.result).toEqual(committed.result);}expect(await count()).toBe(before+1);
 const history=await transaction(p,async db=>(await db.query('SELECT action,count(*)::int count FROM vb.audit_logs WHERE record_id=$1 GROUP BY action',[committed.result.record.id])).rows);expect(history.some(r=>r.action==='task.created'&&r.count===1)).toBe(true);
 fs.writeFileSync('artifacts/p0-audit/conversation-stress.json',JSON.stringify({mode:'Controlled typed model outputs; actual DB/domain/session controller; no speech or live model accuracy claim',transcript,beforeTasks:before,afterTasks:await count(),taskId:committed.result.record.id,audit:history},null,2));
 }finally{ledger.cleanup();vi.unstubAllGlobals();vi.unstubAllEnvs();}
},240000);
audit('audit: an expired conversation cannot execute a later yes',async()=>{const p=(await demoPrincipal('contractor')).principal;const session=await startConversation(p,true);await transaction(p,db=>db.query("UPDATE vb.conversation_sessions SET expires_at=now()-interval '1 second' WHERE id=$1",[session.sessionId]));await expect(voiceTurn(p,{text:'Yes.',locale:'en',sessionId:session.sessionId},randomUUID())).rejects.toMatchObject({code:'SESSION_NOT_FOUND'});});
