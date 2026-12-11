import {it,expect,afterAll} from 'vitest';
import {randomUUID,randomBytes} from 'node:crypto';
import pg from 'pg';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';
import {securityPrincipal,securityFixture} from './helpers/audit-security.ts';
import {createEnrollment,redeemEnrollment,approveWorker} from '../server/enrollment.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {workspaceSnapshot,workspaceFingerprint} from '../server/live-workspace.ts';
import {env,ssl} from '../server/config.ts';
import {closePool,transaction} from '../server/db.ts';
afterAll(closePool);
it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('Q/U: transient newly enrolled identity updates authoritative count and fingerprint; deactivation removes it',async()=>{
 const supervisor=await securityPrincipal(),auth=firebaseAdminAuth(),suffix=randomUUID(),uid='vb-data-audit-'+suffix;
 const before=(await workspaceSnapshot(supervisor,false)).data.summary.workers;
 const admin=new pg.Client({connectionString:env.DATABASE_URL,ssl});let personId:string|undefined,created=false;
 try{
  await auth.createUser({uid,email:'data-audit-'+suffix+'@demo.vaanibandhu.invalid',password:randomBytes(24).toString('base64url'),emailVerified:true});created=true;
  const invitation=await createEnrollment(supervisor,randomUUID(),randomUUID());await redeemEnrollment(uid,{code:invitation.body.code,displayName:'Meera Iyer',trade:'Painter',locale:'en'});
  await expect(resolvePrincipal(uid,Date.now()/1000,{organizationId:securityFixture.organizationId})).rejects.toMatchObject({code:'SCOPE_FORBIDDEN'});
  await admin.connect();personId=(await admin.query('SELECT id FROM vb.users WHERE firebase_uid=$1',[uid])).rows[0].id;
  await approveWorker(supervisor,personId!,randomUUID(),randomUUID());
  const fresh=(await resolvePrincipal(uid,Date.now()/1000,{organizationId:securityFixture.organizationId})).principal;
  expect(fresh.displayName).toBe('Meera Iyer');expect(fresh.role).toBe('worker');
  const joined=await workspaceSnapshot(supervisor,false);expect(joined.data.summary.workers).toBe(before+1);expect(joined.data.workers.filter(w=>w.user_id===personId)).toHaveLength(1);
  const own=await workspaceSnapshot(fresh,false);expect(own.data.tasks).toHaveLength(0);expect(own.data.summary.activeTasks).toBe(0);
  const fingerprint=await workspaceFingerprint(supervisor,false);
  await admin.query("UPDATE vb.users SET status='disabled' WHERE id=$1 AND firebase_uid=$2",[personId,uid]);
  expect(await workspaceFingerprint(supervisor,false)).not.toBe(fingerprint);
  expect((await workspaceSnapshot(supervisor,false)).data.summary.workers).toBe(before);
  const authorization=await transaction(fresh,async db=>(await db.query('SELECT vb.site_role($1,$2,\'worker\') site_access,vb.org_member($1) organization_access',[fresh.organizationId,fresh.siteId])).rows[0]);
  expect(authorization).toEqual({site_access:false,organization_access:false});
 }finally{
  if(personId){await admin.query("UPDATE vb.users SET status='disabled' WHERE id=$1 AND firebase_uid=$2",[personId,uid]);await admin.query("UPDATE vb.site_memberships SET status='revoked' WHERE user_id=$1 AND organization_id=$2",[personId,securityFixture.organizationId]);}
  await admin.end();if(created){await auth.revokeRefreshTokens(uid);await auth.deleteUser(uid);}
 }
},180000);
