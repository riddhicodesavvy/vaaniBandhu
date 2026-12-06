import type {Principal} from './db.ts';
import {authorizedSites} from './sites.ts';
export async function scopedRows<T extends {id:string}>(p:Principal,allSites:boolean,read:(p:Principal)=>Promise<T[]>){
 if(!allSites||p.role==='hospital')return read(p);
 const rows=await Promise.all((await authorizedSites(p)).map(async site=>(await read({...p,siteId:site.id,name:site.name,timezone:site.timezone})).map(row=>({...row,site_name:site.name}))));
 return [...new Map(rows.flat().map(row=>[row.id,row])).values()];
}
export async function scopedData<T extends object>(p:Principal,allSites:boolean,read:(p:Principal)=>Promise<T>):Promise<T>{
 if(!allSites||p.role==='hospital')return read(p);
 const data=await Promise.all((await authorizedSites(p)).map(async site=>({site,value:await read({...p,siteId:site.id,name:site.name,timezone:site.timezone})})));
 const result:Record<string,any>={};
 for(const {site,value} of data)for(const [key,rows] of Object.entries(value)){
  if(Array.isArray(rows))result[key]=[...new Map([...(result[key]||[]),...rows.map(row=>({...row,site_name:site.name}))].map(row=>[row.id,row])).values()];
  else if(typeof rows==='boolean')result[key]=Boolean(result[key]||rows);
 }
 return result as T;
}
