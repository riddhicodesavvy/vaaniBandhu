import fs from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { parse } from 'dotenv';
import yaml from 'js-yaml';

// Explicitly selected setup tools. No Firestore, billing, SMS or user writes.
const transport=new StdioClientTransport({command:process.execPath,args:['node_modules/firebase-tools/lib/bin/firebase.js','mcp','--dir',process.cwd(),'--tools','firebase_list_apps,firebase_create_app,firebase_get_sdk_config,firebase_deploy,firebase_deploy_status'],stderr:'pipe'});
transport.stderr?.resume();
const client=new Client({name:'vaanibandhu-phase0',version:'1.0.0'});
const evidence={checkedAt:new Date().toISOString(),project:'vaanibandhu-b9bb1',tests:[]};
async function call(name,args){
  const r=await client.callTool({name,arguments:args},undefined,{timeout:60000});
  if(r.isError)throw new Error(`TOOL_FAILED:${name}`);
  return r.structuredContent ?? yaml.load(r.content.filter(c=>c.type==='text').map(c=>c.text).join('\n'));
}
try{
  await client.connect(transport);
  const apps=await call('firebase_list_apps',{platform:'web'});
  const list=Array.isArray(apps)?apps:apps.apps ?? [];
  evidence.tests.push({name:'list existing web apps via official Firebase MCP',ok:true,count:list.length});
  if(!list.length){await call('firebase_create_app',{platform:'web',display_name:'VaaniBandhu Web'});evidence.tests.push({name:'register missing web app',ok:true});}
  const publicConfig=await call('firebase_get_sdk_config',{platform:'web'});
  if(publicConfig.projectId!=='vaanibandhu-b9bb1')throw new Error('PROJECT_MISMATCH');
  const mapping={FIREBASE_PROJECT_ID:'projectId',FIREBASE_API_KEY:'apiKey',FIREBASE_AUTH_DOMAIN:'authDomain',FIREBASE_APP_ID:'appId',FIREBASE_MESSAGING_SENDER_ID:'messagingSenderId',FIREBASE_STORAGE_BUCKET:'storageBucket'};
  let local=fs.readFileSync('.env','utf8');const current=parse(local);const filled=[];
  for(const [name,key] of Object.entries(mapping))if(!current[name]&&publicConfig[key]){
    const line=`${name}=${publicConfig[key]}`;const expression=new RegExp(`^${name}=.*$`,'m');
    local=expression.test(local)?local.replace(expression,line):`${local}\n${line}\n`;filled.push(name);
  }
  fs.writeFileSync('.env',local,{mode:0o600});
  evidence.tests.push({name:'public client configuration saved only in .env',ok:true,filled});
  const deploy=await call('firebase_deploy',{only:'auth'});
  const jobId=deploy?.jobId ?? String(deploy).match(/Job ID:\s*(\d+)/)?.[1];
  if(!jobId)throw new Error('MISSING_DEPLOY_JOB_ID');
  for(let attempt=0;attempt<24;attempt++){
    const job=await call('firebase_deploy_status',{jobId});
    if(job.status==='success'){evidence.tests.push({name:'deploy email/password provider configuration only',ok:true});break;}
    if(job.status==='failed'){evidence.tests.push({name:'deploy email/password provider configuration only',ok:false,error:'DEPLOYMENT_FAILED'});break;}
    if(attempt===23)evidence.tests.push({name:'deploy email/password provider configuration only',ok:false,error:'DEPLOYMENT_TIMEOUT'});
    await new Promise(resolve=>setTimeout(resolve,2000));
  }
}catch(e){evidence.tests.push({name:'Firebase setup',ok:false,error:/^(TOOL_FAILED:|PROJECT_MISMATCH|MISSING_DEPLOY_JOB_ID)/.test(e.message)?e.message:(e.code ?? e.name)});process.exitCode=1;}
finally{await client.close().catch(()=>{});fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync('artifacts/firebase-setup.json',JSON.stringify(evidence,null,2)+'\n');for(const t of evidence.tests)console.log(`${t.ok?'PASS':'FAIL'} ${t.name}${t.error?' ('+t.error+')':''}`);}
