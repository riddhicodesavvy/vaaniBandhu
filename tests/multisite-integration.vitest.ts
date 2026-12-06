import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {it,expect,beforeAll,afterAll,vi} from 'vitest';
import {authenticateDemo,at,site,demoAccounts,multi} from './helpers/multisite.ts';
import {demoPrincipal} from './helpers/demo.ts';
import {principalAtSite} from '../server/sites.ts';
import {workerAvailability,rankWorkers} from '../server/worker-availability.ts';
import {voiceTurn} from '../server/voice.ts';
import {startConversation} from '../server/voice-actions.ts';
import * as domain from '../server/domain.ts';
import {closePool,transaction} from '../server/db.ts';
let contractor:any,painter:any,electrician:any,outsider:any;const evidence:any={paidCalls:0,messagesSent:0,checks:[]},queue:any[]=[];
beforeAll(async()=>{
 contractor=await authenticateDemo('contractor');painter=await authenticateDemo('rahul-painter','business');electrician=await authenticateDemo('rahul-electrician','business');outsider=await demoPrincipal('other-contractor');
 vi.stubEnv('SARVAM_SYNTHESIS_ENABLED','false');vi.stubEnv('TTS_LIVE_CALLS_ENABLED','false');vi.stubGlobal('fetch',async(url:any,init:any)=>{if(String(url)!=='https://api.groq.com/openai/v1/chat/completions')throw Error('No further HTTP is allowed in the controlled database test');const body=JSON.parse(init.body);if(!body.tools)throw Error('Unexpected translation');const fields=queue.shift();if(!fields)throw Error('Unexpected mocked interpretation');return Response.json({choices:[{message:{tool_calls:[{function:{name:'prepare_create_task',arguments:JSON.stringify(fields)}}]}}]});});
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
it('A/B/F/H: real persisted conversation retains work through site choice, relative deadline and delegated worker recommendation',async()=>{
 const p=contractor.principal,s=await startConversation(p,true),fields={workerQuery:'Rahul painter',title:'Controlled conversational painting',instructions:'Fictional acceptance only: paint all fourth-floor walls green.',location:'Fourth floor',requiredTrade:'Painter',scheduledStart:at(1,9)};queue.push(fields);
 let reply=await voiceTurn(p,{sessionId:s.sessionId,text:'Assign Rahul the painter to paint the fourth-floor walls green tomorrow morning.',locale:'en'},randomUUID());expect(reply.actionStatus).toBe('needs_clarification');expect(reply.records).toHaveLength(3);expect(reply.replyText).toContain('Which site');
 reply=await voiceTurn(p,{sessionId:s.sessionId,text:'Sunrise Business Park.',locale:'en'},randomUUID());expect(reply.assignmentSiteId).toBe(site('business').id);expect(reply.actionStatus).toBe('needs_clarification');
 reply=await voiceTurn(p,{sessionId:s.sessionId,text:'It should end by the day after it.',locale:'en'},randomUUID());expect(reply.replyText).toContain('Rahul Sharma');expect(reply.replyText).toContain('Sunrise Business Park');expect(reply.actionStatus).toBe('needs_clarification');
 queue.push({scheduledStart:at(1,14),scheduledEnd:at(1,16)});reply=await voiceTurn(p,{sessionId:s.sessionId,text:'Make it tomorrow afternoon from 2 pm to 4 pm.',locale:'en'},randomUUID());expect(reply.actionStatus).toBe('awaiting_confirmation');
 reply=await voiceTurn(p,{sessionId:s.sessionId,text:'Whoever is available, assign it to them.',locale:'en'},randomUUID());expect(reply.actionStatus).toBe('awaiting_confirmation');expect(reply.pendingAction.site_id).toBe(site('business').id);expect(reply.pendingAction.payload.instructions).toBe(fields.instructions);expect(reply.pendingAction.payload.workerUserId).toBe(demoAccounts.find(a=>a.key==='nila-painter').userId);
 await domain.cancelDraft(await principalAtSite(p,site('business').id),reply.pendingAction.id);evidence.conversation={sessionId:s.sessionId,siteId:reply.pendingAction.site_id,selectedWorkerId:reply.pendingAction.payload.workerUserId,providerInterpretation:'mocked',persistedDraft:true};evidence.checks.push('A','B','F','H');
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
