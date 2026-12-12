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
 let saved=false,success=false;
 try{
  await fx.client.query('SAVEPOINT domain_scope');saved=true;
  await fx.client.query('SET CONSTRAINTS ALL DEFERRED');
  await fx.client.query('SET LOCAL ROLE vb_runtime');
  for(const [key,value] of Object.entries({'app.actor_id':p?.id||'','app.firebase_uid':p?.firebaseUid||'','app.organization_id':p?.organizationId||'','app.site_id':p?.siteId||'','app.facility_id':p?.facilityId||'','app.service':'false'}))await fx.client.query('SELECT set_config($1,$2,true)',[key,value]);
  const db={query:async(sql:string,params:any[])=>{fx.queries.push({actor:p?.id,organization:p?.organizationId,site:p?.siteId,sql,params});return fx.client.query(sql,params);}};
  const result=await work(db);await fx.client.query('SET CONSTRAINTS ALL IMMEDIATE');success=true;return result;
 }finally{try{if(saved){if(success)await fx.client.query('RESET ROLE');else await fx.client.query('ROLLBACK TO SAVEPOINT domain_scope');await fx.client.query('RELEASE SAVEPOINT domain_scope');}}finally{release();}}
}}));
import {financialReadTyped} from '../server/financial-queries.ts';
import {operationalReadTyped} from '../server/voice-queries.ts';
import {listWages,draftAction,confirmAction,getTask} from '../server/domain.ts';
import {transaction,type Principal} from '../server/db.ts';
import {attendanceRecordsTyped} from '../server/attendance-read.ts';
import {attendanceAdjustmentRead} from '../server/attendance-adjustments.ts';
import {prepareCanonicalAction} from '../server/canonical-actions.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import {canonicalProcurement} from '../server/canonical-procurement.ts';
import {hash} from '../server/idempotency.ts';
import {wageAgreementsTyped} from '../server/wage-agreement-read.ts';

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
  for(const [user,version,rate,date] of [[ids.a,1,12345,'2026-10-01'],[ids.a,2,23456,'2027-06-01'],[ids.b,1,99999,'2026-10-01']])await client.query("INSERT INTO vb.worker_wage_agreements(organization_id,site_id,worker_user_id,version,basis,rate_paise,currency,standard_day_minutes,overtime_multiplier_bps,paid_breaks,effective_date,actor_id,original_text) VALUES($1,$2,$3,$4,'hourly',$5,'INR',480,15000,false,$6,$7,'Fixture agreement')",[ids.org,ids.north,user,version,rate,date,ids.supervisor]);
  await client.query("INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,session_state,verification) VALUES($1,$2,$3,$4,'2026-11-10','present',60,'submitted_for_verification','self_reported')",[ids.attendanceA,ids.org,ids.north,ids.a]);
  await client.query("INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,verified_minutes,session_state,verification,verifier_id) VALUES($1,$2,$3,$4,'2026-11-10','present',60,40,'submitted_for_verification','supervisor_verified',$5)",[ids.attendanceB,ids.org,ids.north,ids.b,ids.supervisor]);
  await client.query("INSERT INTO vb.attendance_adjustments(organization_id,site_id,worker_user_id,attendance_id,reviewer_id,original_minutes,revised_minutes,original_paise,final_paise,adjustment_paise,category,reason,original_text,review_status) VALUES($1,$2,$3,$4,$5,60,40,12500,8333,-4167,'unrecorded_non_working_time','Recorded non-working interval','Fixture review source','adjusted')",[ids.org,ids.north,ids.b,ids.attendanceB,ids.supervisor]);
  await client.query("INSERT INTO vb.work_shifts(id,organization_id,site_id,worker_user_id,starts_at,ends_at,label) VALUES($1,$2,$3,$4,'2027-05-10T03:30:00Z','2027-05-10T12:30:00Z','Rollback lifecycle shift')",[crypto.randomUUID(),ids.org,ids.north,ids.a]);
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
 it('own rate query returns the effective saved agreement rather than another worker or a future rate',async()=>{const result=await financialReadTyped(worker,{facets:['rates'],period:{from:'2026-11-10',to:'2026-11-10'}});expect(result.records).toHaveLength(1);expect(result.text).toContain('123.45');expect(result.text).not.toContain('999.99');expect(result.text).not.toContain('234.56');});
 it('direct rate reader rejects colleague IDs before a database query',async()=>{const before=fx.transactions;await expect(wageAgreementsTyped(worker,{effectiveDate:'2026-11-10',workerUserIds:[ids.b]})).rejects.toMatchObject({code:'WAGES_FORBIDDEN'});expect(fx.transactions).toBe(before);});
 let taskDraft:any,createdTask:any,leave:any;
 const taskKey=crypto.randomUUID();
 it('task preparation cannot create a committed task before confirmation',async()=>{taskDraft=await draftAction(supervisor,'create_task',{workerUserId:ids.a,title:'Rollback landing inspection',instructions:'Inspect the fixture landing rail',location:'Juniper landing',scheduledStart:'2027-05-10T04:30:00Z',scheduledEnd:'2027-05-10T05:30:00Z',requiredTrade:'Carpenter',clearanceRequired:false},crypto.randomUUID());const tasks=await transaction(supervisor,async db=>(await db.query('SELECT id FROM vb.tasks WHERE title=$1',['Rollback landing inspection'])).rows);expect(tasks).toEqual([]);expect(taskDraft.consumed_at).toBeNull();});
 it('confirmation creates exactly one task and duplicate confirmation replays it',async()=>{expect(taskDraft).toBeTruthy();const first=await confirmAction(supervisor,taskDraft.id,taskDraft.version,taskDraft.payload_hash,taskKey,crypto.randomUUID());const second=await confirmAction(supervisor,taskDraft.id,taskDraft.version,taskDraft.payload_hash,taskKey,crypto.randomUUID());createdTask=first.body.record;expect(second.body.record.id).toBe(createdTask.id);expect(second.replayed).toBe(true);const tasks=await transaction(supervisor,async db=>(await db.query('SELECT id FROM vb.tasks WHERE title=$1',['Rollback landing inspection'])).rows);expect(tasks).toHaveLength(1);});
 it('the worker sees the committed task but cannot cancel it as a contractor',async()=>{expect(createdTask).toBeTruthy();expect((await getTask(worker,createdTask.id)).id).toBe(createdTask.id);await expect(draftAction(worker,'cancel_task',{taskId:createdTask.id,expectedVersion:createdTask.version,reason:'Unauthorized fixture cancellation'},crypto.randomUUID())).rejects.toMatchObject({code:'CONTRACTOR_REQUIRED'});});
 it('authorized task cancellation creates a preserved cancelled revision',async()=>{const draft=await draftAction(supervisor,'cancel_task',{taskId:createdTask.id,expectedVersion:createdTask.version,reason:'Rollback verification complete'},crypto.randomUUID());const result=await confirmAction(supervisor,draft.id,draft.version,draft.payload_hash,crypto.randomUUID(),crypto.randomUUID());expect(result.body.record.cancelled).toBe(true);expect(result.body.record.version).toBe(createdTask.version+1);});
 it('leave application remains pending until a separate supervisor approval',async()=>{const draft=await draftAction(worker,'apply_leave',{startsAt:'2027-05-20T18:30:00Z',endsAt:'2027-05-22T18:30:00Z',scope:'site',durationKind:'full_day',reason:'Fixture family event',originalText:'Fixture family event',locale:'en'},crypto.randomUUID());const result=await confirmAction(worker,draft.id,draft.version,draft.payload_hash,crypto.randomUUID(),crypto.randomUUID());leave=result.body.record;expect(leave.state).toBe('pending');const review=await draftAction(supervisor,'review_leave',{leaveId:leave.id,expectedVersion:leave.version,decision:'approved',response:'Approved within rollback verification'},crypto.randomUUID());const approved=await confirmAction(supervisor,review.id,review.version,review.payload_hash,crypto.randomUUID(),crypto.randomUUID());expect(approved.body.record.state).toBe('approved');const blocked=await transaction(supervisor,async db=>(await db.query('SELECT vb.worker_on_approved_leave($1,$2,$3,$4,$5) blocked',[ids.org,ids.north,ids.a,'2027-05-21T03:30:00Z','2027-05-21T12:30:00Z'])).rows[0].blocked);expect(blocked).toBe(true);});
 it('supplier selection creates only one internal review and requires separate exact confirmation',async()=>{
  const requirements={material:'cement',quantity:12,unit:'bags',location:'Guntur',country:'India',requiredDate:'2027-02-04'};
  const research={id:crypto.randomUUID(),requirements,createdAt:new Date().toISOString(),providerErrors:[],notice:'Synthetic fixture evidence only',suppliers:[{id:'fixture-merchant',name:'Fictional Fixture Merchant',website:'https://example.com',material:'cement',location:'Guntur',locationMatch:true,productInformation:'Cement bags',description:'Fixture only',publishedPrice:null,contact:null,warnings:['Synthetic fixture evidence; no live supplier verification'],completeness:'website_researched',cached:false,evidence:[{kind:'website_claim',provider:'olostep',sourceUrl:'https://example.com',retrievedAt:new Date().toISOString(),excerpt:'We supply cement bags in Guntur.'}]}]};
  await transaction(supervisor,db=>db.query('INSERT INTO vb.supplier_research(id,organization_id,site_id,actor_id,requirements,result) VALUES($1,$2,$3,$4,$5,$6)',[research.id,ids.org,ids.north,ids.supervisor,JSON.stringify(requirements),JSON.stringify(research)]));
  const memory:any={activeOperation:'procurement',supplier:{siteId:ids.north,requirements,researchId:research.id,researchBinding:{siteId:ids.north,requirementsHash:hash(requirements)}}};
  const plan=validateCanonicalPlan({primaryIntent:'procurement_select',mode:'write',conversationRef:'continue',entities:{supplierChoice:{index:1}}});
  const prepared=await canonicalProcurement(supervisor,plan,memory,crypto.randomUUID());
  expect('pendingAction' in prepared&&prepared.pendingAction?.action_type).toBe('approve_procurement');
  const first=await transaction(supervisor,async db=>(await db.query('SELECT id,state FROM vb.procurements WHERE research_id=$1',[research.id])).rows);
  expect(first).toHaveLength(1);expect(first[0].state).toBe('under_review');
  await canonicalProcurement(supervisor,plan,memory,crypto.randomUUID());
  const repeated=await transaction(supervisor,async db=>(await db.query('SELECT id,state FROM vb.procurements WHERE research_id=$1',[research.id])).rows);
  expect(repeated).toEqual(first);
  const elsewhere:any={activeOperation:'procurement',supplier:{...memory.supplier,siteId:ids.south,researchBinding:{siteId:ids.south,requirementsHash:hash(requirements)}}};
  await expect(canonicalProcurement({...supervisor,siteId:ids.south},plan,elsewhere,crypto.randomUUID())).rejects.toMatchObject({code:'RESEARCH_NOT_FOUND'});
 });
 it('a failed replacement insert preserves the previous usable preview',async()=>{
  const slots={workerUserId:ids.a,title:'Original rollback preview',instructions:'Inspect fixture rail',location:'Juniper',scheduledStart:'2027-05-10T04:30:00Z',scheduledEnd:'2027-05-10T05:30:00Z'};
  const original=await draftAction(supervisor,'create_task',slots,crypto.randomUUID());
  await client.query("CREATE FUNCTION pg_temp.reject_fixture_preview() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.payload->>'title'='Rejected replacement fixture' THEN RAISE EXCEPTION 'fixture insert failure'; END IF; RETURN NEW; END $$");
  await client.query('CREATE TRIGGER reject_fixture_preview BEFORE INSERT ON vb.pending_actions FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_fixture_preview()');
  const memory:any={activeOperation:'tasks',pendingActionId:original.id,pendingBinding:{id:original.id,version:original.version,payloadHash:original.payload_hash}};
  try{
   await expect(prepareCanonicalAction(supervisor,validateCanonicalPlan({primaryIntent:'domain_action',mode:'write',action:{type:'create_task',payload:{...slots,title:'Rejected replacement fixture'}}}),memory,crypto.randomUUID())).rejects.toThrow('fixture insert failure');
   const stored=await transaction(supervisor,async db=>(await db.query('SELECT cancelled_at,consumed_at FROM vb.pending_actions WHERE id=$1',[original.id])).rows[0]);
   expect(stored).toMatchObject({cancelled_at:null,consumed_at:null});expect(memory.pendingActionId).toBe(original.id);
  }finally{await client.query('DROP TRIGGER reject_fixture_preview ON vb.pending_actions');}
 });

});
