import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {afterAll,expect,it} from 'vitest';
import {demoPrincipal,fixture} from './helpers/demo.ts';
import {transaction,closePool} from '../server/db.ts';
import {env,ssl} from '../server/config.ts';
afterAll(closePool);
it('prepared restricted reads recheck scope, actor and committed revocation on every statement',async()=>{
 const owner=(await demoPrincipal('contractor')).principal,worker=(await demoPrincipal('bijoy')).principal,outsider=(await demoPrincipal('other-contractor')).principal;
 const target=new URL(env.DATABASE_URL||'invalid:');
 if(env.NODE_ENV!=='test'||env.VB_AUDIT_ISOLATED!=='true'||target.hostname!=='127.0.0.1'||target.pathname!=='/vb_release_20261213'||!/^vb-demo-[a-f0-9]{16}/.test(owner.firebaseUid))throw Error('Owned isolated synthetic identities required');
 const admin=new pg.Client({connectionString:target.href,ssl});await admin.connect();const site=randomUUID(),profile=randomUUID();
 const original=(await admin.query("SELECT u.status,o.status organization_status FROM vb.users u JOIN vb.organization_memberships o ON o.user_id=u.id AND o.organization_id=$2 AND o.role='contractor' WHERE u.id=$1",[owner.id,owner.organizationId])).rows[0];
 let created=false;
 try{
  await admin.query('BEGIN');
  try{
   await admin.query("INSERT INTO vb.sites(id,organization_id,name) VALUES($1,$2,'Synthetic policy scope site')",[site,owner.organizationId]);
   for(const [id,role]of [[owner.id,'contractor'],[worker.id,'worker']])await admin.query('INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role) VALUES($1,$2,$3,$4)',[owner.organizationId,site,id,role]);
   await admin.query("INSERT INTO vb.worker_profiles(id,organization_id,site_id,user_id,worker_code,display_name,trade,locale) SELECT $1,organization_id,$2,user_id,'POLICY-'||worker_code,display_name,trade,locale FROM vb.worker_profiles WHERE organization_id=$3 AND site_id=$4 AND user_id=$5",[profile,site,owner.organizationId,owner.siteId,worker.id]);
   await admin.query('COMMIT');created=true;
  }catch(error){await admin.query('ROLLBACK');throw error;}
  const expectedMemberships=(await admin.query('SELECT site_id FROM vb.site_memberships WHERE user_id=$1 ORDER BY site_id',[owner.id])).rows.map(row=>row.site_id);
  const text='SELECT id,site_id,user_id FROM vb.worker_profiles WHERE organization_id=$1 AND site_id=ANY($2::uuid[]) ORDER BY id';
  const evidence=await transaction(owner,async db=>{
   const pid=(await db.query('SELECT pg_backend_pid() pid,current_user role')).rows[0];expect(pid.role).toBe('vb_runtime');
   const read=(org=owner.organizationId,sites=[owner.siteId!,site])=>db.query({name:'worker-policy-scope-check',text,values:[org,sites]}).then(result=>result.rows);
   const scope=async(actor:any,org:string,selected:string)=>db.query("SELECT set_config('app.actor_id',$1,true),set_config('app.firebase_uid',$2,true),set_config('app.organization_id',$3,true),set_config('app.site_id',$4,true)",[actor?.id||'',actor?.firebaseUid||'',org,selected]);
   const initial=await read();expect(initial.length).toBeGreaterThan(0);expect(initial.every(row=>row.site_id===owner.siteId)).toBe(true);
   await scope(owner,owner.organizationId,site);expect((await read()).map(row=>row.id)).toEqual([profile]);
   await admin.query("UPDATE vb.site_memberships SET status='revoked' WHERE organization_id=$1 AND site_id=$2 AND user_id=$3 AND role='contractor'",[owner.organizationId,site,owner.id]);expect(await read()).toEqual([]);
   await admin.query("UPDATE vb.site_memberships SET status='active' WHERE organization_id=$1 AND site_id=$2 AND user_id=$3 AND role='contractor'",[owner.organizationId,site,owner.id]);expect((await read()).map(row=>row.id)).toEqual([profile]);
   await scope(owner,fixture.otherOrganizationId,fixture.otherSiteId);const narrower=await read(fixture.otherOrganizationId,[fixture.otherSiteId]);expect(narrower.length).toBe(1);expect(narrower[0].user_id).toBe(owner.id);expect(await read()).toEqual([]);
   const ownMemberships=(await db.query('SELECT site_id FROM vb.site_memberships WHERE user_id=$1 ORDER BY site_id',[owner.id])).rows.map(row=>row.site_id);expect(ownMemberships).toEqual(expectedMemberships);
   await scope(worker,owner.organizationId,site);expect((await read()).map(row=>row.id)).toEqual([profile]);
   await scope(outsider,owner.organizationId,site);expect(await read()).toEqual([]);await scope(null,owner.organizationId,site);expect(await read()).toEqual([]);
   await scope(owner,owner.organizationId,owner.siteId!);expect(await read()).toEqual(initial);
   await admin.query("UPDATE vb.users SET status='disabled' WHERE id=$1",[owner.id]);expect(await read()).toEqual([]);await admin.query('UPDATE vb.users SET status=$1 WHERE id=$2',[original.status,owner.id]);expect(await read()).toEqual(initial);
   await admin.query("UPDATE vb.organization_memberships SET status='revoked' WHERE organization_id=$1 AND user_id=$2 AND role='contractor'",[owner.organizationId,owner.id]);expect(await read()).toEqual([]);await admin.query("UPDATE vb.organization_memberships SET status=$1 WHERE organization_id=$2 AND user_id=$3 AND role='contractor'",[original.organization_status,owner.organizationId,owner.id]);expect(await read()).toEqual(initial);
   const plan=(await db.query('EXPLAIN (ANALYZE,BUFFERS,VERBOSE,FORMAT JSON) '+text,[owner.organizationId,[owner.siteId,site]])).rows[0]['QUERY PLAN'];
   expect((await db.query('SELECT pg_backend_pid() pid')).rows[0].pid).toBe(pid.pid);
   return {samePhysicalConnection:true,preparedName:'worker-policy-scope-check',initialRows:initial.length,ownMembershipsRetained:ownMemberships.length,plan};
  });
  fs.mkdirSync('artifacts/release-performance',{recursive:true});fs.writeFileSync('artifacts/release-performance/worker-policy-initplans.json',JSON.stringify(evidence,null,2));
 }finally{
  await admin.query('UPDATE vb.users SET status=$1 WHERE id=$2',[original.status,owner.id]);
  await admin.query("UPDATE vb.organization_memberships SET status=$1 WHERE organization_id=$2 AND user_id=$3 AND role='contractor'",[original.organization_status,owner.organizationId,owner.id]);
  if(created)await admin.query("UPDATE vb.site_memberships SET status='active' WHERE organization_id=$1 AND site_id=$2 AND user_id=$3 AND role='contractor'",[owner.organizationId,site,owner.id]);
  await admin.end();
 }
});
