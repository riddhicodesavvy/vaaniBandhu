import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {it,expect,vi,afterAll} from 'vitest';
import {demoPrincipal,fixture} from './helpers/demo.ts';
import * as domain from '../server/domain.ts';
import {voiceTurn} from '../server/voice.ts';
import {startConversation} from '../server/voice-actions.ts';
import {closePool,transaction} from '../server/db.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
const audit=it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true');
afterAll(async()=>{vi.unstubAllGlobals();await closePool();});
audit('A/E/G/H/K/N: actual RLS-scoped service persists one confirmed task, revisions and outbox independently of disabled Telegram',async()=>{
 const contractor=(await demoPrincipal('contractor')).principal,worker=(await demoPrincipal('rahul-painter')).principal,other=(await demoPrincipal('other-contractor')).principal;
 expect(contractor.organizationId).toBe(fixture.organizationId);
 const existingShift=await transaction(contractor,async db=>(await db.query("SELECT id FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled AND starts_at<='2031-02-03T03:30:00Z' AND ends_at>='2031-02-03T04:30:00Z'",[worker.id])).rows[0]);if(!existingShift){const shift=await domain.draftAction(contractor,'create_shift',{workerUserId:worker.id,startsAt:'2031-02-03T02:30:00Z',endsAt:'2031-02-03T12:30:00Z',label:'Recorded isolated acceptance availability'},randomUUID());await domain.confirmAction(contractor,shift.id,shift.version,shift.payload_hash,randomUUID(),randomUUID());}
 const profile=(await domain.listWorkers(contractor)).find(w=>w.user_id===worker.id)!;expect(profile).toBeTruthy();
 for(const old of (await domain.listTasks(contractor)).filter(t=>t.title.startsWith('Acceptance isolated ')&&!t.cancelled&&t.creator_id===contractor.id)){const cleanup=await domain.draftAction(contractor,'cancel_task',{taskId:old.id,expectedVersion:old.version,reason:'Retire interrupted isolated acceptance check; retain historical evidence.'},randomUUID());await domain.confirmAction(contractor,cleanup.id,cleanup.version,cleanup.payload_hash,randomUUID(),randomUUID());}
 const before=(await domain.listTasks(contractor)).map(t=>t.id),session=await startConversation(contractor,true),run=randomUUID().slice(0,8);
 const args={workerQuery:profile.worker_code,title:'Acceptance isolated '+run,instructions:'Fictional acceptance check only: paint all fourth-floor walls green. No physical work is authorized.',location:'Fourth floor — isolated acceptance',scheduledStart:'2031-02-03T03:30:00.000Z',scheduledEnd:'2031-02-03T04:30:00.000Z'};
 let taskId:string|undefined;const evidence:any={run,isolatedOrganization:contractor.organizationId,providerCalls:0,messagesSent:0,interpretation:'Injected validated canonical plans; domain persistence verification, not linguistic acceptance'};
 vi.stubEnv('SARVAM_SYNTHESIS_ENABLED','false');vi.stubEnv('TTS_LIVE_CALLS_ENABLED','false');
 vi.stubGlobal('fetch',vi.fn(async()=>{throw Error('Network prohibited after authenticated sign-in');}));
 const {workerQuery:spokenWorker,...taskFields}=args;
 const creation={interpreter:async()=>validateCanonicalPlan({primaryIntent:'task_create',mode:'write',entities:{workerRefs:[spokenWorker],siteRefs:[contractor.siteId]},action:{type:'create_task',payload:taskFields}})};
 try{
  await expect(voiceTurn(contractor,{text:'What tasks are remaining?',locale:'en',sessionId:session.sessionId},randomUUID(),'telegram')).rejects.toMatchObject({code:'SESSION_NOT_FOUND'});
  const draft=await voiceTurn(contractor,{text:`Assign ${profile.display_name} the ${profile.trade} to paint all fourth-floor walls green. This is an isolated acceptance check, starting 3 February 2031 at 9 am and ending at 10 am.`,locale:'en',sessionId:session.sessionId},randomUUID(),'pwa',creation);expect(draft.actionStatus).toBe('awaiting_confirmation');expect((await domain.listTasks(contractor)).map(t=>t.id)).toEqual(before);
  const reviewed={id:draft.pendingAction.id,version:draft.pendingAction.version,payloadHash:draft.pendingAction.payload_hash};
  const committed=await voiceTurn(contractor,{text:'Yes',locale:'en',sessionId:session.sessionId,reviewedAction:reviewed},randomUUID());expect(committed.actionStatus).toBe('committed');taskId=committed.result.record.id;
  const repeated=await voiceTurn(contractor,{text:'Yes',locale:'en',sessionId:session.sessionId,reviewedAction:reviewed},randomUUID());expect(repeated.result.record.id).toBe(taskId);
  const contractorRows=await domain.listTasks(contractor),workerRows=await domain.listTasks(worker);expect(contractorRows.filter(t=>t.title===args.title)).toHaveLength(1);expect(workerRows.find(t=>t.id===taskId)?.instructions).toBe(args.instructions);
  const saved=await domain.getTask(contractor,taskId!);expect(saved.assignments.map((a:any)=>a.worker_user_id)).toEqual([worker.id]);expect(saved.organization_id).toBe(contractor.organizationId);expect(saved.site_id).toBe(contractor.siteId);
  const activity=await domain.getTaskActivity(contractor,taskId!);expect(activity.history).toHaveLength(1);expect(activity.notifications).toHaveLength(1);expect(['recipient_unavailable','outbound_disabled']).toContain(activity.notifications[0].state);
  await expect(domain.getTask(other,taskId!)).rejects.toMatchObject({code:'TASK_NOT_FOUND'});const {workerQuery,...unauthorized}=args;await expect(domain.draftAction(worker,'create_task',{...unauthorized,workerUserId:worker.id},randomUUID())).rejects.toMatchObject({code:'CONTRACTOR_REQUIRED'});
  const correction={interpreter:async()=>validateCanonicalPlan({primaryIntent:'task_revise',mode:'write',conversationRef:'correct',entities:{siteRefs:[contractor.siteId]},action:{type:'revise_task',payload:{taskId,expectedVersion:saved.version,instructions:saved.instructions.replace('green','white')}}})};
  const editSession=await startConversation(contractor,true),revision=await voiceTurn(contractor,{text:'Change the colour to white.',locale:'en',sessionId:editSession.sessionId,focus:{taskId:taskId!,taskRevisionId:saved.current_revision_id}},randomUUID(),'pwa',correction);expect(revision.pendingAction.payload).toMatchObject({taskId,expectedVersion:saved.version,instructions:args.instructions.replace('green','white')});
  const stale=await domain.draftAction(contractor,'revise_task',{taskId:taskId!,expectedVersion:saved.version,instructions:'Fictional obsolete blue revision.'},randomUUID());
  const result=await domain.confirmAction(contractor,revision.pendingAction.id,revision.pendingAction.version,revision.pendingAction.payload_hash,randomUUID(),randomUUID());expect(result.body.record.id).toBe(taskId);await expect(domain.confirmAction(contractor,stale.id,stale.version,stale.payload_hash,randomUUID(),randomUUID())).rejects.toMatchObject({code:'VERSION_CONFLICT'});await domain.cancelDraft(contractor,stale.id);evidence.staleConfirmationDenied=true;
  const updated=await domain.getTask(worker,taskId!);expect(updated.instructions).toContain('white');expect(updated.location).toBe(saved.location);expect(+new Date(updated.scheduled_start)).toBe(+new Date(saved.scheduled_start));
  await expect(voiceTurn(contractor,{text:'Change colour to blue.',locale:'en',sessionId:editSession.sessionId,focus:{taskId:taskId!,taskRevisionId:saved.current_revision_id}},randomUUID())).rejects.toMatchObject({code:'TASK_CHANGED'});
  const after=await domain.getTaskActivity(contractor,taskId!);expect(after.history).toHaveLength(2);expect(after.history[1].snapshot.instructions).toContain('green');expect(after.notifications).toHaveLength(2);
  expect(fetch).not.toHaveBeenCalled();evidence.taskId=taskId;evidence.contractorVisible=contractorRows.some(t=>t.id===taskId);evidence.workerVisible=workerRows.some(t=>t.id===taskId);evidence.exactlyOneTask=true;evidence.repeatedYesSameRecord=true;evidence.revisions=after.history.length;evidence.notifications=after.notifications;evidence.crossTenantDenied=true;evidence.staleCorrectionDenied=true;
 }finally{
  vi.unstubAllGlobals();vi.unstubAllEnvs();if(taskId){const current=await domain.getTask(contractor,taskId),cleanup=await domain.draftAction(contractor,'cancel_task',{taskId,expectedVersion:current.version,reason:'Completed isolated acceptance verification; retain all audit and revision history.'},randomUUID());await domain.confirmAction(contractor,cleanup.id,cleanup.version,cleanup.payload_hash,randomUUID(),randomUUID());evidence.retired=true;evidence.auditCount=await transaction(contractor,async db=>(await db.query('SELECT count(*)::int n FROM vb.audit_logs WHERE record_id=$1',[taskId])).rows[0].n);}
  fs.mkdirSync('artifacts/acceptance',{recursive:true});fs.writeFileSync('artifacts/acceptance/persistence.json',JSON.stringify(evidence,null,2));
 }
});
