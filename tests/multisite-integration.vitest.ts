import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {it,expect,beforeAll,afterAll,vi} from 'vitest';
import {authenticateDemo,at,site,demoAccounts,multi} from './helpers/multisite.ts';
import {demoPrincipal} from './helpers/demo.ts';
import {principalAtSite} from '../server/sites.ts';
import {workerAvailability,rankWorkers} from '../server/worker-availability.ts';
import {voiceTurn} from '../server/voice.ts';
import {startConversation} from '../server/voice-actions.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import * as domain from '../server/domain.ts';
import {closePool,transaction} from '../server/db.ts';
let contractor:any,painter:any,electrician:any,outsider:any;const evidence:any={paidCalls:0,messagesSent:0,checks:[]};
beforeAll(async()=>{
 contractor=await authenticateDemo('contractor');painter=await authenticateDemo('rahul-painter','business');electrician=await authenticateDemo('rahul-electrician','business');outsider=await demoPrincipal('other-contractor');
 vi.stubEnv('SARVAM_SYNTHESIS_ENABLED','false');vi.stubEnv('TTS_LIVE_CALLS_ENABLED','false');
});
afterAll(async()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();await closePool();fs.mkdirSync('artifacts/multisite',{recursive:true});fs.writeFileSync('artifacts/multisite/database-evidence.json',JSON.stringify(evidence,null,2));});
it('D/E/G: actual memberships, skills, shifts, leave and cross-site conflicts produce distinct evidence',async()=>{
 const c=contractor.principal,r=demoAccounts.find(a=>a.key==='rahul-painter'),n=demoAccounts.find(a=>a.key==='nila-painter');
 const cross=await workerAvailability(c,r.userId,at(1,9),at(1,10),'Painter');expect(cross.reasons).toContain('CROSS_SITE_CONFLICT');const expectedTitle=await transaction(await principalAtSite(c,site('business').id),async db=>(await db.query('SELECT title FROM vb.tasks WHERE id=$1',[multi.tasks['rahul-business']])).rows[0].title);expect(cross.evidence.some(e=>e.siteName==='Sunrise Business Park'&&e.taskTitle===expectedTitle)).toBe(true);
 const business=await principalAtSite(c,site('business').id),same=await workerAvailability(business,r.userId,at(1,9),at(1,10),'Painter');expect(same.reasons).toContain('EXISTING_TASK_CONFLICT');
 const villas=await principalAtSite(c,site('villas').id);expect((await workerAvailability(villas,r.userId,at(1,14),at(1,15),'Painter')).reasons).toContain('SITE_MEMBERSHIP_REQUIRED');expect((await workerAvailability(villas,n.userId,at(1,9),at(1,10),'Painter')).reasons).toContain('OUTSIDE_WORK_SHIFT');
 expect((await workerAvailability(c,electrician.principal.id,at(1,14),at(1,15),'Painter')).reasons).toContain('SKILL_MISMATCH');
 expect((await workerAvailability(c,demoAccounts.find(a=>a.key==='kavya').userId,at(1,13),at(1,14),'Carpenter')).reasons).toContain('ON_LEAVE');
 expect((await workerAvailability(villas,demoAccounts.find(a=>a.key==='bijoy').userId,at(1,14),at(1,15),'Mason')).reasons).toContain('EXPLICITLY_UNAVAILABLE');
 expect((await workerAvailability(c,r.userId,at(21,9),at(21,10),'Painter')).reasons).toContain('AVAILABILITY_UNKNOWN');
 expect((await rankWorkers(c,at(1,9),at(1,10),'Painter')).filter(w=>w.eligible)).toHaveLength(0);expect((await rankWorkers(c,at(1,14),at(1,15),'Painter')).filter(w=>w.eligible).length).toBeGreaterThanOrEqual(2);
 evidence.availability={crossSite:cross,sameSite:same,noEligible:true,multipleEligible:true};evidence.checks.push('D','E','G');
},240000);
it('named group references create one shared task and current UI focus binds its later correction after a read',async()=>{
 const p=await principalAtSite(contractor.principal,site('business').id),second=(await authenticateDemo('nila-painter','business')).principal,ids=[painter.principal.id,second.id];
 const workers=(await domain.listWorkers(p)).filter(row=>ids.includes(row.user_id));expect(workers).toHaveLength(2);
 const title='Controlled named group '+randomUUID().slice(0,8),instructions='Synthetic fixture only: inspect the recorded sample brackets.',session=await startConversation(p,true);
 let saved:any,interpretations=0;
 const send=(text:string,plan:any,extra:any={})=>voiceTurn(p,{text,locale:p.locale,sessionId:session.sessionId,allSites:true,...extra},randomUUID(),'pwa',{interpreter:async()=>{interpretations++;return validateCanonicalPlan(plan);}});
 const yes=(preview:any)=>voiceTurn(p,{text:'Yes',locale:p.locale,sessionId:session.sessionId,reviewedAction:{id:preview.id,version:preview.version,payloadHash:preview.payload_hash}},randomUUID());
 try{
  const created=await send(`Assign ${workers.map(row=>row.display_name).join(' and ')} together to inspect the sample brackets at ${site('business').name}.`,{primaryIntent:'task_create',mode:'write',entities:{workerRefs:workers.map(row=>row.display_name),siteRefs:[site('business').name]},action:{type:'create_group_task',payload:{title,instructions,location:'Isolated group fixture',scheduledStart:at(9,9),scheduledEnd:at(9,10),requiredTrade:'Painter'}}});
  expect(created.actionStatus).toBe('awaiting_confirmation');expect(created.pendingAction.payload.workerUserIds.sort()).toEqual([...ids].sort());expect((await domain.listTasks(p)).some(task=>task.title===title)).toBe(false);
  const committed=await yes(created.pendingAction);expect(committed.actionStatus).toBe('committed');saved=committed.result.record;expect((await domain.listTasks(p)).filter(task=>task.title===title)).toHaveLength(1);
  expect((await domain.getTask(p,saved.id)).assignments.map((row:any)=>row.worker_user_id).sort()).toEqual([...ids].sort());
  // The shared task is identical; existing RLS keeps each worker's assignment
  // state private instead of exposing the other worker's lifecycle records.
  for(const worker of [painter.principal,second]){const visible=await domain.getTask(worker,saved.id);expect(visible).toMatchObject({id:saved.id,site_id:p.siteId,version:1,instructions});expect(visible.assignments.map((row:any)=>row.worker_user_id)).toEqual([worker.id]);}
  await expect(domain.getTask(electrician.principal,saved.id)).rejects.toMatchObject({code:'TASK_NOT_FOUND'});await expect(domain.getTask(outsider.principal,saved.id)).rejects.toMatchObject({code:'TASK_NOT_FOUND'});
  const read=await send('Show recorded outstanding balances.',{primaryIntent:'financial_query',mode:'read',conversationRef:'suspend_for_read',facets:['outstanding'],temporal:{kind:'all'},entities:{thirdPartyScope:'all_authorized'}});expect(read.actionStatus).toBe('read_only');
  const updatedInstructions='Synthetic fixture only: inspect each recorded sample bracket twice.';
  const revision=await send('Change the fixture instructions to inspect each bracket twice.',{primaryIntent:'task_revise',mode:'write',conversationRef:'correct',action:{type:'revise_task',payload:{instructions:updatedInstructions}}},{focus:{taskId:saved.id,taskRevisionId:saved.current_revision_id}});
  expect(revision.actionStatus).toBe('awaiting_confirmation');expect(revision.pendingAction.payload).toMatchObject({taskId:saved.id,expectedVersion:1,instructions:updatedInstructions});expect((await domain.getTask(p,saved.id)).instructions).toBe(instructions);
  expect((await yes(revision.pendingAction)).actionStatus).toBe('committed');
  for(const worker of [painter.principal,second]){const task=await domain.getTask(worker,saved.id);expect(task.version).toBe(2);expect(task.instructions).toBe(updatedInstructions);expect(task.title).toBe(title);expect(task.site_id).toBe(p.siteId);}
  const before=interpretations;await expect(send('Change the fixture instructions again.',{primaryIntent:'task_revise',mode:'write',action:{type:'revise_task',payload:{instructions:'Stale replacement'}}},{focus:{taskId:saved.id,taskRevisionId:saved.current_revision_id}})).rejects.toMatchObject({code:'TASK_CHANGED'});expect(interpretations).toBe(before);
  evidence.namedGroup={taskId:saved.id,workers:ids,correctedVersion:2,scope:'Injected canonical plans with real authenticated membership and DB;not linguistic acceptance',sameSharedRecord:true,staleRevisionDeniedBeforeInterpretation:true,providerCalls:0};
 }finally{if(saved){const current=await domain.getTask(p,saved.id),retire=await domain.draftAction(p,'cancel_task',{taskId:saved.id,expectedVersion:current.version,reason:'Synthetic group/focus verification complete;retain history.'},randomUUID());await domain.confirmAction(p,retire.id,retire.version,retire.payload_hash,randomUUID(),randomUUID());}}
},120000);
it('A/B/F/H: real persisted conversation retains work through site choice, relative deadline and delegated worker recommendation',async()=>{
 const p=contractor.principal,s=await startConversation(p,true),fields={workerQuery:'Rahul painter',title:'Controlled conversational painting',instructions:'Fictional acceptance only: paint all fourth-floor walls green.',location:'Fourth floor',requiredTrade:'Painter',scheduledStart:at(1,9)};
 const action=(payload:any,entities:any={},conversationRef='continue')=>({primaryIntent:'domain_action',mode:'write',action:{type:'create_task',payload},entities,conversationRef});
 // Match the browser's explicit all-sites origin. A selected single-site input
 // should not be forced to clarify a site that the user already selected.
 const send=(text:string,plan:any)=>voiceTurn(p,{sessionId:s.sessionId,text,locale:'en',allSites:true},randomUUID(),'pwa',{interpreter:async()=>validateCanonicalPlan(plan)});
 const {workerQuery,...initial}=fields;
 let reply=await send('Assign Rahul the painter to paint the fourth-floor walls green tomorrow morning.',action(initial,{workerRefs:['Rahul painter']},'new'));expect(reply.actionStatus).toBe('needs_clarification');expect(reply.records).toHaveLength(3);expect(Array.isArray(reply.records)).toBe(true);expect((reply.records as {id:string}[]).map(record=>record.id).sort()).toEqual(multi.sites.map((record:any)=>record.id).sort());expect(reply.replyText).toMatch(/which site/i);
 reply=await send('Sunrise Business Park.',action({},{siteRefs:['Sunrise Business Park']}));expect(reply.actionStatus).toBe('needs_clarification');
 const selectedSite=await transaction(p,async db=>(await db.query('SELECT context FROM vb.conversation_sessions WHERE id=$1',[s.sessionId])).rows[0].context.proposal.siteId);expect(selectedSite).toBe(site('business').id);
 reply=await send('It should end by the day after it.',action({scheduledEnd:at(2,17)}));expect(reply.replyText).toContain('Rahul Sharma');expect(reply.replyText).toContain('Sunrise Business Park');expect(reply.actionStatus).toBe('needs_clarification');
 reply=await send('Make it tomorrow afternoon from 2 pm to 4 pm.',action({scheduledStart:at(1,14),scheduledEnd:at(1,16)},{},'correct'));expect(reply.actionStatus).toBe('awaiting_confirmation');
 reply=await send('Whoever is available, assign it to them.',action({},{workerSelection:'available'},'correct'));expect(reply.actionStatus).toBe('awaiting_confirmation');expect(reply.pendingAction.site_id).toBe(site('business').id);expect(reply.pendingAction.payload.instructions).toBe(fields.instructions);expect(reply.pendingAction.payload.workerUserId).toBe(demoAccounts.find(a=>a.key==='nila-painter').userId);
 await domain.cancelDraft(await principalAtSite(p,site('business').id),reply.pendingAction.id);evidence.conversation={sessionId:s.sessionId,siteId:reply.pendingAction.site_id,selectedWorkerId:reply.pendingAction.payload.workerUserId,providerInterpretation:'injected canonical plans; not linguistic acceptance',persistedDraft:true};evidence.checks.push('A','B','F','H');
},240000);
it('I/O/P/Q/R: concurrent real confirmations allow one task, preserve one shared record and isolate wrong recipients',async()=>{
 const p=await principalAtSite(contractor.principal,site('business').id),payload={workerUserId:painter.principal.id,title:'Controlled multi-site allocation '+randomUUID().slice(0,8),instructions:'Fictional acceptance only: inspect the green sample. No physical work.',location:'Business Park test area',scheduledStart:at(8,9),scheduledEnd:at(8,11),requiredTrade:'Painter'};
 const drafts=await Promise.all([domain.draftAction(p,'create_task',payload,randomUUID()),domain.draftAction(p,'create_task',payload,randomUUID())]),keys=[randomUUID(),randomUUID()];let saved:any;
 try{
  const results=await Promise.allSettled(drafts.map((d,i)=>domain.confirmAction(p,d.id,d.version,d.payload_hash,keys[i],randomUUID()))),winners=results.filter(r=>r.status==='fulfilled') as PromiseFulfilledResult<any>[];expect(winners).toHaveLength(1);saved=winners[0].value.body.record;
  const losing=results.find(r=>r.status==='rejected') as PromiseRejectedResult;expect(['EXISTING_TASK_CONFLICT','CROSS_SITE_CONFLICT']).toContain(losing.reason.code);
  const winner=results.findIndex(r=>r.status==='fulfilled'),again=await domain.confirmAction(p,drafts[winner].id,drafts[winner].version,drafts[winner].payload_hash,keys[winner],randomUUID());expect(again.body.record.id).toBe(saved.id);
  const workerView=await domain.getTask(painter.principal,saved.id),contractorView=await domain.getTask(p,saved.id);expect(workerView.id).toBe(contractorView.id);expect(workerView.version).toBe(contractorView.version);expect(saved.site_id).toBe(site('business').id);expect(saved.assignments.map((a:any)=>a.worker_user_id)).toEqual([painter.principal.id]);
  await expect(domain.getTask(electrician.principal,saved.id)).rejects.toMatchObject({code:'TASK_NOT_FOUND'});await expect(domain.getTask(outsider.principal,saved.id)).rejects.toMatchObject({code:'TASK_NOT_FOUND'});
  const activity=await domain.getTaskActivity(p,saved.id);expect(activity.notifications).toHaveLength(1);expect(activity.notifications[0].state).toBe('recipient_unavailable');evidence.persistence={taskId:saved.id,siteId:saved.site_id,workerId:painter.principal.id,revision:saved.version,sameTaskBothRoles:true,wrongRecipientDenied:true,crossTenantDenied:true,concurrentConflictsPrevented:true,repeatConfirmationSameId:true,notification:activity.notifications[0]};evidence.checks.push('I','O','P','Q','R');
 }finally{for(const d of drafts)await domain.cancelDraft(p,d.id).catch(()=>{});if(saved){const current=await domain.getTask(p,saved.id),retire=await domain.draftAction(p,'cancel_task',{taskId:saved.id,expectedVersion:current.version,reason:'Controlled multi-site test complete; retain all records and audit history.'},randomUUID());await domain.confirmAction(p,retire.id,retire.version,retire.payload_hash,randomUUID(),randomUUID());evidence.persistence.retired=true;}}
},240000);
