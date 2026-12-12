import {it,expect,vi,beforeEach,afterEach} from 'vitest';
const fx=vi.hoisted(()=>({session:{} as any,tasks:[] as any[],query:vi.fn(),draft:vi.fn()}));
vi.mock('../server/db.ts',()=>({transaction:async(_p:any,work:any)=>work({query:fx.query})}));
vi.mock('../server/domain.ts',()=>({
 listTasks:async()=>fx.tasks,listWorkers:async()=>[{user_id:'00000000-0000-4000-a000-000000000002',display_name:'Kavya',worker_code:'SUN-CARPENTER',trade:'Carpenter',available:true,membership_active:true,locale:'ta'}],
 listChecklists:async()=>[],listIncidents:async()=>({incidents:[],handovers:[]}),getTask:async(_p:any,id:string)=>fx.tasks.find(t=>t.id===id),getTaskAcrossSites:async(p:any,id:string)=>({task:fx.tasks.find(t=>t.id===id),principal:p}),
 roleGate:()=>{},draftAction:fx.draft,cancelDraft:vi.fn(),confirmAction:vi.fn()
}));
vi.mock('../server/sites.ts',()=>({authorizedSites:async(p:any)=>[{id:p.siteId,name:'Mock site',timezone:'Asia/Kolkata'}],principalAtSite:async(p:any,id:string)=>({...p,siteId:id}),organizationWorkers:async()=>[{user_id:'00000000-0000-4000-a000-000000000002',display_name:'Kavya',worker_code:'SUN-CARPENTER',trade:'Carpenter',available:true,membership_active:true,locale:'ta'}],uniqueWorkers:(w:any[])=>w,matchSites:()=>[]}));
vi.mock('../server/media.ts',()=>({synthesize:vi.fn(async()=>null)}));
import {voiceTurn} from '../server/voice.ts';
import type {Principal} from '../server/db.ts';
const id=(n:number)=>'00000000-0000-4000-a000-'+String(n).padStart(12,'0');
const p={id:id(1),role:'contractor',locale:'en',organizationId:id(10),siteId:id(11),facilityId:null,timezone:'Asia/Kolkata'} as Principal;
beforeEach(()=>{
 vi.clearAllMocks();vi.stubGlobal('fetch',vi.fn(()=>{throw Error('No network allowed in this mocked relay check');}));
 fx.tasks=[{id:id(20),title:'Drawing review',location:'Block C',creator_id:p.id,version:1,current_revision_id:id(30),assignments:[{id:id(40),worker_user_id:id(2),display_name:'Kavya',state:'in_progress'}]},{id:id(21),title:'Model review',location:'Common area',creator_id:p.id,version:2,current_revision_id:id(31),assignments:[{id:id(41),worker_user_id:id(2),display_name:'Kavya',state:'in_progress'}]}];
 fx.session={id:id(50),context:{messages:[]}};
 fx.query.mockImplementation(async(sql:string,params:any[])=>{ if(sql.startsWith('INSERT INTO vb.conversation_messages'))return {rowCount:1,rows:[]};if(sql.startsWith('SELECT * FROM vb.conversation_sessions'))return {rows:[fx.session]};if(sql.startsWith('UPDATE vb.conversation_sessions')||sql.includes('UPDATE vb.conversation_sessions')){fx.session.context=JSON.parse(params[0]);return {rowCount:1,rows:[{updated:1}]};}throw Error('Unexpected database operation');});
 fx.draft.mockImplementation(async(_p,type,payload)=>({id:id(60),action_type:type,payload:{...payload,summary:'Message to Kavya: '+payload.text},version:1,payload_hash:'mock-hash'}));
});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('a location-only task selection completes relay clarification with no model or business execution',async()=>{
 const first=await voiceTurn(p,{text:'Reply to Kavya: Please review the drawing.',locale:'en',sessionId:fx.session.id},id(70),'telegram');expect(first.actionStatus).toBe('needs_clarification');
 const next=await voiceTurn(p,{text:'Block C',locale:'en',sessionId:fx.session.id},id(71),'telegram');
 expect(next.actionStatus).toBe('awaiting_confirmation');expect(fx.draft).toHaveBeenCalledWith(p,'send_task_message',expect.objectContaining({taskId:id(20),recipientId:id(2),text:'Please review the drawing.'}),id(71));expect(fetch).not.toHaveBeenCalled();
});
it('an explicitly selected relay task is preserved even when the session focuses another task',async()=>{
 fx.session.context.focus={taskId:id(20),mode:'normal'};
 const next=await voiceTurn(p,{text:'Reply to Kavya about Common area: Please review the model.',locale:'en',sessionId:fx.session.id},id(72),'telegram');
 expect(next.actionStatus).toBe('awaiting_confirmation');expect(fx.draft).toHaveBeenCalledWith(p,'send_task_message',expect.objectContaining({taskId:id(21),expectedVersion:2,recipientId:id(2)}),id(72));expect(fetch).not.toHaveBeenCalled();
});

it('a focused worker task question previews an exact message to its creator without model extraction',async()=>{
 const worker={...p,id:id(2),role:'worker' as const};const reply=await voiceTurn(worker,{text:'Which paint should I use?',locale:'en',sessionId:fx.session.id,focus:{taskId:id(20),mode:'message'}},id(73));expect(reply.actionStatus).toBe('awaiting_confirmation');expect(fx.draft).toHaveBeenCalledWith(worker,'send_task_message',expect.objectContaining({taskId:id(20),recipientId:p.id,text:'Which paint should I use?'}),id(73));expect(fetch).not.toHaveBeenCalled();
});
it('a focused worker material request stays in its task thread instead of starting supplier research',async()=>{
 const worker={...p,id:id(2),role:'worker' as const};const reply=await voiceTurn(worker,{text:'I need two bags of cement.',locale:'en',sessionId:fx.session.id,focus:{taskId:id(20),mode:'message'}},id(74));expect(reply.actionStatus).toBe('awaiting_confirmation');expect(fx.draft).toHaveBeenCalledWith(worker,'send_task_message',expect.objectContaining({taskId:id(20),recipientId:p.id,text:'I need two bags of cement.'}),id(74));expect(fetch).not.toHaveBeenCalled();
});
