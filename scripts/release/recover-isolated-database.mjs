import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import pg from 'pg';

// This deliberately cannot replace an existing database or rewrite old evidence.
const root=path.resolve('artifacts/production-release-20261213');
const profile=JSON.parse(fs.readFileSync(path.join(root,'database-profile.json')));
const database='vb_release_20261213';
const urls=['DATABASE_URL','APP_DATABASE_URL'].map(key=>new URL(profile[key]));
if(urls.some(url=>url.hostname!=='127.0.0.1'||url.port!=='65434'||url.pathname!=='/'+database)||urls[0].username!=='postgres'||urls[1].username!=='vb_runtime')throw Error('Unexpected recovery target');
const container=JSON.parse(execFileSync('docker',['--context','desktop-linux','inspect',profile.containerId],{encoding:'utf8',windowsHide:true}))[0];
if(!container.State.Running||container.Name!=='/vb-stage1-isolated-pg'||container.Config.Labels?.['com.docker.compose.project']!=='vaanibandhu-keploy-isolated')throw Error('Fixture ownership check failed');
const ssl={rejectUnauthorized:true,ca:fs.readFileSync(profile.SUPABASE_SSL_ROOT_CERT,'utf8')};
const ownerUrl=new URL(urls[0]);ownerUrl.pathname='/postgres';
const owner=new pg.Client({connectionString:ownerUrl.href,ssl});
const stamp=new Date().toISOString().replace(/[^0-9]/g,'');
const report={at:new Date().toISOString(),database,containerId:profile.containerId,reason:'Owned fixture PGDATA is tmpfs; synthetic release database absent after restart',created:false,migrations:[],restoredFromBackup:false,sharedDatabaseAccessed:false};
try{
 await owner.connect();
 const exists=(await owner.query('SELECT 1 FROM pg_database WHERE datname=$1',[database])).rowCount;
 const resume=process.argv.includes('--resume-created-schema');
 if(exists&&!resume)throw Error('Database exists: refusing recovery or reset');
 if(resume){
  const previous=fs.readdirSync(root).filter(file=>/^database-recovery-\d+\.json$/.test(file)).sort().at(-1);
  const evidence=previous&&JSON.parse(fs.readFileSync(path.join(root,previous)));
  if(!exists||!evidence?.created||evidence.success||evidence.error?.code!=='28P01'||evidence.migrations?.length!==44)throw Error('No matching interrupted schema recovery');
  report.resumedFrom=previous;
 }else{await owner.query('CREATE DATABASE '+pg.escapeIdentifier(database));report.created=true;}
 const admin=new pg.Client({connectionString:urls[0].href,ssl});
 try{
  await admin.connect();
  if(resume&&(await admin.query('SELECT count(*)::int n FROM vb.users')).rows[0].n!==0)throw Error('Interrupted schema contains identities; inspect manually');
  for(const file of fs.readdirSync('supabase/migrations').filter(file=>file.endsWith('.sql')).sort()){
   const sql=fs.readFileSync(path.join('supabase/migrations',file),'utf8');
   if(!resume){await admin.query(sql);await admin.query('INSERT INTO vb.schema_migrations(version) VALUES($1) ON CONFLICT(version) DO NOTHING',[file.slice(0,-4)]);}
   else if(!(await admin.query('SELECT 1 FROM vb.schema_migrations WHERE version=$1',[file.slice(0,-4)])).rowCount)throw Error('Incomplete interrupted schema');
   report.migrations.push({file,sha256:crypto.createHash('sha256').update(sql).digest('hex')});
  }
 }finally{await admin.end();}
 // A freshly migrated role has no password. Reapply the already recorded local
 // test credential only when none exists; never rotate an existing credential.
 const role=(await owner.query("SELECT rolpassword IS NULL missing FROM pg_authid WHERE rolname='vb_runtime'")).rows[0];
 if(role?.missing){await owner.query('ALTER ROLE vb_runtime PASSWORD '+pg.escapeLiteral(decodeURIComponent(urls[1].password)));report.existingLocalCredentialReapplied=true;}
 const runtime=new pg.Client({connectionString:urls[1].href,ssl});
 try{
  await runtime.connect();report.runtime=(await runtime.query("SELECT current_database() database,current_user role,(SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) ssl,(SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) bypassrls,(SELECT rolsuper FROM pg_roles WHERE rolname=current_user) superuser")).rows[0];
  if(!runtime.connection.stream.authorized||!report.runtime.ssl||report.runtime.bypassrls||report.runtime.superuser)throw Error('Restricted TLS connection failed');
 }finally{await runtime.end();}
 const backup=path.join(root,'database-recovered-'+stamp+'.dump');const fd=fs.openSync(backup,'wx',0o600);
 try{execFileSync('docker',['--context','desktop-linux','exec',profile.containerId,'pg_dump','-U','postgres','-Fc',database],{stdio:['ignore',fd,'pipe'],windowsHide:true});}finally{fs.closeSync(fd);}
 report.backup={file:path.basename(backup),bytes:fs.statSync(backup).size,sha256:crypto.createHash('sha256').update(fs.readFileSync(backup)).digest('hex'),scope:'Schema baseline; fresh synthetic tenant data is seeded per batch, not recovered'};
 report.success=true;
}catch(error){report.success=false;report.error={name:error.name,code:error.code||null,message:error.message};process.exitCode=1;}
finally{await owner.end();fs.writeFileSync(path.join(root,'database-recovery-'+stamp+'.json'),JSON.stringify(report,null,2),{flag:'wx'});}
console.log(JSON.stringify({database,created:report.created,success:report.success,migrations:report.migrations.length,backupBytes:report.backup?.bytes}));
