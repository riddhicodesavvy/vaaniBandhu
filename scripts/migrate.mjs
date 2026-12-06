import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import pg from 'pg';
import {parse} from 'dotenv';
const env=parse(fs.readFileSync('.env'));
const ref=fs.readFileSync('supabase/.temp/project-ref','utf8').trim();
if(ref!=='kqbfsbnuvmjahnrrkexf')throw new Error('Refusing unexpected linked project');
const db=new pg.Client({connectionString:env.DATABASE_URL,ssl:{rejectUnauthorized:true,ca:fs.readFileSync(env.SUPABASE_SSL_ROOT_CERT,'utf8')},connectionTimeoutMillis:10000});
try{
 await db.connect();
 const existing=await db.query("SELECT to_regclass('vb.schema_migrations') AS ledger");
 const applied=existing.rows[0].ledger?(await db.query('SELECT version FROM vb.schema_migrations')).rows.map(x=>x.version):[];
 const files=fs.readdirSync('supabase/migrations').filter(x=>x.endsWith('.sql')).sort();
 for(const file of files){
  const version=file.replace(/\.sql$/,'');
  if(applied.includes(version)){console.log('Already applied '+file);continue;}
  await db.query('BEGIN');
  try{await db.query(fs.readFileSync(path.join('supabase/migrations',file),'utf8'));await db.query('INSERT INTO vb.schema_migrations(version) VALUES($1) ON CONFLICT DO NOTHING',[version]);await db.query('COMMIT');console.log('Applied '+file);}
  catch(error){await db.query('ROLLBACK');throw error;}
 }
 if(!env.APP_DATABASE_URL){
  const password=randomBytes(32).toString('hex');
  await db.query(`ALTER ROLE vb_runtime PASSWORD '${password}'`);
  const url=new URL(env.DATABASE_URL);url.username='vb_runtime';url.password=password;
  let local=fs.readFileSync('.env','utf8');
  local=/^APP_DATABASE_URL=.*$/m.test(local)?local.replace(/^APP_DATABASE_URL=.*$/m,()=>`APP_DATABASE_URL=${url}`):local+`\nAPP_DATABASE_URL=${url}\n`;
  if(!/^INTERNAL_SIGNING_KEY=.+$/m.test(local))local=local.replace(/^INTERNAL_SIGNING_KEY=.*\r?\n?/m,'')+`\nINTERNAL_SIGNING_KEY=${randomBytes(32).toString('hex')}\n`;
  fs.writeFileSync('.env',local,{mode:0o600});
  console.log('Provisioned restricted runtime database credential locally; no secret values displayed.');
 }
}catch(error){console.error('Migration failed: '+(error.code||error.name));process.exitCode=1;}
finally{await db.end().catch(()=>{});}
