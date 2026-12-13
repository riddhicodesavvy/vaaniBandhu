import {it,expect,vi,beforeEach} from 'vitest';
import {isConversationSaveSql} from './helpers/canonical-test-harness.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
const fx=vi.hoisted(()=>({memory:{} as any,draft:vi.fn(),queue:[] as any[]}));
const id=(n:number)=>'00000000-0000-4000-a000-'+String(n).padStart(12,'0');
vi.mock('../server/db.ts',()=>({transaction:async(_p:any,work:any)=>work({query:async(sql:string,values:any[])=>sql.startsWith('SELECT * FROM vb.conversation_sessions')?{rows:[{id:'00000000-0000-4000-a000-000000000050',context:fx.memory}]}:isConversationSaveSql(sql)?(fx.memory=JSON.parse(values[0]),{rowCount:1,rows:[{updated:1}]}):{rows:[],rowCount:1}})}));
vi.mock('../server/sites.ts',()=>({authorizedSites:async()=>[{id:'00000000-0000-4000-a000-000000000011',name:'New site',timezone:'Asia/Kolkata'}],principalAtSite:async(p:any,siteId:string)=>({...p,siteId,name:'New site'}),organizationWorkers:async()=>[{user_id:'00000000-0000-4000-a000-000000000002',site_id:'00000000-0000-4000-a000-000000000011',worker_code:'NEW-2',display_name:'Meera Iyer',trade:'Painter',available:true,membership_active:true}],uniqueWorkers:(v:any)=>v,matchSites:()=>[]}));
vi.mock('../server/domain.ts',()=>({listTasks:async()=>[],listWorkers:async()=>[{user_id:'00000000-0000-4000-a000-000000000002',worker_code:'NEW-2',display_name:'Meera Iyer',trade:'Painter',available:true,membership_active:true}],listChecklists:async()=>[],listIncidents:async()=>({incidents:[],handovers:[]}),roleGate:()=>{},getTaskAcrossSites:async(p:any)=>({principal:p,task:{current_revision_id:'00000000-0000-4000-a000-000000000005'}}),validateAssignment:async()=>{},draftAction:fx.draft}));
vi.mock('../server/worker-availability.ts',()=>({workerAvailability:async(_p:any,userId:string)=>({userId,eligible:true,reasons:['AVAILABLE'],evidence:[]}),availabilityExplanation:()=>'',canonicalTrade:(v:string)=>v.toLowerCase()}));
vi.mock('../server/media.ts',()=>({synthesize:async()=>null}));
import {voiceTurn} from '../server/voice.ts';
beforeEach(()=>{fx.memory={messages:[]};fx.draft.mockReset();fx.draft.mockImplementation(async(p,type,payload)=>({id:id(70),action_type:type,site_id:p.siteId,payload,version:1,payload_hash:'a'.repeat(64)}));});
it('W: manual-to-voice focus binds actual worker and selected site despite an invented model recipient',async()=>{
 const noNetwork=vi.fn(async()=>{throw Error('No provider traffic is authorized for this injected-plan focus regression');});vi.stubGlobal('fetch',noNetwork);
 const plan=validateCanonicalPlan({primaryIntent:'task_create',mode:'write',entities:{workerRefs:['Invented Person']},action:{type:'create_task',payload:{workerUserId:id(999),title:'Paint review',instructions:'Inspect the paint sample',location:'New site review room',scheduledStart:'2031-01-01T09:00:00+05:30',scheduledEnd:'2031-01-01T10:00:00+05:30'}}});
 try{const result=await voiceTurn({id:id(1),firebaseUid:'isolated',organizationId:id(10),siteId:id(11),facilityId:null,role:'contractor',locale:'en',authTime:Date.now()/1000,timezone:'Asia/Kolkata'},{text:'Inspect the paint sample in the review room.',locale:'en',sessionId:id(50),focus:{workerUserId:id(2),siteId:id(11)}},id(90),'pwa',{interpreter:async()=>plan});expect(result.pendingAction.payload.workerUserId).toBe(id(2));expect(result.pendingAction.site_id).toBe(id(11));expect(result.actionStatus).toBe('awaiting_confirmation');expect(noNetwork).not.toHaveBeenCalled();}
 finally{vi.unstubAllGlobals();}
});
it('explicit cancellation remains available from an obsolete task view without inference',async()=>{
 const interpreter=vi.fn(async()=>{throw Error('Cancellation must not interpret');});
 const result=await voiceTurn({id:id(1),firebaseUid:'isolated',organizationId:id(10),siteId:id(11),facilityId:null,role:'contractor',locale:'en',authTime:Date.now()/1000,timezone:'Asia/Kolkata'},{text:'Cancel',locale:'en',sessionId:id(50),focus:{taskId:id(3),taskRevisionId:id(4)}},id(90),'pwa',{interpreter});
 expect(result.actionStatus).toBe('cancelled');expect(interpreter).not.toHaveBeenCalled();expect(fx.draft).not.toHaveBeenCalled();
});
