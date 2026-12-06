import fs from 'node:fs';
import pg from 'pg';
import {env,ssl} from '../server/config.ts';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';

export async function inventory(){
 if(fs.readFileSync('supabase/.temp/project-ref','utf8').trim()!=='kqbfsbnuvmjahnrrkexf')throw Error('Unexpected linked project');
 const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
 const permanent=new Set(accounts.map((a:any)=>a.firebaseUid));
 const classify=(uid:string,email='')=>permanent.has(uid)?'permanent demonstration':/^(vb-demo-|vb-v2-)/.test(uid)?'obsolete fictional demonstration':/^(vb-|test-|audit-)/.test(uid)?'historical test/audit fixture':email.endsWith('.gserviceaccount.com')?'service account':'unknown/non-demo (preserve; administrative status requires owner review)';
 const db=new pg.Client({connectionString:env.DATABASE_URL,ssl,connectionTimeoutMillis:10000});await db.connect();
 try{
  await db.query('BEGIN READ ONLY');
  const result:any={capturedAt:new Date().toISOString(),readOnly:true,organizations:(await db.query('SELECT * FROM vb.organizations ORDER BY id')).rows,sites:(await db.query('SELECT * FROM vb.sites ORDER BY id')).rows,users:(await db.query('SELECT id,firebase_uid,status,locale FROM vb.users ORDER BY id')).rows.map(u=>({...u,classification:classify(u.firebase_uid)})),memberships:(await db.query('SELECT * FROM vb.organization_memberships ORDER BY organization_id,user_id')).rows,siteMemberships:(await db.query('SELECT * FROM vb.site_memberships ORDER BY organization_id,user_id')).rows,facilityMemberships:(await db.query('SELECT * FROM vb.facility_memberships ORDER BY organization_id,user_id')).rows,recordCounts:{},firebaseUsers:[]};
  const tables=(await db.query("SELECT table_name FROM information_schema.columns WHERE table_schema='vb' AND column_name='organization_id' ORDER BY table_name")).rows;
  for(const {table_name} of tables){if(!/^[a-z_]+$/.test(table_name))throw Error('Unexpected table');result.recordCounts[table_name]=(await db.query(`SELECT organization_id,count(*)::int AS count FROM vb.${table_name} GROUP BY organization_id ORDER BY organization_id`)).rows;}
  await db.query('COMMIT');
  let pageToken:string|undefined;do{const page=await firebaseAdminAuth().listUsers(1000,pageToken);for(const u of page.users)result.firebaseUsers.push({uid:u.uid,email:u.email,displayName:u.displayName,disabled:u.disabled,classification:classify(u.uid,u.email),administrativeClaimsPresent:!!u.customClaims&&Object.keys(u.customClaims).length>0,disposition:permanent.has(u.uid)?'Keep active in permanent demo':/^(vb-demo-|vb-v2-)/.test(u.uid)?'Preserve historical fixture outside permanent demo; omit from permanent presets/navigation':'Preserve; never delete automatically'});pageToken=page.pageToken;}while(pageToken);
  const credential=env.GOOGLE_APPLICATION_CREDENTIALS?JSON.parse(fs.readFileSync(env.GOOGLE_APPLICATION_CREDENTIALS,'utf8')):null;
  result.configuredServerIdentities=[{kind:'Firebase Admin service account',email:credential?.client_email||env.FIREBASE_CLIENT_EMAIL,projectId:credential?.project_id||env.FIREBASE_PROJECT_ID,disposition:'Preserve server credential; never a demo login candidate'},{kind:'restricted database runtime',role:env.APP_DATABASE_URL?new URL(env.APP_DATABASE_URL).username:null,disposition:'Preserve; not a Firebase login'}];
  fs.mkdirSync('.secrets/permanent-demo',{recursive:true});fs.writeFileSync('.secrets/permanent-demo/inventory.json',JSON.stringify(result,null,2),{mode:0o600});
  console.log(JSON.stringify({organizations:result.organizations.length,sites:result.sites.length,databaseUsers:result.users.length,firebaseUsers:result.firebaseUsers.length,permanent:result.firebaseUsers.filter((u:any)=>u.classification==='permanent demonstration').length,inventory:'.secrets/permanent-demo/inventory.json',changes:0}));return result;
 }finally{await db.end();}
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/demo-inventory.ts'))inventory().catch(e=>{console.error('Inventory failed: '+(e.code||e.name));process.exitCode=1;});
