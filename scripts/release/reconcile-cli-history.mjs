import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import pg from 'pg';
const root=path.resolve('artifacts/production-release-20261213'),profile=JSON.parse(fs.readFileSync(path.join(root,'database-profile.json')));
const target=new URL(profile.DATABASE_URL);
if(target.hostname!=='127.0.0.1'||target.port!=='65434'||target.pathname!=='/vb_release_20261213'||target.username!=='postgres')throw Error('Owned local release database only');
const baseline=JSON.parse(fs.readFileSync(path.join(root,'database-verification.json'))).migrations;
const files=fs.readdirSync('supabase/migrations').filter(file=>file.endsWith('.sql')).sort();
if(files.length!==baseline.length||files.some(file=>baseline.find(row=>row.file===file)?.sha256!==crypto.createHash('sha256').update(fs.readFileSync(path.join('supabase/migrations',file))).digest('hex')))throw Error('Baseline migration hashes differ; inspect instead of repairing history');
const db=new pg.Client({connectionString:target.href,ssl:{rejectUnauthorized:true,ca:fs.readFileSync(profile.SUPABASE_SSL_ROOT_CERT,'utf8')}});
try{
 await db.connect();const applied=(await db.query('SELECT version FROM vb.schema_migrations ORDER BY version')).rows.map(row=>row.version);
 if(JSON.stringify(applied)!==JSON.stringify(files.map(file=>file.slice(0,-4))))throw Error('Application migration ledger differs from the preserved baseline');
 const exists=(await db.query("SELECT to_regclass('supabase_migrations.schema_migrations') table_name")).rows[0].table_name;
 const before=exists?(await db.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(row=>row.version):[];
 const versions=files.map(file=>file.slice(0,14));if(before.some(version=>!versions.includes(version)))throw Error('Unknown CLI migration history; refusing to modify it');
 const missing=versions.filter(version=>!before.includes(version));
 const report={at:new Date().toISOString(),database:target.pathname.slice(1),verifiedMigrationHashes:baseline,before,missing,existingMarkersRewritten:false,providerLedgersChanged:false};
 fs.writeFileSync(path.join(root,'cli-history-before-'+Date.now()+'.json'),JSON.stringify(report,null,2),{flag:'wx'});
 if(missing.length){const password=decodeURIComponent(target.password);target.password='';target.searchParams.set('sslmode','verify-full');execFileSync(process.execPath,['node_modules/supabase/dist/supabase.js','migration','repair',...missing,'--status','applied','--remote='+target.href,'--yes'],{env:{...process.env,PGPASSWORD:password,PGSSLROOTCERT:profile.SUPABASE_SSL_ROOT_CERT},stdio:['ignore','pipe','pipe'],windowsHide:true,timeout:60000});}
 const after=(await db.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows.map(row=>row.version);
 if(JSON.stringify(after)!==JSON.stringify(versions))throw Error('CLI history verification failed');
 console.log(JSON.stringify({verifiedSourceHashes:files.length,existingMarkers:before.length,addedMarkers:missing.length,verifiedMarkers:after.length,sharedDatabaseAccessed:false}));
}finally{await db.end();}
