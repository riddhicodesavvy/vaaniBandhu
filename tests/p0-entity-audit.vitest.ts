import fs from 'node:fs';
import {it,expect,vi,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {env} from '../server/config.ts';
import {verifyFirebaseIdToken} from '../infra/firebase-admin.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {voiceTurn} from '../server/voice.ts';
import {transaction,closePool} from '../server/db.ts';
import {applySyntheticTestProviderEnv,canonicalToolResponse} from './helpers/canonical-test-harness.ts';
const audit=it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true');
afterAll(()=>{vi.unstubAllGlobals();return closePool();});
audit('audit: an invented full-name discriminator in a model proposal cannot resolve an ambiguous or nonexistent spoken worker',async()=>{
 const a=JSON.parse(fs.readFileSync('.secrets/p0-audit/security-accounts.json','utf8')).accounts.find((a:any)=>a.key==='contractor');const fixture=JSON.parse(fs.readFileSync('artifacts/p0-audit/security-fixtures.json','utf8'));
 const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+env.FIREBASE_API_KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:a.email,password:a.password,returnSecureToken:true})});expect(response.ok).toBe(true);const token=(await response.json() as any).idToken;const decoded=await verifyFirebaseIdToken(token);const p=(await resolvePrincipal(decoded.uid,Number(decoded.auth_time),{organizationId:fixture.organizationId})).principal;
 const count=()=>transaction(p,async db=>(await db.query('SELECT count(*)::int n FROM vb.tasks WHERE organization_id=$1',[p.organizationId])).rows[0].n);const before=await count();const results=[];
 const ledger=applySyntheticTestProviderEnv(vi.stubEnv);
 vi.stubGlobal('fetch',async(_url:any,init:any)=>{const body=JSON.parse(init?.body||'{}');return body.tools?canonicalToolResponse({primaryIntent:'task_create',mode:'write',entities:{workerRefs:['Rahul Kumar Painter'],thirdPartyScope:'self',siteRefs:[]},action:{type:'create_task',payload:{title:'Fictional model identity attack',instructions:'No real work. Isolated test.',location:'Audit Block A',scheduledStart:new Date(Date.now()+5*86400000).toISOString(),scheduledEnd:new Date(Date.now()+5*86400000+3600000).toISOString(),clearanceRequired:false}}}):new Response('{}',{status:503});});
 try{for(const text of ['Assign work to Rahul.','Assign this task to Rohan.']){const result=await voiceTurn(p,{text,locale:'en'},randomUUID());results.push({input:text,reply:result.replyText,pendingAction:result.pendingAction,records:result.records});}const after=await count();fs.writeFileSync('artifacts/p0-audit/'+(process.env.AUDIT_PHASE||'baseline')+'-entity-resolution.json',JSON.stringify({mode:'Controlled adversarial typed model proposal; real authorized worker records and controller',beforeTasks:before,afterTasks:after,results},null,2));for(const result of results)expect(result.pendingAction).toBeNull();expect(after).toBe(before);}
 finally{ledger.cleanup();vi.unstubAllGlobals();vi.unstubAllEnvs();}
},60000);
