import {it,expect,afterAll,vi} from 'vitest';
import fs from 'node:fs';
import {applySyntheticTestProviderEnv} from './helpers/canonical-test-harness.ts';
import {ttsEngine} from '../server/tts/engine.ts';
import {randomUUID} from 'node:crypto';
import {demoPrincipal} from './helpers/demo.ts';
import {transaction,closePool,type Principal} from '../server/db.ts';
import {draftAction,confirmAction} from '../server/domain.ts';
import {readAudio} from '../server/media.ts';
import {readAloud} from '../server/voice.ts';
afterAll(closePool);
async function act(p:Principal,type:any,payload:any){const draft=await draftAction(p,type,payload,randomUUID());return confirmAction(p,draft.id,draft.version,draft.payload_hash,randomUUID(),randomUUID());}
it('a superseded task recording is rejected rather than replayed as current instructions',async()=>{
 const synthetic=applySyntheticTestProviderEnv(vi.stubEnv);
 const waveform=fs.readFileSync('artifacts/audio/groq-test.wav');
 // Synthetic envelope/PCM only. This exercises provenance and asset binding,
 // not real provider compatibility, Hindi translation quality or spoken audio.
 const tts=vi.spyOn(ttsEngine,'synthesize').mockResolvedValue(waveform);
 const send=vi.fn(async(url:any,init:any)=>{expect(String(url)).toBe('https://api.groq.com/openai/v1/chat/completions');const body=JSON.parse(init.body);return Response.json({choices:[{message:{content:'हिन्दी परीक्षण · '+body.messages.at(-1).content}}]});});
 let task:any,shift:any,audioRef:string|null=null;
 let supervisor:Principal;
 try{
 supervisor=(await demoPrincipal('contractor')).principal;const {principal:worker}=await demoPrincipal('bijoy');const last=await transaction(supervisor,async db=>(await db.query('SELECT max(t.scheduled_end) AS last FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1',[worker.id])).rows[0].last);const start=new Date(Math.max(Date.now()+86400000,last?Date.parse(last)+3600000:0)).toISOString(),end=new Date(Date.parse(start)+3600000).toISOString();
 shift=(await act(supervisor,'create_shift',{workerUserId:worker.id,startsAt:start,endsAt:end,label:'Offline audio revision fixture shift'})).body.record;
 const created=await act(supervisor,'create_task',{workerUserId:worker.id,title:'Fictional audio revision test',instructions:'Fictional revision one; no real work.',location:'Demo workshop',scheduledStart:start,scheduledEnd:end,clearanceRequired:false});task=created.body.record;
 const other=(await demoPrincipal('rahul-painter')).principal;vi.stubGlobal('fetch',send);
 const spoken=await readAloud(worker,{kind:'task',id:task.id,locale:'hi'});audioRef=spoken.audioRef;expect(spoken.translationStatus).toBe('machine_unreviewed');expect(spoken.replyText).toMatch(/[\u0900-\u097f]/);expect(audioRef).toBeTruthy();const asset=await readAudio(worker,audioRef!);expect(asset.mimeType).toBe('audio/wav');expect(asset.bytes).toEqual(waveform);expect(tts).toHaveBeenCalledOnce();expect(send).toHaveBeenCalledOnce();await expect(readAudio(other,audioRef!)).rejects.toMatchObject({code:'AUDIO_NOT_FOUND'});
 const translation=await transaction(worker,async db=>(await db.query("SELECT validation_status FROM vb.task_translations WHERE task_id=$1 AND version=1 AND locale='hi'",[task.id])).rows[0]);expect(translation?.validation_status).toBe('machine_unreviewed');
 task=(await act(supervisor,'revise_task',{taskId:task.id,expectedVersion:task.version,instructions:'Fictional revision two; previous audio is stale.'})).body.record;await expect(readAudio(worker,audioRef!)).rejects.toMatchObject({code:'AUDIO_STALE',status:409});
 }finally{
  try{
  if(task)await act(supervisor!,'cancel_task',{taskId:task.id,expectedVersion:task.version,reason:'Offline audio regression complete;retain history.'});
  if(shift)await act(supervisor!,'cancel_shift',{shiftId:shift.id,expectedVersion:shift.version,reason:'Offline audio regression complete;retain history.'});
  }finally{
  if(audioRef&&fs.existsSync('artifacts/private-audio/'+audioRef+'.wav'))fs.unlinkSync('artifacts/private-audio/'+audioRef+'.wav');
  tts.mockRestore();vi.unstubAllGlobals();vi.unstubAllEnvs();synthetic.cleanup();
  }
 }
},90000);
