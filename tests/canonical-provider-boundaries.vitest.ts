import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const fx=vi.hoisted(()=>({reserve:vi.fn()}));
vi.mock('../server/interpretation-budget.ts',()=>({reserveInterpretation:fx.reserve}));
import {groqCanonicalInterpreter} from '../server/canonical-orchestrator.ts';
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
