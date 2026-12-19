import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import pg from 'pg';
import {prepareArtifactOutput} from '../security/artifact-output.ts';
const root=path.resolve('artifacts/production-release-20261213'),profile=JSON.parse(fs.readFileSync(path.join(root,'database-profile.json')));
const url=new URL(profile.DATABASE_URL);
if(url.hostname!=='127.0.0.1'||url.port!=='65434'||url.pathname!=='/vb_release_20261213'||url.username!=='postgres')throw Error('Owned local release database required');
const tag=process.argv[2];if(!tag||!/^bulk-\d{3}$/.test(tag))throw Error('Completed full batch required');
const batch=path.join(root,'batches',tag),state=JSON.parse(fs.readFileSync(path.join(batch,'process.json')));
if(state.status!=='exited')throw Error('Do not profile a moving full-run fixture');
let fixture=JSON.parse(fs.readFileSync(path.join(batch,'workspace/artifacts/demo-fixtures.json')));
const output=prepareArtifactOutput(path.join(root,'directory-plan-'+Date.now()));
const client=new pg.Client({connectionString:url.href,ssl:{rejectUnauthorized:true,ca:fs.readFileSync(profile.SUPABASE_SSL_ROOT_CERT,'utf8')}});
const report={at:new Date().toISOString(),scope:'Read-only plans under the existing SQL function owner with exact actor/org settings;no DDL/auth cache/provider calls;parallel build makes latency diagnostic only',cases:[],equivalent:false};
try{
 await client.connect();
 if(process.argv.includes('--load-scene')){
  const manifest=JSON.parse(fs.readFileSync(path.join(batch,'manifest.json')));
  const scenes=(await client.query("SELECT s.id,s.organization_id,m.user_id,u.firebase_uid FROM vb.sites s JOIN vb.site_memberships m ON m.organization_id=s.organization_id AND m.site_id=s.id AND m.role='contractor' AND m.status='active' JOIN vb.users u ON u.id=m.user_id WHERE s.name='Load-test site 0' AND u.created_at BETWEEN $1::timestamptz AND $2::timestamptz",[manifest.at,state.finishedAt])).rows;
  if(scenes.length!==1||!/^vb-demo-[a-f0-9]{16}contractor$/.test(scenes[0].firebase_uid))throw Error('Exact completed load scene unavailable');
  const scene=scenes[0],counts=(await client.query('SELECT (SELECT count(*)::int FROM vb.sites WHERE organization_id=$1) sites,(SELECT count(DISTINCT user_id)::int FROM vb.worker_profiles WHERE organization_id=$1) workers',[scene.organization_id])).rows[0];
  if(counts.sites!==3||counts.workers!==20)throw Error('Expected unchanged20worker3site load scene');
  const worker=(await client.query('SELECT w.user_id,u.firebase_uid FROM vb.worker_profiles w JOIN vb.users u ON u.id=w.user_id WHERE w.organization_id=$1 AND w.site_id=$2 ORDER BY w.id LIMIT 1',[scene.organization_id,scene.id])).rows[0];
  fixture={...fixture,organizationId:scene.organization_id,siteId:scene.id,users:fixture.users.map(user=>user.key==='contractor'?{...user,userId:scene.user_id,firebaseUid:scene.firebase_uid}:user.key==='asha'?{...user,userId:worker.user_id,firebaseUid:worker.firebase_uid}:user)};report.loadScene=counts;
 }
 const fn=(await client.query("SELECT p.prosrc,r.rolname owner,l.lanname language FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner JOIN pg_language l ON l.oid=p.prolang WHERE p.oid='vb.authorized_worker_directory()'::regprocedure")).rows[0];
 if(fn.owner!=='postgres'||fn.language!=='sql')throw Error('Unexpected directory implementation/owner');
 const migration=fs.readFileSync('supabase/migrations/20261206071443_authoritative_worker_language.sql','utf8'),checkedIn=migration.split('$$')[1];
 if(fn.prosrc.replaceAll('\r\n','\n').trim()!==checkedIn.replaceAll('\r\n','\n').trim())throw Error('Current function differs from checked-in source;inspect before profiling');
 let candidate="WITH directory AS MATERIALIZED (SELECT organization_id,site_id,role FROM vb.authorized_workspace_directory())\n"+fn.prosrc.replace('vb.authorized_workspace_directory() d','directory d');
 if(process.argv.includes('--lateral-locale')){candidate=fn.prosrc.replace("select (jsonb_populate_record(w,jsonb_build_object('locale',u.locale))).*",'select localized.*').replace('join vb.users u on u.id=w.user_id',"join vb.users u on u.id=w.user_id CROSS JOIN LATERAL jsonb_populate_record(w,jsonb_build_object('locale',u.locale)) localized");}
 if(candidate===fn.prosrc||!process.argv.includes('--lateral-locale')&&candidate.includes('vb.authorized_workspace_directory() d'))throw Error('Candidate rewrite did not match');
 report.originalSha256=createHash('sha256').update(fn.prosrc).digest('hex');report.candidateSha256=createHash('sha256').update(candidate).digest('hex');
 fs.writeFileSync(path.join(output,'candidate-body.sql'),candidate,{flag:'wx'});
 const cases=[['contractor',fixture.organizationId,fixture.siteId],['asha',fixture.organizationId,fixture.siteId],['other-contractor',fixture.otherOrganizationId,fixture.otherSiteId],['contractor',fixture.otherOrganizationId,fixture.otherSiteId]];
 for(const [key,org,site]of cases){
  const actor=fixture.users.find(user=>user.key===key);if(!actor)throw Error('Fixture identity missing');
  await client.query('BEGIN READ ONLY');
  try{
   await client.query("SELECT set_config('app.actor_id',$1,true),set_config('app.firebase_uid',$2,true),set_config('app.organization_id',$3,true),set_config('app.site_id',$4,true),set_config('app.facility_id','',true),set_config('app.service','false',true)",[actor.userId,actor.firebaseUid,org,site]);
   const rows=(await client.query(fn.prosrc)).rows,after=(await client.query(candidate)).rows;
   const normalized=values=>JSON.stringify([...values].sort((a,b)=>a.id.localeCompare(b.id)));
   const equal=normalized(rows)===normalized(after);
   const beforePlan=(await client.query('EXPLAIN (ANALYZE,BUFFERS,VERBOSE,FORMAT JSON) '+fn.prosrc)).rows[0]['QUERY PLAN'];
   const afterPlan=(await client.query('EXPLAIN (ANALYZE,BUFFERS,VERBOSE,FORMAT JSON) '+candidate)).rows[0]['QUERY PLAN'];
   report.cases.push({key,forgedOrganization:key==='contractor'&&org===fixture.otherOrganizationId,rows:rows.length,equal,beforePlan,afterPlan});
  }finally{await client.query('ROLLBACK');}
 }
 report.equivalent=report.cases.length===cases.length&&report.cases.every(item=>item.equal)&&report.cases[0].rows>0&&report.cases[1].rows===0&&report.cases[3].rows===0;
 if(!report.equivalent)throw Error('Candidate changes authorized rows or lacks a positive scope');
}catch(error){report.error={code:error.code||error.name};process.exitCode=1;}
finally{await client.end();fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(report,null,2),{flag:'wx'});}
const loops=plans=>{const found=[];const visit=item=>{if(!item||typeof item!=='object')return;if(['authorized_workspace_directory','jsonb_populate_record'].includes(item['Function Name']))found.push({function:item['Function Name'],rows:item['Actual Rows'],loops:item['Actual Loops'],totalMs:item['Actual Total Time']});for(const value of Object.values(item))if(value&&typeof value==='object')Array.isArray(value)?value.forEach(visit):visit(value);};visit(plans);return found;};
console.log(JSON.stringify({equivalent:report.equivalent,error:report.error,cases:report.cases.map(item=>({key:item.key,forgedOrganization:item.forgedOrganization,rows:item.rows,equal:item.equal,before:loops(item.beforePlan),after:loops(item.afterPlan)})),output}));
