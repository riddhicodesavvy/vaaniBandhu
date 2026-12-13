import fs from 'node:fs';
import {afterAll,expect,it} from 'vitest';
import {demoPrincipal,fixture} from './helpers/demo.ts';
import {listChecklists} from '../server/domain.ts';
import {transaction,closePool} from '../server/db.ts';
import {authenticateDemo,multi} from './helpers/multisite.ts';
import {workspaceSnapshot} from '../server/live-workspace.ts';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {env,ssl} from '../server/config.ts';
afterAll(closePool);
it('an all-sites workspace includes each authorized site checklist while a selected site stays isolated',async()=>{
 const p=(await authenticateDemo('contractor')).principal,admin=new pg.Client({connectionString:env.DATABASE_URL,ssl}),created:{id:string;siteId:string}[]=[];
 try{
  await admin.connect();
  for(const site of multi.sites){const template=randomUUID(),version=randomUUID();await admin.query('INSERT INTO vb.safety_templates(id,organization_id,site_id,name) VALUES($1,$2,$3,$4)',[template,p.organizationId,site.id,'Isolated site checklist '+site.key]);await admin.query('INSERT INTO vb.safety_checklist_versions(id,organization_id,template_id,version,approved_by,required_concepts,instructions) VALUES($1,$2,$3,1,$4,$5,$6)',[version,p.organizationId,template,p.id,JSON.stringify(['Recorded safety review']),'Isolated safety fixture; no physical authorization.']);created.push({id:version,siteId:site.id});}
  const all=(await workspaceSnapshot(p,true)).data.checklists;
  expect(new Set(all.map((r:any)=>r.id))).toEqual(new Set([...all.filter((r:any)=>!created.some(c=>c.id===r.id)).map((r:any)=>r.id),...created.map(r=>r.id)]));
  for(const expected of created)expect(all.find((r:any)=>r.id===expected.id)).toMatchObject({site_id:expected.siteId});
  const selected=(await workspaceSnapshot(p,false)).data.checklists;
  expect(selected.filter((r:any)=>created.some(c=>c.id===r.id)).map((r:any)=>r.id)).toEqual(created.filter(c=>c.siteId===p.siteId).map(c=>c.id));
 }finally{await admin.end();}
});
it('bounded checklist reads match authorized RLS results and cannot expose another tenant or site',async()=>{
 const p=(await demoPrincipal('contractor')).principal,other=(await demoPrincipal('other-contractor')).principal;
 const baseline='SELECT v.*,t.name FROM vb.safety_checklist_versions v JOIN vb.safety_templates t ON t.id=v.template_id ORDER BY t.name,v.version DESC';
 const evidence=await transaction(p,async db=>{
  const old=(await db.query(baseline)).rows;
  let sql='',values:unknown[]=[];
  const bounded=await listChecklists(p,{query:async(text:string,params:any[])=>{sql=text;values=params;return db.query(text,params);}} as any);
  expect(bounded.map(r=>r.id)).toEqual(old.map(r=>r.id));expect(bounded.some(r=>r.id===fixture.checklistVersionId)).toBe(true);
  const before=(await db.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+baseline)).rows[0]['QUERY PLAN'];
  const after=(await db.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+sql,values)).rows[0]['QUERY PLAN'];
  return {scope:'Real restricted vb_runtime with forced RLS; local synthetic fixture; old/new reads in one authorized transaction',authorizedRows:bounded.length,before,after};
 });
 expect(await listChecklists({...p,siteId:other.siteId})).toEqual([]);
 expect(await listChecklists({...p,siteId:other.siteId,organizationId:other.organizationId})).toEqual([]);
 expect((await listChecklists(other)).some(r=>r.id===fixture.checklistVersionId)).toBe(false);
 fs.mkdirSync('artifacts/release-performance',{recursive:true});fs.writeFileSync('artifacts/release-performance/checklist-plan.json',JSON.stringify(evidence,null,2));
});
