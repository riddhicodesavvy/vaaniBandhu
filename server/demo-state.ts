import fs from 'node:fs';
import type {Db,Principal} from './db.ts';
import {isLocalDemoIdentity} from './local-demo-guard.ts';
import {turnCatalog} from './turn-catalog.ts';
export const DEMO_STATE_FILE='.secrets/permanent-demo/state.json';
export function demoArchive(p:Principal):Set<string>{
 if(!isLocalDemoIdentity(p.firebaseUid))return new Set();
 try{const s=JSON.parse(fs.readFileSync(DEMO_STATE_FILE,'utf8'));return s.organizationId===p.organizationId?new Set(s.archivedIds||[]):new Set();}catch{return new Set();}
}
// Inspect only outer clauses. Child ORDER/LIMIT and quoted text belong to the
// child expression and must never receive the parent record's exclusion.
function outerListClauses(sql:string){
 let depth=0,where=false,boundary=sql.length,lineComments=false;
 for(let i=0;i<sql.length;){
  const char=sql[i];
  if(char==='\''||char==='"'){
   const quote=char;i++;let closed=false;
   while(i<sql.length){if(sql[i++]===quote){if(sql[i]===quote){i++;continue;}closed=true;break;}}
   if(!closed)throw Error('Unterminated SQL quoted text');continue;
  }
  if(sql.startsWith('--',i)){lineComments=true;const end=sql.indexOf('\n',i+2);i=end<0?sql.length:end+1;continue;}
  if(sql.startsWith('/*',i)){
   let comments=1;i+=2;while(i<sql.length&&comments){if(sql.startsWith('/*',i)){comments++;i+=2;}else if(sql.startsWith('*/',i)){comments--;i+=2;}else i++;}
   if(comments)throw Error('Unterminated SQL comment');continue;
  }
  const dollar=char==='$'?sql.slice(i).match(/^\$(?:[A-Za-z_][A-Za-z_0-9]*)?\$/)?.[0]:undefined;
  if(dollar){const end=sql.indexOf(dollar,i+dollar.length);if(end<0)throw Error('Unterminated SQL dollar text');i=end+dollar.length;continue;}
  if(char==='('){depth++;i++;continue;}if(char===')'){if(--depth<0)throw Error('Unbalanced SQL');i++;continue;}
  const word=sql.slice(i).match(/^[A-Za-z_][A-Za-z_0-9]*/)?.[0];
  if(word){
   if(depth===0){if(word.toUpperCase()==='WHERE')where=true;
    if(/^(?:LIMIT|OFFSET|FETCH)$/i.test(word)||/^ORDER$/i.test(word)&&/^\s+BY\b/i.test(sql.slice(i+word.length))){boundary=i;break;}}
   i+=word.length;continue;
  }
  if(depth===0&&char===';'){boundary=i;break;}i++;
 }
 return {where,boundary,lineComments};
}
// Only simple SELECT list queries use this helper. Exclude archived fixtures
// before ORDER/LIMIT, so repeated resets cannot crowd out the current run.
export async function demoListQuery(db:Db,p:Principal,sql:string,values:any[]=[]){
 const recorded=await turnCatalog('exclusions:'+p.organizationId,async()=>(await db.query('SELECT record_id FROM vb.operational_exclusions WHERE organization_id=$1',[p.organizationId])).rows);const archived=[...new Set([...demoArchive(p),...recorded.map(r=>r.record_id)])];if(!archived.length)return db.query(sql,values);
 const alias=sql.match(/^SELECT\s+([a-z]+)\./i)?.[1];
 const id=alias?alias+'.id':'id';
 const {where,boundary,lineComments}=outerListClauses(sql),head=sql.slice(0,boundary).trimEnd(),tail=sql.slice(boundary);
 const predicate=`${where?' AND ':' WHERE '}${id}<>ALL($${values.length+1}::uuid[])`;
 return db.query(head+(lineComments?'\n':'')+predicate+(tail?(lineComments?'\n':' ')+tail:''),[...values,archived]);
}
// Presentation scoping only. Historical records retain their original RLS,
// authorization, audit evidence and direct authenticated record access.
export function visibleDemoData<T>(p:Principal,data:T):T{
 const archived=demoArchive(p);if(!archived.size)return data;
 const visible=(v:any):any=>Array.isArray(v)?v.filter(r=>!r||typeof r!=='object'||![r.id,r.task_id,r.incident_id,r.record_ref,r.wage_id,r.material_id,r.handover_id].some(id=>archived.has(id))).map(visible):v&&typeof v==='object'&&!(v instanceof Date)&&!Buffer.isBuffer(v)?Object.fromEntries(Object.entries(v).map(([k,value])=>[k,visible(value)])):v;
 return visible(data);
}
