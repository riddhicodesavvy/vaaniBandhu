import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
const fx=vi.hoisted(()=>({financial:vi.fn(),operational:vi.fn(),draft:vi.fn(),sites:vi.fn()}));
vi.mock('../server/financial-queries.ts',()=>({financialReadTyped:fx.financial}));
vi.mock('../server/voice-queries.ts',()=>({operationalReadTyped:fx.operational}));
vi.mock('../server/domain.ts',()=>({draftAction:fx.draft,roleGate:vi.fn(),cancelDraft:vi.fn()}));
vi.mock('../server/sites.ts',()=>({authorizedSites:fx.sites,principalAtSite:async(p:any,id:string)=>({...p,siteId:id}),matchSites:(ref:string,sites:any[])=>sites.filter(s=>ref.toLowerCase().includes(s.name.toLowerCase()))}));
import {executeCanonicalPlan,groqCanonicalInterpreter} from '../server/canonical-orchestrator.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import {applyCorrections} from '../server/correction-reducer.ts';
import type {Principal} from '../server/db.ts';
const principal={id:'caller',role:'contractor',locale:'en',siteId:'north',organizationId:'org',timezone:'Asia/Kolkata',displayName:'Mara'} as Principal;
const read=(extra:any={})=>validateCanonicalPlan({primaryIntent:'financial_query',mode:'read',facets:['outstanding'],...extra});
beforeEach(()=>{vi.clearAllMocks();fx.financial.mockResolvedValue({text:'verified',records:[],outputLocale:'en'});fx.operational.mockResolvedValue({text:'verified',records:[],outputLocale:'en'});fx.sites.mockResolvedValue([{id:'north',name:'Juniper'},{id:'south',name:'Harbor'}]);fx.draft.mockResolvedValue({id:'draft'});});
afterEach(()=>vi.unstubAllGlobals());
describe('canonical authority boundaries (component fixtures, not live LLM evidence)',()=>{
 it('clarification and missing parameters cannot dispatch business reads',async()=>{
  await executeCanonicalPlan(principal,read({mode:'clarify',missingParams:['worker'],clarificationQuestion:'Which person?'}),{},false,'req');
  expect(fx.financial).not.toHaveBeenCalled();
  await executeCanonicalPlan(principal,read({missingParams:['site']}),{},false,'req');
  expect(fx.financial).not.toHaveBeenCalled();
 });
 it('refusal cannot execute a read or write',async()=>{await executeCanonicalPlan(principal,read({mode:'refuse'}),{},false,'req');expect(fx.financial).not.toHaveBeenCalled();expect(fx.draft).not.toHaveBeenCalled();});
 it('privacy is checked across the entire compound plan before any domain access',async()=>{
  const plan=read({primaryIntent:'task_query',subIntents:[{intent:'task_query'},{intent:'financial_query',entities:{thirdPartyScope:'colleagues'}}]});
  const result=await executeCanonicalPlan({...principal,role:'worker'},plan,{},true,'req');
  expect(result.authOutcome).toBe('refuse_privacy');expect(fx.financial).not.toHaveBeenCalled();expect(fx.operational).not.toHaveBeenCalled();
 });
 it('explicit financial site selection narrows an all-sites UI context',async()=>{
  await executeCanonicalPlan(principal,read({entities:{siteRefs:['Harbor']}}),{},true,'req');
  expect(fx.financial).toHaveBeenCalledWith(expect.objectContaining({siteId:'south'}),expect.objectContaining({allSites:false}));
 });
 it('an unknown explicit site never falls through to all authorized records',async()=>{
  const result=await executeCanonicalPlan(principal,read({entities:{siteRefs:['Unlisted site']}}),{},true,'req');
  expect(fx.financial).not.toHaveBeenCalled();expect(result.authOutcome).toBe('needs_clarification');
 });
 it('read mode cannot carry a mutating primary intent',()=>expect(()=>read({primaryIntent:'leave_apply'})).toThrow());
 it('impossible dates and reversed ranges are rejected',()=>{expect(()=>read({temporal:{kind:'range',from:'2027-02-30',to:'2027-03-01'}})).toThrow();expect(()=>read({temporal:{kind:'range',from:'2027-04-02',to:'2027-04-01'}})).toThrow();});
 it('correction fields cannot replace prototypes or authorization identities',()=>{for(const field of ['__proto__','actorId','organizationId','workerUserId'])expect(()=>applyCorrections({quantity:6},[{field,newValue:{admin:true},sequence:1,mode:'replace'} as any])).toThrow();});
 it('correction values must match the typed target field',()=>expect(()=>applyCorrections({quantity:6},[{field:'quantity',newValue:'six',sequence:1,mode:'replace'}])).toThrow());
 it('a disabled interpreter cannot call the provider, even when no ledger is configured',async()=>{
  const keys=['GROQ_ASSISTANT_ENABLED','GROQ_API_KEY','VB_PROVIDER_BUDGET_ID','VB_SEMANTIC_BUDGET_ID'],old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));const fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({choices:[{message:{tool_calls:[{function:{arguments:JSON.stringify(read())}}]}}]})});
  try{process.env.GROQ_ASSISTANT_ENABLED='false';process.env.GROQ_API_KEY='synthetic-fixture-key';delete process.env.VB_PROVIDER_BUDGET_ID;delete process.env.VB_SEMANTIC_BUDGET_ID;vi.stubGlobal('fetch',fetch);await expect(groqCanonicalInterpreter('Check the remaining balance',{role:'contractor',locale:'en',timezone:'Asia/Kolkata',suspendedOperations:[],sites:[]})).rejects.toMatchObject({code:'ASSISTANT_DISABLED'});expect(fetch).not.toHaveBeenCalled();}
  finally{for(const k of keys)if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}
 });
});
describe('compound operation scope boundaries',()=>{
 it('executes a single declared child rather than the parent placeholder',async()=>{
  await executeCanonicalPlan(principal,read({subIntents:[{intent:'task_query',scope:'current',temporal:{kind:'today'}}]}),{},false,'req');
  expect(fx.financial).not.toHaveBeenCalled();expect(fx.operational).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({operation:'task_query',temporalKind:'today'}));
 });
 it('resolves each child site independently and narrows all-site UI context',async()=>{
  await executeCanonicalPlan(principal,read({subIntents:[{intent:'financial_query',entities:{siteRefs:['Harbor']}},{intent:'financial_query',entities:{siteRefs:['Juniper']}}]}),{},true,'req');
  expect(fx.financial.mock.calls.map(([p,q])=>[p.siteId,q.allSites])).toEqual([['south',false],['north',false]]);
 });
 it('validates all child sites before executing any child',async()=>{
  const result=await executeCanonicalPlan(principal,read({subIntents:[{intent:'financial_query'},{intent:'task_query',entities:{siteRefs:['Unknown place']}}]}),{},false,'req');
  expect(result.authOutcome).toBe('needs_clarification');expect(fx.financial).not.toHaveBeenCalled();expect(fx.operational).not.toHaveBeenCalled();
 });
 it('never interprets unresolved relative financial periods as all-time',async()=>{
  const result=await executeCanonicalPlan(principal,read({temporal:{kind:'relative',rawExpression:'the earlier pay cycle'}}),{},false,'req');
  expect(result.authOutcome).toBe('needs_clarification');expect(fx.financial).not.toHaveBeenCalled();
 });
 it('keeps excluded facets and temporal scopes separate for every child',async()=>{
  await executeCanonicalPlan(principal,read({subIntents:[{intent:'financial_query',temporal:{kind:'range',from:'2026-09-01',to:'2026-09-04'},facets:['paid'],excludedFacets:['outstanding']},{intent:'financial_query',temporal:{kind:'range',from:'2026-10-01',to:'2026-10-04'},facets:['outstanding'],excludedFacets:['paid']}]}),{},false,'req');
  expect(fx.financial.mock.calls.map(([,q])=>[q.period,q.facets,q.excludedFacets])).toEqual([[{from:'2026-09-01',to:'2026-09-04'},['paid'],['outstanding']],[{from:'2026-10-01',to:'2026-10-04'},['outstanding'],['paid']]]);
 });
});
