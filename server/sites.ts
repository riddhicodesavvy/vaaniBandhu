import {transaction,type Principal,type Db} from './db.ts';
import {requireCondition} from './errors.ts';
import {turnCatalog} from './turn-catalog.ts';
export type Site={id:string;name:string;timezone:string;city?:string|null;state?:string|null;country?:string|null;address?:string|null};
export async function authorizedSites(p:Principal,connection?:Db):Promise<Site[]>{const read=async(db:Db)=>(await db.query('SELECT * FROM vb.authorized_site_locations($1) ORDER BY name,id',[p.role])).rows;if(connection)return read(connection);const key=JSON.stringify(['sites',p.id,p.firebaseUid,p.organizationId,p.siteId,p.facilityId,p.role,p.authTime]);return (await turnCatalog<Site[]>(key,()=>transaction(p,read))).map(site=>({...site}));}
export async function principalAtSite(p:Principal,siteId:string,connection?:Db):Promise<Principal>{
 if(p.siteId===siteId)return p;
 const site=(await authorizedSites(p,connection)).find(s=>s.id===siteId);requireCondition(site,403,'SCOPE_FORBIDDEN','That site is not available in your authorized workspace.');return {...p,siteId:site.id,facilityId:null,name:site.name,timezone:site.timezone};
}
const words=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(w=>!['project','residential','commercial','construction','the','at','site'].includes(w));
export function matchSites(query:string,sites:Site[]){
 const exact=sites.filter(s=>s.id===query||s.name.toLowerCase()===query.trim().toLowerCase());if(exact.length)return exact;
 const queryWords=words(query),heard=new Set(queryWords);
 const shared=sites.length>1?words(sites[0].name).filter(w=>sites.every(s=>words(s.name).includes(w))):[];
 return sites.filter(s=>{const tokens=words(s.name),core=tokens.filter(w=>!shared.includes(w)),city=words(s.city||'');return queryWords.length>0&&queryWords.every(w=>tokens.includes(w))||tokens.every(w=>heard.has(w))||core.length>0&&core.every(w=>heard.has(w))||city.length>0&&city.every(w=>heard.has(w));});
}
// Explicit alternative destinations belong to delivery, not site selection.
export function resolveSiteReference(text:string,sites:Site[]){
 const alternative=/\b(?:deliver(?:y)? to|ship to|instead deliver to)\s+/iu.exec(text);
 const siteText=alternative?text.slice(0,alternative.index):text;
 const named=matchSites(siteText,sites.map(s=>({...s,city:null})));
 const heard=new Set(words(siteText)),cities=sites.filter(s=>{const city=words(s.city||'');return city.length&&city.every(w=>heard.has(w));});
 const intersection=named.filter(s=>cities.some(c=>c.id===s.id));
 const conflict=named.length>0&&cities.length>0&&!intersection.length;
 const matches=intersection.length?intersection:named.length?(conflict?[...new Map([...named,...cities].map(s=>[s.id,s])).values()]:named):cities;
 return {matches,conflict,unresolved:false,alternativeDestination:alternative?text.slice(alternative.index+alternative[0].length).replace(/\s+(?:by|before|tomorrow|today)\b.*$/iu,'').replace(/[.!।]+$/u,'').trim():undefined};
}
export async function inferSiteReference(text:string,sites:Site[],infer:(text:string,sites:Site[])=>Promise<string[]>){
 const direct=resolveSiteReference(text,sites);
 if(direct.matches.length||direct.alternativeDestination||!/site|साइट|कार्यस्थल|সাইট|কর্মস্থল|சைட்|தள|இடத்/iu.test(text))return direct;
 const ids=await infer(text,sites);
 requireCondition(ids.every(id=>sites.some(s=>s.id===id)),422,'INVALID_SITE_PROPOSAL','Choose an authorized construction site.');
 const matches=sites.filter(s=>ids.includes(s.id));return {...direct,matches,conflict:matches.length>1,unresolved:matches.length===0};
}
export async function organizationWorkers(p:Principal){requireCondition(p.role==='contractor',403,'CONTRACTOR_REQUIRED','Only a contractor can search the authorized directory.');return transaction(p,async db=>(await db.query('SELECT w.*,d.name site_name,true membership_active FROM vb.authorized_worker_directory() w JOIN vb.authorized_workspace_directory() d ON d.organization_id=w.organization_id AND d.site_id=w.site_id AND d.role=\'contractor\' ORDER BY w.display_name,w.worker_code')).rows);}
export function uniqueWorkers<T extends {user_id:string}>(workers:T[]){return [...new Map(workers.map(w=>[w.user_id,w])).values()];}
