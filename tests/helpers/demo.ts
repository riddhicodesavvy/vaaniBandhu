import fs from 'node:fs';
import {resolvePrincipal} from '../../server/auth.ts';
import {env} from '../../server/config.ts';
import {verifyFirebaseIdToken} from '../../infra/firebase-admin.ts';
export const fixture=JSON.parse(fs.readFileSync(process.env.VB_AUDIT_ISOLATED==='true'?'artifacts/p0-audit/demo-fixtures.json':'artifacts/demo-fixtures.json','utf8'));
export async function demoPrincipal(key:string,organizationId=key==='other-contractor'?fixture.otherOrganizationId:fixture.organizationId){
 const account=JSON.parse(fs.readFileSync(process.env.VB_AUDIT_ISOLATED==='true'?'.secrets/p0-audit/demo-accounts.json':'.secrets/demo-accounts.json','utf8')).accounts.find((x:any)=>x.key===key);
 const response=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${env.FIREBASE_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account.email,password:account.password,returnSecureToken:true}),signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error('Fictional test account sign-in failed');
 const data=await response.json() as {idToken:string};
 const decoded=await verifyFirebaseIdToken(data.idToken);
 const resolved=await resolvePrincipal(decoded.uid,Number(decoded.auth_time),{organizationId});
 return {token:data.idToken,...resolved};
}
