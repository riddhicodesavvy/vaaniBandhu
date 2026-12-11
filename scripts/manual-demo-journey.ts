import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {env} from '../server/config.ts';
import {crc32} from '../server/completion-photos.ts';
import {closePool} from '../server/db.ts';
const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
const fixture=JSON.parse(fs.readFileSync('artifacts/manual-demo/fixtures.json','utf8'));
const tokens:Record<string,string>={},steps:any[]=[];
async function api(key:string,path:string,body?:any,expected=200){const r=await fetch('http://127.0.0.1:3100/api'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+tokens[key],...(body instanceof FormData?{}:{'Content-Type':'application/json'}),'Idempotency-Key':randomUUID()},...(body===undefined?{}:{body:body instanceof FormData?body:JSON.stringify(body)}),signal:AbortSignal.timeout(60000)});const data=await r.json();assert.equal(r.status,expected,`${path}: ${(data as any).code||'unexpected status'}`);return data as any;}
async function act(key:string,type:string,payload:any){const d=await api(key,'/actions',{actionType:type,payload},201);return api(key,'/actions/'+d.id+'/confirm',{version:d.version,payloadHash:d.payload_hash});}
async function main(){
 for(const key of ['contractor','rahul-painter','lotus','riverside']){const a=accounts.find((a:any)=>a.key===key),r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+env.FIREBASE_API_KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:a.email,password:a.password,returnSecureToken:true})});assert.equal(r.status,200);tokens[key]=((await r.json())as any).idToken;}
 const windowStart=new Date(fixture.voiceWindow.start);windowStart.setTime(+windowStart+2*3600000);const end=new Date(+windowStart+3600000);
 const worker=accounts.find((a:any)=>a.key==='rahul-painter');
 const task=await act('contractor','create_task',{workerUserId:worker.userId,title:'Prepare courtyard colour board',instructions:'Fictional rehearsal. Use protective equipment, stay outside the restricted area and obtain independent supervisor clearance.',location:'Courtyard colour studio',scheduledStart:windowStart.toISOString(),scheduledEnd:end.toISOString(),requiredTrade:'Painter',clearanceRequired:true,checklistVersionId:fixture.checklistVersionId});
 const taskId=task.record.id;
 const current=()=>api('contractor','/tasks/'+taskId);
 const transition=async(key:string,type:string,extra={})=>{const t=await current();return act(key,type,{taskId,expectedVersion:t.version,assignmentId:t.assignments[0].id,...extra});};
 await transition('rahul-painter','acknowledge_task');
 await transition('rahul-painter','assess_safety',{concepts:['protective equipment','restricted area','supervisor clearance'],statement:'I will use protective equipment, stay outside the restricted area, and obtain supervisor clearance.'});
 let t=await current();assert.equal(t.clearances.some((c:any)=>c.status==='approved'),false);
 const deniedDraft=await api('rahul-painter','/actions',{actionType:'start_task',payload:{taskId,expectedVersion:t.version,assignmentId:t.assignments[0].id}},201);
 const denied=await fetch('http://127.0.0.1:3100/api/actions/'+deniedDraft.id+'/confirm',{method:'POST',headers:{Authorization:'Bearer '+tokens['rahul-painter'],'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify({version:deniedDraft.version,payloadHash:deniedDraft.payload_hash})});assert.ok([400,409].includes(denied.status));steps.push({step:'Safety separation',result:'passed',startBeforeSupervisor:denied.status});
 await transition('contractor','approve_clearance',{taskRevisionId:t.current_revision_id,checklistVersionId:t.checklist_version_id});await transition('rahul-painter','start_task');
 await transition('rahul-painter','report_blocker',{reason:'Fictional paint shortage; supervisor checking inventory.'});
 const operations=await api('contractor','/p1');assert.ok(operations.materials.some((m:any)=>m.low_stock));steps.push({step:'Blocker and inventory',result:'passed'});
 // A separate rehearsal procurement preserves both manual pending requests.
 const research=await api('contractor','/supplier-research'),r=research.find((r:any)=>r.result.notice.includes('FICTIONAL'));
 const procurement=await api('contractor','/procurements',{researchId:r.id,supplierId:r.result.suppliers[0].id,quantity:2,unit:'bags',note:'Fictional rehearsal only; no supplier contacted.'},201);
 const review=await api('contractor','/procurements/'+procurement.record.id+'/review',{version:procurement.record.version});
 const approved=await act('contractor','approve_procurement',{procurementId:review.record.id,expectedVersion:review.record.version,uncertaintiesAcknowledged:true});assert.equal(approved.externalOrderPlaced,false);steps.push({step:'Fictional internal procurement',result:'passed',liveSupplierResearch:false,externalOrderPlaced:false});
 await transition('rahul-painter','start_task');
 const chunk=(name:string,data:Buffer)=>{const b=Buffer.alloc(data.length+12);b.writeUInt32BE(data.length);b.write(name,4);data.copy(b,8);b.writeUInt32BE(crc32(b.subarray(4,-4)),b.length-4);return b;};
 const header=Buffer.alloc(13);header.writeUInt32BE(32);header.writeUInt32BE(32,4);header[8]=8;header[9]=2;
 const pixels=Buffer.alloc(32*(1+32*3));for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=y*97+1+x*3;pixels[i]=40;pixels[i+1]=x<16?95:160;pixels[i+2]=y<16?220:180;}
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);fs.writeFileSync('artifacts/manual-demo/fictional-colour-board.png',png);
 t=await current();const form=new FormData();form.set('photo',new Blob([new Uint8Array(png)],{type:'image/png'}),'fictional-colour-board.png');form.set('expectedVersion',String(t.version));form.set('caption','Generated fictional colour board. Rehearsal evidence only.');
 const photo=await api('rahul-painter','/tasks/'+taskId+'/photos',form,201);const photoId=photo.record?.id||photo.photo?.id||photo.id;assert.ok(photoId);
 const privateImage=await fetch('http://127.0.0.1:3100/api/p1/photos/'+photoId,{headers:{Authorization:'Bearer '+tokens.contractor}});assert.equal(privateImage.status,200);
 t=await current();assert.equal(t.assignments[0].state,'in_progress');await transition('rahul-painter','submit_completion',{note:'Fictional colour board and generated photo ready for review.'});t=await current();assert.equal(t.assignments[0].state,'submitted');await transition('contractor','verify_completion');t=await current();assert.equal(t.assignments[0].state,'completed');steps.push({step:'Private photo, submit and independent verify',result:'passed',photoAloneCompletes:false});
 assert.ok((await api('rahul-painter','/wages')).length);assert.ok((await api('rahul-painter','/workforce')).attendance.length);steps.push({step:'Worker attendance and wages',result:'passed'});
 const incident=await api('rahul-painter','/incidents',{kind:'injury',patientLabel:'Visitor · colour studio simulation',reportedFacts:'SIMULATION ONLY. Visitor seated in fictional colour studio. Identity and clinical condition unknown; no real emergency.',simulated:true},201);
 await act('lotus','handover_event',{handoverId:incident.handover.id,expectedVersion:incident.handover.version,event:'acknowledge'});
 const hospital=await api('lotus','/incidents'),received=hospital.handovers.find((h:any)=>h.id===incident.handover.id);assert.equal(received.acknowledgement,'acknowledged');assert.equal(received.acceptance,'pending');assert.equal(received.transport,'unknown');assert.equal(received.arrival,'unknown');assert.ok(!(await api('riverside','/incidents')).handovers.some((h:any)=>h.id===received.id));steps.push({step:'Simulated facility receipt and sibling isolation',result:'passed',realDispatch:false});
 fs.writeFileSync('artifacts/manual-demo/journey-results.json',JSON.stringify({verifiedAt:new Date().toISOString(),taskId,steps,humanSpeech:'pending',sarvamCalls:0,telegramSends:0,sponsorCalls:0},null,2));console.log('Rehearsal journey passed with fictional records; fresh manual scenarios preserved.');
}
main().catch(e=>{fs.writeFileSync('artifacts/manual-demo/journey-results.json',JSON.stringify({steps,error:e.message,failed:true},null,2));console.error('Rehearsal failed: '+e.message);process.exitCode=1;}).finally(closePool);
