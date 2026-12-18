import {applySyntheticTestProviderEnv} from './helpers/canonical-test-harness.ts';
import {actionFixture,readFixture,scriptedCanonicalTransport,expectSemanticReservations} from './helpers/canonical-fixtures.ts';
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
const fx=vi.hoisted(()=>({session:{} as any,sites:[] as any[],workers:[] as any[],tasks:[] as any[],queue:[] as any[],query:vi.fn(),draft:vi.fn(),confirm:vi.fn(),cancel:vi.fn(),rank:vi.fn(),avail:vi.fn(),recommend:vi.fn()}));
vi.mock('../server/db.ts',()=>({transaction:async(_p:any,work:any)=>work({query:fx.query})}));
vi.mock('../server/domain.ts',()=>({
 listTasks:async(p:any)=>fx.tasks.filter(t=>t.site_id===p.siteId),
 listWorkers:async(p:any)=>fx.workers.filter(w=>w.site_id===p.siteId),
 listChecklists:async()=>[],
 listIncidents:async()=>({incidents:[],handovers:[]}),
 getTask:async(_p:any,id:string)=>fx.tasks.find(t=>t.id===id),
 getTaskAcrossSites:async(p:any,id:string)=>({task:fx.tasks.find(t=>t.id===id),principal:p}),
 roleGate:()=>{},validateAssignment:async()=>{},
 draftAction:fx.draft,
 cancelDraft:fx.cancel,
 confirmAction:fx.confirm
}));
vi.mock('../server/sites.ts',async importOriginal=>{
 const actual=await importOriginal<any>();
 return {...actual,authorizedSites:async()=>fx.sites,principalAtSite:async(p:any,id:string)=>{const s=fx.sites.find(s=>s.id===id);if(!s)throw Object.assign(Error(),{code:'SCOPE_FORBIDDEN'});return {...p,siteId:id,name:s.name,timezone:'Asia/Kolkata'};},organizationWorkers:async()=>fx.workers};
});
vi.mock('../server/worker-availability.ts',async importOriginal=>({...await importOriginal<any>(),workerAvailability:fx.avail,rankWorkers:fx.rank}));
vi.mock('../server/p1-operations.ts',async importOriginal=>({...await importOriginal<any>(),recommendWorkers:fx.recommend,p1Data:async()=>({shifts:[],requests:[],materials:[],messages:[]})}));
vi.mock('../server/media.ts',()=>({synthesize:async()=>null}));

import {voiceTurn} from '../server/voice.ts';
import {explicitYes,explicitCancel} from '../server/voice-actions.ts';
import {delegatedSelection} from '../server/assignment-context.ts';
import {resolveSchedule} from '../server/voice-schedule.ts';
import {classifyVoiceIntent} from '../server/voice-intents.ts';
import {operationalQuestion,taskQueryFilter} from '../server/voice-queries.ts';
import {explicitTaskMessage,taskMessagePlan} from '../server/task-message-intent.ts';

const id=(n:number)=>'00000000-0000-4000-a000-'+String(n).padStart(12,'0');
const p={id:id(1),firebaseUid:'mock-contractor',role:'contractor',organizationId:id(10),siteId:id(11),facilityId:null,locale:'en',timezone:'Asia/Kolkata'} as any;
const turn=(text:string,locale='en',extra:any={})=>voiceTurn({...p,locale},{text,locale,sessionId:fx.session.id,...extra},id(90));

let ledger:ReturnType<typeof applySyntheticTestProviderEnv>;let transport:ReturnType<typeof scriptedCanonicalTransport>;
beforeEach(()=>{
 ledger=applySyntheticTestProviderEnv(vi.stubEnv);vi.stubEnv('GROQ_BACKUP_API_KEY','');vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','false');
 vi.clearAllMocks();vi.stubEnv('GROQ_API_KEY','mock-key');vi.stubEnv('SARVAM_SYNTHESIS_ENABLED','false');vi.stubEnv('TTS_LIVE_CALLS_ENABLED','false');
 fx.sites=[
  {id:id(11),name:'Sunrise Courtyard Residential Project',timezone:'Asia/Kolkata'},
  {id:id(12),name:'Sunrise Business Park',timezone:'Asia/Kolkata'},
  {id:id(13),name:'Sunrise Green Villas',timezone:'Asia/Kolkata'}
 ];
 fx.workers=[
  {user_id:id(2),site_id:id(11),worker_code:'PAINTER',display_name:'Rahul Sharma',trade:'Painter',available:true,membership_active:true,locale:'en'},
  {user_id:id(3),site_id:id(11),worker_code:'NILA',display_name:'Nila Rao',trade:'Painter',available:true,membership_active:true,locale:'en'},
  {user_id:id(3),site_id:id(12),worker_code:'NILA',display_name:'Nila Rao',trade:'Painter',available:true,membership_active:true,locale:'en'},
  {user_id:id(4),site_id:id(11),worker_code:'ELEC',display_name:'Rahul Kumar',trade:'Electrician',available:true,membership_active:true,locale:'hi'}
 ];
 fx.tasks=[
  {id:id(50),site_id:id(11),creator_id:id(1),version:2,current_revision_id:id(51),title:'Paint corridor',instructions:'Paint corridor green',location:'Corridor',scheduled_start:'2026-12-06T03:30:00.000Z',scheduled_end:'2026-12-06T07:30:00.000Z',cancelled:false,assignments:[{id:id(52),worker_user_id:id(2),display_name:'Rahul Sharma',state:'assigned',acknowledged_version:1}]},
  {id:id(60),site_id:id(11),creator_id:id(1),version:1,current_revision_id:id(61),title:'Fix panel',instructions:'Inspect electrical panel',location:'Basement',scheduled_start:'2026-12-06T08:00:00.000Z',scheduled_end:'2026-12-06T10:00:00.000Z',cancelled:false,assignments:[{id:id(62),worker_user_id:id(4),display_name:'Rahul Kumar',state:'completed',acknowledged_version:1}]}
 ];
 fx.session={id:id(80),context:{messages:[]}};
 fx.queue=[];
 fx.cancel.mockResolvedValue({cancelled:true});
 fx.query.mockImplementation(async(sql:string,params:any[])=>{ if(sql.startsWith('INSERT INTO vb.conversation_messages'))return {rowCount:1,rows:[]};
  // Atomic state+message persistence retains the same generation constraint.
  // This adapter change preserves every existing behavioral assertion.
  if(sql.startsWith('WITH saved AS')){const valid=(fx.session.context.turnGeneration||0)===params[7];if(valid)fx.session.context=JSON.parse(params[0]);return {rowCount:1,rows:[{updated:valid?1:0}]};}
  if(sql.startsWith('SELECT * FROM vb.conversation_sessions'))return {rows:[fx.session]};
  if(sql.startsWith('UPDATE vb.conversation_sessions')){fx.session.context=JSON.parse(params[0]);return {rowCount:1,rows:[]};}
  if(sql.includes('pending_actions'))return {rows:[{id:id(81),action_type:fx.draft.mock.calls.at(-1)?.[1]||'create_task',payload:fx.draft.mock.calls.at(-1)?.[2],version:1,payload_hash:'a'.repeat(64)}]};
  throw Error('Unexpected query: '+sql);
 });
 fx.draft.mockImplementation(async(siteP:any,type:string,payload:any)=>({id:id(81),action_type:type,site_id:siteP.siteId,payload,version:1,payload_hash:'a'.repeat(64)}));
 fx.avail.mockImplementation(async(siteP:any,person:string)=>({userId:person,workerCode:'PAINTER',name:'Rahul Sharma',trade:'Painter',siteId:siteP.siteId,siteName:siteP.name,eligible:true,reasons:['AVAILABLE'],evidence:[{code:'AVAILABLE'}],workloadMinutes:240}));
 fx.rank.mockResolvedValue([
  {userId:id(3),workerCode:'NILA',name:'Nila Rao',trade:'Painter',siteId:id(11),siteName:'Sunrise Courtyard Residential Project',eligible:true,reasons:['AVAILABLE'],evidence:[{code:'AVAILABLE'}],workloadMinutes:60},
  {userId:id(2),workerCode:'PAINTER',name:'Rahul Sharma',trade:'Painter',siteId:id(11),siteName:'Sunrise Courtyard Residential Project',eligible:true,reasons:['AVAILABLE'],evidence:[{code:'AVAILABLE'}],workloadMinutes:240}
 ]);
 fx.recommend.mockImplementation(async(siteP:any)=>({workers:[{userId:id(3),name:'Nila Rao',trade:'Painter',siteName:siteP.name,eligible:true,reasons:['AVAILABLE']}]}));
 transport=scriptedCanonicalTransport(()=>{const next=fx.queue.shift();if(!next)throw Error('Unexpected scripted selection');return next.primaryIntent?next:actionFixture(next[0],next[1]);});vi.stubGlobal('fetch',vi.fn(transport.send));
});
afterEach(()=>{expectSemanticReservations(ledger.file,transport.stages);ledger.cleanup();vi.unstubAllGlobals();vi.unstubAllEnvs();});

describe('Held-out conversation generalization dataset (Workstream 5)',()=>{
 it('1. "Give it to the least busy painter." uses typed extraction and deterministic worker ranking',async()=>{
  expect(delegatedSelection('Give it to the least busy painter.')).toBe(true);
  fx.queue.push(['prepare_create_task',{workerQuery:'Rahul painter',title:'Paint Stairwell',instructions:'Paint stairwell walls.',location:'Stairwell',scheduledStart:'2026-12-06T03:30:00.000Z',scheduledEnd:'2026-12-06T07:30:00.000Z'}]);
  const r1=await turn('Assign Rahul the painter to paint stairwell walls tomorrow at Sunrise Courtyard','en',{contextSiteId:id(11)});
  expect(r1.actionStatus).toBe('awaiting_confirmation');
  fx.queue.push(actionFixture('prepare_create_task',{contextMode:'continue',selectionMode:'delegate'},{entities:{workerSelection:'available',trade:'Painter'}}));
  const r2=await turn('Give it to the least busy painter.');
  expect(r2.actionStatus).toBe('awaiting_confirmation');
  expect(r2.pendingAction.payload.workerUserId).toBe(id(3));
  expect(transport.stages).toEqual(['vaanibandhu_selection','vaanibandhu_action_slots','vaanibandhu_selection','vaanibandhu_action_slots']);expect(fetch).toHaveBeenCalledTimes(4);
 });

 it('2. "Actually, leave the colour as it was." preserves existing instructions without silent rewrite',async()=>{
  fx.queue.push(['prepare_create_task',{workerQuery:'Rahul Sharma',title:'Paint hall',instructions:'Paint main hall green.',location:'Main hall',scheduledStart:'2026-12-06T03:30:00.000Z',scheduledEnd:'2026-12-06T07:30:00.000Z'}]);
  await turn('Assign Rahul Sharma to paint main hall green at Sunrise Courtyard','en',{contextSiteId:id(11)});
  fx.queue.push(['prepare_create_task',{contextMode:'correct'}]);
  const r2=await turn('Actually, leave the colour as it was.');
  expect(r2.pendingAction.payload.instructions).toBe('Paint main hall green.');
 });

 it('3. "Not this Monday, the next one." resolves to week-after Monday rather than upcoming Monday',()=>{
  const sat=new Date('2026-12-05T08:00:00Z');
  expect(resolveSchedule('Not this Monday, the next one.',false,'Asia/Kolkata',sat)).toBe('2026-12-14T03:30:00.000Z');
 });

 it('4. "Yes, but only if he finishes his other work." rejects explicit confirmation',()=>{
  expect(explicitYes('Yes, but only if he finishes his other work.')).toBe(false);
  expect(classifyVoiceIntent('Yes, but only if he finishes his other work.','contractor')?.kind).toBe('correction');
 });

 it('5 & 6. "Ask him whether he can finish by Friday." and "Tell him to wait before starting." create task messages, never task mutations',()=>{
  expect(explicitTaskMessage('Ask him whether he can finish by Friday.','contractor')).toBe(true);
  expect(explicitTaskMessage('Tell him to wait before starting.','contractor')).toBe(true);
  const ctx={
   tasks:fx.tasks.map(t=>({id:t.id,title:t.title,location:t.location,creatorId:t.creator_id,version:t.version,assignments:t.assignments.map((a:any)=>({workerUserId:a.worker_user_id,state:a.state}))})),
   workers:fx.workers
  };
  const m1=taskMessagePlan(p,'Ask him whether he can finish by Friday.',ctx,{taskId:id(50)});
  expect(m1?.kind).toBe('draft');
  expect(m1?.actionType).toBe('send_task_message');
  expect(m1?.slots.recipientId).toBe(id(2));
  expect(m1?.slots.text).toMatch(/finish by Friday/i);

  const m2=taskMessagePlan(p,'Tell him to wait before starting.',ctx,{taskId:id(50)});
  expect(m2?.kind).toBe('draft');
  expect(m2?.actionType).toBe('send_task_message');
  expect(m2?.slots.recipientId).toBe(id(2));
  expect(m2?.slots.text).toMatch(/wait before starting/i);

  // Without focus/explicit worker, pronoun "him" must NOT guess an arbitrary task
  const unfocused=taskMessagePlan(p,'Tell him to wait before starting.',ctx);
  expect(unfocused?.kind).toBe('clarify');
 });

 it('7. "Which workers are free across my sites tomorrow?" fans out across all authorized sites cleanly',async()=>{
  expect(operationalQuestion('Which workers are free across my sites tomorrow?')).toBe(true);
  fx.queue.push(readFixture('availability_query',{scope:'all_authorized',temporal:{kind:'future',startsAt:'2026-12-06T03:30:00.000Z',endsAt:'2026-12-06T12:30:00.000Z'}}));
  const r=await turn('Which workers are free across my sites tomorrow?');
  expect(r.actionStatus).toBe('read_only');
  expect(fx.recommend).toHaveBeenCalledTimes(3);
  expect(r.replyText).toContain('Sunrise Courtyard');
  expect(r.replyText).toContain('Sunrise Business Park');
  expect(r.replyText).toContain('Sunrise Green Villas');
 });

 it('8. "What\'s still left to finish?" filters to remaining uncompleted tasks accurately',()=>{
  expect(operationalQuestion("What's still left to finish?")).toBe(true);
  const remaining=taskQueryFilter(fx.tasks,"What's still left to finish?",'Asia/Kolkata');
  expect(remaining.map(t=>t.id)).toEqual([id(50)]);
 });

 it('9. Multilingual held-out en/hi/bn/ta & code-switching intents, cancellations, and reads',()=>{
  expect(classifyVoiceIntent('Rahul painter ko kal fourth floor assign karo','contractor')?.kind).toBe('assign');
  expect(delegatedSelection('सबसे कम व्यस्त पेंटर को काम दे दो')).toBe(true);
  expect(delegatedSelection('সবচেয়ে কম ব্যস্ত পেইন্টারকে কাজ দাও')).toBe(true);
  expect(delegatedSelection('குறைந்த வேலை உள்ள வண்ணக்காரருக்குக் கொடு')).toBe(true);
  expect(explicitCancel('रद्द करें।')).toBe(true);
  expect(explicitCancel('বাতিল করুন।')).toBe(true);
  expect(explicitCancel('வேண்டாம்.')).toBe(true);
  expect(operationalQuestion('कल के लिए कौन कौन उपलब्ध है?')).toBe(true);
 });

 it('10. retains worker, trade, painting task, and tomorrow for "I\'ll give a painting work to Rahul tomorrow." and asks for site',async()=>{
  const c={id:'00000000-0000-4000-a000-000000000001',organizationId:'00000000-0000-4000-a000-000000000010',siteId:'00000000-0000-4000-a000-000000000020',facilityId:null,role:'contractor' as const,locale:'en' as const,firebaseUid:'u1',authTime:Math.floor(Date.now()/1000),timezone:'Asia/Kolkata'};
  fx.queue.push(actionFixture('prepare_create_task',{contextMode:'new',workerQuery:'Rahul',requiredTrade:'Painter',title:'Painting work',instructions:'Painting work',startExpression:'tomorrow morning'},{plan:{scope:'all_authorized'}}));
  const reply=await voiceTurn(c,{text:"I'll give a painting work to Rahul tomorrow.",locale:'en',sessionId:fx.session.id},'00000000-0000-4000-a000-000000000070');
  expect(reply.actionStatus).toBe('needs_clarification');
  expect(reply.replyText).toMatch(/which construction site|site/i);
 });

 it('11. surfaces actionable ASSISTANT_RATE_LIMITED (429) instead of generic unavailable message',async()=>{
  const c={id:'00000000-0000-4000-a000-000000000001',organizationId:'00000000-0000-4000-a000-000000000010',siteId:'00000000-0000-4000-a000-000000000020',facilityId:null,role:'contractor' as const,locale:'en' as const,firebaseUid:'u1',authTime:Math.floor(Date.now()/1000),timezone:'Asia/Kolkata'};
  vi.stubGlobal('fetch',async(_u:any,init:any)=>{transport.stages.push(JSON.parse(init.body).response_format.json_schema.name);return new Response(JSON.stringify({error:{code:'rate_limit_exceeded',message:'Rate limit reached'}}),{status:429,headers:{'Content-Type':'application/json'}});});
  await expect(voiceTurn(c,{text:"I'll give a painting work to Rahul tomorrow.",locale:'en',sessionId:fx.session.id},'00000000-0000-4000-a000-000000000071')).rejects.toMatchObject({
   status:429,
   code:'ASSISTANT_RATE_LIMITED',
   message:expect.stringMatching(/rate-limited/i)
  });
 });
 it('an uncertain short question can semantically leave an incomplete task without merging its fields',async()=>{
  fx.session.context={messages:[],activeOperation:'tasks',proposal:{kind:'draft',actionType:'create_task',slots:{instructions:'Keep this original task scope.'}}};
  fx.queue.push(readFixture('workforce_query',{conversationRef:'suspend_for_read'}));
  const result=await turn('Anyone around?');
  expect(result.pendingAction).toBeNull();expect(Array.isArray(result.records)).toBe(true);expect(fx.session.context.proposal).toBeUndefined();expect(fx.session.context.operationContexts.tasks.proposal.slots.instructions).toBe('Keep this original task scope.');
 });
});
