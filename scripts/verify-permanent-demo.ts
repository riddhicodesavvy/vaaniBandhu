import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import pg from 'pg';
import {env,ssl} from '../server/config.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {closePool} from '../server/db.ts';
import {listTasks,listWorkers,listWages,listIncidents,getTask,workspaceSummary} from '../server/domain.ts';
import {p1Data,recommendWorkers} from '../server/p1-operations.ts';
import {workforceData} from '../server/workforce-p1.ts';
import {listProcurements,listResearch} from '../server/procurement.ts';
import {resolveWorkerCandidates} from '../server/worker-resolution.ts';
import {DEMO_STATE_FILE} from '../server/demo-state.ts';
async function main(){
 const state=JSON.parse(fs.readFileSync(DEMO_STATE_FILE,'utf8')),accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
 assert.equal(state.complete,true);assert.equal(accounts.length,8);
 const db=new pg.Client({connectionString:env.DATABASE_URL,ssl,connectionTimeoutMillis:10000});await db.connect();
 try{
  const snapshot:any={};
  const tables=(await db.query("SELECT table_name FROM information_schema.columns WHERE table_schema='vb' AND column_name='organization_id' ORDER BY table_name")).rows;
  for(const {table_name}of tables){assert.match(table_name,/^[a-z_]+$/);const rows=(await db.query(`SELECT to_jsonb(t) AS row FROM vb.${table_name} t ORDER BY to_jsonb(t)::text`)).rows;snapshot[table_name]={count:rows.length,hash:createHash('sha256').update(JSON.stringify(rows)).digest('hex')};}
  snapshot.users=createHash('sha256').update(JSON.stringify((await db.query('SELECT * FROM vb.users ORDER BY id')).rows)).digest('hex');
  const snapshotFile='artifacts/permanent-demo/seed-snapshot.json';
  if(process.argv.includes('--snapshot')){fs.writeFileSync(snapshotFile,JSON.stringify(snapshot,null,2));console.log('Saved database fingerprint for seed-preservation comparison; no records changed.');return;}
  if(process.argv.includes('--compare'))assert.deepEqual(snapshot,JSON.parse(fs.readFileSync(snapshotFile,'utf8')),'Ordinary seed changed database records');
  const principals:any={};for(const a of accounts)principals[a.key]=(await resolvePrincipal(a.firebaseUid,Date.now()/1000)).principal;
  const c=principals.contractor,workers=await listWorkers(c),tasks=await listTasks(c),ops=await p1Data(c),wages=await listWages(c),procurements=await listProcurements(c),research=await listResearch(c);
  const materials='materials' in ops?ops.materials||[]:[];
  assert.equal(c.organizationName,'Sunrise Constructions · Fictional demonstration');assert.equal(c.name,'Sunrise Courtyard Residential Project');
  assert(workers.length>=4);assert(tasks.length>=7);for(const id of Object.values(state.tasks))assert(tasks.some(t=>t.id===id),'Original task is preserved');assert.equal(materials.length,4);assert.equal(wages.length,4);assert.equal(procurements.length,2);assert.equal(research.length,2);
  assert.equal(materials.filter((m:any)=>m.low_stock).length,2);
  assert.equal(resolveWorkerCandidates('Rahul',workers,'Assign Rahul','Assign Rahul').length,2);
  const electrical=await getTask(c,state.tasks.electrical);assert.equal(electrical.clearance_required,true);assert.equal(electrical.clearances.length,0);assert.equal(electrical.assessments.length,0);
  assert.equal((await getTask(c,state.tasks.group)).assignments.length,2);
  const multi=fs.existsSync('.secrets/multi-site/state.json')?JSON.parse(fs.readFileSync('.secrets/multi-site/state.json','utf8')):null;const paints=await recommendWorkers(c,{startsAt:new Date(Date.parse((multi?.anchorDay||state.seedDay)+'T00:00:00+05:30')+86400000+(multi?14:10)*3600000).toISOString(),endsAt:new Date(Date.parse((multi?.anchorDay||state.seedDay)+'T00:00:00+05:30')+86400000+(multi?15:11)*3600000).toISOString(),trade:'Painter'});
  assert.equal(paints.workers.find(w=>w.userId===principals['rahul-painter'].id)?.eligible,true);
  const attendance=await workforceData(c);assert.equal(attendance.disputes.filter((d:any)=>d.state==='open').length,1);assert.equal(attendance.attendance.length,4);
  const checks=[];
  for(const a of accounts){const p=principals[a.key];assert.equal(p.organizationId,state.organizationId);assert.equal(p.role,a.role);
   const scope=(await resolvePrincipal(a.firebaseUid,Date.now()/1000)).scopes;assert.equal(scope.length,multi?.members?.[a.key]?.length||1);
   if(a.role==='worker'){const ownWages=await listWages(p);assert.equal(ownWages.length,1);assert.equal(ownWages[0].worker_user_id,p.id);const ownTasks=await listTasks(p);assert(ownTasks.every((t:any)=>t.assignments.every((v:any)=>v.worker_user_id===p.id)));}
   if(a.role==='hospital'){const queue=await listIncidents(p);assert(queue.handovers.length>0);assert(queue.handovers.every((h:any)=>h.facility_id===p.facilityId));await assert.rejects(()=>listWages(p));await assert.rejects(()=>listTasks(p));}
   checks.push({key:a.key,role:a.role,activeScopes:scope.length,scopedReads:'passed'});
  }
  const summary=await workspaceSummary(c);assert.equal(summary.activeTasks,tasks.filter(t=>!t.cancelled).length);assert.equal(summary.workers,workers.length);
  const incidents=await listIncidents(c);assert.equal(incidents.incidents.length,3);
  const result={verifiedAt:new Date().toISOString(),mode:'Read-only database and real runtime authorization; no Firebase password login or provider calls',seedPreservation:process.argv.includes('--compare')?'all database table fingerprints unchanged':'not compared',checks,tasks:tasks.length,workers:workers.length,materials:materials.length,lowStock:2,wages:wages.length,procurements:procurements.length,incidents:incidents.incidents.length,handovers:incidents.handovers.length,voicePaintingOpportunity:'eligible',electricalInitiallyUncleared:true,groupRecipients:2};
  fs.writeFileSync('artifacts/permanent-demo/verification.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }finally{await db.end();}
}
main().catch(e=>{console.error('Permanent demo verification failed: '+(e.code||e.message));process.exitCode=1;}).finally(closePool);
