import {transaction,type Principal,type Db} from './db.ts';
import {requireCondition} from './errors.ts';
export type Site={id:string;name:string;timezone:string};
export async function authorizedSites(p:Principal,connection?:Db):Promise<Site[]>{const read=async(db:Db)=>(await db.query('SELECT site_id id,name,timezone FROM vb.authorized_workspace_directory() WHERE organization_id=$1 AND role=$2 AND site_id IS NOT NULL ORDER BY name,site_id',[p.organizationId,p.role])).rows;return connection?read(connection):transaction(p,read);}
export async function principalAtSite(p:Principal,siteId:string,connection?:Db):Promise<Principal>{
 if(p.siteId===siteId)return p;
 const site=(await authorizedSites(p,connection)).find(s=>s.id===siteId);requireCondition(site,403,'SCOPE_FORBIDDEN','That site is not available in your authorized workspace.');return {...p,siteId:site.id,facilityId:null,name:site.name,timezone:site.timezone};
}
const words=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(w=>!['project','residential','commercial','construction','the','at','site'].includes(w));
export function matchSites(query:string,sites:Site[]){
 const exact=sites.filter(s=>s.id===query||s.name.toLowerCase()===query.trim().toLowerCase());if(exact.length)return exact;
 const queryWords=words(query),heard=new Set(queryWords);return sites.filter(s=>{const tokens=words(s.name);return queryWords.length>0&&queryWords.every(w=>tokens.includes(w))||tokens.every(w=>heard.has(w));});
}
export async function organizationWorkers(p:Principal){requireCondition(p.role==='contractor',403,'CONTRACTOR_REQUIRED','Only a contractor can search the authorized directory.');return transaction(p,async db=>(await db.query('SELECT w.*,d.name site_name,true membership_active FROM vb.authorized_worker_directory() w JOIN vb.authorized_workspace_directory() d ON d.organization_id=w.organization_id AND d.site_id=w.site_id AND d.role=\'contractor\' ORDER BY w.display_name,w.worker_code')).rows);}
export function uniqueWorkers<T extends {user_id:string}>(workers:T[]){return [...new Map(workers.map(w=>[w.user_id,w])).values()];}
