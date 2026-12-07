import fs from 'node:fs';
import {env} from '../../server/config.ts';
import {SponsorTransport,type ProviderResult} from '../../server/sponsors/transport.ts';
import {CrustdataAdapter,OlostepAdapter,websiteEvidence,type Requirements,type Supplier} from '../../server/sponsors/providers.ts';
import {classifySupplier} from '../../server/sponsors/relevance.ts';
import {discoveryScore} from '../../server/procurement.ts';
if(!env.VB_SUPPLIER_BUDGET_ID||env.SPONSOR_LIVE_CALLS_ENABLED!=='true')throw Error('A separately authorized live supplier budget is required.');
fs.mkdirSync('artifacts/procurement-p0',{recursive:true});env.SPONSOR_DIAGNOSTICS_PATH='artifacts/procurement-p0/independent-provider-requests.jsonl';
const store={reserve:async()=>({id:crypto.randomUUID()}),finish:async()=>{}};
const transport=new SponsorTransport(store),crust=new CrustdataAdapter(transport),olo=new OlostepAdapter(transport);
const requirements:Requirements={material:'cement',quantity:10,unit:'bags',location:'Kanyakumari',region:'Tamil Nadu',country:'India'};
const report:any={createdAt:new Date().toISOString(),requirements,providers:{},suppliers:[],limitations:'Published supply evidence is separate from live stock and delivery commitment. No order or contact.'};
let candidates:Supplier[]=[];
for(const provider of ['crustdata','olostep']){const started=performance.now();try{
 if(provider==='crustdata'){const found=await crust.discover(requirements,3);candidates.push(...found);report.providers.crustdata={schemaValidated:true,candidates:found.length,latencyMs:Math.round(performance.now()-started),error:null};}
 else{const found=await olo.search('Cement dealers and distributors in Kanyakumari Tamil Nadu public business phone website',5);candidates.push(...found.links.map((l,i)=>({id:'live-web-'+i,name:l.title,website:l.url,location:null,material:'cement',description:l.description,productInformation:null,publishedPrice:null,contact:null,evidence:[{sourceUrl:l.url,retrievedAt:found.retrievedAt,provider:'olostep' as const,kind:'index_claim' as const,excerpt:l.description||l.title}],warnings:[],completeness:'discovery_only' as const,locationMatch:false,cached:found.cached})));report.providers.olostep={schemaValidated:true,candidates:found.links.length,latencyMs:Math.round(performance.now()-started),error:null};}
 }catch(e:any){report.providers[provider]={schemaValidated:false,candidates:0,latencyMs:Math.round(performance.now()-started),error:e.code||'PROVIDER_FAILED'};}}
candidates.sort((a,b)=>discoveryScore(b,requirements)-discoveryScore(a,requirements));
for(const candidate of candidates.filter(s=>s.website).slice(0,2)){try{const evidence=websiteEvidence(candidate,await olo.scrape(candidate.website!),requirements);report.suppliers.push(classifySupplier(evidence,requirements));}catch(e:any){report.suppliers.push({...candidate,relevance:'insufficient',error:e.code||'SCRAPE_FAILED'});}}
report.relevantCandidates=report.suppliers.filter((s:Supplier)=>s.relevance==='confirmed').length;
report.providers.crustdata.relevantCandidates=report.suppliers.filter((s:Supplier)=>s.relevance==='confirmed'&&s.id.startsWith('crust:')).length;
report.providers.olostep.relevantCandidates=report.suppliers.filter((s:Supplier)=>s.relevance==='confirmed'&&s.id.startsWith('live-web-')).length;
fs.writeFileSync('artifacts/procurement-p0/independent-live-verification.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
