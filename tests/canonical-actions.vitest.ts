import {beforeEach,expect,it,vi} from 'vitest';
const fx=vi.hoisted(()=>({gate:vi.fn(),draft:vi.fn(),cancel:vi.fn(),catalog:vi.fn(),task:vi.fn(),validate:vi.fn(),rank:vi.fn(),query:vi.fn(),sites:[] as any[]}));
vi.mock('../server/db.ts',()=>({transaction:async(_p:any,work:any)=>work({query:fx.query})}));
vi.mock('../server/domain.ts',()=>({roleGate:fx.gate,validateAssignment:fx.validate,draftAction:async(p:any,type:any,payload:any,requestId:any,replacesId?:string)=>{if(replacesId)await fx.cancel(p,replacesId);return fx.draft(p,type,payload,requestId);},cancelDraft:fx.cancel,getTask:fx.task,getTaskAcrossSites:async(p:any,id:string)=>{const task=await fx.task(p,id);return {principal:task.site_id?{...p,siteId:task.site_id}:p,task};}}));
vi.mock('../server/worker-availability.ts',async original=>({...await original<any>(),rankWorkers:fx.rank}));
vi.mock('../server/sites.ts',()=>({organizationWorkers:fx.catalog,authorizedSites:async()=>fx.sites,matchSites:(ref:string,sites:any[])=>sites.filter(site=>site.id===ref||site.name===ref),principalAtSite:async(p:any,id:string)=>({...p,siteId:id,name:fx.sites.find(site=>site.id===id)?.name})}));
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import {executeCanonicalPlan} from '../server/canonical-orchestrator.ts';
import {AppError} from '../server/errors.ts';
const ids={actor:'00000000-0000-4000-8000-000000000001',worker:'00000000-0000-4000-8000-000000000002',task:'00000000-0000-4000-8000-000000000003'};
const p={id:ids.actor,firebaseUid:'fixture',role:'contractor',locale:'en',siteId:'north',organizationId:'org',facilityId:null,authTime:Date.now()/1000} as const;
const taskSlots={workerUserId:ids.worker,title:'Repair landing rail',instructions:'Replace loose rail brackets',location:'North landing',scheduledStart:'2027-01-05T09:00:00+05:30',scheduledEnd:'2027-01-05T17:00:00+05:30'};
const plan=(type:string,payload:any,extra:any={})=>validateCanonicalPlan({primaryIntent:'domain_action',mode:'write',action:{type,payload},...extra});
it('a correction retains current UI task focus across an operation change',async()=>{
 const memory:any={activeOperation:'wages',focus:{taskId:ids.task},focusBoundToCurrentTurn:true,currentUtterance:'Change the bracket instructions.'};
 await executeCanonicalPlan(p,plan('revise_task',{instructions:'Use the replacement fixture brackets.'},{conversationRef:'correct'}),memory,false,'req');
 expect(fx.draft).toHaveBeenCalledWith(p,'revise_task',expect.objectContaining({taskId:ids.task,expectedVersion:4,instructions:'Use the replacement fixture brackets.'}),'req');
});
it('a previous operation task focus is not inherited without current UI selection',async()=>{
 const result=await executeCanonicalPlan(p,plan('revise_task',{instructions:'Different instructions'},{conversationRef:'correct'}),{activeOperation:'wages',focus:{taskId:ids.task},focusBoundToCurrentTurn:false},false,'req');
 expect(result.authOutcome).toBe('needs_clarification');expect(fx.draft).not.toHaveBeenCalled();
});
it('an explicit corrected site cannot be silently replaced with a focused task site',async()=>{
 fx.sites.push({id:'south',name:'South'});fx.task.mockResolvedValue({id:ids.task,site_id:'north',version:4,assignments:[]});
 const result=await executeCanonicalPlan(p,plan('revise_task',{taskId:ids.task,instructions:'Corrected instructions'},{conversationRef:'correct',entities:{siteRefs:['South']}}),{},false,'req');
 expect(result.authOutcome).toBe('needs_clarification');expect(fx.draft).not.toHaveBeenCalled();expect(fx.cancel).not.toHaveBeenCalled();
});
it('an explicit new task target in a correction takes precedence over previous UI focus',async()=>{
 const next='00000000-0000-4000-8000-000000000009';fx.task.mockResolvedValue({id:next,version:2,assignments:[]});
 await executeCanonicalPlan(p,plan('revise_task',{taskId:next,instructions:'Use the corrected fixture instructions.'},{conversationRef:'correct'}),{activeOperation:'wages',focus:{taskId:ids.task},focusBoundToCurrentTurn:true},false,'req');
 expect(fx.draft).toHaveBeenCalledWith(p,'revise_task',expect.objectContaining({taskId:next,expectedVersion:2}),'req');
});
for(const [ref,names]of [['Li',['Li Wen','Li Chen','Ng Tao']],['রবি',['রবি দাস','রবি সেন','মীরা পাল']],['मीरा',['मीरा देव','मीरा पाल','रवि दास']],['கவி',['கவி ராஜ்','கவி ராம்','மீரா தேவி']]] as const)it('typed plural group resolves authorized distinct workers without name-specific interception: '+ref,async()=>{
 const people=names.map((display_name,i)=>({user_id:'00000000-0000-4000-8000-00000000000'+(i+4),display_name,worker_code:'GROUP-'+i,site_id:'north',trade:'Carpenter'}));fx.catalog.mockResolvedValue([...people,{...people[0]}]);
 const {workerUserId,...payload}=taskSlots;
 await executeCanonicalPlan(p,plan('create_group_task',payload,{entities:{workerRefs:[ref],pluralGroupRef:ref}}),{currentUtterance:'Shared assignment for '+ref},false,'req');
 expect(fx.draft).toHaveBeenCalledWith(p,'create_group_task',expect.objectContaining({workerUserIds:people.slice(0,2).map(w=>w.user_id)}),'req');
});
beforeEach(()=>{vi.clearAllMocks();fx.query.mockReset();fx.query.mockRejectedValue(new Error('Unexpected mocked database read'));fx.validate.mockResolvedValue(undefined);fx.rank.mockResolvedValue([]);fx.sites=[{id:'north',name:'North'}];fx.gate.mockReset();fx.cancel.mockReset();fx.catalog.mockResolvedValue([{user_id:ids.worker,display_name:'Mira Vale',worker_code:'W-A',site_id:'north',trade:'Carpenter'}]);fx.draft.mockResolvedValue({id:'draft',version:1,payload_hash:'hash'});fx.task.mockResolvedValue({id:ids.task,version:4,current_revision_id:'revision',assignments:[{id:'assignment',worker_user_id:ids.worker}]});});
it('all-sites task creation asks for a site and retains supplied facts until an authorized site is chosen',async()=>{
 fx.sites.push({id:'south',name:'South'});const memory:any={};
 const first=await executeCanonicalPlan(p,plan('create_task',taskSlots),memory,true,'first');
 expect(first.authOutcome).toBe('needs_clarification');expect(first.replyText).toContain('site');expect(fx.draft).not.toHaveBeenCalled();expect(memory.proposal.slots).toMatchObject(taskSlots);
 const second=await executeCanonicalPlan(p,plan('create_task',{}, {conversationRef:'continue',entities:{siteRefs:['North']}}),memory,true,'second');
 expect(second.pendingAction?.id).toBe('draft');expect(fx.draft).toHaveBeenCalledWith(expect.objectContaining({siteId:'north'}),'create_task',expect.objectContaining(taskSlots),'second');
});
it('a site selected for a partial operation remains bound when the next turn has an all-sites origin',async()=>{
 fx.sites.push({id:'south',name:'South'});const memory:any={};
 const {scheduledStart,scheduledEnd,...partial}=taskSlots;
 await executeCanonicalPlan(p,plan('create_task',partial,{entities:{siteRefs:['North']}}),memory,true,'first');
 const next=await executeCanonicalPlan({...p,siteId:'south'},plan('create_task',{scheduledStart,scheduledEnd},{conversationRef:'continue'}),memory,true,'second');
 expect(next.pendingAction?.id).toBe('draft');expect(fx.draft).toHaveBeenCalledWith(expect.objectContaining({siteId:'north'}),'create_task',expect.objectContaining(taskSlots),'second');
});
it('single-site and explicitly selected-site task creation do not ask an unnecessary site question',async()=>{
 expect((await executeCanonicalPlan(p,plan('create_task',taskSlots),{},true,'single')).authOutcome).toBe('allow');
 fx.sites.push({id:'south',name:'South'});expect((await executeCanonicalPlan(p,plan('create_task',taskSlots),{},false,'selected')).authOutcome).toBe('allow');
});
it('an unresolved explicit site retains typed task facts without silently using the currently selected site',async()=>{
 fx.sites.push({id:'south',name:'South'});const memory:any={};
 const first=await executeCanonicalPlan(p,plan('create_task',taskSlots,{entities:{siteRefs:['Unlisted site']}}),memory,false,'first');
 expect(first.authOutcome).toBe('needs_clarification');expect(memory.proposal.slots).toMatchObject(taskSlots);expect(memory.proposal.siteId).toBeUndefined();expect(fx.draft).not.toHaveBeenCalled();expect(fx.catalog).not.toHaveBeenCalled();
 await executeCanonicalPlan(p,plan('create_task',{},{conversationRef:'continue',entities:{siteRefs:['North']}}),memory,true,'second');
 expect(fx.draft).toHaveBeenCalledWith(expect.objectContaining({siteId:'north'}),'create_task',expect.objectContaining(taskSlots),'second');
});
it('an ambiguous site correction removes the saved site binding while retaining work and confirmation safety',async()=>{
 fx.sites.push({id:'south',name:'South'});const memory:any={activeOperation:'tasks',proposal:{kind:'draft',actionType:'create_task',slots:taskSlots,siteId:'north'},pendingActionId:'old',pendingBinding:{id:'old'}};
 const first=await executeCanonicalPlan(p,plan('create_task',{location:'A corrected location'},{conversationRef:'correct',entities:{siteRefs:['North','South']}}),memory,true,'first');
 expect(first.authOutcome).toBe('needs_clarification');expect(memory.proposal.slots).toMatchObject({...taskSlots,location:'A corrected location'});expect(memory.proposal.siteId).toBeUndefined();expect(memory.pendingActionId).toBe('old');expect(fx.draft).not.toHaveBeenCalled();expect(fx.cancel).not.toHaveBeenCalled();
});
it('explicit resume retains saved partial task fields and its authorized site without restoring old confirmation authority',async()=>{
 fx.sites.push({id:'south',name:'South'});
 const {scheduledStart,scheduledEnd,...partial}=taskSlots;
 const memory:any={operationContexts:{tasks:{proposal:{kind:'draft',actionType:'create_task',slots:partial,siteId:'north'},pendingActionId:'old',pendingBinding:{id:'old'},eligibleActionIds:['old']}},currentUtterance:'Resume the earlier task at these times'};
 const result=await executeCanonicalPlan({...p,siteId:'south'},plan('create_task',{scheduledStart,scheduledEnd},{conversationRef:'resume'}),memory,true,'resume');
 expect(result.pendingAction?.id).toBe('draft');
 expect(fx.draft).toHaveBeenCalledWith(expect.objectContaining({siteId:'north'}),'create_task',expect.objectContaining(taskSlots),'resume');
 expect(fx.cancel).not.toHaveBeenCalled();expect(memory.pendingBinding).toEqual({id:'draft',version:1,payloadHash:'hash'});expect(memory.eligibleActionIds).toEqual(['draft']);
});
it('a resumed incomplete task keeps its facts for clarification and creates no draft',async()=>{
 const memory:any={operationContexts:{tasks:{proposal:{kind:'draft',actionType:'create_task',slots:{instructions:taskSlots.instructions}}}}};
 const result=await executeCanonicalPlan(p,plan('create_task',{title:taskSlots.title},{conversationRef:'resume'}),memory,false,'resume');
 expect(result.authOutcome).toBe('needs_clarification');expect(memory.proposal.slots).toMatchObject({instructions:taskSlots.instructions,title:taskSlots.title});expect(fx.draft).not.toHaveBeenCalled();
});
it('resume cannot inherit the slots of a different action from the same operation',async()=>{
 const memory:any={operationContexts:{tasks:{proposal:{kind:'draft',actionType:'create_group_task',slots:taskSlots}}}};
 const result=await executeCanonicalPlan(p,plan('create_task',{title:'A different action'},{conversationRef:'resume'}),memory,false,'resume');
 expect(result.authOutcome).toBe('needs_clarification');expect(memory.proposal.slots.title).toBe('A different action');
 for(const field of ['workerUserId','instructions','location','scheduledStart','scheduledEnd'])expect(memory.proposal.slots).not.toHaveProperty(field);
 expect(fx.draft).not.toHaveBeenCalled();
});
it('partial typed slots produce clarification without a draft or mutation',async()=>{
 const memory:any={};const result=await executeCanonicalPlan(p,plan('create_task',{instructions:'Replace brackets'}),memory,false,'req');expect(result.authOutcome).toBe('needs_clarification');expect(fx.draft).not.toHaveBeenCalled();expect(memory.proposal.slots.instructions).toBe('Replace brackets');
});
it('genuine incident clarification retains observations and asks for the missing observed location',async()=>{
 const memory:any={},facts={kind:'hazard',reportedFacts:'A synthetic loose board was observed.',patientLabel:'Unknown person',simulated:false};
 const first=await executeCanonicalPlan(p,plan('report_incident',facts),memory,false,'incident-first');
 expect(first.authOutcome).toBe('needs_clarification');expect(memory.proposal.slots).toMatchObject(facts);expect(fx.draft).not.toHaveBeenCalled();
 await executeCanonicalPlan(p,plan('report_incident',{location:'Synthetic north walkway'},{conversationRef:'continue'}),memory,false,'incident-location');
 expect(fx.draft).toHaveBeenCalledWith(p,'report_incident',expect.objectContaining({...facts,location:'Synthetic north walkway'}),'incident-location');
});
it('an all-sites incident cannot silently choose a site before preparing its preview',async()=>{
 fx.sites.push({id:'south',name:'South'});const memory:any={},facts={kind:'hazard',reportedFacts:'A synthetic observation.',location:'Recorded walkway',simulated:false};
 const first=await executeCanonicalPlan(p,plan('report_incident',facts),memory,true,'incident-scope');
 expect(first.authOutcome).toBe('needs_clarification');expect(memory.proposal.slots).toMatchObject(facts);expect(memory.proposal.siteId).toBeUndefined();expect(fx.draft).not.toHaveBeenCalled();
 await executeCanonicalPlan(p,plan('report_incident',{},{conversationRef:'continue',entities:{siteRefs:['North']}}),memory,true,'incident-selected');
 expect(fx.draft).toHaveBeenCalledWith(expect.objectContaining({siteId:'north'}),'report_incident',expect.objectContaining(facts),'incident-selected');
});
it('explicit clarification retains known slots and a follow-up completes them without resending the work',async()=>{
 const memory:any={};
 const clarification=await executeCanonicalPlan(p,plan('create_task',{instructions:taskSlots.instructions},{mode:'clarify',missingParams:['workerUserId','scheduledStart'],clarificationQuestion:'Who should do it, and when?'}),memory,false,'first');
 expect(clarification.replyText).toBe('Who should do it, and when?');expect(clarification.authOutcome).toBe('needs_clarification');
 expect(memory.proposal.slots.instructions).toBe(taskSlots.instructions);expect(fx.draft).not.toHaveBeenCalled();expect(fx.catalog).not.toHaveBeenCalled();
 const {instructions,...rest}=taskSlots;
 const next=await executeCanonicalPlan(p,plan('create_task',rest,{conversationRef:'continue'}),memory,false,'second');
 expect(next.pendingAction?.id).toBe('draft');expect(fx.draft).toHaveBeenCalledWith(p,'create_task',expect.objectContaining(taskSlots),'second');
});
it('complete slots in clarification mode cannot replace or create a preview',async()=>{
 const memory:any={pendingActionId:'old',activeOperation:'tasks',pendingBinding:{id:'old',version:1,payloadHash:'hash'}};
 const result=await executeCanonicalPlan(p,plan('create_task',taskSlots,{mode:'clarify'}),memory,false,'req');
 expect(result.authOutcome).toBe('needs_clarification');expect(memory.pendingActionId).toBe('old');expect(fx.draft).not.toHaveBeenCalled();expect(fx.cancel).not.toHaveBeenCalled();
});
it('low-confidence and negated clarification plans do not retain an executable proposal',async()=>{
 for(const extra of [{confidence:.2},{negatedActions:['create_task']}]){
  const memory:any={};await executeCanonicalPlan(p,plan('create_task',taskSlots,{mode:'clarify',...extra}),memory,false,'req');expect(memory.proposal).toBeUndefined();
 }
 expect(fx.draft).not.toHaveBeenCalled();expect(fx.catalog).not.toHaveBeenCalled();
});
it('negation also blocks specialized mutations without a typed action payload',async()=>{
 const memory:any={};const request=validateCanonicalPlan({primaryIntent:'procurement_request',mode:'write',negatedActions:['procurement_request'],entities:{material:'cement',quantity:25,unit:'bags'}});
 const result=await executeCanonicalPlan(p,request,memory,false,'req');expect(result.authOutcome).toBe('needs_clarification');expect(memory.supplier).toBeUndefined();expect(fx.draft).not.toHaveBeenCalled();
});
it('complete typed task slots resolve named identity and create only an exact draft',async()=>{
 const memory:any={};const result=await executeCanonicalPlan(p,plan('create_task',{...taskSlots,workerUserId:ids.actor},{entities:{workerRefs:['Mira Vale']}}),memory,false,'req');expect(result.pendingAction?.id).toBe('draft');expect(fx.draft).toHaveBeenCalledWith(p,'create_task',expect.objectContaining({workerUserId:ids.worker}), 'req');expect(memory.pendingBinding).toEqual({id:'draft',version:1,payloadHash:'hash'});
});
it('role rejection happens before worker directory lookup',async()=>{
 fx.gate.mockImplementation(()=>{throw Object.assign(new Error('forbidden'),{code:'FORBIDDEN'});});await expect(executeCanonicalPlan({...p,role:'worker'},plan('create_task',taskSlots,{entities:{workerRefs:['Mira Vale']}}),{},false,'req')).rejects.toMatchObject({code:'FORBIDDEN'});expect(fx.catalog).not.toHaveBeenCalled();expect(fx.draft).not.toHaveBeenCalled();
});
it('a stale version cannot be silently replaced with the current version',async()=>{
 const r=await executeCanonicalPlan(p,plan('cancel_task',{taskId:ids.task,expectedVersion:3,reason:'Rescheduled'}),{},false,'req');expect(r.authOutcome).toBe('needs_clarification');expect(fx.draft).not.toHaveBeenCalled();
});
it('independent requests never inherit slots from an older proposal',async()=>{
 const r=await executeCanonicalPlan(p,plan('create_task',{instructions:'Different work'}),{proposal:{actionType:'create_task',slots:taskSlots}},false,'req');expect(r.authOutcome).toBe('needs_clarification');expect(fx.draft).not.toHaveBeenCalled();
});
it('cancellation errors preserve the old confirmation binding and prevent replacement',async()=>{
 fx.cancel.mockRejectedValue(Object.assign(new Error('already committed'),{code:'ALREADY_COMMITTED'}));const memory:any={pendingActionId:'old',pendingBinding:{id:'old'}};await expect(executeCanonicalPlan(p,plan('create_task',taskSlots),memory,false,'req')).rejects.toMatchObject({code:'ALREADY_COMMITTED'});expect(fx.draft).not.toHaveBeenCalled();expect(memory.pendingBinding.id).toBe('old');
});
it('read plans cannot carry action payloads',()=>expect(()=>validateCanonicalPlan({primaryIntent:'financial_query',mode:'read',action:{type:'clock_in_attendance',payload:{}}})).toThrow());
it('an explicitly negated action cannot create even a confirmation draft',async()=>{const r=await executeCanonicalPlan(p,plan('create_task',taskSlots,{negatedActions:['create_task']}),{},false,'req');expect(r.authOutcome).toBe('needs_clarification');expect(fx.draft).not.toHaveBeenCalled();expect(fx.catalog).not.toHaveBeenCalled();});
it('a current manual worker selection overrides an invented model recipient',async()=>{const memory={focus:{workerUserId:ids.worker,siteId:'north'},focusBoundToCurrentTurn:true};await executeCanonicalPlan(p,plan('create_task',{...taskSlots,workerUserId:ids.actor}),memory,false,'req');expect(fx.draft).toHaveBeenCalledWith(p,'create_task',expect.objectContaining({workerUserId:ids.worker}),'req');});
it('an unrecognized recipient ID cannot create a task preview',async()=>{const r=await executeCanonicalPlan(p,plan('create_task',{...taskSlots,workerUserId:ids.actor}),{},false,'req');expect(r.authOutcome).toBe('needs_clarification');expect(fx.draft).not.toHaveBeenCalled();});

it('a successfully replaced preview clears stale recovery eligibility',async()=>{const memory:any={activeOperation:'tasks',pendingActionId:'old',recoverableActionId:'old'};await executeCanonicalPlan(p,plan('create_task',taskSlots),memory,false,'req');expect(memory.recoverableActionId).toBeUndefined();expect(memory.pendingActionId).toBe('draft');});
it('ordered corrections are applied to typed action slots before validating the preview',async()=>{await executeCanonicalPlan(p,plan('create_task',taskSlots,{corrections:[{field:'location',newValue:'Fixture Bay',sequence:2},{field:'location',newValue:'Fixture Ridge',sequence:1}]}),{},false,'req');expect(fx.draft).toHaveBeenCalledWith(p,'create_task',expect.objectContaining({location:'Fixture Bay'}),'req');});

it('a spoken worker reference survives site clarification and resolves without asking for the same person again',async()=>{
 fx.sites.push({id:'south',name:'South'});const memory:any={};const {workerUserId,...slots}=taskSlots;
 await executeCanonicalPlan(p,plan('create_task',slots,{entities:{workerRefs:['Mira Vale']}}),memory,true,'first');
 expect(memory.proposal.entities.workerRefs).toEqual(['Mira Vale']);expect(fx.draft).not.toHaveBeenCalled();
 await executeCanonicalPlan(p,plan('create_task',{},{conversationRef:'continue',entities:{siteRefs:['North']}}),memory,true,'second');
 expect(fx.validate).toHaveBeenCalledWith({...p,name:'North'},'create_task',expect.objectContaining({workerUserId:ids.worker}));
 expect(fx.draft).toHaveBeenCalledWith({...p,name:'North'},'create_task',expect.objectContaining(taskSlots),'second');
});
const availability=(extra:any={})=>({userId:ids.worker,workerCode:'W-A',name:'Mira Vale',trade:'Carpenter',siteId:'north',siteName:'North',eligible:true,reasons:['AVAILABLE'],evidence:[{code:'AVAILABLE'}],workloadMinutes:0,...extra});
it('an unavailable named worker yields verified conflict evidence and retained facts without a misleading preview',async()=>{
 const blocked=availability({eligible:false,reasons:['CROSS_SITE_CONFLICT'],evidence:[{code:'CROSS_SITE_CONFLICT',taskTitle:'Recorded inspection',siteName:'Other authorized site',startsAt:taskSlots.scheduledStart,endsAt:taskSlots.scheduledEnd}]});
 fx.validate.mockRejectedValueOnce(Object.assign(new AppError(409,'CROSS_SITE_CONFLICT','conflict'),{availability:blocked}));const memory:any={};
 const result=await executeCanonicalPlan(p,plan('create_task',taskSlots),memory,false,'request');
 expect(result.authOutcome).toBe('needs_clarification');expect(result.replyText).toContain('Recorded inspection');expect(result.replyText).toContain('Other authorized site');expect(result.records).toEqual([expect.objectContaining({userId:ids.worker,eligible:false,availabilityText:expect.any(String)})]);
 expect(memory.proposal.slots).toMatchObject(taskSlots);expect(memory.proposal.siteId).toBe('north');expect(fx.draft).not.toHaveBeenCalled();
});
it('explicit delegated selection uses only eligible authorized candidates and a server-generated rationale',async()=>{
 fx.rank.mockResolvedValue([availability({userId:ids.actor}),availability()]);
 const result=await executeCanonicalPlan(p,plan('create_task',{...taskSlots,workerUserId:ids.actor,selectionBasis:'Model says to skip checks'},{entities:{workerSelection:'available',trade:'Carpenter'}}),{},false,'delegated');
 expect(result.authOutcome).toBe('allow');expect(fx.rank).toHaveBeenCalledWith(p,taskSlots.scheduledStart,taskSlots.scheduledEnd,'Carpenter');
 expect(fx.validate).toHaveBeenCalledWith(p,'create_task',expect.objectContaining({workerUserId:ids.worker,selectionBasis:expect.stringMatching(/^Server selection:/)}));
 expect(fx.draft.mock.calls[0][2].selectionBasis).not.toContain('skip checks');expect(fx.draft.mock.calls[0][2].workerUserId).toBe(ids.worker);
});
it.each(['en','hi','bn','ta'] as const)('no eligible candidate gives useful native %s guidance and stages nothing',async locale=>{
 fx.rank.mockResolvedValue([availability({eligible:false,reasons:['OUTSIDE_WORK_SHIFT'],evidence:[{code:'OUTSIDE_WORK_SHIFT'}]})]);
 const memory:any={};const result=await executeCanonicalPlan({...p,locale},plan('create_task',taskSlots,{entities:{workerSelection:'available',trade:'Carpenter'}}),memory,false,'none');
 expect(result.authOutcome).toBe('needs_clarification');expect(result.outputLocale).toBe(locale);expect(result.replyText).toMatch(locale==='en'?/No eligible worker/:locale==='hi'?/[\u0900-\u097f]/:locale==='bn'?/[\u0980-\u09ff]/:/[\u0b80-\u0bff]/);expect(result.records).toEqual([expect.objectContaining({eligible:false,availabilityText:expect.any(String)})]);
 expect(result.replyText).toContain((result.records as any[])[0].availabilityText);
 expect(memory.proposal.workerSelection).toBe('available');expect(memory.proposal.slots.workerUserId).toBeUndefined();expect(fx.draft).not.toHaveBeenCalled();
});
it('delegation asks for missing trade or schedule before ranking and retains the selection on follow-up',async()=>{
 const {workerUserId,scheduledStart,scheduledEnd,...partial}=taskSlots;const memory:any={};
 await executeCanonicalPlan(p,plan('create_task',partial,{entities:{workerSelection:'available'}}),memory,false,'first');expect(fx.rank).not.toHaveBeenCalled();
 expect(memory.proposal.workerSelection).toBe('available');fx.rank.mockResolvedValue([availability()]);
 await executeCanonicalPlan(p,plan('create_task',{scheduledStart,scheduledEnd},{conversationRef:'continue',entities:{trade:'Carpenter'}}),memory,false,'second');
 expect(fx.draft).toHaveBeenCalledWith(p,'create_task',expect.objectContaining({...taskSlots,requiredTrade:'Carpenter'}),'second');
});
it('unavailable-worker explanations omit candidates outside the authorized local catalog',async()=>{
 fx.rank.mockResolvedValue([
  availability({userId:ids.actor,name:'Unauthorized candidate',eligible:false,reasons:['OUTSIDE_WORK_SHIFT'],evidence:[{code:'OUTSIDE_WORK_SHIFT'}]}),
  availability({siteId:'south',name:'Other site candidate',eligible:false,reasons:['OUTSIDE_WORK_SHIFT'],evidence:[{code:'OUTSIDE_WORK_SHIFT'}]}),
 ]);
 const result=await executeCanonicalPlan(p,plan('create_task',taskSlots,{entities:{workerSelection:'available',trade:'Carpenter'}}),{},false,'none');
 expect(result.authOutcome).toBe('needs_clarification');expect(result.records).toEqual([]);
 expect(result.replyText).not.toContain('Unauthorized candidate');expect(result.replyText).not.toContain('Other site candidate');expect(fx.draft).not.toHaveBeenCalled();expect(fx.cancel).not.toHaveBeenCalled();
});
it('delegating an unspecified group never silently chooses a crew size',async()=>{
 const {workerUserId,...slots}=taskSlots;const result=await executeCanonicalPlan(p,plan('create_group_task',slots,{entities:{workerSelection:'available',trade:'Carpenter'}}),{},false,'group');
 expect(result.authOutcome).toBe('needs_clarification');expect(result.replyText).toContain('which workers');expect(fx.rank).not.toHaveBeenCalled();expect(fx.draft).not.toHaveBeenCalled();
});
it('eligibility infrastructure failures are propagated rather than reported as a verified restriction',async()=>{
 fx.validate.mockRejectedValueOnce(Object.assign(new Error('database unavailable'),{code:'08006'}));
 await expect(executeCanonicalPlan(p,plan('create_task',taskSlots),{},false,'request')).rejects.toMatchObject({code:'08006'});expect(fx.draft).not.toHaveBeenCalled();
});
it('an explicit corrected site overrides the site of recovered staged fields',async()=>{
 fx.sites.push({id:'south',name:'South'});fx.catalog.mockResolvedValue(['north','south'].map(site_id=>({user_id:ids.worker,display_name:'Mira Vale',worker_code:'W-A',site_id,trade:'Carpenter'})));
 fx.query.mockResolvedValue({rows:[{id:'old',action_type:'create_task',site_id:'north',payload:taskSlots}]});
 const memory:any={activeOperation:'tasks',pendingActionId:'old',assignmentSiteId:'north'};
 await executeCanonicalPlan(p,plan('create_task',{location:'South landing'},{conversationRef:'correct',entities:{siteRefs:['South']}}),memory,true,'correct');
 expect(fx.draft).toHaveBeenCalledWith({...p,siteId:'south',name:'South'},'create_task',expect.objectContaining({...taskSlots,location:'South landing'}),'correct');
});
it('staged-field recovery propagates a database failure without asking the user to repeat saved work',async()=>{
 fx.query.mockRejectedValue(Object.assign(new Error('connection unavailable'),{code:'08006'}));
 const memory:any={activeOperation:'tasks',pendingActionId:'old',assignmentSiteId:'north'};
 await expect(executeCanonicalPlan(p,plan('create_task',{location:'Corrected landing'},{conversationRef:'correct'}),memory,false,'correct')).rejects.toMatchObject({code:'08006'});expect(fx.draft).not.toHaveBeenCalled();expect(fx.cancel).not.toHaveBeenCalled();
});
