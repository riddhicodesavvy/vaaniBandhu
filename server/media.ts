import {speechIsDeferred} from './deferred-speech.ts';
import {validateRecognizedSpeech} from './speech-language.ts';
import {reserveProvider} from './provider-budget.ts';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createRequire} from 'node:module';
import {transaction,type Principal} from './db.ts';
import {env} from './config.ts';
import {AppError,requireCondition} from './errors.ts';
import {ttsEngine} from './tts/engine.ts';
import {z} from 'zod';
const execute=promisify(execFile);
const require=createRequire(import.meta.url);
const probePath=(require('ffprobe-static') as {path:string}).path;
const mediaRoot=path.resolve('artifacts/private-audio');
export type Locale=Principal['locale'];
export type AudioBinding={taskId:string;taskRevisionId:string};
function recordingContainer(bytes:Buffer){
 requireCondition(bytes.length>44&&bytes.length<=10*1024*1024,413,'AUDIO_SIZE','Use a recording smaller than 10 MB.');
 const wav=bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WAVE';
 const ogg=bytes.subarray(0,4).toString()==='OggS';const webm=bytes.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]));const mp4=bytes.subarray(4,8).toString()==='ftyp';
 requireCondition(wav||ogg||webm||mp4,415,'AUDIO_FORMAT','Record WAV, Ogg Opus, WebM or M4A audio.');
 return {extension:wav?'wav':ogg?'ogg':webm?'webm':'m4a',mimeType:wav?'audio/wav':ogg?'audio/ogg':webm?'audio/webm':'audio/mp4'};
}
export async function inspectRecording(bytes:Buffer){
 const {extension,mimeType}=recordingContainer(bytes);
 await fs.mkdir(mediaRoot,{recursive:true});const file=path.join(mediaRoot,randomUUID()+'.'+extension);
 await fs.writeFile(file,bytes,{flag:'wx'});
 try{
  const {stdout}=await execute(probePath,['-v','error','-show_entries','format=duration:stream=codec_type,codec_name,duration','-of','json',file],{timeout:8000,maxBuffer:65536,windowsHide:true});
  const info=JSON.parse(stdout);const streams=info.streams as {codec_type:string;codec_name:string;duration?:string}[];
  requireCondition(streams.length>0&&streams.every(s=>s.codec_type==='audio'),415,'AUDIO_ONLY','Upload an audio recording without video.');
  let seconds=Number(info.format?.duration||streams[0]?.duration);
  // MediaRecorder WebM omits duration; a full packet scan gives a bounded end timestamp.
  if(!Number.isFinite(seconds)){
   const scan=await execute(probePath,['-v','error','-select_streams','a:0','-show_entries','packet=pts_time,duration_time','-of','csv=p=0',file],{timeout:8000,maxBuffer:2*1024*1024,windowsHide:true});
   const packets=scan.stdout.trim().split(/\r?\n/).map(line=>line.split(',').map(Number));seconds=Math.max(...packets.map(v=>(v[0]||0)+(v[1]||0)));
  }
  requireCondition(seconds>0&&seconds<=35,413,'AUDIO_DURATION','Record at most 30 seconds, then review the transcript.');
  // Decode every accepted container before STT. A provider hallucination on
  // silent audio must never become consent for a reviewed business action.
  // The lavfi filename is generated here, never taken from an upload name.
  const energy=await execute(probePath,['-v','error','-f','lavfi','-i','amovie=artifacts/private-audio/'+path.basename(file)+',astats=metadata=1:reset=1','-show_entries','frame_tags=lavfi.astats.Overall.RMS_level','-of','json'],{timeout:10000,maxBuffer:1024*1024,windowsHide:true});
  const frames=JSON.parse(energy.stdout).frames as {tags?:Record<string,string>}[];
  requireCondition(frames.some(frame=>Number(frame.tags?.['lavfi.astats.Overall.RMS_level'])>-65),422,'EMPTY_AUDIO','No audible speech was detected. Record again or type your request.');
  return {extension,mimeType,seconds};
 }catch(e){if(e instanceof AppError)throw e;throw new AppError(415,'INVALID_AUDIO','The audio could not be decoded. Try recording again or type your request.');}
 finally{await fs.unlink(file).catch(()=>{});}
}
export async function transcribeDetected(bytes:Buffer,_registeredLocale:Locale){
 // Reject malformed uploads cheaply even when speech is unavailable. Full
 // decoding and billable work remain behind the disabled/budget gates.
 recordingContainer(bytes);
 requireCondition(env.GROQ_TRANSCRIPTION_ENABLED!=='false',503,'TRANSCRIPTION_BUDGET_REQUIRED','Live speech recognition awaits an authorized provider budget. Type your request.');
 const info=await inspectRecording(bytes);requireCondition(env.GROQ_API_KEY,503,'VOICE_UNAVAILABLE','Speech recognition is unavailable.');
 const model=env.GROQ_WHISPER_MODEL||'whisper-large-v3',form=new FormData();form.set('file',new Blob([new Uint8Array(bytes)],{type:info.mimeType}),'recording.'+info.extension);form.set('model',model);form.set('temperature','0');form.set('response_format','verbose_json');
 // Do not force the account's response language onto incoming mixed-language speech.
 await reserveProvider('groq_transcription',info.seconds);let response:Response;
 try{response=await fetch('https://api.groq.com/openai/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+env.GROQ_API_KEY},body:form,signal:AbortSignal.timeout(20000)});}catch{throw new AppError(503,'STT_TIMEOUT','Speech recognition timed out. Try again or type.',true);}
 console.info(JSON.stringify({component:'transcription',model,seconds:info.seconds,httpStatus:response.status}));
 if(!response.ok){const data=await response.json().catch(()=>null) as any;console.error(JSON.stringify({component:'transcription_failure',httpStatus:response.status,code:/^[a-z_0-9-]{1,60}$/i.test(data?.error?.code||'')?data.error.code:'provider_error'}));if(response.status===401||response.status===403)throw new AppError(503,'STT_AUTH_ERROR','Speech recognition credentials were rejected. Check server configuration or type your request.',false);if(response.status===429)throw new AppError(429,'STT_RATE_LIMITED','Speech recognition is temporarily rate-limited. Wait briefly or type your request.',true);throw new AppError(503,'STT_UNAVAILABLE','Speech recognition is temporarily unavailable. Try again or type your request.',true);}
 const payload=await response.json() as any;console.info(JSON.stringify({component:'transcription_language_metadata',language:/^[a-z -]{1,40}$/i.test(payload?.language||'')?payload.language:'unavailable'}));const result=validateRecognizedSpeech(payload);console.info(JSON.stringify({component:'transcription_detected',detectedLanguage:result.detectedLanguage,registeredLanguage:_registeredLocale,evidence:result.languageEvidence}));return result;
}
export async function transcribe(bytes:Buffer,locale:Locale){return (await transcribeDetected(bytes,locale)).text;}
export async function synthesize(p:Principal,text:string,locale:Locale,codec:'wav'|'opus'='wav',bindings:AudioBinding[]=[]):Promise<string|null>{
 if(speechIsDeferred())return null;
 // Provider calls and local-model inference share the same strict disabled gates.
 const verifiedBindings=z.array(z.object({taskId:z.uuid(),taskRevisionId:z.uuid()}).strict()).max(100).parse(bindings);
 try{
  const bytes=await ttsEngine.synthesize(text,locale,codec);if(!bytes)return null;
  const id=randomUUID(),extension=codec==='wav'?'wav':'ogg',mimeType=codec==='wav'?'audio/wav':'audio/ogg';await fs.mkdir(mediaRoot,{recursive:true});const file=path.join(mediaRoot,id+'.'+extension);await fs.writeFile(file,bytes,{flag:'wx',mode:0o600});
  try{await transaction(p,async db=>{await db.query('INSERT INTO vb.audio_assets(id,organization_id,site_id,facility_id,actor_id,locale,mime_type,record_bindings) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[id,p.organizationId,p.siteId,p.facilityId,p.id,locale,mimeType,JSON.stringify(verifiedBindings)]);});}catch(e){await fs.unlink(file).catch(()=>{});throw e;}return id;
 }catch{return null;}
}
export async function readAudio(p:Principal,id:string){
 const row=await transaction(p,async db=>{const asset=(await db.query('SELECT id,mime_type,record_bindings FROM vb.audio_assets WHERE id=$1 AND actor_id=$2 AND expires_at>now()',[id,p.id])).rows[0];if(asset?.record_bindings?.length){const bindings=asset.record_bindings as AudioBinding[];const tasks=(await db.query('SELECT id,current_revision_id,cancelled FROM vb.tasks WHERE id=ANY($1::uuid[])',[bindings.map(b=>b.taskId)])).rows;requireCondition(bindings.every(b=>tasks.some(t=>t.id===b.taskId&&t.current_revision_id===b.taskRevisionId&&!t.cancelled)),409,'AUDIO_STALE','The task changed. Request a reading of the current revision.');}return asset;});
 requireCondition(row,404,'AUDIO_NOT_FOUND','This audio is unavailable or expired.');
 try{return {bytes:await fs.readFile(path.join(mediaRoot,row.id+(row.mime_type==='audio/ogg'?'.ogg':'.wav'))),mimeType:row.mime_type};}catch{throw new AppError(404,'AUDIO_NOT_FOUND','This audio is unavailable. Request a new reading.');}
}
export async function expireLocalAudio(){
 let entries;try{entries=await fs.readdir(mediaRoot,{withFileTypes:true});}catch{return 0;}let removed=0;
 for(const entry of entries){const file=path.resolve(mediaRoot,entry.name);if(!file.startsWith(mediaRoot+path.sep))continue;const stat=await fs.stat(file).catch(()=>null);if(!stat||Date.now()-stat.mtimeMs<=24*3600000)continue;if(entry.isDirectory()&&/^convert-[A-Za-z0-9_-]{6,}$/.test(entry.name)){await fs.rm(file,{recursive:true,force:true}).catch(()=>{});removed++;continue;}if(entry.isFile()&&/^[a-f0-9-]{36}\.(wav|ogg|webm|m4a)$/.test(entry.name)){await fs.unlink(file).catch(()=>{});removed++;}}
 return removed;
}
