import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const fx=vi.hoisted(()=>({reserve:vi.fn()}));
vi.mock('../server/interpretation-budget.ts',()=>({reserveInterpretation:fx.reserve}));
import {groqCanonicalInterpreter} from '../server/canonical-orchestrator.ts';
import {traced} from '../server/request-timing.ts';
const context={role:'contractor',locale:'en',timezone:'Asia/Kolkata',suspendedOperations:[],sites:[]} as const;
const plan={primaryIntent:'task_query',mode:'read'};
const tool=(name='emit_canonical_plan')=>({function:{name,arguments:JSON.stringify(plan)}});
beforeEach(()=>{vi.clearAllMocks();fx.reserve.mockResolvedValue({});});
afterEach(()=>vi.unstubAllGlobals());
it.each([
 ['unexpected tool',{choices:[{message:{tool_calls:[tool('delete_records')]}}]}],
 ['multiple tools',{choices:[{message:{tool_calls:[tool(),tool()]}}]}],
 ['truncated response',{choices:[{finish_reason:'length',message:{tool_calls:[tool()]}}]}],
 ['incomplete plan',{choices:[{message:{tool_calls:[{function:{name:'emit_canonical_plan',arguments:'{}'}}]}}]}],
])('rejects %s without accepting a plan',async(_label,body)=>{
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>body})));
 await expect(groqCanonicalInterpreter('Read my task list',context as any)).rejects.toMatchObject({code:'INVALID_SEMANTIC_RESPONSE'});
 expect(fx.reserve).toHaveBeenCalledTimes(1);
});
it('malformed JSON is a safe application error',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>{throw new SyntaxError('not JSON');}})));
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'INVALID_SEMANTIC_RESPONSE'});
});
it('exhausted allowance prevents provider I/O',async()=>{
 fx.reserve.mockRejectedValue(Object.assign(new Error('exhausted'),{code:'PROVIDER_BUDGET_EXHAUSTED'}));const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'PROVIDER_BUDGET_EXHAUSTED'});expect(fetch).not.toHaveBeenCalled();
});
it('valid typed tool response is accepted with one reserved request',async()=>{
 const fetch=vi.fn(async()=>({ok:true,json:async()=>({choices:[{message:{tool_calls:[tool()]}}]})}));vi.stubGlobal('fetch',fetch);
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).resolves.toMatchObject(plan);expect(fetch).toHaveBeenCalledTimes(1);expect(fx.reserve).toHaveBeenCalledTimes(1);
});
it('provider-side schema rejection is reported as invalid interpretation',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,status:400,json:async()=>({error:{code:'tool_use_failed'}})})));
 await expect(groqCanonicalInterpreter('Read my tasks',context as any)).rejects.toMatchObject({code:'INVALID_SEMANTIC_RESPONSE',status:422});
});
it('provider throttling gives actionable rate-limit guidance while preserving the draft',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,status:429,json:async()=>({error:{code:'rate_limit_exceeded'}})})));
 await expect(groqCanonicalInterpreter('Read the authorized records',context as any)).rejects.toMatchObject({status:429,code:'ASSISTANT_RATE_LIMITED',message:expect.stringMatching(/rate-limited.*retry.*manual.*draft.*preserved/i)});
});
it('trace distinguishes reserved capacity from provider-reported token usage',async()=>{
 vi.stubEnv('VB_TRACE_REQUESTS','true');
 const log=vi.spyOn(console,'log').mockImplementation(()=>{});
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,status:200,json:async()=>({usage:{prompt_tokens:720,completion_tokens:84,total_tokens:804},choices:[{message:{tool_calls:[tool()]}}]})})));
 try{await traced('fixture-usage',()=>groqCanonicalInterpreter('Read my tasks',context as any));const trace=JSON.parse(log.mock.calls.at(-1)![0]);expect(trace.providerUsage).toMatchObject({provider:'groq',reservedUnits:600,promptTokens:720,completionTokens:84,totalTokens:804,httpStatus:200});expect(JSON.stringify(trace)).not.toContain('Read my tasks');}finally{log.mockRestore();vi.unstubAllEnvs();}
});
