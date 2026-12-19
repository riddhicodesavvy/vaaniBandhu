import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import pg from 'pg';

const root=path.resolve('artifacts/production-release-20261213');
fs.mkdirSync(root,{recursive:true});
const profileFile=path.join(root,'database-profile.json');
if(fs.existsSync(profileFile))throw Error('Release database profile already exists; inspect and reuse it, never reset it.');
const prior=JSON.parse(fs.readFileSync('artifacts/stage1-pg/profile.json','utf8').replace(/^\uFEFF/,''));
const adminUrl=new URL(prior.DATABASE_URL),runtimeUrl=new URL(prior.APP_DATABASE_URL);
for(const url of [adminUrl,runtimeUrl])if(url.hostname!=='127.0.0.1'||url.port!=='65434'||url.pathname!=='/vb_stage1')throw Error('Refusing an unexpected bootstrap database');
if(adminUrl.username!=='postgres'||runtimeUrl.username!=='vb_runtime')throw Error('Unexpected bootstrap roles');
const container=JSON.parse(execFileSync('docker',['--context','desktop-linux','inspect',prior.containerId],{encoding:'utf8',windowsHide:true}))[0];
if(!container.State.Running||container.Name!=='/vb-stage1-isolated-pg'||container.Config.Labels?.['com.docker.compose.project']!=='vaanibandhu-keploy-isolated')throw Error('Existing fixture ownership/running check failed');
const ssl={rejectUnauthorized:true,ca:fs.readFileSync(prior.SUPABASE_SSL_ROOT_CERT,'utf8')};
const owner=new pg.Client({connectionString:adminUrl.href,ssl,connectionTimeoutMillis:10000});
let created=false,phase='connect';
const database='vb_release_20261213';
try{
 await owner.connect();
 const exists=(await owner.query('SELECT 1 FROM pg_database WHERE datname=$1',[database])).rowCount;
 if(exists)throw Error('Release database already exists without a profile; inspect it rather than replacing it.');
 phase='create isolated database';
 await owner.query('CREATE DATABASE '+pg.escapeIdentifier(database));created=true;
 await owner.query('COMMENT ON DATABASE '+pg.escapeIdentifier(database)+' IS '+pg.escapeLiteral('VaaniBandhu production-release isolated verification; created '+new Date().toISOString()));
 adminUrl.pathname='/'+database;runtimeUrl.pathname='/'+database;
 const admin=new pg.Client({connectionString:adminUrl.href,ssl,connectionTimeoutMillis:10000});
 try{
  await admin.connect();
  const migrations=fs.readdirSync('supabase/migrations').filter(file=>file.endsWith('.sql')).sort();
  const hashes=[];
  for(const file of migrations){phase='migration '+file;const sql=fs.readFileSync(path.join('supabase/migrations',file),'utf8');await admin.query(sql);await admin.query('INSERT INTO vb.schema_migrations(version) VALUES($1) ON CONFLICT(version) DO NOTHING',[file.slice(0,-4)]);hashes.push({file,sha256:crypto.createHash('sha256').update(sql).digest('hex')});}
  const runtime=new pg.Client({connectionString:runtimeUrl.href,ssl,connectionTimeoutMillis:10000});
  try{
   phase='restricted role and TLS verification';await runtime.connect();
   const facts=(await runtime.query("SELECT current_database() database,current_user role,(SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) ssl,(SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) bypassrls,(SELECT rolsuper FROM pg_roles WHERE rolname=current_user) superuser")).rows[0];
   if(facts.role!=='vb_runtime'||!facts.ssl||facts.bypassrls||facts.superuser||!runtime.connection.stream.authorized)throw Error('Restricted-role/TLS check failed');
   const profile={DATABASE_URL:adminUrl.href,APP_DATABASE_URL:runtimeUrl.href,SUPABASE_SSL_ROOT_CERT:prior.SUPABASE_SSL_ROOT_CERT,containerId:prior.containerId,containerName:prior.containerName,database,port:65434};
   fs.writeFileSync(profileFile,JSON.stringify(profile,null,2),{mode:0o600});
   const proof={at:new Date().toISOString(),containerId:prior.containerId,database,...facts,migrations:hashes,priorDatabasePreserved:true,sharedDatabaseAccessed:false};
   fs.writeFileSync(path.join(root,'database-verification.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify({database,role:facts.role,ssl:facts.ssl,bypassrls:facts.bypassrls,migrations:hashes.length,priorDatabasePreserved:true}));
  }finally{await runtime.end();}
 }finally{await admin.end();}
}catch(error){fs.writeFileSync(path.join(root,'database-preparation-failure.json'),JSON.stringify({at:new Date().toISOString(),phase,code:error.code||error.name,created,privateProfileWritten:fs.existsSync(profileFile),cleanup:'No database removed; inspect failed setup in place.'},null,2));console.error('Isolated release setup failed at '+phase+' ('+(error.code||error.name)+'); private state preserved.');process.exitCode=1;}
finally{await owner.end();}
