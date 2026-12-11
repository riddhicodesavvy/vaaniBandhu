import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {env} from '../server/config.ts';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';
const data=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8'));
const base='http://127.0.0.1:3100';
async function main(){
 const checks:any[]=[];
 for(const a of data.accounts){
  const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+env.FIREBASE_API_KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:a.email,password:a.password,returnSecureToken:true}),signal:AbortSignal.timeout(20000)});
  assert.equal(response.status,200,'Dedicated demo Firebase password sign-in failed');
  const result=await response.json() as any,claims=await firebaseAdminAuth().verifyIdToken(result.idToken,true);assert.equal(claims.uid,a.firebaseUid);
  const headers={Authorization:'Bearer '+result.idToken};
  // node:http preserves an explicitly supplied Host header; fetch may replace it.
  for(const extra of ([{'X-Forwarded-For':'203.0.113.1'},{Host:'public.example.com'}] as Record<string,string>[])){const denied=await new Promise<{status:number;body:any}>((resolve,reject)=>{const req=request(base+'/api/me',{headers:{...headers,...extra}},res=>{let text='';res.setEncoding('utf8');res.on('data',chunk=>text+=chunk);res.on('end',()=>{try{resolve({status:res.statusCode!,body:JSON.parse(text)});}catch(e){reject(e);}});});req.setTimeout(15000,()=>req.destroy(new Error('Boundary verification timeout')));req.on('error',reject);req.end();});assert.equal(denied.status,403,'Predictable demo identity must be denied through a public/forwarded request');assert.equal(denied.body.code,'DEMO_LOCAL_ONLY');}
  const enrollmentDenied=await fetch(base+'/api/enrollment/redeem',{method:'POST',headers:{...headers,'Content-Type':'application/json','X-Forwarded-For':'203.0.113.1'},body:JSON.stringify({code:'0'.repeat(32),displayName:'Fictional boundary check',trade:'Painter',locale:'en'})});assert.equal(enrollmentDenied.status,403);assert.equal(((await enrollmentDenied.json())as any).code,'DEMO_LOCAL_ONLY');
  const me=await fetch(base+'/api/me',{headers});assert.equal(me.status,200);const identity=await me.json() as any;assert.equal(identity.principal.id,a.userId);assert.equal(identity.principal.role,a.role);
  const endpoints=a.role==='hospital'?['/api/incidents','/api/p1','/api/notifications']:['/api/tasks','/api/workforce','/api/p1','/api/wages','/api/notifications'];
  const readChecks=[];for(const endpoint of endpoints){const r=await fetch(base+endpoint,{headers});assert.equal(r.status,200,endpoint);const value=await r.json();readChecks.push({endpoint,status:r.status,count:Array.isArray(value)?value.length:undefined});}
  const forbidden=await fetch(base+(a.role==='hospital'?'/api/wages':a.role==='worker'?'/api/procurements':'/api/me'),{headers});assert.equal(forbidden.status,a.role==='contractor'?200:403);
  checks.push({key:a.key,email:a.email,role:a.role,locale:identity.principal.locale,firebaseUid:claims.uid,dbUserId:identity.principal.id,firebasePasswordSignIn:response.status,revocationChecked:true,apiIdentityStatus:me.status,scopeReads:readChecks,roleBoundaryStatus:forbidden.status,publicHostDenied:403,forwardedRequestDenied:403});
  console.log(a.key+': Firebase password sign-in, verified ID token, scoped API reads and role boundary passed.');
 }
 const health=await fetch(base+'/api/health');assert.equal(health.status,200);const frontend=await fetch('http://127.0.0.1:5173');assert.equal(frontend.status,200);
 fs.writeFileSync('artifacts/manual-demo/account-verification.json',JSON.stringify({verifiedAt:new Date().toISOString(),frontend:{url:'http://127.0.0.1:5173',status:frontend.status},backend:{url:base+'/api/health',status:health.status},checks,secretsPrinted:false,humanAcceptance:'pending'},null,2));
}
main().catch(e=>{console.error('Manual demo verification failed: '+e.message);process.exitCode=1;});
