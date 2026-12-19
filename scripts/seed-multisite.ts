import fs from 'node:fs';
import {randomBytes,createHash,randomUUID} from 'node:crypto';
import pg from 'pg';
import {env,ssl} from '../server/config.ts';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {draftAction,confirmAction} from '../server/domain.ts';
import {closePool} from '../server/db.ts';
const isolated=env.VB_RELEASE_MULTISITE==='true',namespace=isolated?env.VB_RELEASE_FIXTURE_NAMESPACE||'':'';
if(isolated&&(env.NODE_ENV!=='test'||env.VB_RELEASE_TEST_AUTH!=='true'||env.FIREBASE_PROJECT_ID!=='demo-vaanibandhu-release'||!/^[a-f0-9]{16}$/.test(namespace)||new URL(env.DATABASE_URL||'invalid:').hostname!=='127.0.0.1'||new URL(env.DATABASE_URL!).port!=='65434'||new URL(env.DATABASE_URL!).pathname!=='/vb_release_20261213'))throw Error('Owned isolated multi-site fixture required');
const stable=(key:string)=>{const h=createHash('sha256').update('vb-multisite-v1:'+namespace+key).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
const directory=isolated?'.secrets/release-multisite':'.secrets/multi-site';
const stateFile=directory+'/state.json';fs.mkdirSync(directory,{recursive:true});fs.mkdirSync('artifacts/multisite',{recursive:true});
const original=JSON.parse(fs.readFileSync(isolated?directory+'/base-state.json':'.secrets/permanent-demo/state.json','utf8')),accounts=JSON.parse(fs.readFileSync(isolated?directory+'/base-accounts.json':'.secrets/manual-demo-accounts.json','utf8')).accounts;
const previous=fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile,'utf8')):null;
const state=previous||{organizationId:original.organizationId,anchorDay:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date()),tasks:{},complete:false};
if(state.organizationId!==original.organizationId)throw Error('Unexpected demonstration organization');
const privateFile=directory+'/accounts.json';let extra=fs.existsSync(privateFile)?JSON.parse(fs.readFileSync(privateFile,'utf8')).accounts[0]:null;
if(!extra){extra={key:'nila-painter',email:isolated?namespace+'-nila@demo.vaanibandhu.invalid':'nila@demo.com',password:randomBytes(18).toString('base64url'),firebaseUid:isolated?'vb-demo-'+namespace+'nila':'vb-manual-sunrise-nila',userId:stable('nila'),name:'Nila Rao',role:'worker',trade:'Painter',locale:'en'};fs.writeFileSync(privateFile,JSON.stringify({localOnly:true,accounts:[extra]},null,2),{mode:0o600});}
const sites=[{id:original.siteId,name:'Sunrise Courtyard Residential Project',key:'courtyard',city:'Chennai'},{id:stable('business-park'),name:'Sunrise Business Park',key:'business',city:'Madurai'},{id:stable('green-villas'),name:'Sunrise Green Villas',key:'villas',city:'Kanyakumari'}];
const members:Record<string,string[]>={contractor:['courtyard','business','villas'],'rahul-painter':['courtyard','business'],'rahul-electrician':['courtyard','business'],bijoy:['courtyard','villas'],kavya:['courtyard'],'nila-painter':['courtyard','business','villas']};
const people=[...accounts,extra];
const at=(offset:number,hour:number)=>new Date(Date.parse(state.anchorDay+'T00:00:00+05:30')+offset*86400000+hour*3600000).toISOString();
const db=new pg.Client({connectionString:env.DATABASE_URL,ssl});
const save=()=>fs.writeFileSync(stateFile,JSON.stringify({...state,sites,members},null,2),{mode:0o600});save();
try{
 let user;try{user=await firebaseAdminAuth().getUser(extra.firebaseUid);}catch(e:any){if(e.code!=='auth/user-not-found')throw e;user=await firebaseAdminAuth().createUser({uid:extra.firebaseUid,email:extra.email,password:extra.password,displayName:extra.name,emailVerified:true});}if(user.email!==extra.email)throw Error('Existing additional identity differs; no account was changed.');
 await db.connect();await db.query('BEGIN');
 try{
  for(const s of sites.slice(1))await db.query('INSERT INTO vb.sites(id,organization_id,name,address,timezone,city,state,country) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(id) DO NOTHING',[s.id,state.organizationId,s.name,'','Asia/Kolkata',s.city,'Tamil Nadu','India']);
  await db.query('INSERT INTO vb.users(id,firebase_uid,locale,status) VALUES($1,$2,$3,\'active\') ON CONFLICT(id) DO NOTHING',[extra.userId,extra.firebaseUid,extra.locale]);
  await db.query("INSERT INTO vb.organization_memberships(organization_id,user_id,role,status) VALUES($1,$2,'worker','active') ON CONFLICT DO NOTHING",[state.organizationId,extra.userId]);
  for(const a of people.filter(a=>members[a.key]))for(const key of members[a.key]){
   const s=sites.find(s=>s.key===key)!;
   await db.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES($1,$2,$3,$4,'active') ON CONFLICT DO NOTHING",[state.organizationId,s.id,a.userId,a.role]);
   if(a.role==='contractor')await db.query('INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,display_name) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[state.organizationId,s.id,a.userId,a.name]);
   else await db.query('INSERT INTO vb.worker_profiles(id,organization_id,site_id,user_id,worker_code,display_name,trade,locale,available) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(organization_id,site_id,user_id) DO NOTHING',[stable(a.key+':'+s.key),state.organizationId,s.id,a.userId,'MS-'+a.key.toUpperCase()+'-'+s.key.toUpperCase(),a.name,a.trade,a.locale,!(a.key==='bijoy'&&s.key==='villas')]);
  }
  // Positive working availability is explicit and finite. No existing shift,
  // task, original profile or absence is overwritten.
  for(const a of people.filter(a=>a.role==='worker'&&members[a.key]))for(const key of members[a.key])for(let day=1;day<=14;day++){
   const s=sites.find(s=>s.key===key)!,start=at(day,key==='villas'&&a.key==='nila-painter'?13:8),end=at(day,key==='villas'&&a.key==='nila-painter'?17:18);
   if(!(await db.query('SELECT id FROM vb.work_shifts WHERE organization_id=$1 AND site_id=$2 AND worker_user_id=$3 AND NOT cancelled AND starts_at<=$4 AND ends_at>=$5',[state.organizationId,s.id,a.userId,start,end])).rowCount)await db.query('INSERT INTO vb.work_shifts(id,organization_id,site_id,worker_user_id,starts_at,ends_at,label) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO NOTHING',[stable('shift:'+a.key+':'+key+':'+day+':'+state.anchorDay),state.organizationId,s.id,a.userId,start,end,'Fictional recorded working availability · '+s.name]);
  }
  const kavya=accounts.find((a:any)=>a.key==='kavya');await db.query('INSERT INTO vb.availability_periods(id,organization_id,site_id,worker_user_id,starts_at,ends_at,reason) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING',[stable('kavya-leave:'+state.anchorDay),state.organizationId,original.siteId,kavya.userId,at(1,13),at(1,17),'Fictional recorded leave for multi-site availability acceptance.']);
  await db.query('COMMIT');
 }catch(e){await db.query('ROLLBACK');throw e;}
 const contractor=accounts.find((a:any)=>a.key==='contractor');
 const scenarios=[['rahul-business','business','rahul-painter',9,13,'Inspect commercial lobby paint preparation'],['nila-courtyard','courtyard','nila-painter',9,10,'Inspect courtyard sample preparation'],['nila-business','business','nila-painter',11,12,'Inspect office meeting-room paint samples']] as const;
 for(const [key,siteKey,workerKey,start,end,title]of scenarios){if(state.tasks[key])continue;const site=sites.find(s=>s.key===siteKey)!,p=(await resolvePrincipal(contractor.firebaseUid,0,{organizationId:state.organizationId,siteId:site.id})).principal,a=people.find(a=>a.key===workerKey)!,idempotencyKey='multisite-seed:'+state.anchorDay+':'+key;
  const cached=(await db.query("SELECT response_body FROM vb.idempotency_records WHERE organization_id=$1 AND actor_id=$2 AND operation='action.confirm' AND idempotency_key=$3 AND processing_status='completed'",[p.organizationId,p.id,idempotencyKey])).rows[0];
  if(cached){state.tasks[key]=cached.response_body.record.id;save();continue;}
  const draft=await draftAction(p,'create_task',{workerUserId:a.userId,title,instructions:'Fictional administrative inspection only. Review the sample and report findings; no physical construction work is authorized.',location:site.name+' · demonstration area',requiredTrade:'Painter',scheduledStart:at(1,start),scheduledEnd:at(1,end),sourceLocale:'en'},randomUUID());const result=await confirmAction(p,draft.id,draft.version,draft.payload_hash,idempotencyKey,randomUUID());state.tasks[key]=result.body.record.id;save();
 }
 state.complete=true;save();const report={seededAt:new Date().toISOString(),organizationId:state.organizationId,anchorDay:state.anchorDay,sites,membershipMatrix:people.filter(a=>members[a.key]).map(a=>({key:a.key,name:a.name,email:a.email,sites:members[a.key]})),conflicts:state.tasks,additionalAccount:{name:extra.name,email:extra.email,privateCredentialsFile:privateFile,reason:'One additional painter is required to demonstrate a qualified alternative and multiple eligible painters without inventing skills for the electrician, mason or carpenter.'},originalRecordsPreserved:true,providerCredits:0,messagesSent:0};fs.writeFileSync('artifacts/multisite/seed.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await db.end().catch(()=>{});await closePool();}
