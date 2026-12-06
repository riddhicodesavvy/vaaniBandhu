import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {it,expect,afterAll} from 'vitest';
import {securityPrincipal} from './helpers/audit-security.ts';
import {transaction,closePool} from '../server/db.ts';
import {draftAction,confirmAction} from '../server/domain.ts';
import {readAudio} from '../server/media.ts';
afterAll(closePool);
it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('revision-bound audio becomes stale after an authoritative task revision without calling speech providers',async()=>{
 const p=await securityPrincipal('contractor'),w=await securityPrincipal('rahul-painter'),act=async(type:any,payload:any)=>{const d=await draftAction(p,type,payload,randomUUID());return (await confirmAction(p,d.id,d.version,d.payload_hash,randomUUID(),randomUUID())).body.record;};
 const last=await transaction(p,async db=>(await db.query('SELECT max(ends_at) last FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled',[w.id])).rows[0].last);
 const start=new Date(Math.max(Date.now()+500*86400000,Date.parse(last||'2000-01-01')+86400000)),end=new Date(+start+3600000);
 const shift=await act('create_shift',{workerUserId:w.id,startsAt:start.toISOString(),endsAt:end.toISOString(),label:'Isolated audio revision shift'});let task:any;const audioId=randomUUID(),file='artifacts/private-audio/'+audioId+'.wav';
 try{
  task=await act('create_task',{workerUserId:w.id,title:'Isolated audio revision',instructions:'First recorded instruction.',location:'Isolated review room',scheduledStart:start.toISOString(),scheduledEnd:end.toISOString(),clearanceRequired:false});
  // Use a known local WAV fixture, not live synthesis or claimed provider audio.
  fs.mkdirSync('artifacts/private-audio',{recursive:true});fs.copyFileSync('artifacts/audio/groq-test.wav',file);
  await transaction(w,db=>db.query("INSERT INTO vb.audio_assets(id,organization_id,site_id,actor_id,locale,mime_type,record_bindings) VALUES($1,$2,$3,$4,'en','audio/wav',$5)",[audioId,w.organizationId,w.siteId,w.id,JSON.stringify([{taskId:task.id,taskRevisionId:task.current_revision_id}])]));
  expect((await readAudio(w,audioId)).bytes.length).toBeGreaterThan(44);
  task=await act('revise_task',{taskId:task.id,expectedVersion:task.version,instructions:'Second recorded instruction.'});
  await expect(readAudio(w,audioId)).rejects.toMatchObject({code:'AUDIO_STALE',status:409});
 }finally{if(task)await act('cancel_task',{taskId:task.id,expectedVersion:task.version,reason:'Audio revision regression complete; preserve history.'});await act('cancel_shift',{shiftId:shift.id,expectedVersion:shift.version,reason:'Audio revision regression complete; preserve history.'});if(fs.existsSync(file))fs.unlinkSync(file);}
},180000);
