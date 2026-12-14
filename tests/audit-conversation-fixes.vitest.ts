import {it,expect,vi,beforeEach,afterEach} from 'vitest';
import {isConversationSaveSql} from './helpers/canonical-test-harness.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
// Injected plans verify persisted state/dispatch only, not linguistic acceptance.
const fx=vi.hoisted(()=>({session:{} as any,sites:[] as any[],workers:[] as any[],tasks:[] as any[],queue:[] as any[],interpret:vi.fn(),query:vi.fn(),draft:vi.fn(),confirm:vi.fn(),availability:vi.fn(),rank:vi.fn(),cancel:vi.fn()}));
vi.mock('../server/db.ts',()=>({transaction:async(_p:any,work:any)=>work({query:fx.query})}));
vi.mock('../server/domain.ts',()=>({
 listTasks:async()=>fx.tasks,
 listWorkers:async(p:any)=>fx.workers.filter(w=>w.site_id===p.siteId),
 listChecklists:async()=>[],
 listIncidents:async()=>({incidents:[],handovers:[]}),
 getTask:async(_p:any,id:string)=>fx.tasks.find(t=>t.id===id),
 getTaskAcrossSites:async(p:any,id:string)=>({task:fx.tasks.find(t=>t.id===id),principal:p}),
 roleGate:()=>{},
 validateAssignment:async()=>{},
 draftAction:fx.draft,
 cancelDraft:fx.cancel,
 confirmAction:fx.confirm
}));
vi.mock('../server/sites.ts',async importOriginal=>{
 const actual=await importOriginal<any>();
 return {...actual,authorizedSites:async()=>fx.sites,principalAtSite:async(p:any,id:string)=>{const s=fx.sites.find(s=>s.id===id);if(!s)throw Object.assign(Error(),{code:'SCOPE_FORBIDDEN'});return {...p,siteId:id,name:s.name};},organizationWorkers:async()=>fx.workers};
});
vi.mock('../server/worker-availability.ts',async importOriginal=>({...await importOriginal<any>(),workerAvailability:fx.availability,rankWorkers:fx.rank}));
vi.mock('../server/media.ts',()=>({synthesize:async()=>null}));
import {voiceTurn} from '../server/voice.ts';

const id=(n:number)=>'00000000-0000-4000-a000-'+String(n).padStart(12,'0');
const p={id:id(1),firebaseUid:'mock-contractor',role:'contractor',organizationId:id(10),siteId:id(11),facilityId:null,locale:'en',timezone:'Asia/Kolkata'} as any;
const turn=(text:string,locale='en',extra:any={})=>voiceTurn(p,{text,locale,sessionId:fx.session.id,allSites:true,...extra},id(90),'pwa',{interpreter:fx.interpret});
const plan=(type:string,payload:any,entities:any={},conversationRef='new')=>validateCanonicalPlan({primaryIntent:type==='revise_task'?'task_revise':'task_create',mode:'write',conversationRef,entities,action:{type,payload}});

beforeEach(()=>{
 vi.clearAllMocks();vi.stubEnv('GROQ_ASSISTANT_ENABLED','false');vi.stubEnv('SARVAM_SYNTHESIS_ENABLED','false');vi.stubEnv('TTS_LIVE_CALLS_ENABLED','false');
 fx.sites=[{id:id(11),name:'Sunrise Courtyard Residential Project',timezone:'Asia/Kolkata'},{id:id(12),name:'Sunrise Business Park',timezone:'Asia/Kolkata'}];
 fx.workers=fx.sites.flatMap(s=>[{user_id:id(2),site_id:s.id,worker_code:'PAINTER',display_name:'Rahul Sharma',trade:'Painter',available:true,membership_active:true},{user_id:id(3),site_id:s.id,worker_code:'BIJOY',display_name:'Bijoy Das',trade:'Mason',available:true,membership_active:true},{user_id:id(4),site_id:s.id,worker_code:'KAVYA',display_name:'Kavya Nair',trade:'Carpenter',available:true,membership_active:true}]);
 fx.tasks=[];
 fx.session={id:id(80),context:{messages:[]}};
 fx.queue=[];
 fx.interpret.mockImplementation(async()=>{const next=fx.queue.shift();if(!next)throw Error('Unexpected canonical interpretation');return next;});
 fx.cancel.mockResolvedValue({cancelled:true});
 fx.availability.mockImplementation(async(siteP:any,person:string)=>({userId:person,workerCode:'PAINTER',name:'Rahul Sharma',trade:'Painter',siteId:siteP.siteId,siteName:siteP.name,eligible:true,reasons:['AVAILABLE'],evidence:[{code:'AVAILABLE'}],workloadMinutes:0}));
 fx.rank.mockResolvedValue([]);
 fx.query.mockImplementation(async(sql:string,params:any[])=>{ if(sql.startsWith('INSERT INTO vb.conversation_messages'))return {rowCount:1,rows:[]};
  if(sql.startsWith('SELECT * FROM vb.conversation_sessions'))return {rows:[fx.session]};
  if(isConversationSaveSql(sql)){fx.session.context=JSON.parse(params[0]);return {rowCount:1,rows:[{updated:1}]};}
  if(sql.includes('pending_actions'))return {rows:[{id:id(81),action_type:fx.draft.mock.calls.at(-1)?.[1]||'create_task',payload:fx.draft.mock.calls.at(-1)?.[2],version:1,payload_hash:'a'.repeat(64)}]};
  throw Error('Unexpected query: '+sql);
 });
 fx.draft.mockImplementation(async(siteP:any,type:string,payload:any)=>({id:id(81),action_type:type,site_id:siteP.siteId,payload,version:1,payload_hash:'a'.repeat(64)}));
 fx.confirm.mockImplementation(async()=>({body:{recordType:'task',record:{id:id(700),current_revision_id:id(701)}},commitObservedAt:Date.now()}));
 vi.stubGlobal('fetch',vi.fn(async()=>{throw Error('Unexpected paid-provider dependency in injected-plan regression');}));
});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});

it('Section 6: 5-turn assignment + color correction during awaitingSite + site + relative end + "Yes, assign it." commits one task',async()=>{
 fx.queue.push(plan('create_task',{title:'Fourth-floor painting',instructions:'Paint the fourth floor green.',location:'Fourth floor',scheduledStart:'2026-12-06T03:30:00.000Z'},{workerRefs:['Rahul painter']}));
 const t1=await turn('Assign Rahul the painter to paint the fourth floor green tomorrow.');
 expect(t1.actionStatus).toBe('needs_clarification');
 expect(t1.replyText).toContain('Which site');

 fx.queue.push(plan('create_task',{instructions:'Paint the fourth floor white.'},{},'correct'));
 const t2=await turn('Actually, make it white.');
 expect(t2.actionStatus).toBe('needs_clarification');
 expect(fx.session.context.proposal.slots.instructions).toBe('Paint the fourth floor white.');

 fx.queue.push(plan('create_task',{},{siteRefs:['Sunrise Business Park']},'continue'));
 const t3=await turn('Sunrise Business Park.');
 expect(t3.actionStatus).toBe('needs_clarification');
 expect(fx.session.context.proposal.siteId).toBe(id(12));expect(t3.pendingAction).toBeNull();expect(fx.draft).not.toHaveBeenCalled();
 expect(t3.replyText).toMatch(/when it ends|end/i);

 fx.queue.push(plan('create_task',{scheduledEnd:'2026-12-07T07:30:00.000Z'},{},'continue'));
 const t4=await turn('Finish by the following afternoon.');
 expect(t4.actionStatus).toBe('awaiting_confirmation');
 expect(t4.pendingAction.site_id).toBe(id(12));
 expect(t4.pendingAction.payload).toMatchObject({
  workerUserId:id(2),
  instructions:'Paint the fourth floor white.',
  location:'Fourth floor',
  scheduledStart:'2026-12-06T03:30:00.000Z',
  scheduledEnd:'2026-12-07T07:30:00.000Z'
 });

 const t5=await turn('Yes, assign it.');
 expect(t5.actionStatus).toBe('committed');
 expect(fx.confirm).toHaveBeenCalledTimes(1);
 expect(fx.interpret).toHaveBeenCalledTimes(4);expect(fx.queue).toHaveLength(0);expect(fetch).not.toHaveBeenCalled();
});

it('Sequential instructionEdits during active draft update slots.instructions instead of stale task text',async()=>{
 fx.tasks=[{id:id(50),site_id:id(11),version:3,current_revision_id:id(51),title:'Paint fourth floor',instructions:'Paint the fourth floor green.',location:'Fourth floor',scheduled_start:'2026-12-06T03:30:00.000Z',scheduled_end:'2026-12-06T12:30:00.000Z',assignments:[{id:id(52),worker_user_id:id(2),state:'assigned'}]}];
 fx.queue.push(plan('revise_task',{instructions:'Paint the fourth floor white.'},{siteRefs:['Sunrise Courtyard Residential Project']},'correct'));
 const r1=await turn('Actually make it white','en',{focus:{taskId:id(50)}});
 expect(r1.pendingAction.payload.instructions).toBe('Paint the fourth floor white.');

 fx.queue.push(plan('revise_task',{instructions:'Paint the fourth floor cream.'},{},'correct'));
 const r2=await turn('Make it cream instead','en',{focus:{taskId:id(50)}});
 expect(r2.pendingAction.payload.instructions).toBe('Paint the fourth floor cream.');
});

it('group_assignment resolves non-Rahul named coworkers (Bijoy and Kavya)',async()=>{
 fx.queue.push(plan('create_group_task',{title:'Install timber forms',instructions:'Build slab formwork on level 2.',location:'Level 2',scheduledStart:'2026-12-06T03:30:00.000Z',scheduledEnd:'2026-12-06T12:30:00.000Z'},{workerRefs:['Bijoy','Kavya'],siteRefs:['Sunrise Courtyard Residential Project']}));
 const r=await turn('Assign Bijoy and Kavya together to build slab formwork tomorrow at Sunrise Courtyard','en',{contextSiteId:id(11)});
 expect(r.actionStatus).toBe('awaiting_confirmation');
 expect(r.pendingAction.action_type).toBe('create_group_task');
 expect(r.pendingAction.payload.workerUserIds).toEqual([id(3),id(4)]);
});

