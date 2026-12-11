import {it,expect,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {demoPrincipal} from './helpers/demo.ts';
import {transaction,closePool,type Principal} from '../server/db.ts';
import {draftAction,confirmAction} from '../server/domain.ts';
import {readAudio} from '../server/media.ts';
import {readAloud} from '../server/voice.ts';
afterAll(closePool);
async function act(p:Principal,type:any,payload:any){const draft=await draftAction(p,type,payload,randomUUID());return confirmAction(p,draft.id,draft.version,draft.payload_hash,randomUUID(),randomUUID());}
it('a superseded task recording is rejected rather than replayed as current instructions',async()=>{
 const {principal:supervisor}=await demoPrincipal('contractor'),{principal:worker}=await demoPrincipal('bijoy');const last=await transaction(supervisor,async db=>(await db.query('SELECT max(t.scheduled_end) AS last FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1',[worker.id])).rows[0].last);const start=new Date(Math.max(Date.now()+86400000,last?Date.parse(last)+3600000:0)).toISOString();
 const created=await act(supervisor,'create_task',{workerUserId:worker.id,title:'Fictional audio revision test',instructions:'Fictional revision one; no real work.',location:'Demo workshop',scheduledStart:start,scheduledEnd:new Date(Date.parse(start)+3600000).toISOString(),clearanceRequired:false});const task=created.body.record;
 const spoken=await readAloud(worker,{kind:'task',id:task.id,locale:'hi'});const audioRef=spoken.audioRef;expect(spoken.translationStatus).toBe('machine_unreviewed');expect(spoken.replyText).toMatch(/[\u0900-\u097f]/);expect(audioRef).toBeTruthy();expect((await readAudio(worker,audioRef!)).mimeType).toBe('audio/wav');
 const translation=await transaction(worker,async db=>(await db.query("SELECT validation_status FROM vb.task_translations WHERE task_id=$1 AND version=1 AND locale='hi'",[task.id])).rows[0]);expect(translation?.validation_status).toBe('machine_unreviewed');
 await act(supervisor,'revise_task',{taskId:task.id,expectedVersion:task.version,instructions:'Fictional revision two; previous audio is stale.'});await expect(readAudio(worker,audioRef!)).rejects.toMatchObject({code:'AUDIO_STALE',status:409});
},90000);
