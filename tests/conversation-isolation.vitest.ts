import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import {deliveryTiming} from '../server/procurement-state.ts';
import {procurementDateAnswer,supplierTurn} from '../server/procurement-voice.ts';
import '../scripts/audit/no-paid-providers.ts';
import {beforeAll,afterAll,it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {env,ssl} from '../server/config.ts';
import {transaction,closePool,type Principal} from '../server/db.ts';
import {authorizedSites,matchSites,resolveSiteReference,inferSiteReference} from '../server/sites.ts';
import {voiceTurn} from '../server/voice.ts';
import {startConversation,replaceConversation,bindDraft,confirmSpoken,recoverConversation,recoverableConversations} from '../server/voice-actions.ts';
import {draftAction,confirmAction} from '../server/domain.ts';
import {latestTurn,enterOperation} from '../server/conversation-context.ts';
import {CrustdataAdapter,OlostepAdapter,websiteEvidence,type Requirements} from '../server/sponsors/providers.ts';
import {classifySupplier} from '../server/sponsors/relevance.ts';
import {researchSuppliers} from '../server/procurement.ts';
import {SponsorTransport} from '../server/sponsors/transport.ts';
import fs from 'node:fs';
const org=randomUUID(),ids=[randomUUID(),randomUUID(),randomUUID()];let admin:pg.Client,c:Principal,w:Principal;
const timings:Record<string,number>={};
async function person(role:'contractor'|'worker',locale:Principal['locale']='en'){
 const id=randomUUID(),uid='conversation-isolation-'+id;
 await admin.query('INSERT INTO vb.users(id,firebase_uid,locale) VALUES($1,$2,$3)',[id,uid,locale]);
 await admin.query("INSERT INTO vb.organization_memberships(organization_id,user_id,role,status) VALUES($1,$2,$3,'active')",[org,id,role]);
 for(const site of ids){await admin.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES($1,$2,$3,$4,'active')",[org,site,id,role]);if(role==='contractor')await admin.query('INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,display_name) VALUES($1,$2,$3,$4)',[org,site,id,'ISOLATED supervisor']);else await admin.query('INSERT INTO vb.worker_profiles(organization_id,site_id,user_id,worker_code,display_name,trade,locale) VALUES($1,$2,$3,$4,$5,$6,$7)',[org,site,id,id.slice(0,8)+site.slice(0,4),'ISOLATED present worker','Mason',locale]);}
 return {id,firebaseUid:uid,organizationId:org,siteId:ids[0],facilityId:null,role,locale,authTime:Date.now()/1000,displayName:'ISOLATED actor',name:'Isolation Courtyard',timezone:'Asia/Kolkata'} satisfies Principal;
}
// State-machine checks inject explicit typed plans; they do not test language inference.
const requestTexts=['I need ten bags of cement at my Kanyakumari site tomorrow morning','मुझे Kanyakumari साइट पर दस बैग सीमेंट कल सुबह चाहिए','আমার Kanyakumari সাইটে দশ ব্যাগ সিমেন্ট আগামীকাল সকাল চাই','எனக்கு Kanyakumari தளத்தில் பத்து மூட்டை சிமெண்ட் நாளை காலை வேண்டும்'];
const presenceTexts=['Which workers are present today?','आज कौन से कर्मचारी उपस्थित हैं?','আজ কোন কর্মীরা উপস্থিত আছে?','இன்று எந்த தொழிலாளர்கள் வந்திருக்கிறார்கள்?'];
const wageTexts=['What are the wages today?','आज का वेतन कितना है?','আজকের মজুরি কত?','இன்றைய ஊதியம் எவ்வளவு?'];
const turn=(text:string,sessionId?:string,p=c)=>voiceTurn(p,{text,locale:p.locale,sessionId,allSites:true},randomUUID(),'pwa',{interpreter:async()=>{
 if(requestTexts.includes(text))return validateCanonicalPlan({primaryIntent:'procurement_request',mode:'write',entities:{material:'cement',quantity:10,unit:'bags',siteRefs:[ids[2]],deliveryDestination:'Kanyakumari',deliveryWindow:'morning'},temporal:{kind:'future',from:deliveryTiming('tomorrow morning','Asia/Kolkata').requiredDate}});
 if(presenceTexts.includes(text))return validateCanonicalPlan({primaryIntent:'attendance_query',mode:'read',scope:'all_authorized',temporal:{kind:'today'},entities:{thirdPartyScope:'all_authorized'},conversationRef:'suspend_for_read'});
 if(wageTexts.includes(text))return validateCanonicalPlan({primaryIntent:'financial_query',mode:'read',scope:'all_authorized',facets:['earned','rates'],temporal:{kind:'today'},entities:{thirdPartyScope:'all_authorized'},conversationRef:'suspend_for_read'});
 if(text==='I need ten bags of cement at Isolation Green Villas in Chennai tomorrow')return validateCanonicalPlan({primaryIntent:'clarify',mode:'clarify',clarificationQuestion:'The site name and city are conflicting. Which delivery destination should I use?'});
 throw Error('Unexpected unregistered fixture input');
}});
const context=(id:string,actor=c)=>transaction(actor,async db=>(await db.query('SELECT context,expires_at FROM vb.conversation_sessions WHERE id=$1',[id])).rows[0]);
beforeAll(async()=>{
 for(const key of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','GROQ_TRANSCRIPTION_ENABLED','SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED','BAZAARLINK_FALLBACK_ENABLED','TELEGRAM_OUTBOUND_ENABLED','SPONSOR_LIVE_CALLS_ENABLED'])env[key]='false';
 admin=new pg.Client({connectionString:env.DATABASE_URL,ssl});await admin.connect();await admin.query('INSERT INTO vb.organizations(id,name) VALUES($1,$2)',[org,'ISOLATED conversation acceptance '+org]);
 for(const [i,name,city]of [[0,'Isolation Courtyard','Chennai'],[1,'Isolation Business Park','Madurai'],[2,'Isolation Green Villas','Kanyakumari']] as const)await admin.query('INSERT INTO vb.sites(id,organization_id,name,city,state,country) VALUES($1,$2,$3,$4,$5,$6)',[ids[i],org,name,city,'Tamil Nadu','India']);
 c=await person('contractor');w=await person('worker');
});
afterAll(async()=>{fs.mkdirSync('artifacts/conversation-isolation',{recursive:true});fs.writeFileSync('artifacts/conversation-isolation/'+(Object.keys(timings).length?'database-acceptance.json':'database-focused-acceptance.json'),JSON.stringify({organizationId:org,provenance:'Isolated runtime principals and DB records; providers disabled; server timestamps for attendance',timings},null,2));await closePool();await admin?.end();});
it('A/B: resolves city and partial aliases from authorized DB metadata; distinguishes conflicts and alternatives',async()=>{
 const sites=await authorizedSites(c);expect(sites).toHaveLength(3);
 expect(matchSites('I need ten bags of cement at my Kanyakumari site',sites).map(s=>s.id)).toEqual([ids[2]]);
 expect(resolveSiteReference('at my Business Park site',sites).matches.map(s=>s.id)).toEqual([ids[1]]);
 expect(resolveSiteReference('Isolation Green Villas in Chennai',sites).conflict).toBe(true);
 const alternate=resolveSiteReference('Isolation Green Villas, deliver to Chennai tomorrow',sites);expect(alternate.matches.map(s=>s.id)).toEqual([ids[2]]);expect(alternate.alternativeDestination).toBe('Chennai');
 const shared=[...sites,{...sites[2],id:randomUUID(),name:'Isolation Seaside'}];expect(resolveSiteReference('at my Kanyakumari site',shared).matches).toHaveLength(2);expect(resolveSiteReference('Isolation Green Villas Kanyakumari',shared).matches).toHaveLength(1);
});
it('A/C: real voice request stores sole Kanyakumari site, canonical material/location and no unnecessary site question',async()=>{
 const result=await turn('I need ten bags of cement at my Kanyakumari site tomorrow morning');
 expect(result.assignmentSiteId).toBe(ids[2]);expect(result.replyText).toContain('Kanyakumari');expect(result.replyText).not.toContain('Which construction site');
 const saved=(await context(result.sessionId)).context;expect(saved.supplier.requirements).toMatchObject({material:'cement',quantity:10,unit:'bags',location:'Kanyakumari'});
 const conflict=await turn('I need ten bags of cement at Isolation Green Villas in Chennai tomorrow');expect(conflict.replyText).toContain('conflicting');expect(conflict.pendingAction).toBeNull();
});
it('D: disabled supplier research is reported honestly rather than claiming a completed empty search',async()=>{
 const request=await turn('I need ten bags of cement at my Kanyakumari site tomorrow morning');
 const result=await turn('yes',request.sessionId);
 expect(result.replyText).toContain('research is paused');expect(result.replyText).not.toContain('No suppliers were found');expect(result.records).toMatchObject({requirements:{material:'cement',location:'Kanyakumari'},providerErrors:[{provider:'crustdata',code:'SPONSOR_LIVE_DISABLED'},{provider:'olostep',code:'SPONSOR_LIVE_DISABLED'}]});expect(result.pendingAction).toBeNull();
},45000);
it('G/H/I/K: procurement → actual attendance → wages suspends draft, isolates dates/entities and rejects old yes',async()=>{
 const d=await draftAction(w,'clock_in_attendance',{},randomUUID());await confirmAction(w,d.id,d.version,d.payload_hash,randomUUID(),randomUUID());
 let result=await turn('I need ten bags of cement at my Kanyakumari site tomorrow morning');const before=(await context(result.sessionId)).context.supplier;
 const started=performance.now();result=await turn('Which workers are present today?',result.sessionId);timings.attendanceResponseMs=Math.round(performance.now()-started);
 expect(JSON.stringify(result.records)).toContain(w.id);expect(result.replyText).toMatch(/present|attendance|working/i);expect(result.replyText).not.toContain('cement');
 let saved=(await context(result.sessionId)).context;expect(saved.supplier).toBeUndefined();expect(saved.operationContexts.procurement.supplier).toEqual(before);expect(saved.pendingBinding).toBeUndefined();
 result=await turn('What are the wages today?',result.sessionId);expect(result.replyText).toMatch(/wage|verified|rate/i);saved=(await context(result.sessionId)).context;expect(saved.focus?.taskId).toBeUndefined();expect(saved.operationContexts.procurement.supplier).toEqual(before);
 await expect(turn('yes',result.sessionId)).rejects.toMatchObject({code:'NO_SPOKEN_PREVIEW'});
 const choices=await recoverableConversations(c);expect(choices.some(d=>d.id===result.sessionId&&d.operation==='procurement')).toBe(true);
 const recovered=await recoverConversation(c,result.sessionId,'procurement');expect((await context(recovered.sessionId)).context.supplier).toEqual(before);expect(recovered.pendingAction).toBeNull();
},90000);
it('E/F/J/K: reset preserves history/draft, creates a clean ID, expires old session and invalidates old binding',async()=>{
 const session=await startConversation(c,true),draft=await draftAction(c,'create_material',{item:'ISOLATED cement',unit:'bags',quantityMilli:1000,reorderPointMilli:0,reason:'Isolation confirmation fixture'},randomUUID());await bindDraft(c,session.sessionId,draft.id);const old=(await context(session.sessionId)).context;
 await expect(replaceConversation(c,session.sessionId)).rejects.toMatchObject({code:'RESET_DISPOSITION_REQUIRED'});
 const started=performance.now(),fresh=await replaceConversation(c,session.sessionId,'preserve');timings.resetDatabaseMs=Math.round(performance.now()-started);
 expect(fresh.sessionId).not.toBe(session.sessionId);const next=(await context(fresh.sessionId)).context;expect(next.supplier).toBeUndefined();expect(next.pendingBinding).toBeUndefined();expect(next.focus).toBeUndefined();
 expect((await context(session.sessionId)).context.archivedAt).toBeTruthy();await expect(confirmSpoken(c,session.sessionId,old,randomUUID())).rejects.toMatchObject({code:'PREVIEW_CHANGED'});await expect(turn('yes',session.sessionId)).rejects.toMatchObject({code:'SESSION_NOT_FOUND'});
 const recovered=await recoverConversation(c,session.sessionId);expect(recovered.pendingAction.id).toBe(draft.id);await expect(turn('yes',recovered.sessionId)).rejects.toMatchObject({code:'NO_SPOKEN_PREVIEW'});await bindDraft(c,recovered.sessionId,draft.id);
 await replaceConversation(c,recovered.sessionId,'discard');expect((await transaction(c,async db=>(await db.query('SELECT cancelled_at FROM vb.pending_actions WHERE id=$1',[draft.id])).rows[0])).cancelled_at).toBeTruthy();
},60000);
it('L: latest intent wins in four languages; operation fields and binding never bleed into independent reads',()=>{
 for(const [procurement,attendance,wages] of [
  ['I need ten bags of cement','Which workers are present today?','What are the wages today?'],
  ['मुझे दस बैग सीमेंट चाहिए','आज कौन से कर्मचारी उपस्थित हैं?','आज का वेतन कितना है?'],
  ['আমার দশ ব্যাগ সিমেন্ট চাই','আজ কোন কর্মীরা উপস্থিত আছে?','আজকের মজুরি কত?'],
  ['எனக்கு பத்து மூட்டை சிமெண்ட் வேண்டும்','இன்று எந்த தொழிலாளர்கள் வந்திருக்கிறார்கள்?','இன்றைய ஊதியம் எவ்வளவு?']]){
  const memory:any={messages:[],supplier:{requirements:{material:'cement',requiredDate:'2099-01-01'}},focus:{taskId:randomUUID()},resolvedWorkerId:randomUUID(),pendingBinding:{id:randomUUID()}};
  memory.activeOperation=latestTurn(procurement).operation;const read=latestTurn(attendance);expect(read.mode).toBe('read');enterOperation(memory,read);expect(memory.supplier).toBeUndefined();expect(memory.focus).toBeUndefined();expect(memory.pendingBinding).toBeUndefined();expect(memory.operationContexts.procurement.supplier.requirements.requiredDate).toBe('2099-01-01');expect(latestTurn(wages)).toMatchObject({operation:'wages',mode:'read'});
 }
});
it('an unrelated complete request containing today cannot become a supplier date or site answer',()=>{
 const memory={requirements:{material:'cement' as const,quantity:10},awaitingSite:true};
 expect(procurementDateAnswer('tomorrow evening')).toBe(true);expect(procurementDateAnswer('Please record my hours today')).toBe(false);expect(supplierTurn('Please buy some scaffolding tomorrow',memory)).toBe(false);expect(supplierTurn('Record my hours today',memory)).toBe(false);
});
it('semantic site aliases remain constrained to authorized database IDs',async()=>{
 const sites=await authorizedSites(c),infer=vi.fn(async()=>[ids[2]]);expect((await inferSiteReference('கன்னியாகுமரி தளத்திற்கு சிமெண்ட் வேண்டும்',sites,infer)).matches[0].id).toBe(ids[2]);expect(infer).toHaveBeenCalledOnce();
 await expect(inferSiteReference('my unrecognized site',sites,async()=>[randomUUID()])).rejects.toMatchObject({code:'INVALID_SITE_PROPOSAL'});
});
it('C/D: exact normalized adapter payloads and evidence gates; transport keys differ by city',async()=>{
 const requests:any[]=[];const request=vi.fn(async(provider:string,endpoint:string,body:any)=>{requests.push({provider,endpoint,body});return {data:provider==='crustdata'?{companies:[]}:{result:{links:[]}},retrievedAt:new Date().toISOString(),cached:false};});
 const r:Requirements={material:'cement',location:'Kanyakumari',country:'India',quantity:10,unit:'bags'};
 const crust=new CrustdataAdapter({request} as any),olo=new OlostepAdapter({request} as any);await crust.discover(r);await olo.search(r.material+' dealers in '+r.location);
 expect(requests[0].body.filters.conditions).toContainEqual({field:'locations.city',type:'=',value:'Kanyakumari'});expect(requests[0].body.search.query).toContain('dealers');expect(requests[1].body.query).not.toContain('my ');
 const supplier:any={id:'fixture',name:'Synthetic dealer',website:'https://example.com',location:'Kanyakumari',material:'cement',productInformation:null,contact:null,publishedPrice:null,description:null,warnings:[],evidence:[],locationMatch:false,cached:false,completeness:'discovery_only'};
 const page={markdown:'We supply cement bags. Dealer store address: Kanyakumari. Sales office phone: +91 98765 43210',url:'https://example.com',retrievedAt:new Date().toISOString(),cached:false};
 expect(classifySupplier(websiteEvidence(supplier,page,r),r).relevance).toBe('confirmed');expect(classifySupplier(websiteEvidence(supplier,{...page,markdown:'Cement tiles contracting services in Chennai'},r),r).relevance).not.toBe('confirmed');
 const keys:string[]=[];const store:any={reserve:async(_p:string,_e:string,key:string)=>{keys.push(key);return {cached:{data:{},cached:true}};},finish:vi.fn()};const previous=env.SPONSOR_LIVE_CALLS_ENABLED;env.SPONSOR_LIVE_CALLS_ENABLED='true';try{const transport=new SponsorTransport(store,vi.fn() as any,{crustdata:'synthetic',olostep:'synthetic'});await transport.request('crustdata','/company/search',{city:'Chennai'});await transport.request('crustdata','/company/search',{city:'Kanyakumari'});expect(keys[0]).not.toBe(keys[1]);}finally{env.SPONSOR_LIVE_CALLS_ENABLED=previous;}
});
it('D: three weak index results do not suppress web discovery or crowd out relevant dealer evidence',async()=>{
 const base:any={website:null,location:'Kanyakumari',material:'cement',description:'Unrelated construction services',productInformation:null,publishedPrice:null,contact:null,evidence:[],warnings:[],completeness:'discovery_only',locationMatch:true,cached:false};
 const search=vi.fn(async()=>({links:[{url:'https://example.com/cement',title:'Synthetic cement dealer',description:'Cement bags retailer in Kanyakumari'}],retrievedAt:new Date().toISOString(),cached:false}));
 const scrape=vi.fn(async(url:string)=>({url,markdown:'We supply cement bags. Dealer store address: Kanyakumari.',retrievedAt:new Date().toISOString(),cached:false}));
 const result=await researchSuppliers({...c,siteId:ids[2]},{material:'cement',quantity:10,unit:'bags',location:'Kanyakumari'},randomUUID(),{crust:{discover:async()=>[1,2,3].map(i=>({...base,id:'synthetic-'+i,name:'Unrelated index '+i}))},olo:{search,scrape}} as any);
 expect(search).toHaveBeenCalledOnce();expect(scrape).toHaveBeenCalledWith('https://example.com/cement');expect(result.suppliers[0].relevance).toBe('confirmed');expect(result.suppliers[0].name).toBe('Synthetic cement dealer');
});
it('M: an authorized reviewer pins the effective basis of a pending manual claim before creating wages',async()=>{
 const manualWorker=await person('worker');const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const rate=await draftAction(c,'set_worker_wage_agreement',{workerUserId:manualWorker.id,expectedVersion:0,basis:'hourly',ratePaise:10000,standardDayMinutes:480,overtimeMultiplierBps:15000,paidBreaks:false,effectiveDate:day,originalText:'ISOLATED manual claim agreement: INR 100/hour.'},randomUUID());await confirmAction(c,rate.id,rate.version,rate.payload_hash,randomUUID(),randomUUID());
 const claim=await draftAction(manualWorker,'report_attendance',{workDate:day,status:'present',reportedMinutes:60,isManualClaim:true,reason:'ISOLATED manual attendance fixture'},randomUUID());const attendance=(await confirmAction(manualWorker,claim.id,claim.version,claim.payload_hash,randomUUID(),randomUUID())).body.record;
 const review=await draftAction(c,'verify_attendance',{attendanceId:attendance.id,expectedVersion:attendance.version,decision:'approve'},randomUUID());const approved=(await confirmAction(c,review.id,review.version,review.payload_hash,randomUUID(),randomUUID())).body.record;
 expect(approved.agreement_snapshot.rate_paise).toBe(10000);expect(approved.verification).toBe('supervisor_verified');expect(approved.clock_in_at).toBeNull();
 const wages=await transaction(c,async db=>(await db.query('SELECT rate_paise,regular_minutes FROM vb.wages WHERE attendance_id=$1',[attendance.id])).rows);expect(wages).toEqual([{rate_paise:10000,regular_minutes:60}]);
},60000);

it('L/runtime: Hindi, Bengali and Tamil procurement → attendance → wages use scoped records and preserve their own draft',async()=>{
 for(const [locale,procurement,attendance,wages] of [
  ['hi','मुझे Kanyakumari साइट पर दस बैग सीमेंट कल सुबह चाहिए','आज कौन से कर्मचारी उपस्थित हैं?','आज का वेतन कितना है?'],
  ['bn','আমার Kanyakumari সাইটে দশ ব্যাগ সিমেন্ট আগামীকাল সকাল চাই','আজ কোন কর্মীরা উপস্থিত আছে?','আজকের মজুরি কত?'],
  ['ta','எனக்கு Kanyakumari தளத்தில் பத்து மூட்டை சிமெண்ட் நாளை காலை வேண்டும்','இன்று எந்த தொழிலாளர்கள் வந்திருக்கிறார்கள்?','இன்றைய ஊதியம் எவ்வளவு?']
 ] as const){
  const actor=await person('contractor',locale);let result=await turn(procurement,undefined,actor);
  expect(result.assignmentSiteId).toBe(ids[2]);const before=(await context(result.sessionId,actor)).context.supplier;expect(before.requirements).toMatchObject({material:'cement',quantity:10,location:'Kanyakumari'});
  result=await turn(attendance,result.sessionId,actor);expect(Array.isArray(result.records)).toBe(true);expect(JSON.stringify(result.records)).not.toContain('cement');
  result=await turn(wages,result.sessionId,actor);expect(result.pendingAction).toBeNull();const saved=(await context(result.sessionId,actor)).context;expect(saved.supplier).toBeUndefined();expect(saved.operationContexts.procurement.supplier).toEqual(before);expect(saved.pendingBinding).toBeUndefined();
 }
},150000);
