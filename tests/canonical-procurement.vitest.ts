import {beforeEach,expect,it,vi} from 'vitest';
const fx=vi.hoisted(()=>({research:vi.fn(),sites:vi.fn()}));
vi.mock('../server/procurement.ts',()=>({executeSupplierResearch:fx.research}));
vi.mock('../server/sites.ts',()=>({authorizedSites:fx.sites,principalAtSite:async(p:any,id:string)=>({...p,siteId:id})}));
import {canonicalProcurement} from '../server/canonical-procurement.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
const p={id:'actor',firebaseUid:'fixture',facilityId:null,authTime:Date.now()/1000,role:'contractor',locale:'en',siteId:'north',organizationId:'org'} as const;
const request=(extra:any={})=>validateCanonicalPlan({primaryIntent:'procurement_request',mode:'write',entities:{material:'cement',quantity:12,unit:'bags',deliveryDestination:'Guntur'},temporal:{kind:'range',from:'2027-02-04',to:'2027-02-04'},...extra});
const consent=()=>validateCanonicalPlan({primaryIntent:'procurement_research',mode:'write',conversationRef:'continue'});
beforeEach(()=>{vi.clearAllMocks();fx.sites.mockResolvedValue([{id:'north',name:'Juniper',city:'Guntur'}]);fx.research.mockResolvedValue({state:'complete',result:{id:'research',suppliers:[],providerErrors:[],requirements:{}}});});
it('delivery date is required before research can be authorized',async()=>{const memory:any={};await canonicalProcurement(p,request({temporal:{kind:'all'}}),memory,'req');expect(memory.supplier.phase).toBe('AWAITING_CLARIFICATION');expect(memory.supplier.researchBinding).toBeUndefined();expect(fx.research).not.toHaveBeenCalled();});
it('typed dates and quantities are preserved in the reviewed requirements',async()=>{const memory:any={};await canonicalProcurement(p,request(),memory,'req');expect(memory.supplier.requirements).toMatchObject({quantity:12,requiredDate:'2027-02-04',location:'Guntur'});expect(memory.supplier.phase).toBe('READY_TO_SEARCH');expect(fx.research).not.toHaveBeenCalled();});
it('an independent request never inherits an earlier material or quantity',async()=>{const memory:any={};await canonicalProcurement(p,request(),memory,'first');await canonicalProcurement(p,request({entities:{deliveryDestination:'Nellore'},temporal:{kind:'all'}}),memory,'second');expect(memory.supplier.requirements.material).toBeUndefined();expect(memory.supplier.requirements.quantity).toBeUndefined();expect(memory.supplier.phase).toBe('AWAITING_CLARIFICATION');});
it('ordered corrections invalidate research results and bind the final values',async()=>{const memory:any={};await canonicalProcurement(p,request(),memory,'first');memory.supplier.researchId='old';await canonicalProcurement(p,request({conversationRef:'correct',corrections:[{field:'quantity',newValue:20,sequence:2},{field:'quantity',newValue:16,sequence:1},{field:'location',newValue:'Nellore',sequence:3}]}),memory,'second');expect(memory.supplier.requirements).toMatchObject({quantity:20,location:'Nellore'});expect(memory.supplier.researchId).toBeUndefined();expect(fx.research).not.toHaveBeenCalled();});
it('unreviewed or changed requirements cannot authorize provider work',async()=>{const memory:any={};await canonicalProcurement(p,request(),memory,'req');memory.supplier.requirements.quantity=99;await expect(canonicalProcurement(p,consent(),memory,'yes')).rejects.toMatchObject({code:'RESEARCH_CHANGED'});expect(fx.research).not.toHaveBeenCalled();});
it('reviewed consent reaches only the accounted idempotent research service',async()=>{const memory:any={};await canonicalProcurement(p,request(),memory,'req');await canonicalProcurement(p,consent(),memory,'yes');expect(fx.research).toHaveBeenCalledTimes(1);expect(fx.research).toHaveBeenCalledWith(expect.objectContaining({siteId:'north'}),expect.objectContaining({quantity:12,requiredDate:'2027-02-04'}),expect.stringMatching(/^canonical-research:/),'yes');});
it('a worker is rejected before site or provider lookups',async()=>{await expect(canonicalProcurement({...p,role:'worker'},request(),{},'req')).rejects.toMatchObject({code:'CONTRACTOR_REQUIRED'});expect(fx.sites).not.toHaveBeenCalled();expect(fx.research).not.toHaveBeenCalled();});
it('provider failures are not described as proof that no suppliers exist',async()=>{const memory:any={};await canonicalProcurement(p,request(),memory,'req');fx.research.mockResolvedValue({result:{id:'failed',suppliers:[],providerErrors:[{code:'SPONSOR_LIVE_DISABLED'}]}});const r=await canonicalProcurement(p,consent(),memory,'yes');expect(r.authOutcome).toBe('provider_incomplete');expect(r.replyText).toContain('does not establish');expect(memory.supplier.phase).toBe('FAILED');});
it('spoken clarification retains the known corrected material and destination',async()=>{const r=await canonicalProcurement(p,request({temporal:{kind:'all'},corrections:[{field:'quantity',newValue:18,sequence:1}]}),{},'req');expect(r.replyText).toContain('18');expect(r.replyText).toContain('cement');expect(r.replyText).toContain('Guntur');});

it('a changed delivery day invalidates an old exact instant and time',async()=>{
 const memory:any={};await canonicalProcurement(p,request({temporal:{kind:'future',from:'2027-02-04',startsAt:'2027-02-04T06:30:00Z'}}),memory,'first');
 expect(memory.supplier.requirements).toMatchObject({requiredDate:'2027-02-04',requiredAt:'2027-02-04T06:30:00.000Z',requiredTime:'12:00'});
 await canonicalProcurement(p,request({conversationRef:'correct',temporal:{kind:'future',from:'2027-02-05'}}),memory,'second');
 expect(memory.supplier.requirements.requiredDate).toBe('2027-02-05');expect(memory.supplier.requirements.requiredAt).toBeUndefined();expect(memory.supplier.requirements.requiredTime).toBeUndefined();expect(memory.supplier.researchId).toBeUndefined();
});

it('historical completed research replays a useful response without new provider work',async()=>{
 const memory:any={};await canonicalProcurement(p,request(),memory,'req');await canonicalProcurement(p,consent(),memory,'first');delete memory.supplier.lastReplyText;
 const replay=await canonicalProcurement(p,consent(),memory,'repeat');expect(replay.replyText).toContain('No order or payment');expect(replay.records).toEqual(memory.supplier.lastResult);expect(fx.research).toHaveBeenCalledTimes(1);
});
