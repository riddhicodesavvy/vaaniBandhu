import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import yaml from 'js-yaml';
import {refineSemgrepPack} from './semgrep-policy.ts';
import {prepareArtifactOutput} from './artifact-output.ts';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const lock=JSON.parse(fs.readFileSync(new URL('./semgrep-rules.lock.json',import.meta.url),'utf8'));
const names=['typescript','nodejs','react','owasp-top-ten'];
if(lock.engine!=='1.189.0'||lock.packs.length!==4||new Set(lock.packs.map(p=>p.name)).size!==4||lock.packs.some(p=>!names.includes(p.name)||!/^[a-f0-9]{64}$/.test(p.sha256)))throw Error('Unexpected reviewed pack manifest');
const output=prepareArtifactOutput(process.argv[2]||'artifacts/security/semgrep-configs');
const results=await Promise.allSettled(lock.packs.map(async pack=>{
 const url='https://semgrep.dev/c/p/'+pack.name,response=await fetch(url,{redirect:'error',headers:{Accept:'application/yaml'},signal:AbortSignal.timeout(30000)});
 if(!response.ok||response.url!==url)throw Error(pack.name+': public rule endpoint failed or redirected');
 const reader=response.body.getReader(),chunks=[];let length=0;
 for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>10_000_000){await reader.cancel();throw Error(pack.name+': oversized rule pack');}chunks.push(value);}
 const bytes=Buffer.concat(chunks);if(sha(bytes)!==pack.sha256)throw Error(pack.name+': upstream bytes changed;review/hash update required');
 const parsed=yaml.load(bytes.toString('utf8'),{schema:yaml.JSON_SCHEMA}),{config,changed}=refineSemgrepPack(parsed);
 if(config.rules.length!==pack.rules||changed!==pack.transportRules)throw Error(pack.name+': upstream detector inventory changed');
 const generated=yaml.dump(config,{lineWidth:-1,noRefs:true});fs.writeFileSync(path.join(output,pack.name+'.yml'),generated,{flag:'wx'});
 return {pack:pack.name,url,originalSha256:pack.sha256,generatedSha256:sha(generated),rules:config.rules.length,transportRulesRefined:changed};
}));
const manifest={at:new Date().toISOString(),engine:lock.engine,scope:'All upstream rules retained;only exact-loopback HTTP host-boundary regex refined;no severity/path/rule exclusions',results:results.map((result,index)=>result.status==='fulfilled'?result.value:{pack:lock.packs[index].name,error:String(result.reason)})};
fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2),{flag:'wx'});console.log(JSON.stringify(manifest));
if(results.some(result=>result.status==='rejected'))process.exitCode=1;
