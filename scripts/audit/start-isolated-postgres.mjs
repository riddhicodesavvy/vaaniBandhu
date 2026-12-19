import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import pg from 'pg';

// This bootstrap never reads DATABASE_URL or writes the application's .env.
const runTag=process.env.VB_ISOLATED_RUN_TAG;
if(runTag&&!/^[a-z][a-z0-9-]{0,39}$/.test(runTag))throw Error('Invalid isolated run tag');
const root=path.resolve('artifacts/architecture-verification-20261211/isolated-db-'+(runTag||'verified'));
fs.mkdirSync(root,{recursive:true});
const profileFile=path.join(root,'profile.json');
if(fs.existsSync(profileFile))throw Error('Isolated profile already exists; inspect/reuse it rather than replacing state.');
const name='vb-architecture-isolated-'+(runTag||'verified-20261211'),port=65433,image='vaanibandhu-keploy-postgres:local';
const docker=args=>execFileSync('docker',['--context','desktop-linux',...args],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe']}).trim();
const openssl='C:/Program Files/Git/usr/bin/openssl.exe';
const key=path.join(root,'server.key'),cert=path.join(root,'server.crt');
execFileSync(openssl,['req','-x509','-newkey','rsa:2048','-nodes','-days','7','-keyout',key,'-out',cert,'-subj','/CN=VaaniBandhu isolated PostgreSQL','-addext','subjectAltName=IP:127.0.0.1,DNS:localhost'],{stdio:'ignore',windowsHide:true});
const adminPassword=crypto.randomBytes(32).toString('hex'),runtimePassword=crypto.randomBytes(32).toString('hex');
fs.writeFileSync(path.join(root,'container.env'),'POSTGRES_USER=postgres\nPOSTGRES_DB=vb_architecture\nPOSTGRES_PASSWORD='+adminPassword+'\nPGDATA=/var/lib/postgresql/architecture-data\n',{mode:0o600});
const id=docker(['run','--detach','--rm','--pull=never','--name',name,'--label','com.openai.codex.purpose=vaanibandhu-isolated-architecture-tests','--memory=1g','--cpus=2','--publish','127.0.0.1:'+port+':5432','--env-file',path.join(root,'container.env'),'--tmpfs','/var/lib/postgresql/architecture-data:rw,nosuid,noexec,size=768m','--tmpfs','/run/architecture-tls:rw,nosuid,noexec,size=8m','--mount','type=bind,source='+root+',target=/architecture-bootstrap,readonly','--entrypoint','/bin/sh',image,'-c','cp /architecture-bootstrap/server.key /run/architecture-tls/server.key && cp /architecture-bootstrap/server.crt /run/architecture-tls/server.crt && chmod 600 /run/architecture-tls/server.key && chown postgres:postgres /run/architecture-tls/* && exec docker-entrypoint.sh postgres -c ssl=on -c ssl_cert_file=/run/architecture-tls/server.crt -c ssl_key_file=/run/architecture-tls/server.key']);
const connection=(user,password)=>'postgresql://'+user+':'+password+'@127.0.0.1:'+port+'/vb_architecture';
const profile={DATABASE_URL:connection('postgres',adminPassword),APP_DATABASE_URL:connection('vb_runtime',runtimePassword),SUPABASE_SSL_ROOT_CERT:cert,containerId:id,containerName:name,port};
fs.writeFileSync(profileFile,JSON.stringify(profile,null,2),{mode:0o600});
const ssl={rejectUnauthorized:true,ca:fs.readFileSync(cert,'utf8')};
let admin;
for(let i=0;i<60;i++){
 const client=new pg.Client({connectionString:profile.DATABASE_URL,ssl,connectionTimeoutMillis:1500});
 try{await client.connect();admin=client;break;}catch{await client.end().catch(()=>{});await new Promise(r=>setTimeout(r,500));}
}
if(!admin)throw Error('Isolated PostgreSQL did not become ready; preserve container/profile for diagnosis.');
try{
 await admin.query("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF; END $$");
 const migrations=fs.readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort();
 for(const file of migrations){await admin.query(fs.readFileSync(path.join('supabase/migrations',file),'utf8'));await admin.query('INSERT INTO vb.schema_migrations(version) VALUES($1) ON CONFLICT(version) DO NOTHING',[file.slice(0,-4)]);}
 await admin.query('ALTER ROLE vb_runtime WITH LOGIN PASSWORD '+pg.escapeLiteral(runtimePassword));
 const runtime=new pg.Client({connectionString:profile.APP_DATABASE_URL,ssl,connectionTimeoutMillis:5000});
 try{await runtime.connect();const facts=(await runtime.query("SELECT current_database() database,current_user role,version() version,(SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) ssl")).rows[0];const result={at:new Date().toISOString(),containerId:id,containerName:name,address:'127.0.0.1',port,image,migrations:migrations.length,...facts,sharedDatabaseUsed:false,temporaryDatabase:true};fs.writeFileSync(path.join(root,'verification.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));}finally{await runtime.end();}
}catch(error){fs.writeFileSync(path.join(root,'failure.json'),JSON.stringify({at:new Date().toISOString(),code:error.code||error.name,message:'Bootstrap failed; private profile and container preserved. No shared database was accessed.'}));console.error('Isolated bootstrap failed: '+(error.code||error.name));process.exitCode=1;}
finally{await admin.end();}
