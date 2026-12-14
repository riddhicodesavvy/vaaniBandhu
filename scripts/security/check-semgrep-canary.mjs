import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {prepareArtifactOutput} from './artifact-output.ts';
import {transportRuleId} from './semgrep-policy.ts';
const configRoot=fs.realpathSync(process.argv[2]||'artifacts/security/semgrep-configs');
const output=prepareArtifactOutput(process.argv[3]||'artifacts/security/semgrep-canary'),source=path.join(output,'source');fs.mkdirSync(source);
const manifest=JSON.parse(fs.readFileSync(path.join(configRoot,'manifest.json'),'utf8'));
const names=['typescript','nodejs','react','owasp-top-ten'];
if(manifest.engine!=='1.189.0'||manifest.results.length!==4)throw Error('Unexpected reviewed rules');
for(const name of names){const entry=manifest.results.find(r=>r.pack===name);if(!entry?.generatedSha256||createHash('sha256').update(fs.readFileSync(path.join(configRoot,name+'.yml'))).digest('hex')!==entry.generatedSha256)throw Error('Rule hash mismatch');}
// Static source only. None of these URLs are ever requested.
const cases=[['http://localhost:3100/api/me',false],['http://127.0.0.1:9099/emulator',false],['http://[::1]:3100/api/me',false],['HTTP://LOCALHOST:3100/api/me',false],['http://127.0.0.1',false],['http://public.example/api/me',true],['http://localhost.attacker.example/api/me',true],['http://localhost@attacker.example/api/me',true],['http://127.0.0.1.attacker.example/',true],['http://127.0.0.1:3100@attacker.example/',true],['http://localhost:3100@attacker.example/',true],['http://localhost.:3100/',true],['http://127.0.0.1:PORT/api/me',true],['https://public.example/api/me',false]];
fs.writeFileSync(path.join(source,'transport-canary.ts'),cases.map(([url])=>'fetch('+JSON.stringify(url)+');').join('\n')+'\n',{flag:'wx'});fs.writeFileSync(path.join(source,'.semgrepignore'),'');
const docker=process.argv.includes('--docker'),image='semgrep/semgrep@sha256:2408c330d17e5454690bb878ecbe48161ca20dca131c763128f0dc4b01e27d40';
const configs=names.flatMap(name=>['--config',docker?'/rules/'+name+'.yml':path.join(configRoot,name+'.yml')]);
const args=['scan','--oss-only',...configs,'--metrics=off','--disable-version-check','--disable-nosem','--no-git-ignore','--strict','--error','--json','--jobs','2','transport-canary.ts'];
const env={...process.env,SEMGREP_SEND_METRICS:'off',SEMGREP_ENABLE_VERSION_CHECK:'0'};for(const key of Object.keys(env))if(/SECRET|TOKEN|PASSWORD|API_KEY|DATABASE|CREDENTIAL/.test(key))delete env[key];
const stdout=fs.openSync(path.join(output,'results.json'),'wx'),stderr=fs.openSync(path.join(output,'scan.log'),'wx');
const command=docker?'docker':'semgrep',prefix=docker?['--context','desktop-linux','run','--rm','--pull=never','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--user','65534:65534','--memory','2g','--cpus','2','--pids-limit','128','--tmpfs','/tmp:rw,nosuid,nodev,mode=1777','--env','HOME=/tmp','--env','SEMGREP_SETTINGS_FILE=/tmp/settings.yml','--env','SEMGREP_SEND_METRICS=off','--env','SEMGREP_ENABLE_VERSION_CHECK=0','--mount','type=bind,source='+source+',target=/src,readonly','--mount','type=bind,source='+configRoot+',target=/rules,readonly','--workdir','/src','--entrypoint','semgrep',image]:[];
const result=spawnSync(command,[...prefix,...args],{cwd:source,env,stdio:['ignore',stdout,stderr],windowsHide:true});fs.closeSync(stdout);fs.closeSync(stderr);
let report;try{report=JSON.parse(fs.readFileSync(path.join(output,'results.json'),'utf8'));}catch{report={results:[],errors:[{type:'scanner_output_invalid'}]};}
const expected=cases.flatMap(([,reported],index)=>reported?[index+1]:[]),actual=(report.results||[]).map(f=>f.start.line).sort((a,b)=>a-b);
const passed=result.status===1&&!result.error&&(report.errors||[]).length===0&&JSON.stringify(actual)===JSON.stringify(expected)&&(report.results||[]).every(f=>f.path==='transport-canary.ts'&&f.check_id.endsWith(transportRuleId));
const verification={at:new Date().toISOString(),passed,expectedLines:expected,actualLines:actual,scannerExit:result.status,scannerError:result.error?.code,errors:report.errors?.length,scope:'Actual scanner detector canary;not source security acceptance;static URLs never executed',engine:manifest.engine,...(docker?{image,network:'none',credentialsForwarded:false}:{})};
fs.writeFileSync(path.join(output,'verification.json'),JSON.stringify(verification,null,2),{flag:'wx'});console.log(JSON.stringify(verification));if(!passed)process.exitCode=1;
