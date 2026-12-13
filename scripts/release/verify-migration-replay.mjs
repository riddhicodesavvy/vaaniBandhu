import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import pg from 'pg';
const root=path.resolve('artifacts/production-release-20261213');
const profile=JSON.parse(fs.readFileSync(path.join(root,'database-profile.json')));
const url=new URL(profile.DATABASE_URL);
if(url.hostname!=='127.0.0.1'||url.port!=='65434'||url.pathname!=='/vb_release_20261213'||url.username!=='postgres')throw Error('Owned local database required');
const container=JSON.parse(execFileSync('docker',['--context','desktop-linux','inspect',profile.containerId],{encoding:'utf8',windowsHide:true}))[0];
if(!container.State.Running||container.Name!=='/vb-stage1-isolated-pg'||container.Config.Labels?.['com.docker.compose.project']!=='vaanibandhu-keploy-isolated')throw Error('Fixture ownership check failed');
const stamp=new Date().toISOString().replace(/[^0-9]/g,''),database='vb_migration_replay_'+stamp;
const ssl={rejectUnauthorized:true,ca:fs.readFileSync(profile.SUPABASE_SSL_ROOT_CERT,'utf8')};
const owner=new pg.Client({connectionString:url.href,ssl});
const report={at:new Date().toISOString(),database,scope:'Fresh local synthetic database; no hosted schema or existing database changed',success:false,migrations:[]};
try{
 await owner.connect();
 if((await owner.query('SELECT 1 FROM pg_database WHERE datname=$1',[database])).rowCount)throw Error('Fresh target unexpectedly exists');
 await owner.query('CREATE DATABASE '+pg.escapeIdentifier(database));
 const cloneUrl=new URL(url);cloneUrl.pathname='/'+database;
 const clone=new pg.Client({connectionString:cloneUrl.href,ssl});
 try{
  await clone.connect();
  for(const file of fs.readdirSync('supabase/migrations').filter(file=>file.endsWith('.sql')).sort()){
   report.phase=file;const sql=fs.readFileSync(path.join('supabase/migrations',file),'utf8');
   await clone.query('BEGIN');
   // Historical migrations record their own version; the runner also supports
   // generated migrations that deliberately leave bookkeeping to the runner.
   try{await clone.query(sql);await clone.query('INSERT INTO vb.schema_migrations(version) VALUES($1) ON CONFLICT(version) DO NOTHING',[file.slice(0,-4)]);await clone.query('COMMIT');}
   catch(error){await clone.query('ROLLBACK');throw error;}
   report.migrations.push({file,sha256:crypto.createHash('sha256').update(sql).digest('hex')});
  }
  report.boundaries=(await clone.query("SELECT (SELECT count(*)::int FROM vb.customer_workspaces) customers,(SELECT count(*)::int FROM vb.users) users,(SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid='vb.customer_workspaces'::regclass) forced_rls,has_function_privilege('anon','vb.bootstrap_contractor_workspace(jsonb,uuid,uuid)','EXECUTE') anon_execute,has_function_privilege('authenticated','vb.bootstrap_contractor_workspace(jsonb,uuid,uuid)','EXECUTE') authenticated_execute,has_function_privilege('vb_runtime','vb.bootstrap_contractor_workspace(jsonb,uuid,uuid)','EXECUTE') runtime_execute,has_table_privilege('vb_runtime','vb.customer_workspaces','UPDATE') runtime_update")).rows[0];
  const expected={customers:0,users:0,forced_rls:true,anon_execute:false,authenticated_execute:false,runtime_execute:true,runtime_update:false};
  if(JSON.stringify(report.boundaries)!==JSON.stringify(expected))throw Error('Fresh migration security or empty-data invariant failed');
  report.success=true;
 }finally{await clone.end();}
}catch(error){report.error={code:error.code||error.name,message:error.message};process.exitCode=1;}
finally{await owner.end();fs.writeFileSync(path.join(root,'migration-replay-'+stamp+'.json'),JSON.stringify(report,null,2),{flag:'wx'});}
console.log(JSON.stringify({success:report.success,migrations:report.migrations.length,phase:report.phase,report:'migration-replay-'+stamp+'.json'}));
