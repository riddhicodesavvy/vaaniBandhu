import fs from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import pg from 'pg';
import {env,ssl} from '../server/config.ts';
import {assertLocalDemoEnvironment} from '../server/local-demo-guard.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {draftAction,confirmAction,getTask,reportIncident,audit} from '../server/domain.ts';
import {closePool,transaction,type Principal} from '../server/db.ts';
import {createProcurementDraft,reviewProcurement} from '../server/procurement.ts';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';
import {DEMO_STATE_FILE} from '../server/demo-state.ts';

export const fixtureId=(value:string)=>{const h=createHash('sha256').update('vb-manual-sunrise-2026:'+value).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
export const siteDay=(date=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export const scenarioTime=(day:string,offset:number,hour:number)=>new Date(Date.parse(day+'T00:00:00+05:30')+offset*86400000+hour*3600000).toISOString();
export const people=[
 {key:'contractor',name:'Ananya',role:'contractor',locale:'en',trade:''},
 {key:'rahul-painter',name:'Rahul Sharma',role:'worker',locale:'hi',trade:'Painter'},
 {key:'rahul-electrician',name:'Rahul Kumar',role:'worker',locale:'hi',trade:'Electrician'},
 {key:'bijoy',name:'Bijoy',role:'worker',locale:'bn',trade:'Mason'},
 {key:'kavya',name:'Kavya',role:'worker',locale:'ta',trade:'Carpenter'},
 {key:'lotus',name:'Lotus Care Hospital · SIMULATED',role:'hospital',locale:'en',trade:''},
 {key:'riverside',name:'Riverside Medical Centre · SIMULATED',role:'hospital',locale:'en',trade:''},
 {key:'eastgate',name:'Eastgate Clinic · SIMULATED',role:'hospital',locale:'en',trade:''},
];
type State={organizationId:string;siteId:string;run:string;seedDay:string;complete:boolean;archivedIds:string[];results:Record<string,any>;tasks:Record<string,string>;facilities:any[];checklistVersionId:string;createdAt:string};
const captureTables=['tasks','work_shifts','availability_periods','attendance','wages','wage_disputes','materials','supplier_research','procurements','incidents','hospital_handovers','clarification_requests','task_requests','task_messages','completion_photos','notifications'];
async function main(){
 const reset=process.argv.includes('--reset'),confirmation=process.argv[process.argv.indexOf('--confirm')+1];
 if(reset&&(!process.argv.includes('--confirm')||confirmation!=='Sunrise Constructions'))throw Error('Reset requires: npm run demo:reset -- --confirm "Sunrise Constructions". This archives the current fictional scenario and creates a fresh run; identities and histories survive.');
 if(process.argv.includes('--dry-run')){console.log(JSON.stringify({mode:reset?'reset':'seed',organizationId:fixtureId('org'),siteId:fixtureId('site'),identities:8,permanentDeletion:false,providersCalled:false,mutations:0}));return;}
 if(fs.readFileSync('supabase/.temp/project-ref','utf8').trim()!=='kqbfsbnuvmjahnrrkexf')throw Error('Unexpected linked project');
 assertLocalDemoEnvironment('vb-manual-sunrise-contractor');
 if(env.TELEGRAM_OUTBOUND_ENABLED==='true'||env.SARVAM_SYNTHESIS_ENABLED==='true'||env.TTS_LIVE_CALLS_ENABLED==='true')throw Error('Disable outbound and live synthesis before seeding.');
 const privateFile='.secrets/manual-demo-accounts.json',privateData=JSON.parse(fs.readFileSync(privateFile,'utf8'));
 const accounts=privateData.accounts as any[];
 if(accounts.length!==8||new Set(accounts.map(a=>a.firebaseUid)).size!==8)throw Error('Expected eight distinct existing identities');
 for(const person of people){const a=accounts.find(a=>a.key===person.key);if(!a||a.firebaseUid!=='vb-manual-sunrise-'+person.key)throw Error('Identity mismatch');const u=await firebaseAdminAuth().getUser(a.firebaseUid);if(u.email!==a.email||u.disabled)throw Error('Existing identity unavailable');}
 fs.mkdirSync('.secrets/permanent-demo',{recursive:true});fs.mkdirSync('artifacts/permanent-demo',{recursive:true});
 const db=new pg.Client({connectionString:env.DATABASE_URL,ssl,connectionTimeoutMillis:10000});await db.connect();
 let state:State;
 const save=()=>{const temp=DEMO_STATE_FILE+'.tmp';fs.writeFileSync(temp,JSON.stringify(state,null,2),{mode:0o600});fs.renameSync(temp,DEMO_STATE_FILE);};
 try{
  // A connection-held lock covers the full seed, including domain transactions.
  await db.query("SELECT pg_advisory_lock(hashtextextended('vb-permanent-sunrise-seed',0))");
  const prior:State|undefined=fs.existsSync(DEMO_STATE_FILE)?JSON.parse(fs.readFileSync(DEMO_STATE_FILE,'utf8')):undefined;
  if(prior&&(prior.organizationId!==fixtureId('org')||prior.siteId!==fixtureId('site')))throw Error('Unexpected scenario scope');
  const org=fixtureId('org'),site=fixtureId('site');
  // Require existing identities and memberships; never create a duplicate cohort.
  const members=(await db.query("SELECT user_id,role,status FROM vb.organization_memberships WHERE organization_id=$1",[org])).rows;
  if(!accounts.every(a=>members.some(m=>m.user_id===a.userId&&m.role===a.role&&m.status==='active')))throw Error('Permanent memberships do not match');
  const approvedExtra=fs.existsSync('.secrets/multi-site/accounts.json')?JSON.parse(fs.readFileSync('.secrets/multi-site/accounts.json','utf8')).accounts:[];const extras=members.filter(m=>m.status==='active'&&!accounts.some(a=>a.userId===m.user_id)&&!approvedExtra.some((a:any)=>a.userId===m.user_id&&a.role===m.role));
  if(extras.length)throw Error('Unexpected active candidates: review inventory before changing memberships');
  if(reset&&prior&&!prior.complete)throw Error('Finish the interrupted seed with npm run demo:seed before resetting');
  if(!prior||reset){
   if(prior)fs.writeFileSync(`.secrets/permanent-demo/run-${prior.run}.json`,JSON.stringify(prior,null,2),{mode:0o600});
   const archived=new Set(prior?.archivedIds||[]);
   for(const table of captureTables)for(const row of (await db.query(`SELECT id FROM vb.${table} WHERE organization_id=$1`,[org])).rows)archived.add(row.id);
   state={organizationId:org,siteId:site,run:randomUUID(),seedDay:siteDay(),complete:false,archivedIds:[...archived],results:{},tasks:{},facilities:people.filter(a=>a.role==='hospital').map(a=>({key:a.key,id:fixtureId('facility:'+a.key),name:a.name})),checklistVersionId:fixtureId('checklist'),createdAt:new Date().toISOString()};save();
  }else state=prior;
  const historicDeliveries=(await db.query("SELECT id FROM vb.outbox WHERE organization_id=$1 AND (created_at<$2 OR payload->>'recordId'=ANY($3::text[]))",[org,state.createdAt,state.archivedIds])).rows;
  state.archivedIds=[...new Set([...state.archivedIds,...historicDeliveries.map(r=>r.id)])];save();
  if(prior?.complete&&!reset){console.log('Existing permanent scenario preserved. No tasks, materials, shifts, wages, decisions or credentials changed. Use the explicit confirmed reset for a fresh rehearsal.');return;}
  await db.query('BEGIN');
  try{
   await db.query('UPDATE vb.organizations SET name=$2 WHERE id=$1',[org,'Sunrise Constructions']);
   await db.query('UPDATE vb.sites SET name=$2,address=$3,timezone=$4 WHERE id=$1 AND organization_id=$5',[site,'Sunrise Courtyard Residential Project','','Asia/Kolkata',org]);
   await db.query("UPDATE vb.sites SET city='Chennai',state='Tamil Nadu',country='India' WHERE id=$1 AND organization_id=$2",[site,org]);
   for(const person of people){const a=accounts.find(a=>a.key===person.key)!;Object.assign(a,{name:person.name,trade:person.trade,role:person.role,locale:person.locale});
    // Normalize identity metadata once. Routine seeds preserve subsequent language changes.
    if(!state.results.identityMetadata){await db.query('UPDATE vb.users SET locale=$2 WHERE id=$1 AND firebase_uid=$3',[a.userId,a.locale,a.firebaseUid]);
     const table=a.role==='hospital'?'hospital_profiles':a.role==='contractor'?'contractor_profiles':'worker_profiles';
     await db.query(`UPDATE vb.${table} SET display_name=$3 WHERE organization_id=$1 AND user_id=$2`,[org,a.userId,a.name]);
     if(a.role==='worker')await db.query('UPDATE vb.worker_profiles SET locale=$3 WHERE organization_id=$1 AND user_id=$2',[org,a.userId,a.locale]);
    }
   }
   for(const facility of state.facilities)await db.query('UPDATE vb.facilities SET name=$3 WHERE organization_id=$1 AND id=$2',[org,facility.id,facility.name]);
   await db.query('COMMIT');state.results.identityMetadata=true;save();
  }catch(e){await db.query('ROLLBACK');throw e;}
  fs.writeFileSync(privateFile,JSON.stringify(privateData,null,2),{mode:0o600});
  const principals:Record<string,Principal>={};for(const a of accounts)principals[a.key]=(await resolvePrincipal(a.firebaseUid,Date.now()/1000)).principal;
  const c=principals.contractor;
  const once=async(key:string,work:()=>Promise<any>)=>{if(Object.hasOwn(state.results,key))return state.results[key];const value=await work();state.results[key]=value;save();return value;};
  const act=(p:Principal,key:string,type:any,payload:any)=>once(key,async()=>{const stable='permanent:'+state.run+':'+key;
   // Recover a successful transaction if the process stopped before its local checkpoint.
   const committed=(await db.query("SELECT response_body FROM vb.idempotency_records WHERE organization_id=$1 AND actor_id=$2 AND operation='action.confirm' AND idempotency_key=$3 AND processing_status='completed'",[org,p.id,stable])).rows[0];
   if(committed)return committed.response_body;
   const draft=await draftAction(p,type,payload,randomUUID());return (await confirmAction(p,draft.id,draft.version,draft.payload_hash,stable,randomUUID())).body;});
  // Retire old active schedules through normal audited/versioned actions. Never
  // delete tasks, versions, financial records, media or authentication users.
  const oldTasks=(await db.query('SELECT id,version FROM vb.tasks WHERE organization_id=$1 AND NOT cancelled AND id=ANY($2::uuid[])',[org,state.archivedIds])).rows;
  for(const t of oldTasks)await act(c,'archive-task:'+t.id,'cancel_task',{taskId:t.id,expectedVersion:t.version,reason:'Permanent fictional demonstration: previous scenario retained as history.'});
  const oldShifts=(await db.query('SELECT id,version FROM vb.work_shifts WHERE organization_id=$1 AND NOT cancelled AND id=ANY($2::uuid[])',[org,state.archivedIds])).rows;
  for(const s of oldShifts)await act(c,'archive-shift:'+s.id,'cancel_shift',{shiftId:s.id,expectedVersion:s.version,reason:'Previous fictional demonstration scenario archived.'});
  const oldAvailability=(await db.query('SELECT id,version FROM vb.availability_periods WHERE organization_id=$1 AND NOT cancelled AND id=ANY($2::uuid[])',[org,state.archivedIds])).rows;
  for(const a of oldAvailability)await act(c,'archive-availability:'+a.id,'cancel_unavailability',{availabilityId:a.id,expectedVersion:a.version});
  const date=(offset:number,hour:number)=>scenarioTime(state.seedDay,offset,hour);
  for(const a of accounts.filter(a=>a.role==='worker'))for(const offset of [-1,0,1])await act(c,'shift:'+a.key+':'+offset,'create_shift',{workerUserId:a.userId,startsAt:date(offset,8),endsAt:date(offset,18),label:offset<0?'Completed demonstration shift':offset===0?'Current demonstration shift':'Future demonstration shift'});
  await act(principals.kavya,'unavailable','set_unavailability',{startsAt:date(2,8),endsAt:date(2,12),reason:'Appointment; unavailable during this recorded period.'});
  const specs=[
   ['painting','rahul-painter','Inspect Block A courtyard paint sample','Inspect the sample and review approved wall-painting preparation with the supervisor. Record a photo and submit separately.','Block A courtyard',8,9,false],
   ['electrical','rahul-electrician','Inspect designated electrical maintenance area','Training observation only. Stay outside the restricted area; use protective equipment and obtain independent supervisor clearance. No electrical work or live equipment handling.','Designated electrical training area',9,10,true],
   ['masonry','bijoy','Complete Block B masonry preparation','Review cement stock, report any shortage and await supervisor material assistance.','Block B',10,11,false],
   ['carpentry','kavya','Complete Block C formwork preparation','மேற்பார்வையாளருடன் திட்டத்தை மதிப்பாய்வு செய்யவும். தேவையானால் கூடுதல் நேரம் கேட்கவும்.','Block C',11,12,false],
   ['wrong-assignment','rahul-electrician','Review an incorrectly assigned paint-sample record','Assignment review: this record was intended for a painter. Report wrong assignment; do not perform painting work.','Block A sample desk',13,14,false],
   ['paint-review','rahul-painter','Verify prepared paint sample','Sample prepared for separate supervisor verification or rework.','Block A sample desk',13,14,false],
  ] as const;
  for(const [key,worker,title,instructions,location,start,end,safe]of specs){const result=await act(c,'task:'+key,'create_task',{workerUserId:principals[worker].id,title,instructions,location,scheduledStart:date(0,start),scheduledEnd:date(0,end),clearanceRequired:safe,checklistVersionId:safe?state.checklistVersionId:null});state.tasks[key]=result.record.id;save();}
  const group=await act(c,'task:group','create_group_task',{workerUserIds:[principals.bijoy.id,principals.kavya.id],title:'Prepare and inspect the common-area construction work zone',instructions:'Each recipient acknowledges, progresses and submits separately; the supervisor selects the exact recipient.',location:'Common-area work zone',scheduledStart:date(0,15),scheduledEnd:date(0,16),clearanceRequired:false});state.tasks.group=group.record.id;save();
  const transition=async(key:string,worker:string,type:string,extra={})=>{const t=await getTask(c,state.tasks[key]);return act(principals[worker],key+':'+type,type,{taskId:t.id,expectedVersion:t.version,assignmentId:t.assignments.find((a:any)=>a.worker_user_id===principals[worker].id)!.id,...extra});};
  await transition('masonry','bijoy','acknowledge_task');await transition('masonry','bijoy','start_task');await transition('masonry','bijoy','report_blocker',{reason:'Cement shortage: eight bags available against a twenty-bag requirement. Please review stock and internal replenishment.'});
  await transition('carpentry','kavya','acknowledge_task');await transition('carpentry','kavya','start_task');
  await transition('paint-review','rahul-painter','acknowledge_task');await transition('paint-review','rahul-painter','start_task');await transition('paint-review','rahul-painter','submit_completion',{note:'Sample is ready for supervisor verification or rework.'});
  const carpentry=await getTask(c,state.tasks.carpentry);
  await act(principals.kavya,'extension','request_task_change',{taskId:carpentry.id,expectedVersion:carpentry.version,kind:'deadline_extension',requestedEnd:date(0,12.5),reason:'வரைபடத்தை உறுதிப்படுத்த கூடுதல் முப்பது நிமிடங்கள் தேவை. Confirm the diagram before continuing.'});
  const wrong=await getTask(c,state.tasks['wrong-assignment']);
  await act(principals['rahul-electrician'],'wrong-assignment-request','request_task_change',{taskId:wrong.id,expectedVersion:wrong.version,kind:'wrong_assignment',requestedEnd:null,reason:'यह पेंटर का रिकॉर्ड है। मैं इलेक्ट्रीशियन हूँ। कृपया समीक्षा करें; अपने आप काम न बदलें।'});
  await act(principals.kavya,'message','send_task_message',{taskId:state.tasks.carpentry,recipientId:c.id,text:'திட்டத்தின் அளவுகளை மீண்டும் உறுதிப்படுத்தவும்.',locale:'ta'});
  for(const a of accounts.filter(a=>a.role==='worker')){
   const workDate=await once('attendance-date:'+a.key,async()=>{
    if(a.key!=='bijoy')return scenarioTime(state.seedDay,-1,12).slice(0,10);
    // Reset cannot undo a supervisor's verification. Find a permitted day
    // that still supports a pending attendance demonstration instead.
    for(const offset of [-1,0,...Array.from({length:30},(_,i)=>-i-2)]){
     const candidate=scenarioTime(state.seedDay,offset,12).slice(0,10);
     const row=(await db.query('SELECT verification FROM vb.attendance WHERE organization_id=$1 AND worker_user_id=$2 AND work_date=$3',[org,a.userId,candidate])).rows[0];
     if(!row||row.verification==='self_reported')return candidate;
    }
    throw Error('All 32 permitted attendance dates are already verified; preserve history and review the attendance demonstration policy.');
   });
   const existing=(await db.query('SELECT * FROM vb.attendance WHERE organization_id=$1 AND worker_user_id=$2 AND work_date=$3',[org,a.userId,workDate])).rows[0];
   const report=await once('attendance:'+a.key,()=>existing?Promise.resolve({record:existing}):act(principals[a.key],'attendance-report:'+a.key,'report_attendance',{workDate,status:'present',reportedMinutes:a.key==='bijoy'?600:480}));
   state.archivedIds=state.archivedIds.filter(v=>v!==report.record.id);save();
   if(a.key!=='bijoy'&&report.record.verification==='self_reported')await act(c,'attendance-verify:'+a.key,'verify_attendance',{attendanceId:report.record.id,expectedVersion:report.record.version});
   const daily:{[key:string]:number}={'rahul-painter':800,'rahul-electrician':1000,bijoy:850,kavya:900};
   const wageId=fixtureId('permanent-wage:'+state.run+':'+a.key);
   await once('wage:'+a.key,async()=>{await db.query('INSERT INTO vb.wages(id,organization_id,site_id,worker_user_id,period,rate_paise,regular_minutes,overtime_minutes,paid_recorded_paise) VALUES($1,$2,$3,$4,$5,$6,480,$7,$8) ON CONFLICT DO NOTHING',[wageId,org,site,a.userId,state.seedDay,daily[a.key]*100/8,a.key==='bijoy'?60:0,a.key==='kavya'?0:daily[a.key]*100]);return {id:wageId};});
  }
  const bijoyWage=state.results['wage:bijoy'].id;
  await act(principals.bijoy,'wage-dispute','open_wage_dispute',{wageId:bijoyWage,statement:'Attendance records 600 minutes (two overtime hours), but this fictional wage records one overtime hour. Please review and correct separately; no payment is requested.'});
  for(const [item,unit,quantity,reorder]of [['Cement','bags',8,20],['Paint','litres',60,20],['Electrical cable','units',40,100],['Plywood','units',45,15]] as const){
   const existing=(await db.query('SELECT * FROM vb.materials WHERE organization_id=$1 AND site_id=$2 AND item=$3 AND unit=$4',[org,site,item,unit])).rows[0];
   const result=await once('material:'+item,async()=>{if(existing){const delta=quantity*1000-Number(existing.quantity_milli);if(delta)return act(c,'material-reconcile:'+item,'adjust_material',{materialId:existing.id,expectedVersion:existing.version,deltaMilli:delta,reason:'Explicit fictional scenario baseline; previous movements preserved.'});return {record:existing};}return act(c,'material-create:'+item,'create_material',{item,unit,quantityMilli:quantity*1000,reorderPointMilli:reorder*1000,reason:'Fictional opening stock; no delivery, purchase or payment.'});});
   state.archivedIds=state.archivedIds.filter(id=>id!==result.record.id);save();
   await once('material-opening-history:'+item,()=>transaction(c,async tx=>{const has=(await tx.query('SELECT 1 FROM vb.material_movements WHERE material_id=$1 LIMIT 1',[result.record.id])).rowCount;if(!has){await tx.query('INSERT INTO vb.material_movements(id,organization_id,site_id,material_id,delta_milli,quantity_after_milli,version,reason,actor_id) VALUES($1,$2,$3,$4,$5,$5,$6,$7,$8)',[randomUUID(),org,site,result.record.id,result.record.quantity_milli,result.record.version,'Fictional opening balance; not a delivery.',c.id]);await audit(tx,c,'demo.material_opening',result.record.id,randomUUID(),{fictional:true});}return true;}));
  }
  for(const [key,material,quantity,unit]of [['cement','cement',20,'bags'],['cable','electrical cable',100,'units']] as const){
   const researchId=fixtureId('research:'+state.run+':'+key),retrievedAt=new Date().toISOString(),requirements={material,location:'Chennai',country:'India',quantity,unit};
   const supplier={id:'fictional-'+key,name:'Sunrise '+key+' comparison · FICTIONAL FIXTURE',website:null,location:'Fictional Chennai scenario',material,description:'Offline internal workflow fixture.',productInformation:null,publishedPrice:null,contact:null,evidence:[{sourceUrl:'https://example.com',retrievedAt,provider:'manual_fixture',kind:'fictional_fixture',excerpt:'Seeded fictional comparison. No live company, price, contact or availability verified.'}],warnings:['FICTIONAL FIXTURE — not live Crustdata or Olostep research.'],completeness:'discovery_only',locationMatch:false,cached:false};
   await once('research:'+key,async()=>{await transaction(c,tx=>tx.query('INSERT INTO vb.supplier_research(id,organization_id,site_id,actor_id,requirements,result) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',[researchId,org,site,c.id,JSON.stringify(requirements),JSON.stringify({id:researchId,requirements,suppliers:[supplier],providerErrors:[],createdAt:retrievedAt,notice:'FICTIONAL OFFLINE FIXTURE. No live supplier verification.'})]));return {id:researchId};});
   const draft=await once('procurement:'+key,async()=>(await createProcurementDraft(c,{researchId,supplierId:supplier.id,quantity,unit,note:'Fictional internal '+material+' replenishment. No external order or payment.'},'permanent:'+state.run+':procurement:'+key,randomUUID())).body);
   await once('procurement-review:'+key,async()=>(await reviewProcurement(c,draft.record.id,draft.record.version,'permanent:'+state.run+':review:'+key,randomUUID())).body);
  }
  for(const [index,key]of ['lotus','riverside','eastgate'].entries()){
   const incident=await once('incident:'+key,async()=>(await reportIncident(c,{kind:'injury',patientLabel:'Unknown person · '+key+' fictional drill',reportedFacts:'SIMULATION ONLY. Person observed seated in the fictional courtyard. Identity, condition and vital signs unknown. No diagnosis, contact, transport or dispatch occurred.',simulated:true},'permanent:'+state.run+':incident:'+key,randomUUID())).body);
   if(index)await act(c,'transfer:'+key,'transfer_handover',{handoverId:incident.handover.id,expectedVersion:incident.handover.version,destinationFacilityId:state.facilities[index].id,reason:'Fictional receiving-facility exercise; no real transport or dispatch.'});
  }
  const guide=['# Private local demonstration accounts','Fictional local-only accounts. Never publish this file.','',...accounts.map(a=>`${a.name} | ${a.role} | ${a.trade||a.name} | ${a.locale}\nEmail: ${a.email}\nPassword: ${a.password}\n`)];fs.writeFileSync('.secrets/PERMANENT_DEMO_ACCOUNTS.md',guide.join('\n'),{mode:0o600});
  fs.writeFileSync('.secrets/MANUAL_DEMO_LOGINS.txt',guide.join('\n'),{mode:0o600});
  fs.writeFileSync('artifacts/permanent-demo/manifest.json',JSON.stringify({organizationId:org,siteId:site,run:state.run,seedDay:state.seedDay,tasks:state.tasks,facilities:state.facilities,users:accounts.map(({password,...a})=>a),voiceWindow:{start:date(1,10),end:date(1,11)},notice:'Fictional current scenario. Old records preserved. Dates advance only on explicit reset.'},null,2));
  state.complete=true;save();
  console.log('Permanent fictional demo ready: existing 8 identities, 1 organization/site, 7 tasks, 4 materials, 4 wages, 2 procurement decisions, 3 simulated facility queues. No live provider calls.');
 }finally{await db.end();}
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/permanent-demo.ts'))main().catch(e=>{console.error('Permanent demo failed: '+(e.code||e.message));process.exitCode=1;}).finally(closePool);
