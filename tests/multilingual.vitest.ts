import {it,expect,afterAll} from 'vitest';
import fs from 'node:fs';
import {transcribe} from '../server/media.ts';
import {readAloud} from '../server/voice.ts';
import {closePool} from '../server/db.ts';
import {demoPrincipal} from './helpers/demo.ts';
afterAll(closePool);
for(const [locale,pattern] of [['en',/hello|welcome/i],['hi',/[\u0900-\u097f]/],['bn',/[\u0980-\u09ff]/],['ta',/[\u0b80-\u0bff]/]] as const){
 it(`live ${locale} STT decodes the labelled synthetic Sarvam sample`,async()=>{const bytes=fs.readFileSync(`artifacts/audio/sarvam-${locale}-IN.wav`);const text=await transcribe(bytes,locale);expect(text).toMatch(pattern);},60000);
}
it('Bengali machine wage readback preserves exact verified INR values and supplies real speech',async()=>{const {principal}=await demoPrincipal('bijoy');const result=await readAloud(principal,{kind:'wages',locale:'bn'});expect(result.replyText).toContain('855.00');expect(result.replyText).toContain('355.00');expect(result.replyText).toMatch(/[\u0980-\u09ff]/);expect(result.audioRef).toBeTruthy();},60000);
it('the earlier Tamil default-persona sample cannot forward incompatible-script text into tools',async()=>{try{const text=await transcribe(fs.readFileSync('artifacts/audio/sarvam-ta-IN-default-persona.wav'),'ta');expect(text).toMatch(/[\u0b80-\u0bff]/);expect(text).not.toMatch(/[\u0600-\u06ff]/);}catch(error:any){expect(error.code).toBe('TRANSCRIPT_LANGUAGE_MISMATCH');}},60000);
