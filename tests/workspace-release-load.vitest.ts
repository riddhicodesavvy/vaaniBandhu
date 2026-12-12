import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import pg from 'pg';
import {afterAll,expect,it,vi} from 'vitest';
import {createApi} from '../server/api.ts';
import {closePool} from '../server/db.ts';
import {env,ssl} from '../server/config.ts';
import {demoPrincipal,fixture} from './helpers/demo.ts';

afterAll(closePool);
it('measures authenticated three-site workspace reads while SSE clients share a four-connection runtime pool',async()=>{
 const {principal,token}=await demoPrincipal('contractor');
 const admin=new pg.Client({connectionString:env.DATABASE_URL,ssl});await admin.connect();
 const server=createApi().listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+(server.address() as AddressInfo).port;
 const headers={Authorization:'Bearer '+token,'X-Organization-Id':principal.organizationId};
 const streams:ReadableStreamDefaultReader<Uint8Array>[]=[];
 const cold:number[]=[],warm:number[]=[],concurrent:number[]=[];
 let phase='seed';const sqlTimings=new Map<string,{phase:string;sql:string;calls:number;totalMs:number;maxMs:number}>();
 const original=pg.Client.prototype.query;
 const querySpy=vi.spyOn(pg.Client.prototype,'query').mockImplementation(function(this:pg.Client,...args:any[]){
  const at=performance.now(),startedPhase=phase;
  const result=(original as any).apply(this,args);
  const record=()=>{if(!['warm','concurrent'].includes(startedPhase))return;const sql=String(typeof args[0]==='string'?args[0]:args[0]?.text).replace(/\s+/g,' ').slice(0,200),key=startedPhase+':'+sql;const value=sqlTimings.get(key)||{phase:startedPhase,sql,calls:0,totalMs:0,maxMs:0};const ms=performance.now()-at;value.calls++;value.totalMs+=ms;value.maxMs=Math.max(value.maxMs,ms);sqlTimings.set(key,value);};
  return result&&typeof result.then==='function'?result.then((value:any)=>{record();return value;},(error:any)=>{record();throw error;}):result;
 } as any);
 const sample=async(target:number[])=>{const at=performance.now();const r=await fetch(base+'/api/workspace?allSites=true',{headers,signal:AbortSignal.timeout(5000)});expect(r.status).toBe(200);const body=await r.json() as any;expect(body.data.summary.authorizedSites).toBe(3);expect(body.data.summary.workers).toBe(20);expect(new Set(body.data.workers.map((w:any)=>w.user_id)).size).toBe(20);target.push(performance.now()-at);};
 const p95=(values:number[])=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1];
 try{
  const sites=[principal.siteId!,randomUUID(),randomUUID()];
  for(const [index,site]of sites.slice(1).entries()){
   await admin.query('INSERT INTO vb.sites(id,organization_id,name,city) VALUES($1,$2,$3,$4)',[site,principal.organizationId,'Load-test site '+index,'Synthetic city']);
   await admin.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES($1,$2,$3,'contractor','active')",[principal.organizationId,site,principal.id]);
   await admin.query('INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,display_name) VALUES($1,$2,$3,$4)',[principal.organizationId,site,principal.id,'Load-test contractor']);
  }
  for(let i=0;i<16;i++){
   const id=randomUUID();await admin.query("INSERT INTO vb.users(id,firebase_uid,locale) VALUES($1,$2,'en')",[id,'load-'+id]);
   await admin.query("INSERT INTO vb.organization_memberships(organization_id,user_id,role,status) VALUES($1,$2,'worker','active')",[principal.organizationId,id]);
   for(const site of sites){await admin.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES($1,$2,$3,'worker','active')",[principal.organizationId,site,id]);await admin.query("INSERT INTO vb.worker_profiles(organization_id,site_id,user_id,worker_code,display_name,trade,locale) VALUES($1,$2,$3,$4,$5,'Mason','en')",[principal.organizationId,site,id,'LOAD-'+id.slice(0,12)+'-'+site.slice(0,8),'Load worker '+i]);}
  }
  phase='cold';for(let i=0;i<3;i++){await closePool();await sample(cold);}
  phase='warm';
  for(let i=0;i<12;i++)await sample(warm);
  phase='sse';for(let i=0;i<3;i++){
   const response=await fetch(base+'/api/live/workspace?allSites=true',{headers,signal:AbortSignal.timeout(15000)});expect(response.status).toBe(200);
   const reader=response.body!.getReader();streams.push(reader);let text='';while(!text.includes('event: ready')){const chunk=await reader.read();expect(chunk.done).toBe(false);text+=new TextDecoder().decode(chunk.value);}expect(text).not.toContain('event: reconnect');
  }
  phase='concurrent';await Promise.all(Array.from({length:12},()=>sample(concurrent)));
  const report={at:new Date().toISOString(),conditions:{database:'Owned local TLS PostgreSQL, restricted vb_runtime; not remote Supabase',authentication:'Official local Firebase Auth emulator with revocation verification',sites:3,workers:20,concurrentRequests:12,sseClients:3,poolMax:4,operationalRecords:'Synthetic workforce; no large historical task dataset'},coldDatabasePool:{samplesMs:cold,p95Ms:p95(cold)},warm:{samplesMs:warm,p95Ms:p95(warm)},withSseAndConcurrentRequests:{samplesMs:concurrent,p95Ms:p95(concurrent)}};
  fs.mkdirSync('artifacts/release-performance',{recursive:true});fs.writeFileSync('artifacts/release-performance/workspace.json',JSON.stringify({...report,sqlTimings:[...sqlTimings.values()].sort((a,b)=>b.totalMs-a.totalMs)},null,2));
  expect(p95(cold)).toBeLessThan(3000);expect(p95(warm)).toBeLessThan(1000);expect(p95(concurrent)).toBeLessThan(3000);
 }finally{
  await Promise.allSettled(streams.map(reader=>reader.cancel()));server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));await admin.end();querySpy.mockRestore();
 }
},60000);
