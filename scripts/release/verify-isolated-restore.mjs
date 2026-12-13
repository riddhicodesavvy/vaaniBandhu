import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import pg from 'pg';

// Logical restore rehearsal for the owned synthetic database only. Neither the
// source nor a pre-existing database is replaced; cloud recovery is a separate gate.
const root=path.resolve('artifacts/production-release-20261213');
const profile=JSON.parse(fs.readFileSync(path.join(root,'database-profile.json')));
const source=new URL(profile.DATABASE_URL),runtimeUrl=new URL(profile.APP_DATABASE_URL);
if(source.hostname!=='127.0.0.1'||source.port!=='65434'||source.pathname!=='/vb_release_20261213'||source.username!=='postgres'||runtimeUrl.username!=='vb_runtime')throw Error('Owned synthetic target required');
const docker=['--context','desktop-linux'];
const container=JSON.parse(execFileSync('docker',[...docker,'inspect',profile.containerId],{encoding:'utf8',windowsHide:true}))[0];
if(!container.State.Running||container.Name!=='/vb-stage1-isolated-pg'||container.Config.Labels?.['com.docker.compose.project']!=='vaanibandhu-keploy-isolated')throw Error('Fixture ownership check failed');
const ssl={rejectUnauthorized:true,ca:fs.readFileSync(profile.SUPABASE_SSL_ROOT_CERT,'utf8')};
const stamp=new Date().toISOString().replace(/[^0-9]/g,''),restoreDatabase='vb_release_20261213_restore_'+stamp;
const backup=path.join(root,'restore-rehearsal-'+stamp+'.dump');
const report={at:new Date().toISOString(),sourceDatabase:source.pathname.slice(1),restoreDatabase,scope:'Local synthetic PostgreSQL logical backup/restore; not managed production PITR or cloud disaster recovery',sourceChanged:false,existingDatabaseReplaced:false,tableResults:[],success:false};
const owner=new pg.Client({connectionString:source.href,ssl}),started=performance.now();
const tableEvidence=async(client,tables)=>{
 const evidence=[];
 for(const table of tables){
  const name=pg.escapeIdentifier('vb')+'.'+pg.escapeIdentifier(table);
  const row=(await client.query('SELECT count(*)::text count,md5(COALESCE(string_agg(row_to_json(t)::text,\'\' ORDER BY row_to_json(t)::text),\'\')) digest FROM '+name+' t')).rows[0];
  evidence.push({table,...row});
 }return evidence;
};
const schemaEvidence=async(client)=>{
 const tables=(await client.query("SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='vb' AND c.relkind IN ('r','p') ORDER BY c.relname")).rows;
 const policies=(await client.query("SELECT tablename,policyname,permissive,roles,cmd,qual,with_check FROM pg_policies WHERE schemaname='vb' ORDER BY tablename,policyname")).rows;
 // PostgreSQL's pretty deparser canonicalizes redundant Boolean parentheses
 // introduced by dump/restore, without stripping operators or literal values.
 const constraints=(await client.query("SELECT c.relname,k.conname,pg_get_constraintdef(k.oid,true) definition FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='vb' ORDER BY c.relname,k.conname")).rows;
 return {tables,policyCount:policies.length,constraintCount:constraints.length,constraintRepresentation:'PostgreSQL pg_get_constraintdef(oid,true)',digest:crypto.createHash('sha256').update(JSON.stringify({tables,policies,constraints})).digest('hex')};
};
try{
 await owner.connect();await owner.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 const snapshot=(await owner.query('SELECT pg_export_snapshot() snapshot')).rows[0].snapshot;
 const schema=await schemaEvidence(owner),tables=schema.tables.map(row=>row.relname);
 const before=await tableEvidence(owner,tables);report.sourceSchema=schema;
 const fd=fs.openSync(backup,'wx',0o600);
 try{execFileSync('docker',[...docker,'exec',profile.containerId,'pg_dump','-U','postgres','-Fc','--snapshot='+snapshot,source.pathname.slice(1)],{stdio:['ignore',fd,'pipe'],windowsHide:true});}finally{fs.closeSync(fd);}
 await owner.query('COMMIT');
 report.backup={file:path.basename(backup),bytes:fs.statSync(backup).size,sha256:crypto.createHash('sha256').update(fs.readFileSync(backup)).digest('hex')};
 if((await owner.query('SELECT 1 FROM pg_database WHERE datname=$1',[restoreDatabase])).rowCount)throw Error('Restore target exists');
 await owner.query('CREATE DATABASE '+pg.escapeIdentifier(restoreDatabase));
 const input=fs.openSync(backup,'r');
 try{execFileSync('docker',[...docker,'exec','-i',profile.containerId,'pg_restore','-U','postgres','--exit-on-error','--no-owner','--dbname='+restoreDatabase],{stdio:[input,'ignore','pipe'],windowsHide:true});}finally{fs.closeSync(input);}
 const cloneUrl=new URL(source);cloneUrl.pathname='/'+restoreDatabase;
 const clone=new pg.Client({connectionString:cloneUrl.href,ssl});
 try{
  await clone.connect();report.restoredSchema=await schemaEvidence(clone);
  const after=await tableEvidence(clone,tables);
  report.tableResults=before.map((row,index)=>({...row,restoredCount:after[index].count,matches:row.count===after[index].count&&row.digest===after[index].digest}));
  if(report.tableResults.some(row=>!row.matches)||report.sourceSchema.digest!==report.restoredSchema.digest)throw Error('Restore content or RLS/constraint mismatch');
 }finally{await clone.end();}
 runtimeUrl.pathname='/'+restoreDatabase;
 const runtime=new pg.Client({connectionString:runtimeUrl.href,ssl});
 try{
  await runtime.connect();report.runtime=(await runtime.query("SELECT current_user role,(SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) ssl,(SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) bypassrls,(SELECT rolsuper FROM pg_roles WHERE rolname=current_user) superuser,(SELECT count(*)::int FROM vb.wages) unscopedWageRows")).rows[0];
  if(!runtime.connection.stream.authorized||!report.runtime.ssl||report.runtime.superuser||report.runtime.bypassrls||report.runtime.unscopedwagerows!==0)throw Error('Restored runtime/TLS/unscoped RLS check failed');
 }finally{await runtime.end();}
 report.success=true;
}catch(error){report.error={code:error.code||error.name,message:error.message};process.exitCode=1;}
finally{await owner.end();report.durationMs=Math.round(performance.now()-started);fs.writeFileSync(path.join(root,'restore-rehearsal-'+stamp+'.json'),JSON.stringify(report,null,2),{flag:'wx'});}
console.log(JSON.stringify({success:report.success,tables:report.tableResults.length,matchedTables:report.tableResults.filter(row=>row.matches).length,backupBytes:report.backup?.bytes,durationMs:report.durationMs,report:'restore-rehearsal-'+stamp+'.json'}));
