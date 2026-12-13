import pg from 'pg';
import {afterAll,expect,it} from 'vitest';
import {env,ssl} from '../server/config.ts';
import {closePool} from '../server/db.ts';
import {listWorkers,listWages} from '../server/domain.ts';
import {demoPrincipal,fixture} from './helpers/demo.ts';
afterAll(closePool);

it('optimized directory retains account, site, organization and pending-membership boundaries and authoritative language',async()=>{
 const p=(await demoPrincipal('contractor')).principal,w=(await demoPrincipal('rahul-painter')).principal;
 const admin=new pg.Client({connectionString:env.DATABASE_URL,ssl});await admin.connect();
 const selected=async()=>(await listWorkers(p)).find(row=>row.user_id===w.id);
 try{
  expect((await selected())?.membership_active).toBe(true);
  await admin.query("UPDATE vb.worker_profiles SET locale='ta' WHERE organization_id=$1 AND site_id=$2 AND user_id=$3",[p.organizationId,p.siteId,w.id]);
  expect((await selected())?.locale).toBe('hi');
  await admin.query("UPDATE vb.users SET status='disabled' WHERE id=$1",[w.id]);expect(await selected()).toBeUndefined();
  await admin.query("UPDATE vb.users SET status='active' WHERE id=$1",[w.id]);
  await admin.query("UPDATE vb.site_memberships SET status='revoked' WHERE organization_id=$1 AND site_id=$2 AND user_id=$3",[p.organizationId,p.siteId,w.id]);expect(await selected()).toBeUndefined();
  await admin.query("UPDATE vb.site_memberships SET status='pending' WHERE organization_id=$1 AND site_id=$2 AND user_id=$3",[p.organizationId,p.siteId,w.id]);expect(await selected()).toMatchObject({membership_status:'pending',membership_active:false,availability_code:'SITE_MEMBERSHIP_REQUIRED'});
  await admin.query("UPDATE vb.site_memberships SET status='active' WHERE organization_id=$1 AND site_id=$2 AND user_id=$3",[p.organizationId,p.siteId,w.id]);
  await admin.query("UPDATE vb.organization_memberships SET status='revoked' WHERE organization_id=$1 AND user_id=$2",[p.organizationId,w.id]);expect(await selected()).toBeUndefined();
  // Historical wages must retain the worker's actual identity even after the
  // person disappears from the active directory; never label them as the viewer.
  expect((await listWages(p)).find(row=>row.worker_user_id===w.id)).toMatchObject({display_name:'Rahul',trade:'Painter',worker_code:'VB-RAHUL-PAINTER'});
  const outsider=fixture.users.find((u:any)=>u.key==='other-contractor').userId;expect((await listWorkers(p)).some(row=>row.user_id===outsider)).toBe(false);
 }finally{await admin.end();}
});
