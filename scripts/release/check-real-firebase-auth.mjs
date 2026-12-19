import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {getApps,deleteApp} from 'firebase-admin/app';
import {prepareArtifactOutput} from '../security/artifact-output.ts';

if(!process.argv.includes('--one-synthetic-account'))throw Error('Explicit --one-synthetic-account required. No email or operational records are created.');
if(process.env.FIREBASE_PROJECT_ID!=='vaanibandhu-b9bb1'||!process.env.FIREBASE_API_KEY)throw Error('Existing production Firebase project configuration required.');
delete process.env.FIREBASE_AUTH_EMULATOR_HOST;delete process.env.VERCEL;delete process.env.VERCEL_ENV;
process.env.NODE_ENV='production';process.env.VB_RELEASE_TEST_AUTH='false';process.env.VB_DOCKER_FIXTURE='false';
const {firebaseAdminAuth,verifyFirebaseIdToken}=await import('../../infra/firebase-admin.ts');
const output=prepareArtifactOutput(path.resolve('artifacts/production-release-20261213/firebase-real-auth-'+Date.now()));
const uid='vb-release-crypto-'+randomUUID(),email=uid+'@example.test',password=randomBytes(32).toString('base64url');
const report={at:new Date().toISOString(),project:'vaanibandhu-b9bb1',scope:'One temporary synthetic real Firebase Auth identity;actual password sign-in/signature/revocation;no email API,DB business records,provider calls,Telegram or deployment',uidSha256:createHash('sha256').update(uid).digest('hex'),sdkOperations:[],restCalls:0,passed:false};
let auth,attemptedCreate=false;
const operation=async(name,work)=>{report.sdkOperations.push(name);return work();};
try{
 auth=firebaseAdminAuth();
 try{await operation('getUser:collision-check',()=>auth.getUser(uid));throw Error('Synthetic UID unexpectedly exists');}catch(error){if(error.code!=='auth/user-not-found')throw error;}
 attemptedCreate=true;await operation('createUser',()=>auth.createUser({uid,email,password,emailVerified:false,displayName:'Temporary release cryptographic check'}));report.created=true;
 report.restCalls++;
 const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(process.env.FIREBASE_API_KEY),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),signal:AbortSignal.timeout(15000)});
 report.signInStatus=response.status;report.signInServerDate=response.headers.get('date');const body=await response.json();if(!response.ok||typeof body.idToken!=='string'||body.localId!==uid)throw Object.assign(Error('Real Firebase sign-in failed'),{code:body.error?.message||'REAL_AUTH_SIGN_IN_FAILED'});
 const token=body.idToken,header=JSON.parse(Buffer.from(token.split('.')[0],'base64url').toString('utf8'));
 const decoded=await operation('verifyIdToken:checkRevoked',()=>verifyFirebaseIdToken(token));
 if(header.alg!=='RS256'||typeof header.kid!=='string'||decoded.uid!==uid||decoded.aud!==report.project||decoded.iss!=='https://securetoken.google.com/'+report.project||decoded.email_verified!==false)throw Error('Real token identity/signature contract differs');
 report.realSignedTokenVerified=true;report.emailRemainsUnverified=true;report.authClock={claimType:typeof decoded.auth_time,authSeconds:Number(decoded.auth_time),localSeconds:Math.floor(Date.now()/1000)};
 const parts=token.split('.');parts[2]=(parts[2][0]==='A'?'B':'A')+parts[2].slice(1);
 try{await operation('verifyIdToken:forged-signature',()=>verifyFirebaseIdToken(parts.join('.')));throw Error('Forged signature accepted');}catch(error){if(!String(error.code||'').startsWith('auth/'))throw error;report.forgedSignatureDenied=error.code;}
 // Firebase revocation timestamps have second precision. Elapsed time after the
 // received token avoids assuming that the provider and local wall clocks match.
 const delay=Math.max(0,(Number(decoded.auth_time)+1)*1000-Date.now()+100);report.revocationWaitMs=delay;if(!Number.isFinite(delay)||delay>5000)throw Object.assign(Error('Clock boundary unavailable'),{code:'AUTH_CLOCK_SKEW'});if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
 await operation('revokeRefreshTokens',()=>auth.revokeRefreshTokens(uid));
 const revoked=await operation('getUser:revocation-boundary',()=>auth.getUser(uid));report.tokensValidAfterSeconds=Date.parse(revoked.tokensValidAfterTime)/1000;if(report.tokensValidAfterSeconds<=Number(decoded.auth_time))throw Object.assign(Error('Revocation timestamp not newer than token'),{code:'REVOCATION_SECOND_BOUNDARY'});
 try{await operation('verifyIdToken:after-revocation',()=>verifyFirebaseIdToken(token));throw Object.assign(Error('Revoked token accepted'),{code:'REVOKED_TOKEN_ACCEPTED'});}catch(error){if(error.code!=='auth/id-token-revoked')throw error;report.revokedTokenDenied=true;}
 report.passed=true;
}catch(error){report.error={code:error.code||error.name};process.exitCode=1;}
finally{
 if(auth&&attemptedCreate)try{await operation('deleteUser:exact-owned-uid',()=>auth.deleteUser(uid));report.deleted=true;}catch(error){if(error.code==='auth/user-not-found')report.deleted=true;else{report.cleanupError=error.code||error.name;report.passed=false;process.exitCode=1;}}
 await Promise.all(getApps().map(deleteApp));fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(report,null,2),{flag:'wx'});
}
console.log(JSON.stringify({passed:report.passed,realSignedTokenVerified:report.realSignedTokenVerified||false,revokedTokenDenied:report.revokedTokenDenied||false,deleted:report.deleted||false,restCalls:report.restCalls,sdkOperations:report.sdkOperations.length,error:report.error,output}));
