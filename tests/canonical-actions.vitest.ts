import {beforeEach,expect,it,vi} from 'vitest';
const fx=vi.hoisted(()=>({gate:vi.fn(),draft:vi.fn(),cancel:vi.fn(),catalog:vi.fn(),task:vi.fn()}));
vi.mock('../server/domain.ts',()=>({roleGate:fx.gate,draftAction:async(p:any,type:any,payload:any,requestId:any,replacesId?:string)=>{if(replacesId)await fx.cancel(p,replacesId);return fx.draft(p,type,payload,requestId);},cancelDraft:fx.cancel,getTask:fx.task,getTaskAcrossSites:async(p:any,id:string)=>({principal:p,task:await fx.task(p,id)})}));
vi.mock('../server/sites.ts',()=>({organizationWorkers:fx.catalog,authorizedSites:async()=>[],matchSites:()=>[],principalAtSite:async(p:any)=>p}));
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import {executeCanonicalPlan} from '../server/canonical-orchestrator.ts';
const ids={actor:'00000000-0000-4000-8000-000000000001',worker:'00000000-0000-4000-8000-000000000002',task:'00000000-0000-4000-8000-000000000003'};
const p={id:ids.actor,firebaseUid:'fixture',role:'contractor',locale:'en',siteId:'north',organizationId:'org',facilityId:null,authTime:Date.now()/1000} as const;
const taskSlots={workerUserId:ids.worker,title:'Repair landing rail',instructions:'Replace loose rail brackets',location:'North landing',scheduledStart:'2027-01-05T09:00:00+05:30',scheduledEnd:'2027-01-05T17:00:00+05:30'};
const plan=(type:string,payload:any,extra:any={})=>validateCanonicalPlan({primaryIntent:'domain_action',mode:'write',action:{type,payload},...extra});
for(const [ref,names]of [['Li',['Li Wen','Li Chen','Ng Tao']],['রবি',['রবি দাস','রবি সেন','মীরা পাল']],['मीरा',['मीरा देव','मीरा पाल','रवि दास']],['கவி',['கவி ராஜ்','கவி ராம்','மீரா தேவி']]] as const)it('typed plural group resolves authorized distinct workers without name-specific interception: '+ref,async()=>{
 const people=names.map((display_name,i)=>({user_id:'00000000-0000-4000-8000-00000000000'+(i+4),display_name,worker_code:'GROUP-'+i,site_id:'north',trade:'Carpenter'}));fx.catalog.mockResolvedValue([...people,{...people[0]}]);
 const {workerUserId,...payload}=taskSlots;
 await executeCanonicalPlan(p,plan('create_group_task',payload,{entities:{workerRefs:[ref],pluralGroupRef:ref}}),{currentUtterance:'Shared assignment for '+ref},false,'req');
 expect(fx.draft).toHaveBeenCalledWith(p,'create_group_task',expect.objectContaining({workerUserIds:people.slice(0,2).map(w=>w.user_id)}),'req');
});
beforeEach(()=>{vi.clearAllMocks();fx.gate.mockReset();fx.cancel.mockReset();fx.catalog.mockResolvedValue([{user_id:ids.worker,display_name:'Mira Vale',worker_code:'W-A',site_id:'north',trade:'Carpenter'}]);fx.draft.mockResolvedValue({id:'draft',version:1,payload_hash:'hash'});fx.task.mockResolvedValue({id:ids.task,version:4,current_revision_id:'revision',assignments:[{id:'assignment',worker_user_id:ids.worker}]});});
it('partial typed slots produce clarification without a draft or mutation',async()=>{
 const memory:any={};const result=await executeCanonicalPlan(p,plan('create_task',{instructions:'Replace brackets'}),memory,false,'req');expect(result.authOutcome).toBe('needs_clarification');expect(fx.draft).not.toHaveBeenCalled();expect(memory.proposal.slots.instructions).toBe('Replace brackets');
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
