// Historical fixture implementation. The permanent demo has one authoritative seed.
if(!process.argv.includes('--historical-fixture-only'))throw Error('Historical fixture seed is retired. Use npm run demo:seed.');
import fs from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import pg from 'pg';
import {env,ssl} from '../server/config.ts';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';
const namespace=env.VB_RELEASE_FIXTURE_NAMESPACE||'';
if(namespace&&(env.NODE_ENV!=='test'||env.VB_RELEASE_TEST_AUTH!=='true'||env.FIREBASE_PROJECT_ID!=='demo-vaanibandhu-release'||!/^[a-f0-9]{16}$/.test(namespace)))throw Error('Release fixture namespace is test-only');
export const demoId=(value:string)=>{const h=createHash('sha256').update('vaanibandhu-demo:'+namespace+value).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
type Account={key:string;role:string;name:string;locale:string;trade?:string;email:string;password:string;firebaseUid:string;userId:string};
const identities=[['contractor','contractor','Meera Sen','en',''],['rahul-painter','worker','Rahul','hi','Painter'],['rahul-electrician','worker','Rahul','hi','Electrician'],['asha','worker','Asha','ta','Mason'],['bijoy','worker','Bijoy','bn','Carpenter'],['hospital','hospital','Dr. Leela (simulated)','en',''],['other-contractor','contractor','Other Site Supervisor','en','']];
export async function seedDemo(options:{credentialFile?:string;fixtureFile?:string;extraIdentities?:string[][];fixtureIdentities?:string[][]}={}){
 if(options.extraIdentities?.length&&!namespace)throw Error('Additional release identities require the guarded test namespace');
 if(options.fixtureIdentities&&!namespace)throw Error('Custom release identities require the guarded test namespace');
 const credentialFile=options.credentialFile||'.secrets/demo-accounts.json';
 const prior:Account[]=fs.existsSync(credentialFile)?JSON.parse(fs.readFileSync(credentialFile,'utf8')).accounts:[];
 const auth=firebaseAdminAuth(),accounts:Account[]=[];
 for(const [key,role,name,locale,trade]of [...(options.fixtureIdentities||identities),...(options.extraIdentities||[])]){
  const existing=prior.find(x=>x.key===key);
  const account:Account=existing??{key,role,name,locale,trade,email:`${namespace?namespace+'-':''}${key}@demo.vaanibandhu.invalid`,password:randomBytes(24).toString('base64url'),firebaseUid:'vb-demo-'+namespace+key,userId:demoId('user:'+key)};
  try{const user=await auth.getUser(account.firebaseUid);if(user.email!==account.email)throw new Error('Demo UID is occupied by a different account');if(!existing)await auth.updateUser(account.firebaseUid,{password:account.password});}
  catch(error){if((error as {code?:string}).code==='auth/user-not-found')await auth.createUser({uid:account.firebaseUid,email:account.email,password:account.password,displayName:account.name,emailVerified:true});else throw error;}
  accounts.push(account);
 }
 fs.mkdirSync(credentialFile.slice(0,credentialFile.lastIndexOf('/')),{recursive:true});fs.writeFileSync(credentialFile,JSON.stringify({project:env.FIREBASE_PROJECT_ID,accounts},null,2),{mode:0o600});
 const db=new pg.Client({connectionString:env.DATABASE_URL,ssl});await db.connect();
 const org=demoId('org:main'),site=demoId('site:main'),facility=demoId('facility:main'),otherOrg=demoId('org:other'),otherSite=demoId('site:other');
 try{
  await db.query('BEGIN');
  for(const a of accounts)await db.query('INSERT INTO vb.users(id,firebase_uid,locale) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[a.userId,a.firebaseUid,a.locale]);
  for(const [id,name]of [[org,'VaaniBandhu Fictional Construction'],[otherOrg,'Separate Tenant — Isolation Test']])await db.query('INSERT INTO vb.organizations(id,name) VALUES($1,$2) ON CONFLICT DO NOTHING',[id,name]);
  await db.query('INSERT INTO vb.facilities(id,organization_id,name,facility_code,capabilities) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[facility,org,'Lotus Hospital — SIMULATED','SIM-LOTUS',JSON.stringify(['simulated coordination only'])]);
  for(const [id,organization,name,defaultFacility]of [[site,org,'Riverbend Construction Site',facility],[otherSite,otherOrg,'Isolated Demonstration Site',null]])await db.query('INSERT INTO vb.sites(id,organization_id,name,address,default_facility_id) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[id,organization,name,'Fictional demonstration location',defaultFacility]);
  for(const a of accounts){
   const organization=a.key==='other-contractor'?otherOrg:org,scopeSite=a.key==='other-contractor'?otherSite:site;
   await db.query("INSERT INTO vb.organization_memberships(organization_id,user_id,role,approved_at) VALUES($1,$2,$3,now()) ON CONFLICT DO NOTHING",[organization,a.userId,a.role]);
   if(a.role==='hospital'){
    await db.query('INSERT INTO vb.facility_memberships(organization_id,facility_id,user_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[org,facility,a.userId]);
    await db.query('INSERT INTO vb.hospital_profiles(organization_id,facility_id,user_id,display_name) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[org,facility,a.userId,a.name]);
   }else{
    await db.query('INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[organization,scopeSite,a.userId,a.role]);
    if(a.role==='contractor')await db.query('INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,display_name) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[organization,scopeSite,a.userId,a.name]);
    else{
     await db.query('INSERT INTO vb.worker_profiles(id,organization_id,site_id,user_id,worker_code,display_name,trade,locale,qualifications) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING',[demoId('profile:'+a.key),organization,scopeSite,a.userId,'VB-'+a.key.toUpperCase(),a.name,a.trade,a.locale,JSON.stringify([a.trade])]);
     await db.query('INSERT INTO vb.wages(id,organization_id,site_id,worker_user_id,period,rate_paise,regular_minutes,overtime_minutes,paid_recorded_paise) VALUES($1,$2,$3,$4,$5,9000,480,60,50000) ON CONFLICT DO NOTHING',[demoId('wage:'+a.key),organization,scopeSite,a.userId,new Date().toISOString().slice(0,7)]);
    }
   }
  }
  // One globally shared identity has a deliberately narrower role in another tenant.
  const c=accounts.find(x=>x.key==='contractor')!;
  await db.query("INSERT INTO vb.organization_memberships(organization_id,user_id,role,approved_at) VALUES($1,$2,'worker',now()) ON CONFLICT DO NOTHING",[otherOrg,c.userId]);
  await db.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role) VALUES($1,$2,$3,'worker') ON CONFLICT DO NOTHING",[otherOrg,otherSite,c.userId]);
  await db.query("INSERT INTO vb.worker_profiles(id,organization_id,site_id,user_id,worker_code,display_name,trade,locale) VALUES($1,$2,$3,$4,'VB-SHARED','Meera — other tenant worker','Painter','en') ON CONFLICT DO NOTHING",[demoId('profile:shared'),otherOrg,otherSite,c.userId]);
  const template=demoId('safety:template'),checklist=demoId('safety:checklist:1');
  await db.query("INSERT INTO vb.safety_templates(id,organization_id,site_id,name) VALUES($1,$2,$3,'Fictional demonstration safety checklist') ON CONFLICT DO NOTHING",[template,org,site]);
  await db.query('INSERT INTO vb.safety_checklist_versions(id,organization_id,template_id,version,approved_by,required_concepts,instructions) VALUES($1,$2,$3,1,$4,$5,$6) ON CONFLICT DO NOTHING',[checklist,org,template,c.userId,JSON.stringify(['protective equipment','restricted area','supervisor clearance']),'DEMONSTRATION ONLY: explain protective equipment, respecting the restricted area, and obtaining separate supervisor clearance. This is not operational safety guidance.']);
  await db.query('COMMIT');
  const fixtureFile=options.fixtureFile||'artifacts/demo-fixtures.json';fs.mkdirSync(fixtureFile.slice(0,fixtureFile.lastIndexOf('/')),{recursive:true});
  fs.writeFileSync(fixtureFile,JSON.stringify({organizationId:org,siteId:site,facilityId:facility,otherOrganizationId:otherOrg,otherSiteId:otherSite,checklistVersionId:checklist,users:accounts.map(({key,userId,firebaseUid,role,locale})=>({key,userId,firebaseUid,role,locale}))},null,2));
  console.log('Seeded '+accounts.length+' fictional Firebase accounts, two isolated organizations, scoped profiles, wages and a simulated facility.');
  console.log('Demo credentials are only in .secrets/demo-accounts.json; no passwords were printed.');
 }catch(error){await db.query('ROLLBACK');throw error;}finally{await db.end();}
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/seed-demo.ts'))seedDemo().catch(error=>{console.error('Demo seed failed: '+(error.code||error.name));process.exitCode=1;});
