import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const fx=vi.hoisted(()=>({interpret:vi.fn(),execute:vi.fn(),persist:vi.fn(),append:vi.fn(),recording:vi.fn(),deterministic:vi.fn(),session:()=>({id:'00000000-0000-4000-8000-000000000001',context:{messages:[],turnGeneration:1}})}));
vi.mock('../server/canonical-orchestrator.ts',()=>({groqCanonicalInterpreter:fx.interpret,executeCanonicalPlan:fx.execute}));
vi.mock('../server/db.ts',()=>({transaction:async(_p:any,fn:any)=>fn({query:async(sql:string)=>{if(sql.includes('INSERT INTO vb.conversation_sessions'))return {rows:[fx.session()]};throw new Error('Unexpected database access outside canonical dispatcher');}})}));
vi.mock('../server/conversation-history.ts',()=>({appendConversation:fx.append,persistConversation:fx.persist}));
vi.mock('../server/source-recordings.ts',()=>({validateSourceRecordings:fx.recording}));
vi.mock('../server/semantic-request.ts',async original=>({...await original<any>(),deterministicRequest:fx.deterministic}));
import {voiceTurn} from '../server/voice.ts';
const p={id:'00000000-0000-4000-8000-000000000002',firebaseUid:'fixture',role:'worker',locale:'bn',organizationId:'00000000-0000-4000-8000-000000000003',siteId:'00000000-0000-4000-8000-000000000004',facilityId:null,timezone:'Asia/Kolkata',displayName:'Fixture Worker',authTime:Date.now()/1000} as const;
const oldFlag=process.env.VB_CANONICAL_ORCHESTRATOR;
beforeEach(()=>{vi.clearAllMocks();delete process.env.VB_CANONICAL_ORCHESTRATOR;fx.persist.mockResolvedValue(true);fx.interpret.mockResolvedValue({primaryIntent:'task_query',mode:'read',subIntents:[],entities:{},confidence:1});fx.execute.mockResolvedValue({replyText:'কোনও কাজ নেই।',outputLocale:'bn',records:[],authOutcome:'allow',domainOperation:'task_query'});});
afterEach(()=>{if(oldFlag===undefined)delete process.env.VB_CANONICAL_ORCHESTRATOR;else process.env.VB_CANONICAL_ORCHESTRATOR=oldFlag;});
it('runtime default sends natural language to the single canonical interpreter verbatim',async()=>{
 const text='আজকের কাজ না থাকলে আগের অসমাপ্ত কাজ দেখাও।';
 await voiceTurn(p,{text,locale:'bn'},'request');expect(fx.interpret).toHaveBeenCalledWith(text,expect.anything());expect(fx.deterministic).not.toHaveBeenCalled();expect(fx.execute).toHaveBeenCalledTimes(1);
});
it('the former feature flag cannot silently re-enable legacy natural-language routing',async()=>{
 process.env.VB_CANONICAL_ORCHESTRATOR='false';await voiceTurn(p,{text:'আমার কাজ দেখাও',locale:'bn'},'request');expect(fx.interpret).toHaveBeenCalledTimes(1);expect(fx.deterministic).not.toHaveBeenCalled();
});
it('validates a recording binding before interpretation or domain execution',async()=>{
 fx.recording.mockRejectedValue(Object.assign(new Error('Unavailable recording'),{code:'RECORDING_FORBIDDEN'}));
 await expect(voiceTurn(p,{text:'আমার কাজ দেখাও',locale:'bn',sourceRecordingId:'00000000-0000-4000-8000-000000000005'},'request')).rejects.toMatchObject({code:'RECORDING_FORBIDDEN'});expect(fx.interpret).not.toHaveBeenCalled();expect(fx.execute).not.toHaveBeenCalled();
});
it('a stale conversation generation cannot publish assistant history',async()=>{
 fx.persist.mockResolvedValue(false);await expect(voiceTurn(p,{text:'আমার কাজ দেখাও',locale:'bn'},'request')).rejects.toMatchObject({code:'CONVERSATION_CHANGED'});expect(fx.append).not.toHaveBeenCalledWith(expect.anything(),expect.anything(),expect.anything(),'assistant',expect.anything(),expect.anything());
});
it('a provider failure retains the current user request in persistent context',async()=>{const text='আমার আগের কাজের হিসাব দেখাও';fx.interpret.mockRejectedValue(Object.assign(new Error('disabled'),{code:'ASSISTANT_DISABLED'}));await expect(voiceTurn(p,{text,locale:'bn'},'request')).rejects.toMatchObject({code:'ASSISTANT_DISABLED'});expect(fx.persist).toHaveBeenCalledWith(expect.anything(),expect.anything(),'request','user','bn',text,expect.objectContaining({messages:expect.arrayContaining([{role:'user',content:text}])}));});
it('a failed new request preserves the old draft but retires its spoken confirmation binding',async()=>{const session={...fx.session(),context:{messages:[],turnGeneration:1,pendingActionId:'old-draft',pendingBinding:{id:'old-draft',version:1,payloadHash:'old-hash'},eligibleActionIds:['old-draft']}};const spy=vi.spyOn(fx,'session').mockReturnValue(session as any);fx.interpret.mockRejectedValue(Object.assign(new Error('disabled'),{code:'ASSISTANT_DISABLED'}));try{await expect(voiceTurn(p,{text:'এবার অন্য কাজের খসড়া করো',locale:'bn'},'request')).rejects.toMatchObject({code:'ASSISTANT_DISABLED'});const saved=fx.persist.mock.calls[0][6];expect(saved.pendingActionId).toBe('old-draft');expect(saved.pendingBinding).toBeUndefined();expect(saved.eligibleActionIds).toEqual([]);expect(saved.recoverableActionId).toBe('old-draft');}finally{spy.mockRestore();}});
