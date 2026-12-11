import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
const execute=promisify(execFile);
export const MAX_AUDIO_BYTES=16*1024*1024;
export function splitSpeech(text:string,max=400,maxChunks=32){
 const units=[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)].map(s=>s.segment),parts:string[]=[];
 let start=0;while(start<units.length){let end=start,size=0;while(end<units.length&&size+units[end].length<=max){size+=units[end].length;end++;}if(end===start)throw Error('TTS_TEXT_LIMIT');
  if(end<units.length){for(let i=end-1;i>start+(end-start)/2;i--)if(/[\s.!?।。]/u.test(units[i])){end=i+1;break;}}
  parts.push(units.slice(start,end).join(''));if(parts.length>maxChunks)throw Error('TTS_TEXT_LIMIT');start=end;
 }return parts;
}
function pcm(bytes:Buffer){
 if(bytes.length<44||bytes.length>MAX_AUDIO_BYTES||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE'||bytes.readUInt32LE(4)+8!==bytes.length)throw Error('TTS_INVALID_AUDIO');
 let format:Buffer|undefined;const data:Buffer[]=[];let position=12;
 while(position+8<=bytes.length){const type=bytes.toString('ascii',position,position+4),length=bytes.readUInt32LE(position+4),end=position+8+length;if(end>bytes.length)throw Error('TTS_INVALID_AUDIO');const body=bytes.subarray(position+8,end);if(type==='fmt ')format=body;if(type==='data')data.push(body);position=end+(length%2);}
 if(position!==bytes.length||!format||format.length<16||!data.length)throw Error('TTS_INVALID_AUDIO');
 const encoding=format.readUInt16LE(0),channels=format.readUInt16LE(2),rate=format.readUInt32LE(4),bits=format.readUInt16LE(14),align=channels*bits/8,content=Buffer.concat(data);
 if(![1,3].includes(encoding)||![1,2].includes(channels)||rate<8000||rate>96000||![16,24,32].includes(bits)||(encoding===3&&bits!==32)||format.readUInt16LE(12)!==align||format.readUInt32LE(8)!==rate*align||!content.length||content.length%align)throw Error('TTS_INVALID_AUDIO');
 // Reject non-finite samples, silence and DC-only output, not merely bad headers.
 let sum=0,squares=0;const count=content.length/(bits/8);for(let i=0;i<content.length;i+=bits/8){const value=encoding===3?content.readFloatLE(i):bits===16?content.readInt16LE(i)/32768:bits===24?content.readIntLE(i,3)/8388608:content.readInt32LE(i)/2147483648;if(!Number.isFinite(value))throw Error('TTS_INVALID_AUDIO');sum+=value;squares+=value*value;}
 if(squares/count-(sum/count)**2<1e-8)throw Error('TTS_INVALID_AUDIO');return {format,data:content};
}
export function validAudio(bytes:Buffer,codec:'wav'|'opus'){
 if(codec==='wav'){pcm(bytes);return;}
 if(bytes.length<64||bytes.length>MAX_AUDIO_BYTES||bytes.toString('ascii',0,4)!=='OggS'||!bytes.subarray(0,256).includes(Buffer.from('OpusHead')))throw Error('TTS_INVALID_AUDIO');
 // Require a complete Ogg page sequence including the end-of-stream flag.
 let position=0,lastFlags=0;while(position<bytes.length){if(position+27>bytes.length||bytes.toString('ascii',position,position+4)!=='OggS')throw Error('TTS_INVALID_AUDIO');const n=bytes[position+26];if(position+27+n>bytes.length)throw Error('TTS_INVALID_AUDIO');let length=0;for(let i=0;i<n;i++)length+=bytes[position+27+i];lastFlags=bytes[position+5];position+=27+n+length;if(position>bytes.length)throw Error('TTS_INVALID_AUDIO');}if(!(lastFlags&4))throw Error('TTS_INVALID_AUDIO');
}
export function joinWav(chunks:Buffer[]){
 const decoded=chunks.map(pcm);if(!decoded.length)throw Error('TTS_INVALID_AUDIO');const fmt=decoded[0].format;if(decoded.some(chunk=>!chunk.format.equals(fmt)))throw Error('TTS_AUDIO_FORMAT_CHANGED');
 const data=Buffer.concat(decoded.map(c=>c.data));if(data.length+64>MAX_AUDIO_BYTES)throw Error('TTS_AUDIO_LIMIT');const fmtPad=fmt.length%2,dataPad=data.length%2,total=12+8+fmt.length+fmtPad+8+data.length+dataPad,result=Buffer.alloc(total);result.write('RIFF');result.writeUInt32LE(total-8,4);result.write('WAVE',8);result.write('fmt ',12);result.writeUInt32LE(fmt.length,16);fmt.copy(result,20);const offset=20+fmt.length+fmtPad;result.write('data',offset);result.writeUInt32LE(data.length,offset+4);data.copy(result,offset+8);return result;
}
export async function wavToOpus(bytes:Buffer,executable:string,timeout:number){
 const directory=await fs.mkdtemp(path.resolve('artifacts/private-audio')+path.sep+'convert-');const input=path.join(directory,'input.wav'),output=path.join(directory,randomUUID()+'.ogg');
 try{await fs.writeFile(input,bytes,{mode:0o600});await execute(executable,['-nostdin','-v','error','-i',input,'-map_metadata','-1','-vn','-ac','1','-ar','48000','-c:a','libopus','-b:a','64k',output],{timeout:Math.max(1,timeout),maxBuffer:65536,windowsHide:true});const converted=await fs.readFile(output);validAudio(converted,'opus');return converted;}finally{await fs.rm(directory,{recursive:true,force:true});}
}
