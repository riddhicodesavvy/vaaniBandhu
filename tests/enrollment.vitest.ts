import {it,expect,afterAll} from 'vitest';
import fs from 'node:fs';
import {randomBytes,randomUUID} from 'node:crypto';
import {firebaseAdminAuth,verifyFirebaseIdToken} from '../infra/firebase-admin.ts';
import {createEnrollment,redeemEnrollment,approveWorker} from '../server/enrollment.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {listWorkers,draftAction,confirmAction} from '../server/domain.ts';
import {env} from '../server/config.ts';
import {closePool,transaction} from '../server/db.ts';
import {demoPrincipal,fixture} from './helpers/demo.ts';
import {signInEndpoint} from './helpers/auth-endpoint.ts';
afterAll(closePool);
it('a real invited Firebase account stays pending until scoped supervisor approval, then receives worker access only',async()=>{
 const {principal:supervisor}=await demoPrincipal('contractor'),{principal:worker}=await demoPrincipal('asha');const suffix=randomUUID(),email='enrollment-'+suffix+'@demo.vaanibandhu.invalid',password=randomBytes(24).toString('base64url');
 const account=await firebaseAdminAuth().createUser({uid:'vb-enrollment-test-'+suffix,email,password,displayName:'Fictional enrolled worker'});
 const secretFile='.secrets/enrollment-test-accounts.json';const stored=fs.existsSync(secretFile)?JSON.parse(fs.readFileSync(secretFile,'utf8')):[];stored.push({email,password,firebaseUid:account.uid});fs.writeFileSync(secretFile,JSON.stringify(stored,null,2),{mode:0o600});
 const login=await fetch(signInEndpoint(env.FIREBASE_API_KEY||''),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),signal:AbortSignal.timeout(15000)});expect(login.ok).toBe(true);const data=await login.json() as any;const token=await verifyFirebaseIdToken(data.idToken);
 const invitation=await createEnrollment(supervisor,randomUUID(),randomUUID());await redeemEnrollment(token.uid,{code:invitation.body.code,displayName:'Fictional enrolled worker',trade:'Mason',locale:'en'});
 await expect(resolvePrincipal(token.uid,Number(token.auth_time),{organizationId:fixture.organizationId})).rejects.toMatchObject({status:403});
 const row=(await listWorkers(supervisor)).find(w=>w.display_name==='Fictional enrolled worker'&&!w.membership_active);expect(row?.membership_status).toBe('pending');
 // The typed availability contract reports the specific missing approval. The
 // original requirement (pending workers receive no committed assignment) is
 // retained and checked directly in SQL, beyond the obsolete generic code.
 const draft=await draftAction(supervisor,'create_task',{workerUserId:row!.user_id,title:'Pending membership negative test',instructions:'Fictional only.',location:'Demo area',scheduledStart:'2099-01-01T09:00:00+05:30',scheduledEnd:'2099-01-01T10:00:00+05:30'},randomUUID());await expect(confirmAction(supervisor,draft.id,draft.version,draft.payload_hash,randomUUID(),randomUUID())).rejects.toMatchObject({status:409,code:'SITE_MEMBERSHIP_REQUIRED'});
 expect(await transaction(supervisor,async db=>(await db.query('SELECT id FROM vb.tasks WHERE title=$1',['Pending membership negative test'])).rows)).toEqual([]);
 await expect(approveWorker(worker,row!.user_id,randomUUID(),randomUUID())).rejects.toMatchObject({status:403});await approveWorker(supervisor,row!.user_id,randomUUID(),randomUUID());
 const approved=await resolvePrincipal(token.uid,Number(token.auth_time),{organizationId:fixture.organizationId});expect(approved.principal.role).toBe('worker');expect(approved.scopes.every(s=>s.role==='worker')).toBe(true);
},90000);
