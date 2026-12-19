import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {prepareArtifactOutput} from '../security/artifact-output.ts';

const image=process.argv[2];if(!/^vaanibandhu-runtime:verification-\d{3}$/.test(image||''))throw Error('Owned local runtime image required');
const output=prepareArtifactOutput('artifacts/production-release-20261218/decoder-'+image.slice(-3));
const audio=path.join(output,'audio');fs.mkdirSync(audio);
const ffmpeg=path.resolve('artifacts/tools/ffmpeg/ffmpeg.exe');
const installation=JSON.parse(fs.readFileSync('artifacts/tools/ffmpeg/installation.json'));
if(!installation.checksumVerified||installation.source!=='https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip'||createHash('sha256').update(fs.readFileSync('artifacts/tools/ffmpeg/essentials.zip')).digest('hex').toLowerCase()!==installation.sha256.toLowerCase())throw Error('Verified existing fixture encoder archive required');
const encode=args=>execFileSync(ffmpeg,['-nostdin','-v','error',...args],{stdio:['ignore','ignore','pipe'],windowsHide:true,timeout:30000});
encode(['-f','lavfi','-i','sine=frequency=440:duration=1','-ar','16000','-c:a','pcm_s16le',path.join(audio,'tone.wav')]);
for(const [file,codec]of [['tone.ogg','libopus'],['tone.webm','libopus'],['tone.m4a','aac']])encode(['-i',path.join(audio,'tone.wav'),'-c:a',codec,path.join(audio,file)]);
encode(['-f','lavfi','-i','anullsrc=r=16000:cl=mono','-t','1','-c:a','pcm_s16le',path.join(audio,'silent.wav')]);
encode(['-f','lavfi','-i','sine=frequency=440:duration=36','-ar','16000','-c:a','pcm_s16le',path.join(audio,'long.wav')]);
encode(['-f','lavfi','-i','color=c=blue:s=16x16:d=1','-i',path.join(audio,'tone.wav'),'-c:v','libvpx','-c:a','libopus','-shortest',path.join(audio,'video.webm')]);
const malformed=Buffer.alloc(100);malformed.write('RIFF');malformed.write('WAVE',8);fs.writeFileSync(path.join(audio,'malformed.wav'),malformed);
const cases=[...['tone.wav','tone.ogg','tone.webm','tone.m4a'].map(file=>({file,accept:true})),{file:'silent.wav',error:'EMPTY_AUDIO'},{file:'long.wav',error:'AUDIO_DURATION'},{file:'video.webm',error:'AUDIO_ONLY'},{file:'malformed.wav',error:'INVALID_AUDIO'}];
const bundle=path.join(output,'inspect.mjs');
const contents=`import fs from 'node:fs';import {inspectRecording} from './server/media.ts';const results=[];for(const item of ${JSON.stringify(cases)}){try{const info=await inspectRecording(fs.readFileSync('/verification/audio/'+item.file));results.push({...item,info,passed:item.accept===true});}catch(e){results.push({...item,actualError:e.code||e.name,passed:item.error===(e.code||e.name)});}}console.log(JSON.stringify({cases:results,passed:results.every(r=>r.passed)}));if(results.some(r=>!r.passed))process.exitCode=1;`;
await build({stdin:{contents,resolveDir:process.cwd(),sourcefile:'runtime-decoder-verification.ts'},outfile:bundle,bundle:true,platform:'node',target:'node24',format:'esm',packages:'external',logLevel:'silent'});
const docker=['--context','desktop-linux'];
const id=execFileSync('docker',[...docker,'image','inspect',image,'--format','{{.Id}}'],{encoding:'utf8',windowsHide:true}).trim();
const args=[...docker,'run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--memory','256m','--cpus','1','--pids-limit','64','--tmpfs','/app/artifacts:rw,nosuid,nodev,uid=65532,gid=65532,mode=0700','--mount','type=bind,source='+audio+',target=/verification/audio,readonly','--mount','type=bind,source='+bundle+',target=/app/decoder-check.mjs,readonly',id,'/app/decoder-check.mjs'];
let report;
try{report=JSON.parse(execFileSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:90000,maxBuffer:1024*1024}));}
catch(error){fs.writeFileSync(path.join(output,'stderr.log'),String(error.stderr||''),{flag:'wx'});try{report=JSON.parse(String(error.stdout));}catch{report={passed:false,error:error.code||error.name};}process.exitCode=1;}
report.image=id;report.scope='Actual application inspectRecording bundled from current source, executed with the final native decoder in a nonroot/read-only/network-none container;synthetic tones only;no microphone/provider requests';
report.sourceHashes=Object.fromEntries(['server/media.ts','server/media-probe.ts'].map(file=>[file,createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(report,null,2),{flag:'wx'});
console.log(JSON.stringify({passed:report.passed,cases:report.cases?.map(({file,passed,actualError})=>({file,passed,actualError})),output}));
if(!report.passed)process.exitCode=1;
