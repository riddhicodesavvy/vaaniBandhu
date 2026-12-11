import fs from 'node:fs';
import crypto from 'node:crypto';
import pg from 'pg';
import {beforeAll,afterAll,describe,it,expect,vi} from 'vitest';
const fx=vi.hoisted(()=>({client:null as any,transactions:0,queries:[] as any[],lock:Promise.resolve()}));
// Only the transaction transport is replaced. Actual domain SQL and PostgreSQL
// policies execute as vb_runtime inside one rollback-only fixture transaction.
// This deliberately does not claim concurrent-transaction coverage.
vi.mock('../server/db.ts',()=>({transaction:async(p:any,work:any)=>{
 const previous=fx.lock;let release!:()=>void;fx.lock=new Promise<void>(resolve=>{release=resolve;});await previous;
 fx.transactions++;
 let saved=false;
 try{
  await fx.client.query('SAVEPOINT domain_scope');saved=true;
  await fx.client.query('SET LOCAL ROLE vb_runtime');
  for(const [key,value] of Object.entries({'app.actor_id':p?.id||'','app.firebase_uid':p?.firebaseUid||'','app.organization_id':p?.organizationId||'','app.site_id':p?.siteId||'','app.facility_id':p?.facilityId||'','app.service':'false'}))await fx.client.query('SELECT set_config($1,$2,true)',[key,value]);
  const db={query:async(sql:string,params:any[])=>{fx.queries.push({actor:p?.id,organization:p?.organizationId,site:p?.siteId,sql,params});return fx.client.query(sql,params);}};
  return await work(db);
 }finally{try{if(saved){await fx.client.query('ROLLBACK TO SAVEPOINT domain_scope');await fx.client.query('RELEASE SAVEPOINT domain_scope');}}finally{release();}}
}}));
import {financialReadTyped} from '../server/financial-queries.ts';
import {operationalReadTyped} from '../server/voice-queries.ts';
import {listWages} from '../server/domain.ts';
import {transaction,type Principal} from '../server/db.ts';
import {attendanceRecordsTyped} from '../server/attendance-read.ts';
import {attendanceAdjustmentRead} from '../server/attendance-adjustments.ts';

describe.skipIf(process.env.VB_RUN_ROLLBACK_CANONICAL!=='true')('real PostgreSQL typed reads and RLS; rollback-only fixtures',()=>{
 const ids=Object.fromEntries(['org','otherOrg','north','south','otherSite','supervisor','a','b','outsider','attendanceA','attendanceB'].map(key=>[key,crypto.randomUUID()]));
 const base={organizationId:ids.org,siteId:ids.north,facilityId:null,locale:'en',timezone:'Asia/Kolkata',authTime:Date.now()/1000};
 const supervisor={...base,id:ids.supervisor,firebaseUid:'rollback-'+ids.supervisor,role:'contractor',displayName:'Fixture Supervisor'} as Principal;
 const worker={...base,id:ids.a,firebaseUid:'rollback-'+ids.a,role:'worker',displayName:'Mira Vale'} as Principal;
 let client:pg.Client;
 beforeAll(async()=>{
  const url=new URL(process.env.DATABASE_URL!);if(url.hostname!=='127.0.0.1'||url.port!=='65433'||url.pathname!=='/vb_architecture')throw Error('Rollback fixture requires verified isolated target');
  client=new pg.Client({connectionString:url.href,ssl:{rejectUnauthorized:true,ca:fs.readFileSync(process.env.SUPABASE_SSL_ROOT_CERT!,'utf8')}});await client.connect();fx.client=client;
  await client.query('BEGIN');await client.query('SET CONSTRAINTS ALL DEFERRED');
  await client.query("INSERT INTO vb.organizations(id,name) VALUES($1,'Rollback scope fixture'),($2,'Other tenant fixture')",[ids.org,ids.otherOrg]);
  for(const [id,org,name] of [[ids.north,ids.org,'Juniper'],[ids.south,ids.org,'Harbor'],[ids.otherSite,ids.otherOrg,'Tenant annex']])await client.query("INSERT INTO vb.sites(id,organization_id,name,timezone,address) VALUES($1,$2,$3,'Asia/Kolkata','Fixture')",[id,org,name]);
  for(const [id,org,role] of [[ids.supervisor,ids.org,'contractor'],[ids.a,ids.org,'worker'],[ids.b,ids.org,'worker'],[ids.outsider,ids.otherOrg,'worker']]){
   await client.query("INSERT INTO vb.users(id,firebase_uid,locale,status) VALUES($1,$2,'en','active')",[id,'rollback-'+id]);
   await client.query("INSERT INTO vb.organization_memberships(organization_id,user_id,role,status) VALUES($1,$2,$3,'active')",[org,id,role]);
  }
  for(const [site,user,role] of [[ids.north,ids.supervisor,'contractor'],[ids.south,ids.supervisor,'contractor'],[ids.north,ids.a,'worker'],[ids.south,ids.a,'worker'],[ids.north,ids.b,'worker'],[ids.otherSite,ids.outsider,'worker']]){
   const org=site===ids.otherSite?ids.otherOrg:ids.org;
   await client.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES($1,$2,$3,$4,'active')",[org,site,user,role]);
   if(role==='contractor')await client.query("INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,role,display_name) VALUES($1,$2,$3,'contractor','Fixture Supervisor')",[org,site,user]);
   else await client.query("INSERT INTO vb.worker_profiles(organization_id,site_id,user_id,role,worker_code,display_name,trade,locale,available) VALUES($1,$2,$3,'worker',$4,$5,'Carpenter','en',true)",[org,site,user,(user===ids.a?'M-A':user===ids.b?'K-B':'X-O')+'-'+site.slice(0,8),user===ids.a?'Mira Vale':user===ids.b?'Kiran Sen':'Foreign Worker']);
  }
  for(const [org,site,user,rate,paid] of [[ids.org,ids.north,ids.a,10000,20000],[ids.org,ids.north,ids.b,12500,0],[ids.org,ids.south,ids.a,20000,0],[ids.otherOrg,ids.otherSite,ids.outsider,90000,0]])await client.query("INSERT INTO vb.wages(organization_id,site_id,worker_user_id,period,rate_paise,regular_minutes,overtime_minutes,overtime_multiplier_bps,paid_recorded_paise) VALUES($1,$2,$3,'2027-01-05', $4,60,0,15000,$5)",[org,site,user,rate,paid]);
  for(const [key,value] of Object.entries({'app.actor_id':supervisor.id,'app.firebase_uid':supervisor.firebaseUid,'app.organization_id':ids.org,'app.site_id':ids.north,'app.service':'false'}))await client.query('SELECT set_config($1,$2,true)',[key,value]);
  await client.query("INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,session_state,verification) VALUES($1,$2,$3,$4,'2026-11-10','present',60,'submitted_for_verification','self_reported')",[ids.attendanceA,ids.org,ids.north,ids.a]);
  await client.query("INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,verified_minutes,session_state,verification,verifier_id) VALUES($1,$2,$3,$4,'2026-11-10','present',60,40,'submitted_for_verification','supervisor_verified',$5)",[ids.attendanceB,ids.org,ids.north,ids.b,ids.supervisor]);
  await client.query("INSERT INTO vb.attendance_adjustments(organization_id,site_id,worker_user_id,attendance_id,reviewer_id,original_minutes,revised_minutes,original_paise,final_paise,adjustment_paise,category,reason,original_text,review_status) VALUES($1,$2,$3,$4,$5,60,40,12500,8333,-4167,'unrecorded_non_working_time','Recorded non-working interval','Fixture review source','adjusted')",[ids.org,ids.north,ids.b,ids.attendanceB,ids.supervisor]);
 });
 afterAll(async()=>{
  if(!client)return;
  try{await client.query('ROLLBACK');const remaining=(await client.query('SELECT count(*)::int n FROM vb.organizations WHERE id=ANY($1::uuid[])',[[ids.org,ids.otherOrg]])).rows[0].n;expect(remaining).toBe(0);fs.writeFileSync('artifacts/architecture-verification-20261211/isolated-rollback-proof.json',JSON.stringify({at:new Date().toISOString(),fixtureOrganizationsRemaining:remaining,transactions:fx.transactions,queryScopes:fx.queries.map(({actor,organization,site,sql})=>({actor,organization,site,sql})),limitations:['transaction transport harness','serial savepoints; no concurrent-transaction proof'],sharedDatabaseUsed:false},null,2));}finally{await client.end();}
 });
 it('restricted role and row security are active in domain queries',async()=>{const rows=await transaction(supervisor,async db=>(await db.query("SELECT current_user role,current_setting('row_security') row_security")).rows);expect(rows[0]).toEqual({role:'vb_runtime',row_security:'on'});});
 it('selected-site financial totals exclude another site and tenant',async()=>{const r=await financialReadTyped(supervisor,{facets:['earned']});expect(r.records).toHaveLength(2);expect(r.records.every((w:any)=>w.site_id===ids.north&&w.organization_id===ids.org)).toBe(true);});
 it('all authorized sites retain worker statements while excluding another tenant',async()=>{const r=await financialReadTyped(supervisor,{allSites:true,facets:['earned']});expect(r.records).toHaveLength(3);expect(r.records.some((w:any)=>w.organization_id===ids.otherOrg)).toBe(false);});
 it('worker statements are self-only under actual RLS',async()=>{const rows=await listWages(worker);expect(rows).toHaveLength(1);expect(rows[0].worker_user_id).toBe(ids.a);});
 it('third-party wage refusal performs no database transaction',async()=>{const before=fx.transactions;const r=await financialReadTyped(worker,{workerRefs:['Kiran Sen'],thirdPartyScope:'named_other',facets:['rates']});expect(r).toMatchObject({authOutcome:'refuse_privacy'});expect(fx.transactions).toBe(before);});
 it('cross-tenant IDs return no records even in an unfiltered wage-table read',async()=>{const rows=await transaction(supervisor,async db=>(await db.query('SELECT * FROM vb.wages WHERE organization_id=$1',[ids.otherOrg])).rows);expect(rows).toEqual([]);});
 it('headcount deduplicates workers with multiple authorized memberships',async()=>{const r=await operationalReadTyped(supervisor,{operation:'workforce_count',allSites:true});expect(r.records).toHaveLength(2);});
 it('expired authentication cannot read financial records',async()=>{await expect(listWages({...supervisor,authTime:Date.now()/1000-601})).rejects.toMatchObject({code:'RECENT_AUTH_REQUIRED'});});
 it('attendance-only projection returns scoped records without financial columns',async()=>{const records=await attendanceRecordsTyped(supervisor,{period:{from:'2026-11-10',to:'2026-11-10'}});expect(records).toHaveLength(2);expect(records.every(row=>!Object.keys(row).some(key=>/paise|wage|agreement/i.test(key)))).toBe(true);expect(records.find(row=>row.id===ids.attendanceB).session_state).toBe('verified');});
 it('attendance RLS rejects a worker asking for a colleague ID',async()=>{const records=await attendanceRecordsTyped(worker,{period:{from:'2026-11-10',to:'2026-11-10'},workerUserIds:[ids.b]});expect(records).toEqual([]);});
 it('verification queue excludes supervisor-verified historical records',async()=>{const result=await operationalReadTyped(supervisor,{operation:'attendance_current',period:{from:'2026-11-10',to:'2026-11-10'},attendanceStates:['submitted_for_verification','needs_correction']});expect((result.records as any[]).map(row=>row.id)).toEqual([ids.attendanceA]);});
 it('adjustment evidence respects selected identity and date bounds',async()=>{const result=await operationalReadTyped(supervisor,{operation:'attendance_adjustments',workerRefs:['Kiran Sen'],period:{from:'2026-11-10',to:'2026-11-10'}});expect(result.records).toHaveLength(1);expect(result.records[0]).toMatchObject({worker_user_id:ids.b,reviewer_id:ids.supervisor,original_minutes:60,revised_minutes:40});const empty=await attendanceAdjustmentRead(supervisor,{workerUserIds:[ids.b],period:{from:'2026-11-11',to:'2026-11-12'}});expect(empty.records).toEqual([]);});
 it('stale authentication can read adjustment reasons but no financial amounts',async()=>{const result=await attendanceAdjustmentRead({...supervisor,authTime:Date.now()/1000-601},{workerUserIds:[ids.b]});expect(result.records).toHaveLength(1);expect(result.records[0]).toMatchObject({reason:'Recorded non-working interval',original_paise:null,final_paise:null,adjustment_paise:null});});
});
