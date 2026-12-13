import fs from 'node:fs';
import {it,expect,vi,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {securityPrincipal,securityFixture} from './helpers/audit-security.ts';
import {voiceTurn} from '../server/voice.ts';
import {draftAction,confirmAction} from '../server/domain.ts';
import {startConversation,bindDraft,getConversation} from '../server/voice-actions.ts';
import {transaction,closePool} from '../server/db.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import type {CanonicalInterpreter} from '../server/canonical-orchestrator.ts';
afterAll(()=>{vi.unstubAllGlobals();return closePool();});
it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('audit: a late older model turn cannot overwrite the newer reviewed action and consume its yes',async()=>{
 const p=await securityPrincipal(),worker=securityFixture.users.find((u:any)=>u.key==='rahul-painter');const last=await transaction(p,async db=>(await db.query('SELECT max(end_at) last FROM (SELECT t.scheduled_end end_at FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1 UNION ALL SELECT ends_at FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled UNION ALL SELECT ends_at FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled) occupied',[worker.userId])).rows[0].last);const start=new Date(Math.max(Date.now()+500*86400000,Date.parse(last||'2000-01-01')+86400000));
 const sd=await draftAction(p,'create_shift',{workerUserId:worker.userId,startsAt:new Date(+start-3600000).toISOString(),endsAt:new Date(+start+2*3600000).toISOString(),label:'Race test 1 shift'},randomUUID());await confirmAction(p,sd.id,sd.version,sd.payload_hash,randomUUID(),randomUUID());
 const draft=await draftAction(p,'create_task',{workerUserId:worker.userId,title:'Fictional late-response race',instructions:'No real work. Isolated concurrency test.',location:'Block ORIGINAL',scheduledStart:start.toISOString(),scheduledEnd:new Date(+start+1800000).toISOString(),clearanceRequired:false},randomUUID());const session=await startConversation(p,true);await bindDraft(p,session.sessionId,draft.id);

 // Inject typed interpretation: this test measures late-turn isolation, not
 // provider syntax or linguistic comprehension. Keep the original requests.
 let release:()=>void=()=>{},started:()=>void=()=>{};
 const slowGate=new Promise<void>(resolve=>release=resolve),entered=new Promise<void>(resolve=>started=resolve);
 const interpreter:CanonicalInterpreter=async text=>{
  const old=text.includes('Block OLD');if(old){started();await slowGate;}
  return validateCanonicalPlan({primaryIntent:'task_create',mode:'write',conversationRef:'correct',action:{type:'create_task',payload:{location:old?'Block OLD':'Block NEW'}}});
 };
 vi.stubGlobal('fetch',async()=>{throw Error('No provider traffic permitted in concurrency test');});
 let older:Promise<any>|undefined,gateTimer:ReturnType<typeof setTimeout>|undefined;
 try{
  older=voiceTurn(p,{text:'Actually, change the location to Block OLD.',locale:'en',sessionId:session.sessionId},randomUUID(),'pwa',{interpreter}).then(result=>({result}),error=>({errorCode:error.code}));
  await Promise.race([entered,new Promise((_,reject)=>{gateTimer=setTimeout(()=>reject(Error('Older turn did not enter its controlled interpretation gate')),4000);})]);clearTimeout(gateTimer);
  const newer=await voiceTurn(p,{text:'Actually, change the location to Block NEW.',locale:'en',sessionId:session.sessionId},randomUUID(),'pwa',{interpreter});
  release();const oldResult=await older,current=await getConversation(p);
  const committed=await voiceTurn(p,{text:'Yes.',locale:'en',sessionId:session.sessionId},randomUUID());
  const actual=committed.result.record.location;
  fs.writeFileSync('artifacts/p0-audit/'+(process.env.AUDIT_PHASE||'baseline')+'-slow-turn-race.json',JSON.stringify({mode:'Injected delayed typed interpretation; real scoped sessions and business mutation; no semantic acceptance claim',olderResult:oldResult,newerReviewedDraft:newer.pendingAction,currentDraft:current.pendingAction,confirmedLocation:actual,expectedLocation:'Block NEW',taskId:committed.result.record.id},null,2));
  expect(current.pendingAction.id).toBe(newer.pendingAction.id);expect(actual).toBe('Block NEW');expect(oldResult).toMatchObject({errorCode:'CONVERSATION_CHANGED'});
 }finally{clearTimeout(gateTimer);release();await older;vi.unstubAllGlobals();}

},120000);

it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('audit: a stale tab cannot confirm a different tab preview',async()=>{
 const p=await securityPrincipal(),worker=securityFixture.users.find((u:any)=>u.key==='rahul-painter');
 const last=await transaction(p,async db=>(await db.query('SELECT max(end_at) last FROM (SELECT t.scheduled_end end_at FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1 UNION ALL SELECT ends_at FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled UNION ALL SELECT ends_at FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled) occupied',[worker.userId])).rows[0].last);const start=new Date(Math.max(Date.now()+510*86400000,Date.parse(last||'2000-01-01')+86400000));
 const sd=await draftAction(p,'create_shift',{workerUserId:worker.userId,startsAt:new Date(+start-3600000).toISOString(),endsAt:new Date(+start+2*3600000).toISOString(),label:'Race test 2 shift'},randomUUID());await confirmAction(p,sd.id,sd.version,sd.payload_hash,randomUUID(),randomUUID());
 const make=(location:string)=>draftAction(p,'create_task',{workerUserId:worker.userId,title:'Fictional cross-tab guard',instructions:'Isolated audit only.',location,scheduledStart:start.toISOString(),scheduledEnd:new Date(+start+600000).toISOString(),clearanceRequired:false},randomUUID());
 const old=await make('OLD TAB'),fresh=await make('NEW TAB'),s=await startConversation(p,true);await bindDraft(p,s.sessionId,old.id);await bindDraft(p,s.sessionId,fresh.id);
 const binding=(d:any)=>({id:d.id,version:d.version,payloadHash:d.payload_hash});
 await expect(voiceTurn(p,{text:'Yes.',locale:'en',sessionId:s.sessionId,reviewedAction:binding(old)},randomUUID())).rejects.toMatchObject({code:'PREVIEW_CHANGED'});
 vi.stubGlobal('fetch',async()=>new Response('{}',{status:503}));try{const reply=await voiceTurn(p,{text:'Yes.',locale:'en',sessionId:s.sessionId,reviewedAction:binding(fresh)},randomUUID());expect(reply.result.record.location).toBe('NEW TAB');fs.writeFileSync('artifacts/p0-audit/cross-tab-guard.json',JSON.stringify({staleTab:'PREVIEW_CHANGED',currentTabLocation:reply.result.record.location,taskId:reply.result.record.id},null,2));}finally{vi.unstubAllGlobals();}
},120000);
