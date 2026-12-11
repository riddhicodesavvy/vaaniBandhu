import type {Principal} from './db.ts';
import {authorizedSites} from './sites.ts';
export function distinctScopedRows<T extends {id?:string;user_id?:string;site_id?:string;kind?:string}>(rows:T[]){
 const keyed=new Map<string|symbol,T>();
 for(const row of rows){const key=row.id?'record:'+row.id:row.user_id?'user:'+row.user_id+':site:'+row.site_id+':'+(row.kind||''):Symbol();keyed.set(key,row);}
 return [...keyed.values()];
}
export async function scopedRows<T extends {id?:string;user_id?:string;site_id?:string;kind?:string}>(p:Principal,allSites:boolean,read:(p:Principal)=>Promise<T[]>){
 if(!allSites||p.role==='hospital')return read(p);
 const rows=await Promise.all((await authorizedSites(p)).map(async site=>(await read({...p,siteId:site.id,name:site.name,timezone:site.timezone})).map(row=>({...row,site_id:row.site_id||site.id,site_name:site.name}))));
 return distinctScopedRows(rows.flat());
}
export async function scopedData<T extends object>(p:Principal,allSites:boolean,read:(p:Principal)=>Promise<T>):Promise<T>{
 if(!allSites||p.role==='hospital')return read(p);
 const data=await Promise.all((await authorizedSites(p)).map(async site=>({site,value:await read({...p,siteId:site.id,name:site.name,timezone:site.timezone})})));
 const result:Record<string,any>={};
 for(const {site,value} of data)for(const [key,rows] of Object.entries(value)){
  if(Array.isArray(rows))result[key]=distinctScopedRows([...(result[key]||[]),...rows.map(row=>({...row,site_id:row.site_id||site.id,site_name:site.name}))]);
  else if(typeof rows==='boolean')result[key]=Boolean(result[key]||rows);
 }
 return result as T;
}
