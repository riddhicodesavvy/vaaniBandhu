import pg from 'pg';
import {afterAll,expect,it} from 'vitest';
import {demoPrincipal} from './helpers/demo.ts';
import {transaction,closePool} from '../server/db.ts';
import {listWorkers} from '../server/domain.ts';
import {env,ssl} from '../server/config.ts';
afterAll(closePool);
it('the actual directory preserves private grants, account locale and live membership/account revocation',async()=>{
 const owner=(await demoPrincipal('contractor')).principal,worker=(await demoPrincipal('bijoy')).principal,outsider=(await demoPrincipal('other-contractor')).principal;
 const target=new URL(env.DATABASE_URL||'invalid:');
 if(env.NODE_ENV!=='test'||env.VB_AUDIT_ISOLATED!=='true'||target.hostname!=='127.0.0.1'||target.pathname!=='/vb_release_20261213'||!/^vb-demo-[a-f0-9]{16}/.test(owner.firebaseUid))throw Error('Owned isolated synthetic identities required');
 const admin=new pg.Client({connectionString:target.href,ssl});await admin.connect();
 const before=(await admin.query("SELECT u.locale,u.status,m.status site_status,o.status organization_status FROM vb.users u JOIN vb.site_memberships m ON m.user_id=u.id AND m.organization_id=$2 AND m.site_id=$3 AND m.role='worker' JOIN vb.organization_memberships o ON o.user_id=u.id AND o.organization_id=m.organization_id AND o.role=m.role WHERE u.id=$1",[worker.id,owner.organizationId,owner.siteId])).rows[0];
 const viewer=(await admin.query("SELECT u.status,o.status organization_status FROM vb.users u JOIN vb.organization_memberships o ON o.user_id=u.id AND o.organization_id=$2 AND o.role='contractor' WHERE u.id=$1",[owner.id,owner.organizationId])).rows[0];
 const read=(p=owner)=>transaction(p,async db=>(await db.query('SELECT * FROM vb.authorized_worker_directory()')).rows);
 try{
  const metadata=await transaction(owner,async db=>(await db.query("SELECT r.rolname owner,p.prosecdef,p.provolatile,p.proconfig,p.prorettype='vb.worker_profiles'::regtype correct_type,has_function_privilege('vb_runtime',p.oid,'EXECUTE') runtime_execute,has_function_privilege('anon',p.oid,'EXECUTE') anon_execute,has_function_privilege('authenticated',p.oid,'EXECUTE') authenticated_execute FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner WHERE p.oid='vb.authorized_worker_directory()'::regprocedure")).rows[0]);
  expect(metadata).toMatchObject({owner:'postgres',prosecdef:true,provolatile:'s',proconfig:['search_path=pg_catalog'],correct_type:true,runtime_execute:true,anon_execute:false,authenticated_execute:false});
  const initial=await read();expect(initial.some(row=>row.user_id===worker.id)).toBe(true);expect(await read(worker)).toEqual([]);expect((await read(outsider)).some(row=>row.user_id===worker.id)).toBe(false);
  const profile=(await admin.query('SELECT locale FROM vb.worker_profiles WHERE organization_id=$1 AND site_id=$2 AND user_id=$3',[owner.organizationId,owner.siteId,worker.id])).rows[0];
  const changedLocale=profile.locale==='ta'?'hi':'ta';await admin.query('UPDATE vb.users SET locale=$1 WHERE id=$2',[changedLocale,worker.id]);expect((await read()).find(row=>row.user_id===worker.id)?.locale).toBe(changedLocale);
  for(const status of ['pending','revoked']){
   await admin.query("UPDATE vb.site_memberships SET status=$1 WHERE organization_id=$2 AND site_id=$3 AND user_id=$4 AND role='worker'",[status,owner.organizationId,owner.siteId,worker.id]);
   expect((await read()).some(row=>row.user_id===worker.id)).toBe(false);
   if(status==='pending')expect((await listWorkers(owner)).find(row=>row.user_id===worker.id)).toMatchObject({membership_status:'pending',membership_active:false});
  }
  await admin.query("UPDATE vb.site_memberships SET status=$1 WHERE organization_id=$2 AND site_id=$3 AND user_id=$4 AND role='worker'",[before.site_status,owner.organizationId,owner.siteId,worker.id]);
  await admin.query("UPDATE vb.users SET status='disabled' WHERE id=$1",[worker.id]);expect((await read()).some(row=>row.user_id===worker.id)).toBe(false);await admin.query('UPDATE vb.users SET status=$1 WHERE id=$2',[before.status,worker.id]);
  await admin.query("UPDATE vb.organization_memberships SET status='revoked' WHERE organization_id=$1 AND user_id=$2 AND role='worker'",[owner.organizationId,worker.id]);expect((await read()).some(row=>row.user_id===worker.id)).toBe(false);
  await admin.query("UPDATE vb.organization_memberships SET status=$1 WHERE organization_id=$2 AND user_id=$3 AND role='worker'",[before.organization_status,owner.organizationId,worker.id]);
  await admin.query("UPDATE vb.users SET status='disabled' WHERE id=$1",[owner.id]);expect(await read()).toEqual([]);await admin.query('UPDATE vb.users SET status=$1 WHERE id=$2',[viewer.status,owner.id]);
  await admin.query("UPDATE vb.organization_memberships SET status='revoked' WHERE organization_id=$1 AND user_id=$2 AND role='contractor'",[owner.organizationId,owner.id]);expect(await read()).toEqual([]);
 }finally{
  await admin.query('UPDATE vb.users SET locale=$1,status=$2 WHERE id=$3',[before.locale,before.status,worker.id]);
  await admin.query("UPDATE vb.site_memberships SET status=$1 WHERE organization_id=$2 AND site_id=$3 AND user_id=$4 AND role='worker'",[before.site_status,owner.organizationId,owner.siteId,worker.id]);
  await admin.query("UPDATE vb.organization_memberships SET status=$1 WHERE organization_id=$2 AND user_id=$3 AND role='worker'",[before.organization_status,owner.organizationId,worker.id]);
  await admin.query('UPDATE vb.users SET status=$1 WHERE id=$2',[viewer.status,owner.id]);
  await admin.query("UPDATE vb.organization_memberships SET status=$1 WHERE organization_id=$2 AND user_id=$3 AND role='contractor'",[viewer.organization_status,owner.organizationId,owner.id]);
  await admin.end();
 }
});
