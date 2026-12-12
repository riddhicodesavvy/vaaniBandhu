import {afterAll,expect,it} from 'vitest';
import {randomBytes,randomUUID} from 'node:crypto';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';
import {createEnrollment,redeemEnrollment,approveWorker} from '../server/enrollment.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {closePool} from '../server/db.ts';
import {attendanceData} from '../server/attendance-wages.ts';
import {draftAction,confirmAction} from '../server/domain.ts';
import {demoPrincipal} from './helpers/demo.ts';

afterAll(closePool);
it('membership approval creates no assumed wage policy and attendance cannot invent earnings',async()=>{
 if(process.env.NODE_ENV!=='test'||process.env.VB_RELEASE_TEST_AUTH!=='true'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099')throw Error('This integration requires the isolated release authentication emulator');
 const supervisor=(await demoPrincipal('contractor')).principal;
 const auth=firebaseAdminAuth(),uid='release-enrollment-'+randomUUID();let created=false;
 try{
  await auth.createUser({uid,email:uid+'@test.invalid',password:randomBytes(24).toString('base64url'),emailVerified:true});created=true;
  const invitation=await createEnrollment(supervisor,randomUUID(),randomUUID());
  await redeemEnrollment(uid,{code:invitation.body.code,displayName:'Newly enrolled worker',trade:'Carpenter',locale:'bn'});
  await expect(resolvePrincipal(uid,Date.now()/1000,{organizationId:supervisor.organizationId})).rejects.toMatchObject({code:'SCOPE_FORBIDDEN'});
  const {transaction}=await import('../server/db.ts');
  const userId=await transaction(supervisor,async db=>(await db.query("SELECT user_id FROM vb.site_memberships WHERE organization_id=$1 AND site_id=$2 AND status='pending'",[supervisor.organizationId,supervisor.siteId])).rows[0].user_id);
  await approveWorker(supervisor,userId,randomUUID(),randomUUID());
  const worker=(await resolvePrincipal(uid,Date.now()/1000,{organizationId:supervisor.organizationId})).principal;
  expect(worker.id).toBe(userId);expect(worker.locale).toBe('bn');
  expect((await attendanceData(worker)).agreements).toEqual([]);
  const start=await draftAction(worker,'clock_in_attendance',{},randomUUID());
  const recorded=await confirmAction(worker,start.id,start.version,start.payload_hash,randomUUID(),randomUUID());
  expect(recorded.body.record.agreement_snapshot).toBeNull();
  const statement=(await attendanceData(worker)).statements[0];expect(statement.proposed_paise).toBeNull();expect(statement.allocation).toBeNull();
 }finally{if(created)await auth.deleteUser(uid);}
});
