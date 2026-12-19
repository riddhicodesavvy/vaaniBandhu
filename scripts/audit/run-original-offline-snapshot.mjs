import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {parse} from 'dotenv';

const workspace=process.cwd(),root=path.resolve('artifacts/architecture-verification-20261211');
const tag=process.env.VB_OFFLINE_SNAPSHOT_TAG||'20261212';
if(!/^[a-z0-9-]{8,40}$/.test(tag))throw Error('Invalid offline snapshot tag');
const suffix=tag==='20261212'?'':'-'+tag;
const snapshot=path.join(root,'original-offline-snapshot-'+tag);
if(fs.existsSync(snapshot))throw Error('Snapshot already exists; inspect its recorded process before creating another run.');
fs.mkdirSync(snapshot,{recursive:true});
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const hashes=[];
for(const file of files){if(!fs.existsSync(file)||!fs.statSync(file).isFile())continue;const target=path.join(snapshot,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(file,target);hashes.push({file,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')});}
// Prior reports are copied, so test hooks may write their usual paths without
// altering original evidence. Private live allowance files are never copied.
function* reports(directory,relative=''){
 for(const entry of fs.readdirSync(directory,{withFileTypes:true})){
  if(!relative&&['architecture-verification-20261211','private-provider-budgets'].includes(entry.name)||entry.isSymbolicLink())continue;
  const name=relative?relative+'/'+entry.name:entry.name;
  if(entry.isDirectory())yield*reports(path.join(directory,entry.name),name);
  else if(entry.isFile()&&name.endsWith('.json'))yield name;
 }
}
for(const relative of reports('artifacts')){
 const source=path.join(workspace,'artifacts',relative);if(!fs.statSync(source).isFile()||fs.statSync(source).size>10000000)continue;
 const target=path.join(snapshot,'artifacts',relative);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(source,target);
}
for(const relative of ['demo-accounts.json','manual-demo-accounts.json','p0-audit/demo-accounts.json','p0-audit/security-accounts.json','permanent-demo/state.json']){
 const source=path.join('.secrets',relative);if(!fs.existsSync(source))continue;
 const data=JSON.parse(fs.readFileSync(source,'utf8'));
 const scrub=value=>Array.isArray(value)?value.map(scrub):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,item])=>[key,/password|token|private.?key|secret/i.test(key)?'OFFLINE-SYNTHETIC-NOT-A-CREDENTIAL':scrub(item)])):value;
 const target=path.join(snapshot,'.secrets',relative);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,JSON.stringify(scrub(data)),{mode:0o600});
}
if(fs.existsSync('artifacts/audio')){fs.mkdirSync(path.join(snapshot,'artifacts/audio'),{recursive:true});for(const file of fs.readdirSync('artifacts/audio')){const source=path.join('artifacts/audio',file);if(fs.statSync(source).isFile())fs.copyFileSync(source,path.join(snapshot,'artifacts/audio',file));}}
fs.symlinkSync(path.join(workspace,'node_modules'),path.join(snapshot,'node_modules'),'junction');
const local=fs.existsSync('.env')?parse(fs.readFileSync('.env')):{};
const env={...process.env,NODE_OPTIONS:'--import='+pathToFileURL(path.join(snapshot,'scripts/audit/offline-network-guard.mjs')).href,VB_OFFLINE_VERIFICATION:'true',GIT_CEILING_DIRECTORIES:workspace};
for(const key of Object.keys(env))if(/SECRET|TOKEN|PRIVATE_KEY|PASSWORD|CREDENTIALS|API_KEY/.test(key))delete env[key];
for(const key of ['GROQ_API_KEY','BAZAARLINK_API_KEY','SARVAM_API_KEY','CRUSTDATA_API_KEY','OLOSTEP_API_KEY'])env[key]='OFFLINE-SYNTHETIC-NOT-A-CREDENTIAL';
for(const key of ['FIREBASE_PROJECT_ID','FIREBASE_AUTH_DOMAIN','FIREBASE_APP_ID','SUPABASE_URL'])if(local[key])env[key]=local[key];
env.FIREBASE_API_KEY='OFFLINE-SYNTHETIC-NOT-A-CREDENTIAL';
for(const key of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','GROQ_TRANSCRIPTION_ENABLED','SARVAM_SYNTHESIS_ENABLED','SPONSOR_LIVE_CALLS_ENABLED','TELEGRAM_OUTBOUND_ENABLED','BAZAARLINK_FALLBACK_ENABLED'])env[key]='false';
if(process.env.VB_OFFLINE_MOCK_PROVIDERS==='true')for(const key of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','GROQ_TRANSCRIPTION_ENABLED','SARVAM_SYNTHESIS_ENABLED','SPONSOR_LIVE_CALLS_ENABLED'])env[key]='true';
const output=path.join(root,'original-offline-all'+suffix+'.json'),log=path.join(root,'original-offline-all'+suffix+'.log');
const manifest={at:new Date().toISOString(),snapshot,sourceHead:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),sourceHashes:hashes,sourceAggregate:crypto.createHash('sha256').update(JSON.stringify(hashes)).digest('hex'),priorReportsCopied:true,liveCredentialsCopied:false,realNetworkAllowed:false};
fs.writeFileSync(path.join(root,'original-offline-manifest'+suffix+'.json'),JSON.stringify(manifest,null,2));
const child=spawn(process.execPath,['node_modules/vitest/vitest.mjs','run','--config','vitest.architecture-offline.config.ts','--reporter=default','--reporter=json','--outputFile='+output],{cwd:snapshot,env,windowsHide:true,stdio:['ignore','pipe','pipe']});
fs.writeFileSync(path.join(root,'original-offline-process'+suffix+'.json'),JSON.stringify({at:new Date().toISOString(),pid:child.pid,state:'running',snapshot},null,2));
const stream=fs.createWriteStream(log);child.stdout.pipe(stream);child.stderr.pipe(stream);
const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve);});
stream.end();
fs.writeFileSync(path.join(root,'original-offline-process'+suffix+'.json'),JSON.stringify({at:new Date().toISOString(),pid:child.pid,state:'exited',exitCode:code,snapshot,output,log},null,2));
console.log(JSON.stringify({exitCode:code,output,log}));process.exitCode=typeof code==='number'?code:1;
