import fs from 'node:fs';
import type {Db,Principal} from './db.ts';
import {isLocalDemoIdentity} from './local-demo-guard.ts';
import {turnCatalog} from './turn-catalog.ts';
export const DEMO_STATE_FILE='.secrets/permanent-demo/state.json';
export function demoArchive(p:Principal):Set<string>{
 if(!isLocalDemoIdentity(p.firebaseUid))return new Set();
 try{const s=JSON.parse(fs.readFileSync(DEMO_STATE_FILE,'utf8'));return s.organizationId===p.organizationId?new Set(s.archivedIds||[]):new Set();}catch{return new Set();}
}
// Only simple SELECT list queries use this helper. Exclude archived fixtures
// before ORDER/LIMIT, so repeated resets cannot crowd out the current run.
export async function demoListQuery(db:Db,p:Principal,sql:string,values:any[]=[]){
 const recorded=await turnCatalog('exclusions:'+p.organizationId,async()=>(await db.query('SELECT record_id FROM vb.operational_exclusions WHERE organization_id=$1',[p.organizationId])).rows);const archived=[...new Set([...demoArchive(p),...recorded.map(r=>r.record_id)])];if(!archived.length)return db.query(sql,values);
 const alias=sql.match(/^SELECT\s+([a-z]+)\./i)?.[1];
 const id=alias?alias+'.id':'id';
 const boundary=sql.search(/\sORDER BY\s|\sLIMIT\s/i),head=boundary<0?sql:sql.slice(0,boundary),tail=boundary<0?'':sql.slice(boundary);
 const predicate=`${/\sWHERE\s/i.test(head)?' AND ':' WHERE '}${id}<>ALL($${values.length+1}::uuid[])`;
 return db.query(head+predicate+tail,[...values,archived]);
}
// Presentation scoping only. Historical records retain their original RLS,
// authorization, audit evidence and direct authenticated record access.
export function visibleDemoData<T>(p:Principal,data:T):T{
 const archived=demoArchive(p);if(!archived.size)return data;
 const visible=(v:any):any=>Array.isArray(v)?v.filter(r=>!r||typeof r!=='object'||![r.id,r.task_id,r.incident_id,r.record_ref,r.wage_id,r.material_id,r.handover_id].some(id=>archived.has(id))).map(visible):v&&typeof v==='object'&&!(v instanceof Date)&&!Buffer.isBuffer(v)?Object.fromEntries(Object.entries(v).map(([k,value])=>[k,visible(value)])):v;
 return visible(data);
}
