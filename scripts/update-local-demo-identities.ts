import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';
import {assertLocalDemoEnvironment} from '../server/local-demo-guard.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {transaction,closePool} from '../server/db.ts';
const file='.secrets/manual-demo-accounts.json',planFile='.secrets/manual-demo-credential-update.json';
const keys=['contractor','rahul-painter','rahul-electrician','bijoy','kavya','lotus','riverside','eastgate'];
async function main(){
 const privateData=JSON.parse(fs.readFileSync(file,'utf8')),plan=JSON.parse(fs.readFileSync(planFile,'utf8')),fixture=JSON.parse(fs.readFileSync('artifacts/manual-demo/fixtures.json','utf8'));
 assert.equal(privateData.accounts.length,8);assert.equal(plan.accounts.length,8);
 const auth=firebaseAdminAuth(),before:any[]=[];
 for(const key of keys){const a=privateData.accounts.find((a:any)=>a.key===key),change=plan.accounts.find((a:any)=>a.key===key),expected=fixture.users.find((a:any)=>a.key===key);assert.ok(a&&change&&expected);assert.equal(a.firebaseUid,'vb-manual-sunrise-'+key);assert.equal(a.firebaseUid,expected.firebaseUid);assert.equal(a.userId,expected.userId);assertLocalDemoEnvironment(a.firebaseUid);
  const user=await auth.getUser(a.firebaseUid);assert.equal(user.uid,a.firebaseUid);assert.ok([a.email,change.email,...(change.previousEmails||[])].includes(user.email));change.previousEmails=[...new Set([...(change.previousEmails||[]),a.email,user.email])];assert.equal(user.disabled,false);assert.ok(typeof change.password==='string'&&change.password.length>=8);assert.match(change.email,/^[a-z0-9]+@demo\.com$/);
  try{const target=await auth.getUserByEmail(change.email);assert.equal(target.uid,a.firebaseUid,'Requested demo email already belongs to another account');}catch(e){if((e as any).code!=='auth/user-not-found')throw e;}
  before.push({key,uid:user.uid,createdAt:user.metadata.creationTime,userId:a.userId,role:a.role});
 }
 const principal=(await resolvePrincipal(privateData.accounts[0].firebaseUid,Date.now()/1000)).principal;
 const snapshot=()=>transaction(principal,async db=>{const result:any={};for(const table of ['organization_memberships','site_memberships','facility_memberships','contractor_profiles','worker_profiles','hospital_profiles','tasks','task_assignments','wages','work_shifts','attendance','materials','procurements','incidents','hospital_handovers']){const rows=(await db.query(`SELECT to_jsonb(t) row FROM vb.${table} t WHERE organization_id=$1 ORDER BY to_jsonb(t)::text`,[fixture.organizationId])).rows;result[table]=createHash('sha256').update(JSON.stringify(rows)).digest('hex');}return result;});
 const databaseBefore=await snapshot();
 // Persist the requested recovery plan before changing Firebase; reruns accept old/new emails.
 fs.writeFileSync(planFile,JSON.stringify(plan,null,2),{mode:0o600});
 privateData.localOnly=true;privateData.credentialRevision='simple-local-demo-2026-12-01';
 for(const a of privateData.accounts){const change=plan.accounts.find((v:any)=>v.key===a.key);a.email=change.email;a.password=change.password;}
 fs.writeFileSync(file,JSON.stringify(privateData,null,2),{mode:0o600});
 for(const a of privateData.accounts){await auth.updateUser(a.firebaseUid,{email:a.email,password:a.password});await auth.revokeRefreshTokens(a.firebaseUid);const user=await auth.getUser(a.firebaseUid),previous=before.find(v=>v.key===a.key);assert.equal(user.uid,previous.uid);assert.equal(user.email,a.email);assert.equal(user.metadata.creationTime,previous.createdAt);console.log(a.key+': existing Firebase UID updated; sessions revoked.');}
 assert.deepEqual(await snapshot(),databaseBefore,'Database records changed during credential update');
 fixture.users=fixture.users.map((u:any)=>({...u,email:privateData.accounts.find((a:any)=>a.key===u.key).email}));fs.writeFileSync('artifacts/manual-demo/fixtures.json',JSON.stringify(fixture,null,2));
 fs.writeFileSync('.secrets/MANUAL_DEMO_LOGINS.txt',privateData.accounts.map((a:any)=>`${a.name} | ${a.trade||a.role} | ${a.locale}\nEmail: ${a.email}\nPassword: ${a.password}\n`).join('\n'),{mode:0o600});
 fs.writeFileSync('artifacts/manual-demo/credential-update.json',JSON.stringify({updatedAt:new Date().toISOString(),updatedExistingUsers:8,createdUsers:0,databaseSnapshotsUnchanged:true,identities:before,localOnly:true,passwordsPrinted:false},null,2));
 console.log('Updated exactly eight existing demo identities. Database memberships, roles and assigned records unchanged.');
}
main().catch(e=>{console.error('Demo credential update failed: '+(e.code||e.message));process.exitCode=1;}).finally(closePool);
