import {afterAll,afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import {randomBytes,randomUUID} from 'node:crypto';
import type {Server} from 'node:http';
import pg from 'pg';
import {createApi} from '../server/api.ts';
import {firebaseAdminAuth,verifyFirebaseIdToken} from '../infra/firebase-admin.ts';
import {signInEndpoint} from './helpers/auth-endpoint.ts';
import {ssl} from '../server/config.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {closePool,transaction} from '../server/db.ts';
import {bootstrapContractorWorkspace,workspaceNoticeVersion} from '../server/customer-onboarding.ts';

let admin:pg.Client,server:Server,base:string;
const details=()=>({displayName:'New contractor',organizationName:'New customer '+randomUUID().slice(0,8),locale:'en',site:{name:'First customer site',address:'Customer supplied address',city:'Madurai',state:'Tamil Nadu',country:'India',timezone:'Asia/Kolkata'},noticeVersion:workspaceNoticeVersion,acknowledged:true});
async function account(verified=true){
 const uid='customer-'+randomUUID(),email=uid+'@example.test',password=randomBytes(24).toString('base64url');
 await firebaseAdminAuth().createUser({uid,email,password,emailVerified:verified});
 const response=await fetch(signInEndpoint(process.env.FIREBASE_API_KEY||''),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
 expect(response.ok).toBe(true);const token=(await response.json()).idToken;
 return {uid,token,identity:await verifyFirebaseIdToken(token)};
}
async function request(token:string,path:string,body?:unknown,key=randomUUID()){
 const response=await fetch(base+'/api'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','Idempotency-Key':key},...(body===undefined?{}:{body:JSON.stringify(body)})});
 return {status:response.status,body:await response.json()};
}
beforeAll(async()=>{admin=new pg.Client({connectionString:process.env.DATABASE_URL,ssl});await admin.connect();});
beforeEach(async()=>{vi.stubEnv('CUSTOMER_ONBOARDING_ENABLED','true');server=createApi().listen(0,'127.0.0.1');await new Promise<void>(resolve=>server.once('listening',resolve));base='http://127.0.0.1:'+(server.address() as any).port;});
afterEach(async()=>{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));vi.unstubAllEnvs();});
afterAll(async()=>{await closePool();await admin?.end();});

it('requires valid authentication and verified email before any customer record is created',async()=>{
 expect((await fetch(base+'/api/onboarding/status')).status).toBe(401);
 const customer=await account(false);
 expect((await request(customer.token,'/onboarding/status')).body).toMatchObject({state:'email_verification_required',canCreateWorkspace:true});
 expect(await request(customer.token,'/onboarding/workspace',details())).toMatchObject({status:403,body:{code:'EMAIL_VERIFICATION_REQUIRED'}});
 expect(Number((await admin.query('SELECT count(*) n FROM vb.users WHERE firebase_uid=$1',[customer.uid])).rows[0].n)).toBe(0);
});

it('atomically bootstraps one empty workspace under two overlapping authenticated requests and replays only the same payload',async()=>{
 const customer=await account(),input=details(),key=randomUUID();
 await admin.query('BEGIN');await admin.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['customer-bootstrap:'+customer.uid]);
 const pending=Promise.all([request(customer.token,'/onboarding/workspace',input,key),request(customer.token,'/onboarding/workspace',input,key)]);
 try{
  await expect.poll(async()=>Number((await admin.query("SELECT count(*) n FROM pg_locks waiting WHERE NOT waiting.granted AND waiting.locktype='advisory' AND (waiting.database,waiting.classid,waiting.objid,waiting.objsubid) IN (SELECT database,classid,objid,objsubid FROM pg_locks WHERE pid=pg_backend_pid() AND locktype='advisory' AND granted)")).rows[0].n),{timeout:3000}).toBe(2);
 }finally{await admin.query('COMMIT');await pending;}
 const outcomes=await pending;expect(outcomes.map(row=>row.status).sort()).toEqual([200,201]);
 const created=outcomes.find(row=>row.status===201)!.body;
 expect(outcomes.every(row=>row.body.organizationId===created.organizationId&&row.body.userId===created.userId&&row.body.siteId===created.siteId)).toBe(true);
 expect(created).toMatchObject({serviceStatus:'pilot',billingConfigured:false,replayed:false});
 const row=(await admin.query('SELECT * FROM vb.customer_workspaces WHERE owner_user_id=$1',[created.userId])).rows[0];expect(row.notice_version).toBe(workspaceNoticeVersion);expect(row.provider_access_enabled).toBe(false);
 const facts=(await admin.query("SELECT (SELECT count(*) FROM vb.worker_profiles WHERE organization_id=$1)::int workers,(SELECT count(*) FROM vb.tasks WHERE organization_id=$1)::int tasks,(SELECT count(*) FROM vb.wages WHERE organization_id=$1)::int wages,(SELECT count(*) FROM vb.facilities WHERE organization_id=$1)::int facilities,(SELECT count(*) FROM vb.worker_wage_agreements WHERE organization_id=$1)::int agreements,(SELECT count(*) FROM vb.audit_logs WHERE organization_id=$1 AND action='workspace.created')::int creation_audits",[created.organizationId])).rows[0];
 expect(facts).toEqual({workers:0,tasks:0,wages:0,facilities:0,agreements:0,creation_audits:1});
 const workspace=await request(customer.token,'/workspace');expect(workspace.status).toBe(200);expect(workspace.body.identity.principal).toMatchObject({id:created.userId,organizationId:created.organizationId,siteId:created.siteId,role:'contractor'});
 expect((await request(customer.token,'/onboarding/status')).body.state).toBe('enrolled');
 expect(await request(customer.token,'/onboarding/workspace',{...input,organizationName:'Different company'},key)).toMatchObject({status:409,body:{code:'WORKSPACE_ALREADY_EXISTS'}});
 expect(Number((await admin.query('SELECT count(*) n FROM vb.customer_workspaces WHERE owner_user_id=$1',[created.userId])).rows[0].n)).toBe(1);
});

it('rejects client-selected roles/IDs and malformed site details without leaving partial records',async()=>{
 const customer=await account();
 for(const invalid of [{...details(),role:'contractor',organizationId:randomUUID()},{...details(),acknowledged:false},{...details(),site:{...details().site,timezone:'Invented/Zone'}}]){
  expect(await request(customer.token,'/onboarding/workspace',invalid)).toMatchObject({status:400,body:{code:'INVALID_INPUT'}});
 }
 expect(Number((await admin.query('SELECT count(*) n FROM vb.users WHERE firebase_uid=$1',[customer.uid])).rows[0].n)).toBe(0);
});

it('limits workspace attempts per verified identity while keeping status and another account on the same IP available',async()=>{
 const first=await account(),second=await account();
 for(let index=0;index<10;index++)expect((await request(first.token,'/onboarding/workspace',{...details(),acknowledged:false})).status).toBe(400);
 expect(await request(first.token,'/onboarding/workspace',details())).toMatchObject({status:429,body:{code:'RATE_LIMITED'}});
 expect((await request(first.token,'/onboarding/status')).status).toBe(200);
 expect((await request(second.token,'/onboarding/workspace',details())).status).toBe(201);
 expect(Number((await admin.query('SELECT count(*) n FROM vb.users WHERE firebase_uid=$1',[first.uid])).rows[0].n)).toBe(0);
});

it('cannot promote an existing pending worker or revive a revoked owner through workspace setup',async()=>{
 const customer=await account(),input=details(),key=randomUUID(),created=await request(customer.token,'/onboarding/workspace',input,key);expect(created.status).toBe(201);
 const owner=(await resolvePrincipal(customer.uid,customer.identity.auth_time)).principal;
 const invite=await request(customer.token,'/enrollment',{});expect(invite.status).toBe(201);
 const worker=await account();
 const redeemed=await request(worker.token,'/enrollment/redeem',{code:invite.body.code,displayName:'Invited worker',trade:'Mason',locale:'hi'});expect(redeemed.status).toBe(202);
 expect((await request(worker.token,'/onboarding/status')).body).toMatchObject({state:'membership_pending',canCreateWorkspace:false});
 expect(await request(worker.token,'/onboarding/workspace',details())).toMatchObject({status:409,body:{code:'ACCOUNT_ALREADY_ENROLLED'}});
 await admin.query("UPDATE vb.organization_memberships SET status='revoked' WHERE organization_id=$1 AND user_id=$2",[owner.organizationId,owner.id]);
 expect(await request(customer.token,'/onboarding/workspace',input,key)).toMatchObject({status:409,body:{code:'ACCOUNT_UNAVAILABLE'}});
 expect((await request(customer.token,'/workspace')).status).toBe(403);
});

it('forces owner/tenant RLS and denies direct runtime writes to provisioning metadata',async()=>{
 const first=await account(),second=await account();
 const a=await request(first.token,'/onboarding/workspace',details()),b=await request(second.token,'/onboarding/workspace',details());expect(a.status).toBe(201);expect(b.status).toBe(201);
 const p=(await resolvePrincipal(first.uid,first.identity.auth_time)).principal;
 const rows=await transaction(p,async db=>(await db.query('SELECT organization_id,owner_user_id FROM vb.customer_workspaces')).rows);
 expect(rows).toEqual([{organization_id:a.body.organizationId,owner_user_id:a.body.userId}]);
 await expect(transaction(p,db=>db.query("UPDATE vb.customer_workspaces SET provider_access_enabled=true WHERE organization_id=$1",[a.body.organizationId]))).rejects.toMatchObject({code:'42501'});
 await expect(transaction(p,db=>db.query('SELECT vb.bootstrap_contractor_workspace($1,$2,$3)',[JSON.stringify(details()),randomUUID(),randomUUID()]))).rejects.toMatchObject({code:'P0001',message:'EMAIL_VERIFICATION_REQUIRED'});
 const security=(await admin.query("SELECT c.relrowsecurity,c.relforcerowsecurity,p.proconfig,has_function_privilege('anon',p.oid,'EXECUTE') anon_execute,has_function_privilege('authenticated',p.oid,'EXECUTE') authenticated_execute FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN pg_proc p WHERE n.nspname='vb' AND c.relname='customer_workspaces' AND p.oid='vb.bootstrap_contractor_workspace(jsonb,uuid,uuid)'::regprocedure")).rows[0];
 expect(security).toMatchObject({relrowsecurity:true,relforcerowsecurity:true,anon_execute:false,authenticated_execute:false});expect(security.proconfig).toContain('search_path=pg_catalog');
});

it('reports inactive AI for owner and enrolled worker and rejects paid HTTP entry points before any provider request',async()=>{
 const owner=await account(),created=await request(owner.token,'/onboarding/workspace',details());expect(created.status).toBe(201);
 const expected={serviceStatus:'pilot',providerAccessEnabled:false};
 expect((await request(owner.token,'/workspace')).body.identity.principal.customerService).toEqual(expected);
 for(const endpoint of ['/voice/turn','/voice/transcribe','/voice/read','/voice/content','/voice/speech/render','/supplier-research','/p1/messages/'+randomUUID()+'/translate','/localized/task/'+randomUUID()]){
  expect(await request(owner.token,endpoint,{})).toMatchObject({status:403,body:{code:'WORKSPACE_AI_INACTIVE'}});
 }
 const invite=await request(owner.token,'/enrollment',{}),worker=await account();
 expect((await request(worker.token,'/enrollment/redeem',{code:invite.body.code,displayName:'New worker',trade:'Mason',locale:'ta'})).status).toBe(202);
 const workerId=(await admin.query('SELECT id FROM vb.users WHERE firebase_uid=$1',[worker.uid])).rows[0].id;
 expect((await request(owner.token,'/enrollment/'+workerId+'/approve',{})).status).toBe(200);
 const p=(await resolvePrincipal(worker.uid,worker.identity.auth_time)).principal;
 expect(p.customerService).toEqual(expected);
 expect(await request(worker.token,'/voice/turn',{text:'Read my tasks'})).toMatchObject({status:403,body:{code:'WORKSPACE_AI_INACTIVE'}});
 // Workers receive only service flags, never the owner's request hash or key.
 expect(await transaction(p,async db=>(await db.query('SELECT vb.customer_provider_policy() policy')).rows[0].policy)).toEqual(expected);
 expect(await transaction(p,async db=>(await db.query('SELECT * FROM vb.customer_workspaces')).rows)).toEqual([]);
 await expect(transaction({...p,organizationId:randomUUID()},db=>db.query('SELECT vb.customer_provider_policy()'))).rejects.toMatchObject({code:'42501'});
});

it('requires fresh identity proof before opening a provisioning transaction',async()=>{
 const customer=await account();
 await expect(bootstrapContractorWorkspace({...customer.identity,auth_time:Date.now()/1000-1000},details(),randomUUID(),randomUUID())).rejects.toMatchObject({code:'RECENT_AUTH_REQUIRED'});
 expect(Number((await admin.query('SELECT count(*) n FROM vb.users WHERE firebase_uid=$1',[customer.uid])).rows[0].n)).toBe(0);
});

it('keeps the new setup surface unavailable until rollout is explicitly enabled',async()=>{
 vi.stubEnv('CUSTOMER_ONBOARDING_ENABLED','false');const customer=await account();
 expect(await request(customer.token,'/onboarding/status')).toMatchObject({status:404,body:{code:'ONBOARDING_UNAVAILABLE'}});
});

it('creates one additional empty site under overlapping retries, without copying workers or wage terms',async()=>{
 const owner=await account(),created=await request(owner.token,'/onboarding/workspace',details());expect(created.status).toBe(201);
 const input={...details().site,name:'Second customer construction site',city:'Kanyakumari'},key=randomUUID();
 await admin.query('BEGIN');await admin.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['site-create:'+created.body.organizationId]);
 const pending=Promise.all([request(owner.token,'/sites',input,key),request(owner.token,'/sites',input,key)]);
 try{
  await expect.poll(async()=>{
   // The observer holds a transaction-level lock; refresh its statistics snapshot
   // on each poll so the first zero-waiter observation cannot remain cached.
   await admin.query('SELECT pg_stat_clear_snapshot()');
   return Number((await admin.query("SELECT count(*) n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND (query LIKE '%SELECT vb.create_construction_site%' OR query LIKE '%INSERT INTO vb.idempotency_records%')")).rows[0].n);
  },{timeout:3000}).toBeGreaterThanOrEqual(2);
 }finally{await admin.query('COMMIT');await pending;}
 const outcomes=await pending;expect(outcomes.map(row=>row.status)).toEqual([201,201]);expect(outcomes[0].body.id).toBe(outcomes[1].body.id);
 const site=outcomes[0].body;expect(site).toMatchObject({name:input.name,organizationId:created.body.organizationId,timezone:input.timezone});
 expect(await request(owner.token,'/sites',{...input,name:'Different site'},key)).toMatchObject({status:409,body:{code:'IDEMPOTENCY_PAYLOAD_MISMATCH'}});
 const facts=(await admin.query("SELECT (SELECT count(*) FROM vb.sites WHERE organization_id=$1)::int sites,(SELECT count(*) FROM vb.site_memberships WHERE site_id=$2)::int memberships,(SELECT count(*) FROM vb.contractor_profiles WHERE site_id=$2)::int contractors,(SELECT count(*) FROM vb.worker_profiles WHERE site_id=$2)::int workers,(SELECT count(*) FROM vb.worker_wage_agreements WHERE site_id=$2)::int agreements,(SELECT count(*) FROM vb.tasks WHERE site_id=$2)::int tasks,(SELECT count(*) FROM vb.audit_logs WHERE record_id=$2 AND action='site.created')::int audits",[created.body.organizationId,site.id])).rows[0];
 expect(facts).toEqual({sites:2,memberships:1,contractors:1,workers:0,agreements:0,tasks:0,audits:1});
 const workspace=await request(owner.token,'/workspace');expect(workspace.body.identity.scopes.map((scope:any)=>scope.siteId).sort()).toEqual([created.body.siteId,site.id].sort());
});

it('denies worker, cross-tenant, malformed and stale revoked site creation without partial records',async()=>{
 const owner=await account(),other=await account(),created=await request(owner.token,'/onboarding/workspace',details()),another=await request(other.token,'/onboarding/workspace',details());
 const input=details().site;
 expect((await request(owner.token,'/sites',{...input,organizationId:another.body.organizationId})).status).toBe(400);
 expect((await request(owner.token,'/sites',{...input,timezone:'Invalid/Place'})).status).toBe(400);
 const cross=await fetch(base+'/api/sites',{method:'POST',headers:{Authorization:'Bearer '+owner.token,'X-Organization-Id':another.body.organizationId,'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify(input)});expect(cross.status).toBe(403);
 const invite=await request(owner.token,'/enrollment',{}),worker=await account();await request(worker.token,'/enrollment/redeem',{code:invite.body.code,displayName:'Site worker',trade:'Painter',locale:'hi'});
 const workerId=(await admin.query('SELECT id FROM vb.users WHERE firebase_uid=$1',[worker.uid])).rows[0].id;expect((await request(owner.token,'/enrollment/'+workerId+'/approve',{})).status).toBe(200);
 expect(await request(worker.token,'/sites',input)).toMatchObject({status:403,body:{code:'CONTRACTOR_REQUIRED'}});
 const stale=(await resolvePrincipal(owner.uid,owner.identity.auth_time)).principal;
 await admin.query("UPDATE vb.site_memberships SET status='revoked' WHERE organization_id=$1 AND user_id=$2",[created.body.organizationId,stale.id]);
 await expect(transaction(stale,db=>db.query('SELECT vb.create_construction_site($1,$2)',[JSON.stringify(input),randomUUID()]))).rejects.toMatchObject({code:'42501'});
 expect(Number((await admin.query('SELECT count(*) n FROM vb.sites WHERE organization_id=$1',[created.body.organizationId])).rows[0].n)).toBe(1);
 const permissions=(await admin.query("SELECT has_function_privilege('anon','vb.create_construction_site(jsonb,uuid)','EXECUTE') anon,has_function_privilege('authenticated','vb.create_construction_site(jsonb,uuid)','EXECUTE') authenticated")).rows[0];expect(permissions).toEqual({anon:false,authenticated:false});
});
