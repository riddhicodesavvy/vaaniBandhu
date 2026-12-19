// Offline regression: mocked providers and synthetic audio; no live calls.
import {it,expect,vi} from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {TtsEngine} from '../server/tts/engine.ts';
import {beforeEach,afterEach} from 'vitest';
import {applySyntheticTestProviderEnv} from './helpers/canonical-test-harness.ts';
let synthetic:ReturnType<typeof applySyntheticTestProviderEnv>;
beforeEach(()=>{synthetic=applySyntheticTestProviderEnv(vi.stubEnv,{sarvam:true});});
afterEach(()=>{synthetic?.cleanup();vi.unstubAllEnvs();});
import {joinWav,splitSpeech,validAudio} from '../server/tts/audio.ts';
import {browserSpeechChunks} from '../web/src/features/voice/browser-speech.ts';
const settings={SARVAM_SYNTHESIS_ENABLED:'true',TTS_LIVE_CALLS_ENABLED:'true',TTS_PRIMARY_PROVIDER:'sarvam',TTS_FALLBACK_PROVIDER:'indic_parler',INDIC_PARLER_ENABLED:'true',INDIC_PARLER_BASE_URL:'http://127.0.0.1:8200',INDIC_PARLER_AUTH_TOKEN:'fictional-service-token-for-offline-fixtures',SARVAM_API_KEY:'fictional-sarvam-fixture-key'};
it.each([{NODE_ENV:'production'},{VERCEL:'1'},{K_SERVICE:'hosted-service'}])('hosted configuration %j cannot contact the deferred local speech prototype',async hosted=>fixture(async file=>{
 const send=vi.fn(async(input:any)=>String(input).includes('sarvam.ai')?new Response(null,{status:402}):new Response(new Uint8Array(wave())));
 expect(await new TtsEngine({...settings,...hosted},send,Date.now,file,()=>{}).synthesize('Synthetic hosting boundary check.','en')).toBeNull();
 expect(send).toHaveBeenCalledOnce();expect(String(send.mock.calls[0][0])).toContain('api.sarvam.ai');
}));
function wave(){const b=Buffer.alloc(244);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVE',8);b.write('fmt ',12);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(24000,24);b.writeUInt32LE(48000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(200,40);for(let i=44;i<b.length;i+=2)b.writeInt16LE(i%40<20?1200:-1200,i);return b;}
async function fixture(run:(file:string)=>Promise<void>){const directory=await fs.mkdtemp(path.join(os.tmpdir(),'vb-tts-future-'));try{await run(path.join(directory,'circuit.json'));}finally{await fs.rm(directory,{recursive:true,force:true});}}
it('both disabled gates cover the primary and fallback without any HTTP calls',async()=>{
 const send=vi.fn(async()=>{throw Error('Network must remain off');});for(const flag of ['SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED'])expect(await new TtsEngine({...settings,[flag]:'false'},send).synthesize('Fictional instruction','en')).toBeNull();expect(send).not.toHaveBeenCalled();
});
it('the permanent browser fallback chain never contacts the deferred local provider even if its legacy enable flag is true',async()=>fixture(async file=>{
 const send=vi.fn(async(_input:any)=>new Response(null,{status:402}));
 expect(await new TtsEngine({...settings,TTS_FALLBACK_PROVIDER:'browser'},send,Date.now,file,()=>{}).synthesize('Fictional browser fallback.','en')).toBeNull();
 expect(send).toHaveBeenCalledTimes(1);expect(String(send.mock.calls[0][0])).toContain('api.sarvam.ai');
}));
it('quota exhaustion falls back once and persists across engine instances without probing Sarvam',async()=>fixture(async file=>{
 const audio=wave(),send=vi.fn(async(input:any)=>String(input).includes('sarvam.ai')?new Response(null,{status:402}):new Response(new Uint8Array(audio)));
 const first=new TtsEngine(settings,send,()=>1000,file,()=>{});expect(await first.synthesize('Fictional instruction','en')).toEqual(joinWav([audio]));
 const second=new TtsEngine(settings,send,()=>2000,file,()=>{});await second.synthesize('Another fictional instruction','en');expect(send.mock.calls.filter(([url])=>String(url).includes('sarvam.ai'))).toHaveLength(1);
}));
it.each([429,500,503])('eligible HTTP %s failures use the secondary provider without repeating an action',async status=>fixture(async file=>{
 const send=vi.fn(async(input:any)=>String(input).includes('sarvam.ai')?new Response(null,{status}):new Response(new Uint8Array(wave())));expect(await new TtsEngine(settings,send,Date.now,file,()=>{}).synthesize('Read only.','hi')).not.toBeNull();expect(send).toHaveBeenCalledTimes(2);
}));
it('authentication errors latch separately until explicit reset, while a missing fallback yields text',async()=>fixture(async file=>{
 const send=vi.fn(async()=>new Response(null,{status:401}));const engine=new TtsEngine({...settings,INDIC_PARLER_ENABLED:'false'},send,()=>1000,file,()=>{});expect(await engine.synthesize('Read only.','bn')).toBeNull();expect(await engine.synthesize('Read again.','bn')).toBeNull();expect(send).toHaveBeenCalledTimes(1);expect(JSON.parse(await fs.readFile(file,'utf8')).resetRequired).toBe(true);
}));
it('invalid primary audio and local-service timeout never claim generated speech',async()=>fixture(async file=>{
 const send=vi.fn(async(input:any)=>{if(String(input).includes('sarvam.ai'))return new Response(JSON.stringify({audios:['invalid']}));throw new DOMException('bounded timeout','TimeoutError');});expect(await new TtsEngine(settings,send,Date.now,file,()=>{}).synthesize('Read only.','ta')).toBeNull();
}));
it('all multilingual chunks retain the exact full text and joins preserve PCM payloads',()=>{
 const text='Protective equipment. सुरक्षा उपकरण। সুরক্ষা সরঞ্জাম। பாதுகாப்பு உபகரணம். '.repeat(30);expect(splitSpeech(text,200).join('')).toBe(text);expect(browserSpeechChunks(text).join('')).toBe(text);const combined=joinWav([wave(),wave()]);expect(combined.readUInt32LE(40)).toBe(400);expect(()=>validAudio(combined,'wav')).not.toThrow();expect(()=>splitSpeech(text,100,1)).toThrow();
});
