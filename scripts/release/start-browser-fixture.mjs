import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const tag=process.argv[2];if(!tag||!/^[a-z0-9-]+$/.test(tag))throw Error('Provide an existing release fixture batch');
const root=path.resolve('artifacts/production-release-20261213'),batch=path.join(root,'batches',tag),snapshot=path.join(batch,'workspace');
const result=JSON.parse(fs.readFileSync(path.join(batch,'process.json')));if(result.status!=='exited'||result.exitCode!==0)throw Error('Use a completed passing fixture batch');
const profile=JSON.parse(fs.readFileSync(path.join(root,'database-profile.json')));
const target=new URL(profile.APP_DATABASE_URL);if(target.hostname!=='127.0.0.1'||target.port!=='65434'||target.pathname!=='/vb_release_20261213'||target.username!=='vb_runtime')throw Error('Unexpected browser database');
const container=JSON.parse(execFileSync('docker',['--context','desktop-linux','inspect',profile.containerId],{encoding:'utf8',windowsHide:true}))[0];if(!container.State.Running||container.Name!=='/vb-stage1-isolated-pg')throw Error('Owned fixture container unavailable');
const record=path.join(batch,'browser-process.json');
const replacing=process.argv.includes('--replace-stopped');
if(fs.existsSync(record)){
 const previous=JSON.parse(fs.readFileSync(record));let alive=false;try{process.kill(previous.pid,0);alive=true;}catch{}
 if(alive||!replacing)throw Error('Browser fixture already launched; inspect the recorded PID/state rather than launch again');
 fs.renameSync(record,path.join(batch,'browser-process-stopped-'+Date.now()+'.json'));
}
if(fs.existsSync(path.join(snapshot,'dist'))){if(!replacing)throw Error('Build already copied; inspect instead of overwriting the browser fixture');}
else fs.cpSync(path.resolve('dist'),path.join(snapshot,'dist'),{recursive:true,errorOnExist:true});
const env={...process.env,...Object.fromEntries(['DATABASE_URL','APP_DATABASE_URL','SUPABASE_SSL_ROOT_CERT'].map(key=>[key,profile[key]])),NODE_ENV:'test',VB_RELEASE_TEST_AUTH:'true',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099',FIREBASE_PROJECT_ID:'demo-vaanibandhu-release',FIREBASE_API_KEY:'OFFLINE-SYNTHETIC-NOT-A-CREDENTIAL',FIREBASE_APP_ID:'1:000000000000:web:release-fixture',FIREBASE_AUTH_DOMAIN:'demo-vaanibandhu-release.firebaseapp.com',LOCAL_FICTIONAL_DEMO_ENABLED:'true',NODE_OPTIONS:'--import='+pathToFileURL(path.join(snapshot,'tests/helpers/release-network-guard.mjs')).href};
for(const key of Object.keys(env))if(/SECRET|TOKEN|PRIVATE_KEY|PASSWORD|CREDENTIALS/.test(key)&&!['DATABASE_URL','APP_DATABASE_URL'].includes(key))delete env[key];
for(const key of ['GROQ_API_KEY','SARVAM_API_KEY','BAZAARLINK_API_KEY','CRUSTDATA_API_KEY','OLOSTEP_API_KEY'])env[key]='OFFLINE-SYNTHETIC-NOT-A-CREDENTIAL';
for(const key of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSCRIPTION_ENABLED','GROQ_TRANSLATION_ENABLED','SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED','TTS_BROWSER_FALLBACK_ENABLED','SPONSOR_LIVE_CALLS_ENABLED','TELEGRAM_OUTBOUND_ENABLED','TELEGRAM_POLLING_ENABLED','TELEGRAM_AI_ENABLED','BAZAARLINK_FALLBACK_ENABLED'])env[key]='false';
for(const key of ['VB_PROVIDER_BUDGET_ID','VB_SEMANTIC_BUDGET_ID','VB_SUPPLIER_BUDGET_ID'])env[key]='';
env.CUSTOMER_ONBOARDING_ENABLED=process.argv.includes('--onboarding')?'true':'false';
const browserAccounts=path.join(snapshot,'.secrets/browser-accounts.json');
if(!replacing){
 if(fs.existsSync(browserAccounts))throw Error('Browser identities already exist; inspect rather than reseed');
 env.VB_RELEASE_FIXTURE_NAMESPACE=crypto.randomBytes(8).toString('hex');
 const seedLog=fs.openSync(path.join(batch,'browser-seed.log'),'a');
 try{execFileSync(process.execPath,['--import','tsx','scripts/release/seed-test-auth.ts','--browser-fixtures'],{cwd:snapshot,env,stdio:['ignore',seedLog,seedLog],windowsHide:true,timeout:60000});}finally{fs.closeSync(seedLog);}
}
if(!fs.existsSync(browserAccounts))throw Error('Dedicated browser identities missing');
const harness=path.resolve('scripts/release/browser-fixture-server.mjs'),log=fs.openSync(path.join(batch,'browser.log'),'a');
const child=spawn(process.execPath,['--import','tsx',harness],{cwd:snapshot,env,stdio:['ignore',log,log],windowsHide:true,detached:true});child.unref();fs.closeSync(log);
fs.writeFileSync(record,JSON.stringify({pid:child.pid,startedAt:new Date().toISOString(),url:'http://127.0.0.1:5185',snapshot,harnessSha256:crypto.createHash('sha256').update(fs.readFileSync(harness)).digest('hex'),paidProviders:false,outboundMessages:false,authentication:'Official local Firebase Auth emulator; not production token-signature certification'},null,2));
let ready=false;for(let i=0;i<40;i++){
 try{const response=await fetch('http://127.0.0.1:5185/api/config',{signal:AbortSignal.timeout(500)});const config=await response.json();const frontend=await fetch('http://127.0.0.1:5185/',{signal:AbortSignal.timeout(500)});const html=await frontend.text();if(config.firebase?.projectId==='demo-vaanibandhu-release'&&config.authEmulatorUrl==='http://127.0.0.1:9099'&&frontend.ok&&frontend.headers.get('content-type')?.includes('text/html')&&html.includes('id="root"')){ready=true;break;}}catch{}
 await new Promise(resolve=>setTimeout(resolve,500));
}
if(!ready)throw Error('Browser fixture failed readiness; inspect its private log and recorded PID');
console.log('Isolated browser fixture ready: http://127.0.0.1:5185');
