import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import {applySyntheticTestProviderEnv} from './helpers/canonical-test-harness.ts';
import '../scripts/audit/no-paid-providers.ts';
import {beforeAll,afterAll,it,expect,vi} from 'vitest';
import pg from 'pg';import {randomUUID} from 'node:crypto';
import {env,ssl} from '../server/config.ts';import {transaction,closePool,type Principal} from '../server/db.ts';
import {voiceTurn} from '../server/voice.ts';import {deliveryTiming,researchConsent} from '../server/procurement-state.ts';
import {replaceConversation} from '../server/voice-actions.ts';
let admin:pg.Client,c:Principal;const org=randomUUID(),sites=[randomUUID(),randomUUID()];let calls:{url:string;body:any}[]=[];
// Explicit semantic boundary fixtures: supplier calls remain the only mocked HTTP.
const req=(text:string,sessionId?:string)=>voiceTurn(c,{text,sessionId,locale:'en',allSites:true},randomUUID(),'pwa',{interpreter:async()=>{
 if(text==='I need 10 bags of cement in my Kanyakumari site.'||text==='I need ten bags of cement at my Kanyakumari site tomorrow morning')return validateCanonicalPlan({primaryIntent:'procurement_request',mode:'write',entities:{material:'cement',quantity:10,unit:'bags',siteRefs:[sites[1]],deliveryDestination:'Kanyakumari',...(text.includes('morning')?{deliveryWindow:'morning'}:{})},...(text.includes('morning')?{temporal:{kind:'future',from:deliveryTiming('tomorrow morning','Asia/Kolkata').requiredDate}}:{})});
 if(text==="Tomorrow 12 o'clock in the afternoon."){const timing=deliveryTiming(text,'Asia/Kolkata');return validateCanonicalPlan({primaryIntent:'procurement_request',mode:'write',conversationRef:'continue',entities:{siteRefs:[sites[1]]},temporal:{kind:'future',from:timing.requiredDate,startsAt:timing.requiredAt}});}
 if(text==='Yes, go for it.'||text==='Yeah, search for the suppliers and let me know which suppliers have these materials.')return validateCanonicalPlan({primaryIntent:'procurement_research',mode:'write',conversationRef:'continue'});
 if(text==='Which workers are present today?')return validateCanonicalPlan({primaryIntent:'attendance_query',mode:'read',scope:'all_authorized',temporal:{kind:'today'},conversationRef:'suspend_for_read'});
 throw Error('Unexpected unregistered fixture input');
}});
const saved=(id:string)=>transaction(c,async db=>(await db.query('SELECT context FROM vb.conversation_sessions WHERE id=$1',[id])).rows[0].context);
beforeAll(async()=>{
 for(const k of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED','TELEGRAM_OUTBOUND_ENABLED','SPONSOR_LIVE_CALLS_ENABLED'])env[k]='false';env.VB_SUPPLIER_BUDGET_ID='';
 admin=new pg.Client({connectionString:env.DATABASE_URL,ssl});await admin.connect();await admin.query('INSERT INTO vb.organizations(id,name) VALUES($1,$2)',[org,'ISOLATED P0 procurement '+org]);
 const id=randomUUID(),uid='p0-procurement-'+id;await admin.query('INSERT INTO vb.users(id,firebase_uid,locale) VALUES($1,$2,$3)',[id,uid,'en']);await admin.query("INSERT INTO vb.organization_memberships(organization_id,user_id,role,status) VALUES($1,$2,'contractor','active')",[org,id]);
 for(const [i,city]of ['Chennai','Kanyakumari'].entries()){await admin.query('INSERT INTO vb.sites(id,organization_id,name,city,state,country) VALUES($1,$2,$3,$4,$5,$6)',[sites[i],org,'ISOLATED '+city+' construction',city,'Tamil Nadu','India']);await admin.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES($1,$2,$3,'contractor','active')",[org,sites[i],id]);await admin.query('INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,display_name) VALUES($1,$2,$3,$4)',[org,sites[i],id,'ISOLATED supervisor']);}
 c={id,firebaseUid:uid,organizationId:org,siteId:sites[0],facilityId:null,role:'contractor',locale:'en',authTime:Date.now()/1000,name:'ISOLATED Chennai construction',timezone:'Asia/Kolkata'};
});
afterAll(async()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();await closePool();await admin.end();});
it('C: resolves explicit noon using authoritative date/timezone; consent is never a date',()=>{
 const now=new Date('2026-12-07T08:00:00Z');for(const text of ["Tomorrow 12 o'clock in the afternoon.",'Tomorrow at 12 in the afternoon','Tomorrow at noon.'])expect(deliveryTiming(text,'Asia/Kolkata',now)).toMatchObject({requiredDate:'2026-12-08',requiredTime:'12:00',requiredAt:'2026-12-08T06:30:00.000Z'});
 expect(deliveryTiming('Yes, go for it.','Asia/Kolkata',now)).toEqual({});expect(deliveryTiming('tomorrow at noon','Asia/Kolkata',new Date('2026-12-08T20:00:00Z')).requiredDate).toBe('2026-12-10');
});
it.each(['Yes.','Go for it.','Search for suppliers.','Yes, go ahead.','Find the suppliers.','Show me where I can get it.',"Yeah, search for the suppliers and let me know which suppliers have these materials."])('D: understands read-only research consent: %s',text=>expect(researchConsent(text)).toBe(true));
it('never interprets a purchase/contact instruction or negated search as research consent',()=>{for(const t of ['Do not search for suppliers','Purchase it now','Contact the supplier'])expect(researchConsent(t)).toBe(false);});
it('A/B/D/G/H/I/J: exact operator turns preserve date/site, invoke both providers and return evidence-backed dealers without prices once',async()=>{
 const ledger=applySyntheticTestProviderEnv(vi.stubEnv);vi.stubEnv('GROQ_ASSISTANT_ENABLED','false');vi.stubEnv('GROQ_TRANSLATION_ENABLED','false');vi.stubEnv('SPONSOR_LIVE_CALLS_ENABLED','true');vi.stubEnv('SPONSOR_DIAGNOSTICS_PATH','');calls=[];
 vi.stubGlobal('fetch',async(url:any,init:any)=>{const u=String(url),body=JSON.parse(init.body);calls.push({url:u,body});if(u.includes('crustdata'))return Response.json({companies:[]});if(u.endsWith('/searches'))return Response.json({result:{links:[{url:'https://example.com/p0-cement-dealer',title:'Synthetic cement dealer',description:'Cement bags dealer serving Kanyakumari.'}]}});if(u.endsWith('/scrapes'))return Response.json({result:{markdown_content:'# Synthetic cement dealer\nWe supply cement bags.\nStore address: Kanyakumari, Tamil Nadu.\nSales office phone: +91 98765 43210',page_metadata:{url:body.url_to_scrape}}});throw Error('Unexpected network access');});
 let r=await req('I need 10 bags of cement in my Kanyakumari site.');expect(r.assignmentSiteId).toBe(sites[1]);expect(r.procurementPhase).toBe('AWAITING_CLARIFICATION');const id=r.sessionId;
 r=await req("Tomorrow 12 o'clock in the afternoon.",id);expect(r.procurementPhase).toBe('READY_TO_SEARCH');expect(r.replyText).not.toMatch(/No matching records|checklist/);let state=(await saved(id)).supplier;expect(state.requirements).toMatchObject({quantity:10,material:'cement',location:'Kanyakumari',requiredTime:'12:00'});const expected=state.requirements;
 r=await req('Yes, go for it.',id);expect(r.procurementPhase).toBe('RESULTS');expect(r.replyText).toContain('Synthetic cement dealer');expect((r.records as any).suppliers[0]).toMatchObject({publishedPrice:null,relevance:'confirmed'});expect(calls.map(c=>new URL(c.url).pathname)).toEqual(['/company/search','/v1/searches','/v1/scrapes']);
 r=await req('Yeah, search for the suppliers and let me know which suppliers have these materials.',id);expect(r.procurementPhase).toBe('RESULTS');expect(calls).toHaveLength(3);expect((await saved(id)).supplier.requirements).toEqual(expected);
 r=await req('Which workers are present today?',id);expect(r.replyText).toMatch(/attendance/);expect((await saved(id)).operationContexts.procurement.supplier.requirements).toEqual(expected);
 const reset=await replaceConversation(c,id,'preserve');expect((await saved(reset.sessionId)).supplier).toBeUndefined();ledger.cleanup();
},90000);
it('K: a blocked provider produces FAILED with retained requirements, and repeated yes does not run another operation',async()=>{
 vi.unstubAllGlobals();env.SPONSOR_LIVE_CALLS_ENABLED='false';let r=await req('I need ten bags of cement at my Kanyakumari site tomorrow morning');r=await req('yes',r.sessionId);expect(r.procurementPhase).toBe('FAILED');expect(r.replyText).toContain('research is paused');const before=await saved(r.sessionId);const again=await req('yes',r.sessionId);expect(again.procurementPhase).toBe('FAILED');expect((await saved(r.sessionId)).supplier.operationKey).toBe(before.supplier.operationKey);expect(again.records).toEqual(r.records);
},45000);
