import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
const root=path.resolve('artifacts/architecture-verification-20261211');
const runTag=process.env.VB_ISOLATED_RUN_TAG;
if(runTag&&!/^[a-z][a-z0-9-]{0,39}$/.test(runTag))throw Error('Invalid isolated run tag');
const profile=JSON.parse(fs.readFileSync(path.join(root,'isolated-db-'+(runTag||'verified'),'profile.json'),'utf8'));
for(const key of ['DATABASE_URL','APP_DATABASE_URL']){
 const url=new URL(profile[key]);
 if(url.hostname!=='127.0.0.1'||url.port!=='65433'||url.pathname!=='/vb_architecture')throw Error('Refusing a non-isolated database target');
}
const inspected=JSON.parse(execFileSync('docker',['--context','desktop-linux','inspect',profile.containerId],{encoding:'utf8',windowsHide:true}))[0];
if(!inspected.State.Running||inspected.Config.Labels?.['com.openai.codex.purpose']!=='vaanibandhu-isolated-architecture-tests')throw Error('Isolated test container ownership/running check failed');
const env={...process.env,...Object.fromEntries(['DATABASE_URL','APP_DATABASE_URL','SUPABASE_SSL_ROOT_CERT'].map(key=>[key,profile[key]])),VB_RUN_ROLLBACK_CANONICAL:'true',GROQ_ASSISTANT_ENABLED:'false',GROQ_TRANSLATION_ENABLED:'false',GROQ_TRANSCRIPTION_ENABLED:'false',SARVAM_SYNTHESIS_ENABLED:'false',TELEGRAM_OUTBOUND_ENABLED:'false',SPONSOR_LIVE_CALLS_ENABLED:'false',BAZAARLINK_FALLBACK_ENABLED:'false'};
const result=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run','tests/canonical-isolated-rollback.vitest.ts','--reporter=default','--reporter=json','--outputFile='+path.join(root,'isolated-canonical-current.json')],{env,stdio:'inherit',windowsHide:true});
process.exitCode=result.status??1;
