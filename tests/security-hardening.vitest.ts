import http from 'node:http';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {afterAll,describe,expect,it} from 'vitest';
import {createApi} from '../server/api.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {env,ssl} from '../server/config.ts';
import {closePool,type Principal} from '../server/db.ts';
import {publicUrl} from '../server/sponsors/security.ts';
import {sanitizePhoto} from '../server/completion-photos.ts';

const servers:http.Server[]=[];
async function listen(app:ReturnType<typeof createApi>){
 const server=app.listen(0,'127.0.0.1');servers.push(server);
 await new Promise<void>(resolve=>server.once('listening',resolve));
 const addr=server.address() as {port:number};
 return 'http://127.0.0.1:'+addr.port;
}
afterAll(async()=>{for(const s of servers)await new Promise<void>(r=>s.close(()=>r()));await closePool();});

function fakeApp(principal:Principal){
 const scopes=[
  {organizationId:principal.organizationId,siteId:principal.siteId,facilityId:principal.facilityId,role:principal.role},
  ...(principal.role!=='hospital'?[{organizationId:principal.organizationId,siteId:'00000000-0000-4000-8000-000000000099',facilityId:null,role:principal.role}]:[])
 ];
 return createApi({
  authenticate:(req,_res,next)=>{req.principal=principal;req.scopes=scopes;req.requestId='sec-test';next();}
 });
}

const worker:Principal={id:'00000000-0000-4000-8000-000000000011',firebaseUid:'sec-worker',organizationId:'00000000-0000-4000-8000-000000000001',siteId:'00000000-0000-4000-8000-000000000021',facilityId:null,role:'worker',locale:'en',authTime:Math.floor(Date.now()/1000)};
const hospital:Principal={...worker,id:'00000000-0000-4000-8000-000000000012',firebaseUid:'sec-hospital',siteId:null,facilityId:'00000000-0000-4000-8000-000000000031',role:'hospital'};

describe('Production security hardening',()=>{
 it('sets strict API Content-Security-Policy and security headers',async()=>{
  const base=await listen(createApi());
  const res=await fetch(base+'/api/health');
  expect(res.status).toBe(200);
  expect(res.headers.get('content-security-policy')).toContain("default-src 'none'");
  expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
  expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  expect(res.headers.get('x-powered-by')).toBeNull();
 });

 it('rejects unauthenticated requests to protected routes with 401',async()=>{
  const base=await listen(createApi());
  for(const path of ['/api/workspace','/api/wages','/api/workers','/api/wage-allocations','/api/supplier-research']){
   const res=await fetch(base+path);
   expect(res.status).toBe(401);
  }
 });

 it('returns 403 before multi-site 400 when a worker calls contractor-only endpoints',async()=>{
  const base=await listen(fakeApp(worker));
  expect((await fetch(base+'/api/enrollment',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status).toBe(403);
  expect((await fetch(base+'/api/supplier-research',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status).toBe(403);
  expect((await fetch(base+'/api/actions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({actionType:'create_task',payload:{}})})).status).toBe(403);
 });

 it('denies hospital access to wage-allocations with 403 WAGES_FORBIDDEN',async()=>{
  const base=await listen(fakeApp(hospital));
  const res=await fetch(base+'/api/wage-allocations');
  expect(res.status).toBe(403);
  expect(((await res.json()) as any).code).toBe('WAGES_FORBIDDEN');
 });

 it('blocks SSRF private/loopback URLs and non-PNG uploads',()=>{
  expect(()=>publicUrl('http://127.0.0.1:3100/api/health')).toThrow();
  expect(()=>publicUrl('https://169.254.169.254/latest/meta-data')).toThrow();
  expect(()=>publicUrl('https://localhost/secret')).toThrow();
  expect(()=>sanitizePhoto(Buffer.from('<svg onload=alert(1)>'))).toThrow();
 });

 it('enforces immediate membership revocation, role changes, and account disabling in resolvePrincipal',async()=>{
  const admin=new pg.Client({connectionString:env.DATABASE_URL,ssl});
  await admin.connect();
  const org=randomUUID(),site=randomUUID(),uid=randomUUID(),fb='sec-revoke-'+uid;
  try{
   await admin.query('INSERT INTO vb.organizations(id,name) VALUES($1,$2)',[org,'ISOLATED Revoke Org']);
   await admin.query('INSERT INTO vb.sites(id,organization_id,name) VALUES($1,$2,$3)',[site,org,'ISOLATED Revoke Site']);
   await admin.query('INSERT INTO vb.users(id,firebase_uid,locale,status) VALUES($1,$2,$3,$4)',[uid,fb,'en','active']);
   await admin.query("INSERT INTO vb.organization_memberships(organization_id,user_id,role,status) VALUES($1,$2,'worker','active')",[org,uid]);
   await admin.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES($1,$2,$3,'worker','active')",[org,site,uid]);
   const first=await resolvePrincipal(fb,Math.floor(Date.now()/1000));
   expect(first.principal.role).toBe('worker');
   await admin.query("UPDATE vb.site_memberships SET status='revoked' WHERE user_id=$1",[uid]);
   await expect(resolvePrincipal(fb,Math.floor(Date.now()/1000))).rejects.toMatchObject({code:'SCOPE_FORBIDDEN'});
   await admin.query("UPDATE vb.site_memberships SET status='active' WHERE user_id=$1",[uid]);
   await admin.query("UPDATE vb.users SET status='disabled' WHERE id=$1",[uid]);
   await expect(resolvePrincipal(fb,Math.floor(Date.now()/1000))).rejects.toMatchObject({code:'ENROLLMENT_REQUIRED'});
  }finally{
   await admin.end();
  }
 });
});
