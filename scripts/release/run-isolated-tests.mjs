import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {parse} from 'dotenv';

const workspace=process.cwd(),root=path.resolve('artifacts/production-release-20261213');
const [tag,...tests]=process.argv.slice(2);
if(!tag||!/^[a-z0-9-]{1,50}$/.test(tag)||!tests.length||tests.some(file=>!/^tests\/[a-zA-Z0-9_/-]+\.vitest\.ts$/.test(file)||!fs.existsSync(file)))throw Error('Use a unique batch tag followed by existing tests/*.vitest.ts paths');
const batch=path.join(root,'batches',tag),snapshot=path.join(batch,'workspace');
if(fs.existsSync(batch))throw Error('Batch already exists; inspect its process and preserve its result rather than overwrite/restart it.');
const profile=JSON.parse(fs.readFileSync(path.join(root,'database-profile.json'),'utf8'));
for(const field of ['DATABASE_URL','APP_DATABASE_URL']){const url=new URL(profile[field]);if(url.hostname!=='127.0.0.1'||url.port!=='65434'||url.pathname!=='/vb_release_20261213')throw Error('Refusing non-release database target');}
const container=JSON.parse(execFileSync('docker',['--context','desktop-linux','inspect',profile.containerId],{encoding:'utf8',windowsHide:true}))[0];
if(!container.State.Running||container.Name!=='/vb-stage1-isolated-pg'||container.Config.Labels?.['com.docker.compose.project']!=='vaanibandhu-keploy-isolated')throw Error('Fixture ownership/running check failed');
fs.mkdirSync(snapshot,{recursive:true});
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(file=>file&&fs.existsSync(file)&&fs.statSync(file).isFile());
const hashes=[];
for(const file of files){const target=path.join(snapshot,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(file,target);hashes.push({file,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')});}
const copy=(file)=>{if(!fs.existsSync(file)||!fs.statSync(file).isFile())return;const target=path.join(snapshot,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(file,target);};
for(const file of ['artifacts/demo-fixtures.json','artifacts/p0-audit/demo-fixtures.json','artifacts/p1/olostep-resolution-live.json'])copy(file);
for(const directory of ['artifacts/audio','artifacts/workflow-acceptance'])if(fs.existsSync(directory))for(const file of fs.readdirSync(directory))if(/\.(?:wav|ogg|webm)$/.test(file))copy(directory+'/'+file);
for(const relative of ['demo-accounts.json','manual-demo-accounts.json','p0-audit/demo-accounts.json','p0-audit/security-accounts.json','multi-site/state.json','permanent-demo/state.json']){
 const source=path.join('.secrets',relative);if(!fs.existsSync(source))continue;
 const scrub=value=>Array.isArray(value)?value.map(scrub):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,item])=>[key,/password|token|private.?key|secret/i.test(key)?'OFFLINE-SYNTHETIC-NOT-A-CREDENTIAL':scrub(item)])):value;
 const target=path.join(snapshot,'.secrets',relative);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,JSON.stringify(scrub(JSON.parse(fs.readFileSync(source,'utf8')))),{mode:0o600});
}
fs.symlinkSync(path.join(workspace,'node_modules'),path.join(snapshot,'node_modules'),'junction');
const local=fs.existsSync('.env')?parse(fs.readFileSync('.env')):{};
const env={...process.env};for(const key of Object.keys(env))if(/SECRET|TOKEN|PRIVATE_KEY|PASSWORD|CREDENTIALS|API_KEY/.test(key))delete env[key];
Object.assign(env,{...Object.fromEntries(['DATABASE_URL','APP_DATABASE_URL','SUPABASE_SSL_ROOT_CERT'].map(key=>[key,profile[key]])),NODE_ENV:'test',LOCAL_FICTIONAL_DEMO_ENABLED:'true',VB_OFFLINE_VERIFICATION:'true',GIT_CEILING_DIRECTORIES:workspace,NODE_OPTIONS:'--import='+pathToFileURL(path.join(snapshot,'tests/helpers/release-network-guard.mjs')).href});
env.VB_RUN_ROLLBACK_CANONICAL='true';env.DB_POOL_MAX='4';env.VB_RELEASE_RESEED_PER_FILE='true';env.VB_AUDIT_ISOLATED='true';
for(const key of ['FIREBASE_PROJECT_ID','FIREBASE_AUTH_DOMAIN','FIREBASE_APP_ID','SUPABASE_URL'])if(local[key])env[key]=local[key];
for(const key of ['GROQ_API_KEY','SARVAM_API_KEY','BAZAARLINK_API_KEY','CRUSTDATA_API_KEY','OLOSTEP_API_KEY','FIREBASE_API_KEY'])env[key]='OFFLINE-SYNTHETIC-NOT-A-CREDENTIAL';
for(const key of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','GROQ_TRANSCRIPTION_ENABLED','SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED','SPONSOR_LIVE_CALLS_ENABLED','TELEGRAM_OUTBOUND_ENABLED','TELEGRAM_AI_ENABLED','TELEGRAM_POLLING_ENABLED','BAZAARLINK_FALLBACK_ENABLED'])env[key]='false';
for(const key of ['VB_PROVIDER_BUDGET_ID','VB_SEMANTIC_BUDGET_ID','VB_SUPPLIER_BUDGET_ID'])env[key]='';
// Each batch gets distinct database IDs and emulator identities. A repeated run
// cannot inherit a previously mutated test tenant or customer credentials.
Object.assign(env,{VB_RELEASE_TEST_AUTH:'true',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099',FIREBASE_PROJECT_ID:'demo-vaanibandhu-release',VB_RELEASE_FIXTURE_NAMESPACE:crypto.randomBytes(8).toString('hex')});
const baseAccounts=path.join(snapshot,'.secrets/demo-accounts.json');
if(fs.existsSync(baseAccounts))fs.rmSync(baseAccounts);
const seedLog=fs.openSync(path.join(batch,'seed.log'),'a');
try{execFileSync(process.execPath,['--import','tsx','scripts/release/seed-test-auth.ts'],{cwd:snapshot,env,stdio:['ignore',seedLog,seedLog],windowsHide:true,timeout:60000});}
finally{fs.closeSync(seedLog);}
const manifest={at:new Date().toISOString(),head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tests,sourceHashes:hashes,sourceAggregate:crypto.createHash('sha256').update(JSON.stringify(hashes)).digest('hex'),database:profile.database,realDatabase:true,restrictedRole:'vb_runtime',realProviderTraffic:false,realFirebaseTraffic:false,priorReportsProtected:true,workingDirectory:snapshot};
fs.writeFileSync(path.join(batch,'manifest.json'),JSON.stringify(manifest,null,2));
const log=fs.openSync(path.join(batch,'run.log'),'a');
const child=spawn(process.execPath,['node_modules/vitest/vitest.mjs','run',...tests,'--reporter=default','--reporter=json','--outputFile='+path.join(batch,'results.json')],{cwd:snapshot,env,stdio:['ignore',log,log],windowsHide:true});
fs.closeSync(log);const processFile=path.join(batch,'process.json');fs.writeFileSync(processFile,JSON.stringify({pid:child.pid,status:'running',startedAt:new Date().toISOString()},null,2));
child.on('error',error=>{fs.writeFileSync(processFile,JSON.stringify({pid:child.pid,status:'spawn_failed',code:error.code},null,2));process.exitCode=1;});
child.on('exit',(code,signal)=>{fs.writeFileSync(processFile,JSON.stringify({pid:child.pid,status:'exited',exitCode:code,signal,finishedAt:new Date().toISOString()},null,2));const output=path.join(batch,'results.json');let summary={};if(fs.existsSync(output)){const r=JSON.parse(fs.readFileSync(output,'utf8'));summary={pass:r.numPassedTests,fail:r.numFailedTests,skip:r.numPendingTests};}console.log(JSON.stringify({batch:tag,exitCode:code,...summary,result:output}));process.exitCode=code??1;});
