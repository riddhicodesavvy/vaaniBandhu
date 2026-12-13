import fs from 'node:fs';
import {env} from '../../server/config.ts';
import {verifyFirebaseIdToken} from '../../infra/firebase-admin.ts';
import {resolvePrincipal} from '../../server/auth.ts';
import {signInEndpoint} from './auth-endpoint.ts';
export const securityFixture=JSON.parse(fs.readFileSync('artifacts/p0-audit/security-fixtures.json','utf8'));
export async function securityPrincipal(key='contractor'){
 if(process.env.VB_AUDIT_ISOLATED!=='true')throw Error('Isolated audit fixture required');
 const account=JSON.parse(fs.readFileSync('.secrets/p0-audit/security-accounts.json','utf8')).accounts.find((a:any)=>a.key===key);
 const response=await fetch(signInEndpoint(env.FIREBASE_API_KEY||''),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account.email,password:account.password,returnSecureToken:true})});
 if(!response.ok)throw Error('Audit sign-in failed');
 const decoded=await verifyFirebaseIdToken((await response.json() as any).idToken);
 return (await resolvePrincipal(decoded.uid,Number(decoded.auth_time),{organizationId:securityFixture.organizationId})).principal;
}
