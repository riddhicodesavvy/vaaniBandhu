import {reserveProvider} from '../provider-budget.ts';
import {AppError} from '../errors.ts';
import fs from 'node:fs/promises';
import path from 'node:path';
import {env} from '../config.ts';
import {SARVAM_VOICES} from '../../infra/voice-config.ts';
import {splitSpeech,joinWav,validAudio,MAX_AUDIO_BYTES} from './audio.ts';
export type SpeechLocale='en'|'hi'|'bn'|'ta';
type Settings=Record<string,string|undefined>;
type Circuit={failures:number;openUntil:number;reason:string;resetRequired:boolean};
const closed=():Circuit=>({failures:0,openUntil:0,reason:'closed',resetRequired:false});
const integer=(settings:Settings,key:string,fallback:number,min:number,max:number)=>{const n=Number(settings[key]);return Number.isFinite(n)&&n>=min&&n<=max?Math.floor(n):fallback;};
export const synthesisEnabled=(s:Settings=env)=>s.SARVAM_SYNTHESIS_ENABLED==='true'&&s.TTS_LIVE_CALLS_ENABLED==='true';
export const browserFallbackEnabled=(s:Settings=env)=>s.TTS_BROWSER_FALLBACK_ENABLED==='true';
class Failure extends Error{constructor(readonly code:string,readonly category:'quota'|'transient'|'configuration'|'invalid_audio'){super(code);}}
class LocalAudioFailure extends Error{}
async function boundedBody(response:Response,limit:number){
 if(Number(response.headers.get('content-length'))>limit)throw new Failure('response_too_large','invalid_audio');const reader=response.body?.getReader();if(!reader)throw new Failure('empty_audio','invalid_audio');let length=0;const buffers:Uint8Array[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>limit)throw new Failure('response_too_large','invalid_audio');buffers.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}return Buffer.concat(buffers);
}
export class TtsEngine{
 private active=false;private state=closed();
 constructor(private settings:Settings=env,private send:typeof fetch=(input,init)=>fetch(input,init),private clock=Date.now,private circuitFile=path.resolve('artifacts/private-audio/tts-circuit.json'),private diagnose:(provider:string,code:string)=>void=(provider,code)=>console.info(JSON.stringify({component:'tts',provider,code}))){}
 private async load(){try{const state=JSON.parse(await fs.readFile(this.circuitFile,'utf8'));if(Number.isFinite(state.failures)&&Number.isFinite(state.openUntil)&&typeof state.reason==='string'&&typeof state.resetRequired==='boolean')this.state=state;}catch{/* Missing file means a new closed circuit; never initiate a health probe. */}}
 private async save(){await fs.mkdir(path.dirname(this.circuitFile),{recursive:true});const temporary=this.circuitFile+'.'+process.pid+'.tmp';await fs.writeFile(temporary,JSON.stringify(this.state),{mode:0o600});await fs.rename(temporary,this.circuitFile);}
 private async failure(error:Failure){const config=error.category==='configuration',quota=error.category==='quota',failures=this.state.failures+1;const trip=config||quota||failures>=integer(this.settings,'TTS_CIRCUIT_FAILURE_THRESHOLD',3,1,10);this.state={failures,reason:error.code,resetRequired:config,openUntil:trip?this.clock()+integer(this.settings,quota?'TTS_QUOTA_COOLDOWN_MS':'TTS_CIRCUIT_COOLDOWN_MS',quota?3600000:60000,1000,86400000):0};await this.save();this.diagnose('sarvam',error.code);}
 private async request(url:string,body:unknown,headers:Record<string,string>,timeout:number,codec:'wav'|'opus',provider:'sarvam'|'indic_parler'){
  try{if(provider==='sarvam')await reserveProvider('sarvam',String((body as any).text).length);const response=await this.send(url,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(Math.max(1,timeout))});
   if(!response.ok){await response.body?.cancel().catch(()=>{});if(response.status===402)throw new Failure('quota_exhausted','quota');if(response.status===429||response.status>=500)throw new Failure('http_'+response.status,'transient');throw new Failure('http_'+response.status,'configuration');}
   let bytes:Buffer;if(provider==='sarvam'){const result=JSON.parse((await boundedBody(response,24*1024*1024)).toString('utf8')) as {audios?:unknown[]};if(!Array.isArray(result.audios)||result.audios.length!==1||typeof result.audios[0]!=='string'||!result.audios[0].length)throw new Failure('invalid_audio','invalid_audio');bytes=Buffer.from(result.audios[0],'base64');}else bytes=await boundedBody(response,MAX_AUDIO_BYTES);
   try{validAudio(bytes,codec);}catch{throw new Failure('invalid_audio','invalid_audio');}return bytes;
  }catch(e){if(e instanceof AppError)throw e;if(e instanceof Failure)throw e;if(e instanceof SyntaxError)throw new Failure('invalid_audio','invalid_audio');throw new Failure(e instanceof Error&&/timeout|abort/i.test(e.name)?'timeout':'network_unavailable','transient');}
 }
 async synthesize(text:string,locale:SpeechLocale,codec:'wav'|'opus'='wav'):Promise<Buffer|null>{
  // Both switches are mandatory for BOTH server providers. No file or HTTP work while disabled.
  if(!synthesisEnabled(this.settings)||!text.trim()){this.diagnose('tts',!text.trim()?'empty_text':'synthesis_disabled');return null;}
  if(this.active){this.diagnose('tts','busy_text_fallback');return null;}this.active=true;
  try{
   if(this.settings.TTS_PRIMARY_PROVIDER!=='sarvam'||!['browser','indic_parler'].includes(this.settings.TTS_FALLBACK_PROVIDER||'browser')){this.diagnose('tts','provider_configuration');return null;}
   if(text.length>integer(this.settings,'TTS_MAX_TEXT_CHARACTERS',12000,400,24000))return null;
   const chunks=splitSpeech(text,integer(this.settings,'TTS_CHUNK_CHARACTERS',400,100,1000),32).filter(t=>t.trim()),deadline=this.clock()+integer(this.settings,'TTS_TOTAL_TIMEOUT_MS',45000,1000,70000);
   const remaining=()=>Math.max(0,deadline-this.clock());const generate=async(provider:'sarvam'|'indic_parler')=>{
    // Single chunks can use native/converted provider Opus. Longer speech is joined losslessly as WAV.
    const format=codec==='opus'&&chunks.length===1?'opus':'wav';const output:Buffer[]=[];let outputBytes=0;const retain=(bytes:Buffer)=>{outputBytes+=bytes.length;if(outputBytes>MAX_AUDIO_BYTES)throw new Failure('response_too_large','invalid_audio');output.push(bytes);};
    for(const chunk of chunks){if(remaining()<1)throw new Failure('timeout','transient');
     if(provider==='sarvam'){if(!this.settings.SARVAM_API_KEY)throw new Failure('missing_key','configuration');const model=this.settings.SARVAM_TTS_MODEL||'bulbul:v4-flash',speaker=model==='bulbul:v3'?'shubh':SARVAM_VOICES[locale];retain(await this.request('https://api.sarvam.ai/text-to-speech',{text:chunk,language_code:locale+'-IN',model,speaker,output_audio_codec:format,speech_sample_rate:24000},{'api-subscription-key':this.settings.SARVAM_API_KEY},Math.min(remaining(),integer(this.settings,'TTS_SARVAM_TIMEOUT_MS',10000,100,30000)),format,provider));}
     else{const base=new URL(this.settings.INDIC_PARLER_BASE_URL||'http://127.0.0.1:8200');if(base.protocol!=='http:'||!['127.0.0.1','localhost','indic-parler'].includes(base.hostname)||base.port!=='8200'||!['','/'].includes(base.pathname)||base.username||base.password||base.search||base.hash||!this.settings.INDIC_PARLER_AUTH_TOKEN||this.settings.INDIC_PARLER_AUTH_TOKEN.length<32)throw new Failure('indic_private_configuration','configuration');retain(await this.request(new URL('/v1/synthesize',base).href,{text:chunk,locale,format},{Authorization:'Bearer '+this.settings.INDIC_PARLER_AUTH_TOKEN},Math.min(remaining(),integer(this.settings,'TTS_INDIC_TIMEOUT_MS',25000,100,60000)),format,provider));}
    }
    if(remaining()<1)throw new Failure('timeout','transient');if(format==='opus')return output[0];const wav=joinWav(output);if(codec==='wav')return wav;
    // Conversion never invokes another synthesis request or any business action.
    const {wavToOpus}=await import('./audio.ts');await fs.mkdir(path.resolve('artifacts/private-audio'),{recursive:true});try{return await wavToOpus(wav,this.settings.TTS_FFMPEG_PATH||'ffmpeg',remaining());}catch{throw new LocalAudioFailure('local_opus_conversion_unavailable');}
   };
   const lock=this.circuitFile+'.lock';let owned=false;await fs.mkdir(path.dirname(this.circuitFile),{recursive:true});
   try{await fs.mkdir(lock);owned=true;await fs.writeFile(path.join(lock,'owner.json'),JSON.stringify({pid:process.pid}),{mode:0o600});}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;}
   if(owned){try{await this.load();if(!this.state.resetRequired&&this.state.openUntil<=this.clock()){
    try{const bytes=await generate('sarvam');this.state=closed();await this.save();this.diagnose('sarvam','audio_validated_'+codec);return bytes;}catch(e){if(e instanceof AppError&&e.code.startsWith('PROVIDER_BUDGET')){this.diagnose('sarvam',e.code.toLowerCase());return null;}if(e instanceof LocalAudioFailure){this.diagnose('tts',e.message);return null;}await this.failure(e instanceof Failure?e:new Failure('audio_processing_failed','invalid_audio'));}
   }else{this.diagnose('sarvam',this.state.resetRequired?'circuit_configuration_reset_required':'circuit_cooldown');
   }}finally{await fs.rm(lock,{recursive:true,force:true});}}
   // The permanent PWA demo uses authorized browser speech, then text.
   // Retain the optional local provider only for a future explicit configuration.
   if(this.settings.TTS_FALLBACK_PROVIDER!=='indic_parler'||this.settings.INDIC_PARLER_ENABLED!=='true'||remaining()<1)return null;
   if(this.settings.NODE_ENV==='production'||env.NODE_ENV==='production'||['VERCEL','NETLIFY','RENDER','RAILWAY_ENVIRONMENT','FLY_APP_NAME','K_SERVICE','WEBSITE_SITE_NAME','AWS_LAMBDA_FUNCTION_NAME'].some(key=>!!this.settings[key]||!!env[key])){this.diagnose('indic_parler','deferred_provider_not_available_in_hosted_runtime');return null;}
   try{return await generate('indic_parler');}catch(e){this.diagnose('indic_parler',e instanceof Failure?e.code:'audio_processing_failed');return null;}
  }catch{this.diagnose('tts','safe_text_fallback');return null;}finally{this.active=false;}
 }
}
export const ttsEngine=new TtsEngine();
