import fs from 'node:fs';
import path from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
// Pure mocked-domain checks only. This runner never starts the database fixture,
// auth emulator, Docker, a provider or an outbound messaging integration.
const [tag,...tests]=process.argv.slice(2);
if(!tag||!/^[a-z0-9-]+$/.test(tag)||!tests.length||tests.some(file=>!/^tests\/[a-z0-9-]+\.vitest\.ts$/.test(file)||!fs.existsSync(file)))throw Error('Unique tag and explicit unit test paths required');
const root=path.resolve('artifacts/production-release-20261213/offline-unit-'+tag);
fs.mkdirSync(root,{recursive:false});
const env={...process.env,NODE_ENV:'test',VB_RELEASE_RESEED_PER_FILE:'false',VB_RELEASE_TEST_AUTH:'false',DOTENV_CONFIG_PATH:path.join(root,'no-environment-file'),NODE_OPTIONS:'--import='+pathToFileURL(path.resolve('tests/helpers/release-network-guard.mjs')).href};
for(const key of Object.keys(env))if(/DATABASE|FIREBASE|SECRET|TOKEN|PASSWORD|CREDENTIAL|API_KEY|BUDGET_ID/.test(key))delete env[key];
for(const key of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSCRIPTION_ENABLED','GROQ_TRANSLATION_ENABLED','SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED','SPONSOR_LIVE_CALLS_ENABLED','TELEGRAM_OUTBOUND_ENABLED','TELEGRAM_AI_ENABLED','TELEGRAM_POLLING_ENABLED','BAZAARLINK_FALLBACK_ENABLED'])env[key]='false';
fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify({at:new Date().toISOString(),head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tests,scope:'Pure mocked-domain tests; no database/profile/emulator/provider credentials; all external network blocked'},null,2));
const log=fs.openSync(path.join(root,'run.log'),'wx');
const result=spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run',...tests,'--reporter=default','--reporter=json','--outputFile='+path.join(root,'results.json')],{env,stdio:['ignore',log,log],windowsHide:true});fs.closeSync(log);
const output=path.join(root,'results.json'),report=fs.existsSync(output)?JSON.parse(fs.readFileSync(output)):{};
console.log(JSON.stringify({tag,exitCode:result.status,error:result.error?.code,pass:report.numPassedTests,fail:report.numFailedTests,skip:report.numPendingTests,root}));process.exitCode=result.status??1;
