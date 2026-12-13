import fs from 'node:fs';
import pg from 'pg';
import {closePool} from '../../server/db.ts';
const env=process.env,target=new URL(env.DATABASE_URL||'invalid:');
if(env.NODE_ENV!=='test'||env.VB_RELEASE_TEST_AUTH!=='true'||env.VB_RELEASE_MULTISITE!=='true'||env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099'||env.FIREBASE_PROJECT_ID!=='demo-vaanibandhu-release'||target.hostname!=='127.0.0.1'||target.port!=='65434'||target.pathname!=='/vb_release_20261213'||target.username!=='postgres'||!(globalThis as any)[Symbol.for('vaanibandhu.offlineNetworkBlocked')])throw Error('Owned isolated multi-site fixture required');
process.argv.push('--historical-fixture-only');
try{
 const directory='.secrets/release-multisite';if(fs.existsSync(directory))throw Error('Fresh per-file multisite fixture directory required');
 const {seedDemo}=await import('../seed-demo.ts');
 await seedDemo({credentialFile:directory+'/base-accounts.json',fixtureFile:'artifacts/release-multisite-fixture.json',fixtureIdentities:[['contractor','contractor','Meera Sen','en',''],['rahul-painter','worker','Rahul Sharma','hi','Painter'],['rahul-electrician','worker','Rahul Kumar','hi','Electrician'],['bijoy','worker','Bijoy','bn','Mason'],['kavya','worker','Kavya','ta','Carpenter'],['other-contractor','contractor','Separate Supervisor','en','']]});
 const fixture=JSON.parse(fs.readFileSync('artifacts/release-multisite-fixture.json','utf8'));
 fs.writeFileSync(directory+'/base-state.json',JSON.stringify({organizationId:fixture.organizationId,siteId:fixture.siteId}),{mode:0o600});
 const db=new pg.Client({connectionString:env.DATABASE_URL,ssl:{rejectUnauthorized:true,ca:fs.readFileSync(env.SUPABASE_SSL_ROOT_CERT!,'utf8')}});
 try{await db.connect();await db.query("UPDATE vb.sites SET name='Sunrise Courtyard Residential Project',city='Chennai',state='Tamil Nadu',country='India' WHERE id=$1 AND organization_id=$2",[fixture.siteId,fixture.organizationId]);}finally{await db.end();}
 await import('../seed-multisite.ts');
}finally{await closePool();}
