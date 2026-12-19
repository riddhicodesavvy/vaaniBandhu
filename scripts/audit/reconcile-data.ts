import fs from 'node:fs';
import assert from 'node:assert/strict';
import {resolvePrincipal} from '../../server/auth.ts';
import {transaction,closePool,type Principal} from '../../server/db.ts';
import {workspaceSnapshot} from '../../server/live-workspace.ts';
import {listWages} from '../../server/domain.ts';
import {scopedRows} from '../../server/scoped-read.ts';

// Independent SQL aggregates over restricted runtime RLS. No dashboard helper
// or production financial arithmetic is used to derive expected results.
export async function expectedAtSite(p:Principal,archived:string[]){return transaction(p,async db=>{
 const result=(await db.query(`WITH tasks AS (SELECT t.* FROM vb.tasks t WHERE t.organization_id=$1 AND t.site_id=$2 AND t.id<>ALL($4::uuid[])),
 workers AS (SELECT w.* FROM vb.worker_profiles w WHERE $5='contractor' AND w.organization_id=$1 AND w.site_id=$2 AND vb.worker_active(w.organization_id,w.site_id,w.user_id)),
 questions AS (SELECT * FROM vb.clarification_requests WHERE organization_id=$1 AND ($2::uuid IS NULL OR site_id=$2) AND state='open' AND id<>ALL($4::uuid[])),
 incidents AS (SELECT * FROM vb.incidents WHERE organization_id=$1 AND ($2::uuid IS NULL OR site_id=$2) AND status='reported' AND id<>ALL($4::uuid[])),
 attention_tasks AS (SELECT t.id FROM tasks t WHERE NOT t.cancelled AND EXISTS(SELECT 1 FROM vb.task_assignments a WHERE a.task_id=t.id AND (a.state IN ('blocked','submitted') OR (t.clearance_required AND a.state NOT IN ('completed','cancelled') AND NOT EXISTS(SELECT 1 FROM vb.safety_clearances c WHERE c.assignment_id=a.id AND c.task_revision_id=t.current_revision_id AND c.status='approved' AND vb.supervisor_active(c.organization_id,t.site_id,c.supervisor_id))))))
 SELECT
 (SELECT coalesce(jsonb_agg(user_id),'[]') FROM workers) worker_ids,
 (SELECT count(*)::int FROM workers) memberships,
 (SELECT coalesce(jsonb_agg(w.user_id),'[]') FROM workers w WHERE w.available AND EXISTS(SELECT 1 FROM vb.work_shifts s WHERE s.organization_id=w.organization_id AND s.site_id=w.site_id AND s.worker_user_id=w.user_id AND NOT s.cancelled AND s.starts_at<=now() AND s.ends_at>=now()+interval '1 minute') AND NOT EXISTS(SELECT 1 FROM vb.availability_periods a WHERE a.organization_id=w.organization_id AND a.worker_user_id=w.user_id AND NOT a.cancelled AND a.starts_at<now()+interval '1 minute' AND a.ends_at>now()) AND NOT EXISTS(SELECT 1 FROM vb.worker_allocation_conflicts(w.organization_id,w.site_id,w.user_id,now(),now()+interval '1 minute',null))) available_ids,
 (SELECT count(*)::int FROM tasks t WHERE NOT cancelled AND (scheduled_start AT TIME ZONE $3)::date<=(now() AT TIME ZONE $3)::date AND (scheduled_end AT TIME ZONE $3)::date>=(now() AT TIME ZONE $3)::date AND EXISTS(SELECT 1 FROM vb.task_assignments a WHERE a.task_id=t.id AND a.state NOT IN ('completed','cancelled'))) today,
 (SELECT count(*)::int FROM tasks t WHERE NOT cancelled AND EXISTS(SELECT 1 FROM vb.task_assignments a WHERE a.task_id=t.id AND a.state NOT IN ('completed','cancelled'))) active,
 (SELECT count(*)::int FROM questions) questions,
 (SELECT count(*)::int FROM attention_tasks)+(SELECT count(*)::int FROM questions)+(SELECT count(*)::int FROM incidents) attention,
 (SELECT count(*)::int FROM vb.hospital_handovers WHERE organization_id=$1 AND ($2::uuid IS NULL OR site_id=$2) AND acknowledgement='pending' AND id<>ALL($4::uuid[])) incoming,
 (SELECT coalesce(jsonb_agg(id),'[]') FROM tasks) task_ids`,[p.organizationId,p.siteId,p.timezone||'Asia/Kolkata',archived,p.role])).rows[0];
 const wages=p.role==='hospital'?[]:(await db.query('SELECT * FROM vb.wages WHERE organization_id=$1 AND site_id=$2 AND id<>ALL($3::uuid[]) ORDER BY id',[p.organizationId,p.siteId,archived])).rows;
 const financial=wages.map(w=>{const n=BigInt(w.rate_paise)*(BigInt(w.regular_minutes)*10000n+BigInt(w.overtime_minutes)*BigInt(w.overtime_multiplier_bps)),earned=(n+300000n)/600000n;return {id:w.id,workerId:w.worker_user_id,earned:Number(earned),paid:w.paid_recorded_paise,balance:Number(earned)-w.paid_recorded_paise};});
 return {...result,financial};
 });}

async function main(){
 const accounts=[...JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts,...JSON.parse(fs.readFileSync('.secrets/multi-site/accounts.json','utf8')).accounts];
 const archive=JSON.parse(fs.readFileSync('.secrets/permanent-demo/state.json','utf8')).archivedIds||[];
 const results=[];
 for(const account of accounts){
  const identity=await resolvePrincipal(account.firebaseUid,Date.now()/1000),root=identity.principal;
  const scopes=identity.scopes.filter(s=>s.organizationId===root.organizationId&&s.role===root.role),siteResults=[];
  for(const scope of scopes){
   const p=(await resolvePrincipal(account.firebaseUid,Date.now()/1000,{organizationId:scope.organizationId,...(scope.siteId?{siteId:scope.siteId}:{}),...(scope.facilityId?{facilityId:scope.facilityId}:{})})).principal;
   const expected=await expectedAtSite(p,archive),actual=(await workspaceSnapshot(p,false)).data;console.log('Reconciling',account.key,scope.name);
   assert.equal(actual.summary.workers,expected.worker_ids.length);
   assert.equal(actual.summary.siteMemberships,expected.memberships);
   assert.equal(actual.summary.availableWorkers,new Set(expected.available_ids).size);
   assert.equal(actual.summary.authorizedSites,p.role==='hospital'?0:1);
   assert.equal(actual.summary.activeTasks,expected.active);
   assert.equal(actual.summary.todayTasks,expected.today);
   assert.equal(actual.summary.questions,expected.questions);
   assert.equal(actual.summary.attention,expected.attention);
   assert.equal(actual.summary.incomingHandovers,expected.incoming);
   assert.deepEqual(actual.tasks.map(t=>t.id).sort(),expected.task_ids.sort());
   if(p.role!=='hospital'){
    const wages=await listWages(p);assert.deepEqual(wages.map(w=>({id:w.id,workerId:w.worker_user_id,earned:w.earned_paise,paid:w.paid_recorded_paise,balance:w.balance_paise})).sort((a,b)=>a.id.localeCompare(b.id)),expected.financial.sort((a:any,b:any)=>a.id.localeCompare(b.id)));
    if(p.role==='worker')assert(wages.every(w=>w.worker_user_id===p.id));
   }else await assert.rejects(()=>listWages(p),{code:'WAGES_FORBIDDEN'});
   siteResults.push({name:scope.name,siteId:scope.siteId,facilityId:scope.facilityId,statistics:actual.summary,wages:expected.financial.length,earnedPaise:expected.financial.reduce((n:any,r:any)=>n+r.earned,0),paidPaise:expected.financial.reduce((n:any,r:any)=>n+r.paid,0),balancePaise:expected.financial.reduce((n:any,r:any)=>n+r.balance,0),taskIds:expected.task_ids,workerIds:expected.worker_ids});
  }
  const all=(await workspaceSnapshot(root,true)).data,unique=new Set(siteResults.flatMap(s=>s.workerIds)),financial=await scopedRows(root,true,listWages).catch(e=>{if(root.role==='hospital'&&e.code==='WAGES_FORBIDDEN')return [];throw e;});
  assert.equal(all.summary.workers,unique.size);assert.equal(all.summary.activeTasks,siteResults.reduce((n,s)=>n+s.statistics.activeTasks,0));assert.equal(all.workers.length,new Set(all.workers.map(w=>w.user_id)).size);
  results.push({account:account.key,name:root.displayName,role:root.role,locale:root.locale,allSites:all.summary,wageRecords:financial.length,earnedPaise:financial.reduce((n,r)=>n+r.earned_paise,0),sites:siteResults,passed:true});
 }
 fs.mkdirSync('artifacts/data-audit',{recursive:true});fs.writeFileSync('artifacts/data-audit/reconciliation.json',JSON.stringify({checkedAt:new Date().toISOString(),method:'Independent SQL under vb_runtime RLS versus workspace/domain services; browser assertions recorded separately',paidCalls:0,results},null,2));
 console.log(JSON.stringify(results.map(({account,role,allSites,wageRecords,earnedPaise})=>({account,role,allSites,wageRecords,earnedPaise}))));
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/reconcile-data.ts'))main().catch(e=>{console.error('Reconciliation failed:',e.message);process.exitCode=1;}).finally(closePool);
