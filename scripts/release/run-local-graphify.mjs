import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync, spawnSync} from 'node:child_process';

// Deliberately no project documents, fixtures, credentials or database access.
const root=path.resolve('.'), out=path.resolve('artifacts/production-release-20261218/graphify-analysis-002');
if(fs.existsSync(out))throw Error('Preserve prior graph evidence; use a new run identifier');
const input=path.join(out,'source');fs.mkdirSync(input,{recursive:true});
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(file=>/^(server\/|web\/src\/|infra\/(?:firebase-admin|voice-config)\.ts$)/.test(file)&&/\.(?:ts|tsx)$/.test(file)&&fs.existsSync(file)&&!/(?:^|\/)(?:tests?|fixtures?|generated|backups?|node_modules|\.secrets)(?:\/|$)/i.test(file));
const manifest=files.map(file=>{
 const target=path.join(input,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(file,target);
 return {file,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')};
});
const python=path.resolve('artifacts/production-release-20261218/graphify-tooling/venv/Scripts/python.exe');
const env={...process.env,PYTHONUTF8:'1',PYTHONHASHSEED:'0',PYTHONNOUSERSITE:'1'};
for(const key of Object.keys(env))if(/KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL|DATABASE|FIREBASE|BUDGET|ANTHROPIC|OPENAI|GEMINI|GOOGLE|GROQ|SARVAM|BAZAAR|CLAUDE|GRAPHIFY/.test(key))delete env[key];
env.GRAPHIFY_DISABLE_LLM='1';
const commands=[];
function run(args,name,cwd=input){
 const result=spawnSync(python,['-m','graphify',...args],{cwd,env,encoding:'utf8',windowsHide:true,maxBuffer:8*1024*1024});
 fs.writeFileSync(path.join(out,name+'.log'),(result.stdout||'')+'\n'+(result.stderr||''),{flag:'wx'});
 commands.push({executable:path.relative(root,python),arguments:['-m','graphify',...args],exitCode:result.status,error:result.error?.code});
 fs.writeFileSync(path.join(out,'commands.json'),JSON.stringify(commands,null,2));
 console.log(JSON.stringify({step:name,exitCode:result.status,output:(result.stdout||'').slice(-1700),error:(result.stderr||'').slice(-600)}));
 if(result.status!==0)throw Error(name+' failed; preserve its log');
}
fs.writeFileSync(path.join(out,'source-manifest.json'),JSON.stringify({at:new Date().toISOString(),head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),scope:'Allowlisted local TypeScript application source only; no SQL/database introspection, documents, records or models',files:manifest},null,2));
run(['--version'],'version');
const integration=path.join(out,'codex-integration');fs.mkdirSync(integration);
run(['install','--platform','codex','--project'],'codex-integration',integration);
run(['extract',input,'--code-only','--no-dedup','--max-workers','2','--out',out,'--timing'],'extract');
run(['cluster-only',out,'--no-label'],'report');
console.log(JSON.stringify({out,sourceFiles:files.length}));
