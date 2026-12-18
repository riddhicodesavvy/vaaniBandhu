import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import pg from 'pg';

// Preserve the synthetic fixture after verification. Never overwrite a backup,
// rotate credentials, contact hosted databases or reset usage ledgers.
const base=path.resolve('artifacts/production-release-20261213');
const profile=JSON.parse(fs.readFileSync(path.join(base,'database-profile.json')));
const target=new URL(profile.DATABASE_URL);
if(target.hostname!=='127.0.0.1'||target.port!=='65434'||target.pathname!=='/vb_release_20261213'||target.username!=='postgres')throw Error('Owned local fixture only');
const container=JSON.parse(execFileSync('docker',['--context','desktop-linux','inspect',profile.containerId],{encoding:'utf8',windowsHide:true}))[0];
if(!container.State.Running||container.Name!=='/vb-stage1-isolated-pg'||container.Config.Labels?.['com.docker.compose.project']!=='vaanibandhu-keploy-isolated')throw Error('Fixture ownership mismatch');
const at=new Date(),stamp=at.toISOString().replace(/[^0-9]/g,''),file=path.join(base,'fixture-checkpoint-'+stamp+'.dump');
const db=new pg.Client({connectionString:target.href,ssl:{rejectUnauthorized:true,ca:fs.readFileSync(profile.SUPABASE_SSL_ROOT_CERT,'utf8')}});
const report={at:at.toISOString(),scope:'Local synthetic fixture checkpoint only;not hosted backup/PITR certification',success:false,file:path.basename(file)};
try{
 await db.connect();await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 const snapshot=(await db.query('SELECT pg_export_snapshot() snapshot')).rows[0].snapshot;
 report.tables=(await db.query("SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='vb' AND c.relkind IN ('r','p') ORDER BY relname")).rows;
 report.migrations=(await db.query('SELECT version FROM vb.schema_migrations ORDER BY version')).rows.map(row=>row.version);
 report.tableContents=[];
 for(const table of report.tables){
  const row=(await db.query('SELECT count(*)::text count,md5(COALESCE(string_agg(row_to_json(t)::text,\'\' ORDER BY row_to_json(t)::text),\'\')) digest FROM vb.'+pg.escapeIdentifier(table.relname)+' t')).rows[0];
  report.tableContents.push({table:table.relname,...row});
 }
 const fd=fs.openSync(file,'wx',0o600);
 try{execFileSync('docker',['--context','desktop-linux','exec',profile.containerId,'pg_dump','-U','postgres','-Fc','--snapshot='+snapshot,'vb_release_20261213'],{stdio:['ignore',fd,'pipe'],windowsHide:true,timeout:120000});}finally{fs.closeSync(fd);}
 await db.query('COMMIT');
 report.bytes=fs.statSync(file).size;report.sha256=createHash('sha256').update(fs.readFileSync(file)).digest('hex');
 if(report.bytes<1000)throw Error('Unexpected empty archive');
 report.success=true;
}catch(error){await db.query('ROLLBACK').catch(()=>{});report.error={code:error.code||error.name};process.exitCode=1;}
finally{await db.end();fs.writeFileSync(path.join(base,'fixture-checkpoint-'+stamp+'.json'),JSON.stringify(report,null,2),{flag:'wx',mode:0o600});}
console.log(JSON.stringify({success:report.success,tables:report.tables?.length,migrations:report.migrations?.length,bytes:report.bytes,file:report.file,error:report.error}));
