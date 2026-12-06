// Historical fixture implementation. The permanent demo has one authoritative seed.
if(!process.argv.includes('--historical-fixture-only'))throw Error('Historical fixture seed is retired. Use npm run demo:seed.');
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import pg from 'pg';
import {env,ssl} from '../server/config.ts';
import {assertLocalDemoEnvironment} from '../server/local-demo-guard.ts';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {draftAction,confirmAction,getTask,reportIncident} from '../server/domain.ts';
import {closePool,transaction,type Principal} from '../server/db.ts';
import {createProcurementDraft,reviewProcurement} from '../server/procurement.ts';
const id=(v:string)=>{const h=createHash('sha256').update('vb-manual-sunrise-2026:'+v).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
const people=[
 ['contractor','contractor','Ananya Mehta','','en'],
 ['rahul-painter','worker','Rahul','Painter','en'],
 ['rahul-electrician','worker','Rahul','Electrician','hi'],
 ['bijoy','worker','Bijoy Sen','Mason','bn'],
 ['kavya','worker','Kavya Raman','Carpenter','ta'],
 ['lotus','hospital','Lotus Care · SIMULATED','','en'],
 ['riverside','hospital','Riverside Centre · SIMULATED','','en'],
 ['eastgate','hospital','Eastgate Clinic · SIMULATED','','en'],
];
type Account={key:string;role:string;name:string;trade:string;locale:string;email:string;password:string;firebaseUid:string;userId:string};
const secretFile='.secrets/manual-demo-accounts.json',manifestFile='artifacts/manual-demo/fixtures.json';
async function main(){
 fs.mkdirSync('.secrets',{recursive:true});fs.mkdirSync('artifacts/manual-demo',{recursive:true});
 let privateData:{seedDay:string;accounts:Account[]};
 if(!fs.existsSync(secretFile))throw Error('Private local demo credential file required; this seed never recreates or resets identities.');
 privateData=JSON.parse(fs.readFileSync(secretFile,'utf8'));
 if(privateData.accounts.length!==people.length)throw Error('Expected exactly eight local demo accounts.');
 for(const [key]of people){const a=privateData.accounts.find(a=>a.key===key);if(!a||a.firebaseUid!=='vb-manual-sunrise-'+key)throw Error('DEMO_IDENTITY_MISMATCH');assertLocalDemoEnvironment(a.firebaseUid);}
 const {accounts,seedDay}=privateData,org=id('org'),site=id('site'),checklist=id('checklist'),facilities=['lotus','riverside','eastgate'].map(k=>({key:k,id:id('facility:'+k),name:accounts.find(a=>a.key===k)!.name}));
 for(const a of accounts){const auth=firebaseAdminAuth();try{const u=await auth.getUser(a.firebaseUid);if(u.email!==a.email||u.disabled)throw Error('DEMO_ACCOUNT_MISMATCH');}catch(e){throw e;}}
 const db=new pg.Client({connectionString:env.DATABASE_URL,ssl,connectionTimeoutMillis:10000});await db.connect();
 try{await db.query('BEGIN');
  await db.query('INSERT INTO vb.organizations(id,name) VALUES($1,$2) ON CONFLICT DO NOTHING',[org,'Sunrise Courtyard · Fictional demonstration']);
  for(const f of facilities)await db.query('INSERT INTO vb.facilities(id,organization_id,name,facility_code,capabilities) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[f.id,org,f.name,'SUN-'+f.key.toUpperCase(),JSON.stringify(['fictional coordination only'])]);
  await db.query('INSERT INTO vb.sites(id,organization_id,name,timezone,address,default_facility_id) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',[site,org,'Sunrise Courtyard','Asia/Kolkata','Fictional Block A and training courtyard',facilities[0].id]);
  for(const a of accounts){
   await db.query('INSERT INTO vb.users(id,firebase_uid,locale) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[a.userId,a.firebaseUid,a.locale]);
   await db.query('INSERT INTO vb.organization_memberships(organization_id,user_id,role,approved_at) VALUES($1,$2,$3,now()) ON CONFLICT DO NOTHING',[org,a.userId,a.role]);
   if(a.role==='hospital'){
    const f=facilities.find(f=>f.key===a.key)!;
    await db.query('INSERT INTO vb.facility_memberships(organization_id,facility_id,user_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[org,f.id,a.userId]);
    await db.query('INSERT INTO vb.hospital_profiles(organization_id,facility_id,user_id,display_name) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[org,f.id,a.userId,a.name]);
   }else{
    await db.query('INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[org,site,a.userId,a.role]);
    if(a.role==='contractor')await db.query('INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,display_name) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[org,site,a.userId,a.name]);
    else{
     await db.query('INSERT INTO vb.worker_profiles(id,organization_id,site_id,user_id,worker_code,display_name,trade,locale,qualifications) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING',[id('profile:'+a.key),org,site,a.userId,'SUN-'+a.trade.toUpperCase(),a.name,a.trade,a.locale,JSON.stringify([a.trade])]);
     await db.query('INSERT INTO vb.wages(id,organization_id,site_id,worker_user_id,period,rate_paise,regular_minutes,overtime_minutes,paid_recorded_paise) VALUES($1,$2,$3,$4,$5,$6,7200,240,800000) ON CONFLICT DO NOTHING',[id('wage:'+a.key),org,site,a.userId,seedDay.slice(0,7),a.trade==='Electrician'?14000:12000]);
    }
   }
  }
  await db.query('INSERT INTO vb.safety_templates(id,organization_id,site_id,name) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[id('template'),org,site,'Courtyard protective equipment briefing']);
  await db.query('INSERT INTO vb.safety_checklist_versions(id,organization_id,template_id,version,approved_by,required_concepts,instructions) VALUES($1,$2,$3,1,$4,$5,$6) ON CONFLICT DO NOTHING',[checklist,org,id('template'),accounts[0].userId,JSON.stringify(['protective equipment','restricted area','supervisor clearance']),'Fictional training only. Use protective equipment, stay outside the restricted area and obtain independent supervisor clearance before work.']);
  await db.query('COMMIT');
 }catch(e){await db.query('ROLLBACK');throw e;}finally{await db.end();}
 const principals:Record<string,Principal>={};for(const a of accounts)principals[a.key]=(await resolvePrincipal(a.firebaseUid,Date.now()/1000)).principal;
 const c=principals.contractor;
 const act=async(p:Principal,key:string,type:any,payload:any)=>{
  const stable='sunrise-seed:'+key;
  const previous=await transaction(p,async db=>(await db.query('SELECT response_body FROM vb.idempotency_records WHERE organization_id=$1 AND actor_id=$2 AND operation=$3 AND idempotency_key=$4 AND processing_status=$5',[org,p.id,'action.confirm',stable,'completed'])).rows[0]);
  if(previous)return previous.response_body;
  const draft=await draftAction(p,type,payload,id('draft:'+key));return (await confirmAction(p,draft.id,draft.version,draft.payload_hash,stable,id('confirm:'+key))).body;
 };
 const date=(offset:number,hour:number)=>{const d=new Date(seedDay+'T00:00:00+05:30');d.setTime(+d+offset*86400000+hour*3600000);return d.toISOString();};
 for(const a of accounts.filter(a=>a.role==='worker'))for(const offset of [0,1])await act(c,'shift:'+a.key+':'+offset,'create_shift',{workerUserId:a.userId,startsAt:date(offset,8),endsAt:date(offset,18),label:'Courtyard daytime shift'});
 const taskSpecs=[
  ['painting','rahul-painter','Prepare courtyard paint area','Review paint quantities with the supervisor. Ask if anything is unclear.',8,9,true],
  ['electrical','rahul-electrician','Review corridor lighting plan','केवल काल्पनिक अभ्यास। सुपरवाइज़र के साथ प्रकाश योजना की समीक्षा करें।',9,10,false],
  ['masonry','bijoy','Count bricks for courtyard wall','এটি কাল্পনিক অনুশীলন। ইটের সংখ্যা গুনুন এবং সুপারভাইজারকে জানান।',10,11,false],
  ['carpentry','kavya','Review door frame measurements','இது கற்பனைப் பயிற்சி. கதவு சட்டத்தின் அளவுகளை மேற்பார்வையாளருடன் சரிபார்க்கவும்.',11,12,false],
  ['paint-review','rahul-painter','Inspect completed paint sample','Fictional paint sample: inspect the prepared board and submit for supervisor review.',13,14,false],
 ] as const;
 const tasks:Record<string,string>={};
 for(const [key,worker,title,instructions,start,end,safe]of taskSpecs){const r=await act(c,'task:'+key,'create_task',{workerUserId:principals[worker].id,title,instructions,location:'Courtyard · Block A',scheduledStart:date(0,start),scheduledEnd:date(0,end),requiredTrade:accounts.find(a=>a.key===worker)!.trade,clearanceRequired:safe,checklistVersionId:safe?checklist:null});tasks[key]=r.record.id;}
 const group=await act(c,'task:group','create_group_task',{workerUserIds:[principals.bijoy.id,principals.kavya.id],title:'Review courtyard material layout together',instructions:'Fictional joint review. Each worker must acknowledge and submit their own work.',location:'Courtyard materials area',scheduledStart:date(0,15),scheduledEnd:date(0,16),clearanceRequired:false});tasks.group=group.record.id;
 const transition=async(key:string,worker:string,type:string,extra={})=>{const t=await getTask(c,tasks[key]);return act(principals[worker],key+':'+type,type,{taskId:t.id,expectedVersion:t.version,assignmentId:t.assignments.find((a:any)=>a.worker_user_id===principals[worker].id)!.id,...extra});};
 await transition('masonry','bijoy','acknowledge_task');await transition('masonry','bijoy','start_task');await transition('masonry','bijoy','report_blocker',{reason:'Cement bags are below the planned quantity; waiting for supervisor review.'});
 await transition('carpentry','kavya','acknowledge_task');await transition('carpentry','kavya','start_task');
 await transition('paint-review','rahul-painter','acknowledge_task');await transition('paint-review','rahul-painter','start_task');await transition('paint-review','rahul-painter','submit_completion',{note:'Fictional paint sample ready for supervisor review.'});
 for(const a of accounts.filter(a=>a.role==='worker')){
  const workDate=new Date(Date.parse(date(0,0))-86400000).toISOString().slice(0,10);
  const r=await act(principals[a.key],'attendance:'+a.key,'report_attendance',{workDate,status:'present',reportedMinutes:480});
  await act(c,'attendance-verify:'+a.key,'verify_attendance',{attendanceId:r.record.id,expectedVersion:r.record.version});
 }
 for(const [item,unit,quantity,reorder]of [['Cement','bags',8,20],['Reinforcement steel','kg',1250,500],['Clay bricks','units',4200,1000],['Wall paint','litres',35,40]] as const)await act(c,'material:'+item,'create_material',{item,unit,quantityMilli:quantity*1000,reorderPointMilli:reorder*1000,reason:'Fictional opening stock; no delivery or purchase implied.'});
 const wageQuestion=await act(principals.bijoy,'wage-question','open_wage_dispute',{wageId:id('wage:bijoy'),statement:'Please review the four recorded overtime hours against my attendance. Fictional wage question.'});
 await act(c,'wage-reply','reply_wage_dispute',{disputeId:wageQuestion.record.id,expectedVersion:wageQuestion.record.version,response:'I will compare the attendance record before making any separate wage correction.'});
 const electrical=await getTask(c,tasks.electrical);
 await act(principals['rahul-electrician'],'extension-request','request_task_change',{taskId:electrical.id,expectedVersion:electrical.version,kind:'deadline_extension',requestedEnd:date(0,10.5),reason:'Please allow time to clarify the corridor lighting diagram.'});
 await act(principals.kavya,'worker-message','send_task_message',{taskId:tasks.carpentry,recipientId:c.id,text:'கதவு சட்டத்தின் அளவுகளை மீண்டும் உறுதிப்படுத்தவும்.',locale:'ta'});
 // Fixture comparison is conspicuously fictional, never attributed to a live provider.
 const researchId=id('fictional-research'),retrievedAt=new Date().toISOString();
 const suppliers=['Sunrise Materials','Courtyard Building Store'].map((name,i)=>({id:'fictional-'+i,name:name+' · FICTIONAL FIXTURE',website:null,location:'Fictional courtyard',material:'cement',description:'Seeded comparison for internal workflow rehearsal only.',productInformation:null,publishedPrice:null,contact:null,evidence:[{sourceUrl:'https://example.com',retrievedAt,provider:'manual_fixture',kind:'fictional_fixture',excerpt:'Fictional seed. No supplier has been discovered or verified.'}],warnings:['FICTIONAL FIXTURE. Not live Crustdata or Olostep research. No real supplier, price, contact or stock verified.'],completeness:'discovery_only',locationMatch:false,cached:false}));
 const requirements={material:'cement',location:'Chennai',country:'India',quantity:20,unit:'bags'};
 await transaction(c,db=>db.query('INSERT INTO vb.supplier_research(id,organization_id,site_id,actor_id,requirements,result) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',[researchId,org,site,c.id,JSON.stringify(requirements),JSON.stringify({id:researchId,requirements,suppliers,providerErrors:[],createdAt:retrievedAt,notice:'FICTIONAL SEEDED COMPARISON. No provider call or real supplier verification.'})]));
 const procurements=[];for(let i=0;i<2;i++){const r=await createProcurementDraft(c,{researchId,supplierId:'fictional-'+i,quantity:20,unit:'bags',note:'Fictional pending internal approval. No purchase or supplier contact.'},'sunrise-procurement:'+i,id('proc:'+i));const reviewed=await reviewProcurement(c,r.body.record.id,r.body.record.version,'sunrise-procurement-review:'+i,id('proc-review:'+i));procurements.push(reviewed.body.record.id);}
 const incidents=[];for(let i=0;i<3;i++){
  const r=await reportIncident(c,{kind:'injury',patientLabel:['Unknown person · courtyard drill','Visitor · fictional scenario','Worker · fictional scenario'][i],reportedFacts:'SIMULATION ONLY. A person is seated in the fictional courtyard. Identity, clinical condition and vital signs are unverified. No emergency services contacted.',simulated:true},'sunrise-incident:'+i,id('incident:'+i));
  incidents.push(r.body.incident.id);if(i>0)await act(c,'transfer:'+i,'transfer_handover',{handoverId:r.body.handover!.id,expectedVersion:r.body.handover!.version,destinationFacilityId:facilities[i].id,reason:'Fictional receiving-facility exercise; no transport or dispatch.'});
 }
 const manifest={seedDay,organizationId:org,siteId:site,checklistVersionId:checklist,facilities,tasks,procurements,incidents,users:accounts.map(({password,...a})=>a),voiceWindow:{start:date(1,10),end:date(1,11)},notice:'Idempotent fictional cohort. Reruns preserve manual edits. Credentials remain in ignored .secrets.'};
 fs.writeFileSync(manifestFile,JSON.stringify(manifest,null,2));
 fs.writeFileSync('.secrets/MANUAL_DEMO_LOGINS.txt',accounts.map(a=>`${a.name} | ${a.trade||a.role} | ${a.locale}\nEmail: ${a.email}\nPassword: ${a.password}\n`).join('\n'),{mode:0o600});
 // Only the P1 internal reminder cohort changes. Preserve P0 automation scope and all keys.
 let dotenv=fs.readFileSync('.env','utf8');const line='P1_AUTOMATION_ORGANIZATION_ID='+org;dotenv=/^P1_AUTOMATION_ORGANIZATION_ID=.*$/m.test(dotenv)?dotenv.replace(/^P1_AUTOMATION_ORGANIZATION_ID=.*$/m,line):dotenv+'\n'+line+'\n';fs.writeFileSync('.env',dotenv);
 console.log('Sunrise Courtyard prepared: 8 private accounts, 4 workers, 6 tasks, 3 simulated facilities, stock, wages and pending procurement. Existing records preserved.');
}
main().catch(e=>{console.error('Manual demo seed failed: '+(e.code||e.name));process.exitCode=1;}).finally(closePool);
