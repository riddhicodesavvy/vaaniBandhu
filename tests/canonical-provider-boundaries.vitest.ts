import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const fx=vi.hoisted(()=>({reserve:vi.fn(),backup:vi.fn()}));
vi.mock('../server/interpretation-budget.ts',()=>({reserveInterpretation:fx.reserve,reserveBackupInterpretation:fx.backup}));
import {groqCanonicalInterpreter} from '../server/canonical-orchestrator.ts';
import {traced} from '../server/request-timing.ts';
const context={role:'contractor',locale:'en',timezone:'Asia/Kolkata',suspendedOperations:[],sites:[]} as const;
const plan={primaryIntent:'task_query',mode:'read'};
const json=(value:unknown,usage?:unknown)=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(value)}}],usage});
const tool=(name='emit_canonical_plan')=>({function:{name,arguments:JSON.stringify(plan)}});
beforeEach(()=>{vi.clearAllMocks();fx.reserve.mockResolvedValue({});fx.backup.mockResolvedValue({});vi.stubEnv('GROQ_LLM_MODEL','openai/gpt-oss-20b');vi.stubEnv('GROQ_BACKUP_API_KEY','');vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','false');vi.stubEnv('BAZAARLINK_MODEL','openai/gpt-5.4-mini');vi.stubEnv('BAZAARLINK_API_KEY','OFFLINE-BAZAARLINK');});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
const responses=(value:unknown,usage?:unknown)=>Response.json({status:'completed',output:[{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:JSON.stringify(value)}]}],usage});
it('uses the separately accounted strict Responses backup after explicit primary unavailability',async()=>{
 vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');
 const send=vi.fn().mockResolvedValueOnce(new Response(null,{status:503})).mockResolvedValueOnce(responses(plan));vi.stubGlobal('fetch',send);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).resolves.toMatchObject(plan);
 expect(send).toHaveBeenCalledTimes(2);expect(fx.reserve).toHaveBeenCalledOnce();expect(fx.backup).toHaveBeenCalledWith(1200,expect.objectContaining({model:'openai/gpt-5.4-mini',inputUnits:expect.any(Number)}));
 expect(send.mock.calls[1][0]).toBe('https://api.bazaarlink.ai/v1/responses');
 const body=JSON.parse(send.mock.calls[1][1].body);
 expect(body).toMatchObject({store:false,max_output_tokens:1200,text:{format:{type:'json_schema',strict:true,name:'vaanibandhu_selection'}}});
 expect(body.tools).toBeUndefined();expect(body.messages).toBeUndefined();expect(body.input).toEqual([{role:'user',content:'Read my tasks'}]);
});
it('keeps action-slot extraction on the backup with identical action schema and authorization',async()=>{
 vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');
 const send=vi.fn().mockResolvedValueOnce(new Response(null,{status:503})).mockResolvedValueOnce(responses({primaryIntent:'domain_action',mode:'write',actionType:'create_task'})).mockResolvedValueOnce(responses({instructions:'Inspect the landing rail'}));vi.stubGlobal('fetch',send);
 const result=await groqCanonicalInterpreter('Assign the rail inspection',context as any);
 expect(result.action).toMatchObject({type:'create_task',payload:{instructions:'Inspect the landing rail'}});
 expect(send.mock.calls.map(call=>call[0])).toEqual(['https://api.groq.com/openai/v1/chat/completions','https://api.bazaarlink.ai/v1/responses','https://api.bazaarlink.ai/v1/responses']);
 expect(fx.reserve).toHaveBeenCalledOnce();expect(fx.backup).toHaveBeenCalledTimes(2);
 const schema=JSON.parse(send.mock.calls[2][1].body).text.format.schema;
 expect(schema.properties.instructions).toBeTruthy();expect(schema.properties.ratePaise).toBeUndefined();
});
it.each([401,403,400])('does not spend on a backup after primary rejection %s',async status=>{
 vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');const send=vi.fn(async()=>new Response(null,{status}));vi.stubGlobal('fetch',send);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:status===400?'INVALID_SEMANTIC_RESPONSE':'ASSISTANT_AUTH_ERROR'});
 expect(send).toHaveBeenCalledOnce();expect(fx.backup).not.toHaveBeenCalled();
});
it('does not switch providers after uncertain transport failure',async()=>{
 vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');const send=vi.fn(async()=>{throw Error('network');});vi.stubGlobal('fetch',send);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'ASSISTANT_UNAVAILABLE'});
 expect(send).toHaveBeenCalledOnce();expect(fx.backup).not.toHaveBeenCalled();
});
it('an exhausted backup allowance prevents backup network I/O without reusing Groq capacity',async()=>{
 vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');fx.backup.mockRejectedValueOnce(Object.assign(Error('budget'),{code:'PROVIDER_BUDGET_EXHAUSTED'}));
 const send=vi.fn(async()=>new Response(null,{status:503}));vi.stubGlobal('fetch',send);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'PROVIDER_BUDGET_EXHAUSTED'});
 expect(send).toHaveBeenCalledOnce();expect(fx.reserve).toHaveBeenCalledOnce();expect(fx.backup).toHaveBeenCalledOnce();
});
it.each([401,403,429,500,503])('stops on backup HTTP %s without retrying or returning to Groq',async status=>{
 vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');
 const send=vi.fn().mockResolvedValueOnce(new Response(null,{status:503})).mockResolvedValueOnce(new Response(null,{status}));vi.stubGlobal('fetch',send);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:[401,403].includes(status)?'ASSISTANT_AUTH_ERROR':status===429?'ASSISTANT_RATE_LIMITED':'ASSISTANT_UNAVAILABLE'});
 expect(send).toHaveBeenCalledTimes(2);expect(fx.backup).toHaveBeenCalledOnce();
});
it.each([
 ['incomplete',{status:'incomplete',incomplete_details:{reason:'max_output_tokens'},output:[]}],
 ['gateway error in HTTP200',{status:'completed',error:{code:'upstream_failed'},output:[]}],
 ['refusal',{status:'completed',output:[{type:'message',role:'assistant',status:'completed',content:[{type:'refusal',refusal:'Unavailable'}]}]}],
 ['unexpected tool',{status:'completed',output:[{type:'function_call',name:'delete_records',arguments:'{}'}]}],
 ['multiple answer messages',{status:'completed',output:[1,2].map(()=>({type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:JSON.stringify(plan)}]}))}],
 ['null body',null],
] as const)('rejects backup %s without treating it as a canonical operation or spending on repair',async(_label,payload)=>{
 vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');
 const send=vi.fn().mockResolvedValueOnce(new Response(null,{status:503})).mockResolvedValueOnce(Response.json(payload));vi.stubGlobal('fetch',send);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'INVALID_SEMANTIC_RESPONSE'});expect(send).toHaveBeenCalledTimes(2);
});
it('one malformed backup selection can repair within the same three-request ceiling',async()=>{
 vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');
 const send=vi.fn().mockResolvedValueOnce(new Response(null,{status:503})).mockResolvedValueOnce(responses({})).mockResolvedValueOnce(responses(plan));vi.stubGlobal('fetch',send);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).resolves.toMatchObject(plan);
 expect(send).toHaveBeenCalledTimes(3);expect(fx.reserve).toHaveBeenCalledOnce();expect(fx.backup).toHaveBeenCalledTimes(2);
});
it('two throttled Groq credentials leave only one final request, so an unfinished mutation cannot exceed the shared ceiling',async()=>{
 vi.stubEnv('GROQ_API_KEY','OFFLINE-PRIMARY');vi.stubEnv('GROQ_BACKUP_API_KEY','OFFLINE-SECONDARY');vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');
 const send=vi.fn().mockResolvedValueOnce(new Response(null,{status:429})).mockResolvedValueOnce(new Response(null,{status:429})).mockResolvedValueOnce(responses({primaryIntent:'domain_action',mode:'write',actionType:'create_task'}));vi.stubGlobal('fetch',send);
 await expect(groqCanonicalInterpreter('Assign an inspection',context as any)).rejects.toMatchObject({code:'ASSISTANT_ATTEMPT_LIMIT'});
 expect(send).toHaveBeenCalledTimes(3);expect(fx.reserve).toHaveBeenCalledTimes(2);expect(fx.backup).toHaveBeenCalledOnce();
});
it('an unauthorized backup-selected action stops before action-slot spending',async()=>{
 vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');
 const send=vi.fn().mockResolvedValueOnce(new Response(null,{status:503})).mockResolvedValueOnce(responses({primaryIntent:'domain_action',mode:'write',actionType:'create_task'}));vi.stubGlobal('fetch',send);
 await expect(groqCanonicalInterpreter('Assign an inspection',{...context,role:'worker'} as any)).rejects.toMatchObject({code:'CONTRACTOR_REQUIRED'});
 expect(send).toHaveBeenCalledTimes(2);expect(fx.backup).toHaveBeenCalledOnce();
});
it('rejects an unapproved backup model before a backup reservation or request',async()=>{
 vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');vi.stubEnv('BAZAARLINK_MODEL','auto');
 const send=vi.fn(async()=>new Response(null,{status:503}));vi.stubGlobal('fetch',send);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'BACKUP_MODEL_UNSUPPORTED'});expect(send).toHaveBeenCalledOnce();expect(fx.backup).not.toHaveBeenCalled();
});
it('records mixed-provider usage with per-attempt providers and no prompt, context or credential logging',async()=>{
 vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');vi.stubEnv('VB_TRACE_REQUESTS','true');
 const log=vi.spyOn(console,'log').mockImplementation(()=>{});
 const send=vi.fn().mockResolvedValueOnce(new Response(null,{status:503})).mockResolvedValueOnce(responses(plan,{input_tokens:800,output_tokens:90,total_tokens:890}));vi.stubGlobal('fetch',send);
 try{
  await traced('backup-usage',()=>groqCanonicalInterpreter('Private fixture question',{...context,sites:[{name:'Private fixture site'}]} as any));
  const trace=JSON.parse(log.mock.calls.at(-1)![0]);
  expect(trace.providerUsage).toMatchObject({provider:'groq+bazaarlink',reservedUnits:2400,requestCount:2,usageReportedRequests:1,promptTokens:800,completionTokens:90,totalTokens:890});
  expect(trace.providerUsage.requests.map((r:any)=>r.provider)).toEqual(['groq','bazaarlink']);
  for(const privateValue of ['Private fixture question','Private fixture site','OFFLINE-BAZAARLINK'])expect(JSON.stringify(trace)).not.toContain(privateValue);
 }finally{log.mockRestore();}
});
it.each([
 ['unexpected tool',{choices:[{message:{tool_calls:[tool('delete_records')]}}]},2],
 ['multiple tools',{choices:[{message:{tool_calls:[tool(),tool()]}}]},2],
 ['truncated response',{choices:[{finish_reason:'length',message:{content:JSON.stringify(plan)}}]},1],
 ['incomplete plan',{choices:[{message:{content:'{}'}}]},2],
] as const)('rejects %s within the shared repair bound and accepts no plan',async(_label,body,calls)=>{
 const fetch=vi.fn(async()=>Response.json(body));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read my task list',context as any)).rejects.toMatchObject({code:'INVALID_SEMANTIC_RESPONSE'});
 expect(fetch).toHaveBeenCalledTimes(calls);expect(fx.reserve).toHaveBeenCalledTimes(calls);
});
it('malformed provider JSON is a safe application error after one accounted repair',async()=>{
 const fetch=vi.fn(async()=>({ok:true,status:200,json:async()=>{throw new SyntaxError('not JSON');}}));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'INVALID_SEMANTIC_RESPONSE'});expect(fetch).toHaveBeenCalledTimes(2);
});
it('exhausted allowance prevents provider I/O',async()=>{
 fx.reserve.mockRejectedValue(Object.assign(new Error('exhausted'),{code:'PROVIDER_BUDGET_EXHAUSTED'}));const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'PROVIDER_BUDGET_EXHAUSTED'});expect(fetch).not.toHaveBeenCalled();
});
it('a read uses one strict response, no tools, and an accounted input/output reservation',async()=>{
 const fetch=vi.fn(async()=>json(plan));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).resolves.toMatchObject(plan);expect(fetch).toHaveBeenCalledTimes(1);
 const body=JSON.parse((fetch.mock.calls[0] as any)[1].body);expect(body.response_format.json_schema.strict).toBe(true);expect(body.tools).toBeUndefined();expect(body.tool_choice).toBeUndefined();
 expect(fx.reserve).toHaveBeenCalledWith(1200,expect.objectContaining({model:'openai/gpt-oss-20b',inputUnits:expect.any(Number)}));
});
it('provider-side schema rejection is reported without a wasteful identical retry',async()=>{
 const fetch=vi.fn(async()=>Response.json({error:{code:'tool_use_failed'}},{status:400}));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'INVALID_SEMANTIC_RESPONSE',status:422});expect(fetch).toHaveBeenCalledTimes(1);
});
it('provider throttling gives actionable guidance and preserves the draft without retry',async()=>{
 const fetch=vi.fn(async()=>new Response(null,{status:429}));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read authorized records',context as any)).rejects.toMatchObject({status:429,code:'ASSISTANT_RATE_LIMITED',message:expect.stringMatching(/rate-limited.*retry.*manual.*draft.*preserved/i)});expect(fetch).toHaveBeenCalledTimes(1);
});
it('uses the alternate credential once after explicit throttling and accounts both attempts',async()=>{
 vi.stubEnv('GROQ_API_KEY','OFFLINE-PRIMARY');vi.stubEnv('GROQ_BACKUP_API_KEY','OFFLINE-BACKUP');
 const fetch=vi.fn().mockResolvedValueOnce(new Response(null,{status:429})).mockResolvedValueOnce(json(plan));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).resolves.toMatchObject(plan);
 expect(fetch).toHaveBeenCalledTimes(2);expect(fx.reserve).toHaveBeenCalledTimes(2);
 expect(fetch.mock.calls.map(call=>call[1].headers.Authorization)).toEqual(['Bearer OFFLINE-PRIMARY','Bearer OFFLINE-BACKUP']);
});
it('never sends a backup request when the shared allowance cannot reserve it',async()=>{
 vi.stubEnv('GROQ_BACKUP_API_KEY','OFFLINE-BACKUP');fx.reserve.mockResolvedValueOnce({}).mockRejectedValueOnce(Object.assign(new Error('budget'),{code:'PROVIDER_BUDGET_EXHAUSTED'}));
 const fetch=vi.fn(async()=>new Response(null,{status:429}));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'PROVIDER_BUDGET_EXHAUSTED'});expect(fetch).toHaveBeenCalledTimes(1);
});
it('stops after the backup is also throttled and never switches credentials after uncertain transport or authentication failure',async()=>{
 vi.stubEnv('GROQ_API_KEY','OFFLINE-PRIMARY');vi.stubEnv('GROQ_BACKUP_API_KEY','OFFLINE-BACKUP');
 const fetch=vi.fn(async()=>new Response(null,{status:429}));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'ASSISTANT_RATE_LIMITED'});expect(fetch).toHaveBeenCalledTimes(2);
 for(const status of [401,403]){fetch.mockReset().mockResolvedValue(new Response(null,{status}));await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'ASSISTANT_AUTH_ERROR'});expect(fetch).toHaveBeenCalledTimes(1);}
 fetch.mockReset().mockRejectedValue(new Error('connection reset'));await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'ASSISTANT_UNAVAILABLE'});expect(fetch).toHaveBeenCalledTimes(1);
});
it('backup, selection repair and action extraction share the existing three-request total ceiling',async()=>{
 vi.stubEnv('GROQ_API_KEY','OFFLINE-PRIMARY');vi.stubEnv('GROQ_BACKUP_API_KEY','OFFLINE-BACKUP');
 const fetch=vi.fn().mockResolvedValueOnce(new Response(null,{status:429})).mockResolvedValueOnce(json({})).mockResolvedValueOnce(json({primaryIntent:'domain_action',mode:'write',actionType:'create_task'}));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Assign work',context as any)).rejects.toMatchObject({code:'ASSISTANT_ATTEMPT_LIMIT'});expect(fetch).toHaveBeenCalledTimes(3);expect(fx.reserve).toHaveBeenCalledTimes(3);
});
it('trace separates reservations from provider-reported usage and never logs the request text',async()=>{
 vi.stubEnv('VB_TRACE_REQUESTS','true');const log=vi.spyOn(console,'log').mockImplementation(()=>{});
 vi.stubGlobal('fetch',vi.fn(async()=>json(plan,{prompt_tokens:720,completion_tokens:84,total_tokens:804})));
 try{await traced('fixture-usage',()=>groqCanonicalInterpreter('Read my tasks',context as any));const trace=JSON.parse(log.mock.calls.at(-1)![0]);expect(trace.providerUsage).toMatchObject({provider:'groq',reservedUnits:1200,promptTokens:720,completionTokens:84,totalTokens:804,httpStatus:200,requestCount:1,usageReportedRequests:1});expect(JSON.stringify(trace)).not.toContain('Read my tasks');}finally{log.mockRestore();}
});
it('a malformed selection may repair once and then return a validated read',async()=>{
 const fetch=vi.fn().mockResolvedValueOnce(json({})).mockResolvedValueOnce(json(plan));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).resolves.toMatchObject(plan);expect(fetch).toHaveBeenCalledTimes(2);expect(fx.reserve).toHaveBeenCalledTimes(2);
});
it('a mutation extracts only its selected action schema before canonical validation',async()=>{
 const fetch=vi.fn().mockResolvedValueOnce(json({primaryIntent:'domain_action',mode:'write',actionType:'create_task',entities:{workerRefs:['Fixture worker']}})).mockResolvedValueOnce(json({title:'Inspect landing',instructions:'Inspect the landing rail',location:'Landing'}));vi.stubGlobal('fetch',fetch);
 const result=await groqCanonicalInterpreter('Ask the fixture worker to inspect the landing',context as any);expect(result.action).toMatchObject({type:'create_task',payload:{instructions:'Inspect the landing rail'}});
 const schema=JSON.parse((fetch.mock.calls[1] as any)[1].body).response_format.json_schema.schema;
 expect(schema.properties.title).toBeTruthy();expect(schema.properties.ratePaise).toBeUndefined();expect(schema.properties.sourceRecordingIds).toBeUndefined();expect(fx.reserve).toHaveBeenCalledTimes(2);
});
it('a known action needing clarification still extracts known slots without inventing missing facts',async()=>{
 const fetch=vi.fn().mockResolvedValueOnce(json({primaryIntent:'domain_action',mode:'clarify',actionType:'create_task',missingParams:['workerUserId']})).mockResolvedValueOnce(json({instructions:'Inspect the landing rail'}));vi.stubGlobal('fetch',fetch);
 const result=await groqCanonicalInterpreter('The landing rail needs inspection',context as any);
 expect(result.mode).toBe('clarify');expect(result.action).toMatchObject({type:'create_task',payload:{instructions:'Inspect the landing rail'}});expect(result.action?.payload).not.toHaveProperty('workerUserId');expect(fetch).toHaveBeenCalledTimes(2);
});
it('role rejection occurs before spending on unauthorized action-slot extraction',async()=>{
 const fetch=vi.fn(async()=>json({primaryIntent:'domain_action',mode:'write',actionType:'create_task'}));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Assign a task',{...context,role:'worker'} as any)).rejects.toMatchObject({code:'CONTRACTOR_REQUIRED'});expect(fetch).toHaveBeenCalledTimes(1);
});
it('selection and action stages share one repair, bounding the whole turn to three calls',async()=>{
 const fetch=vi.fn().mockResolvedValueOnce(json({})).mockResolvedValueOnce(json({primaryIntent:'domain_action',mode:'write',actionType:'create_task'})).mockResolvedValueOnce(json({madeUp:'slot'}));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Assign the work',context as any)).rejects.toMatchObject({code:'INVALID_SEMANTIC_RESPONSE'});expect(fetch).toHaveBeenCalledTimes(3);expect(fx.reserve).toHaveBeenCalledTimes(3);
});
