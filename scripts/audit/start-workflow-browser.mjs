import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
const live=process.env.VB_SUPPLIER_LIVE_ACCEPTANCE==='true';if(live&&!process.env.VB_SUPPLIER_BUDGET_ID)throw Error('Supplier allowance required for live acceptance.');
 const root='artifacts/workflow-acceptance';fs.mkdirSync(root,{recursive:true});
for(const [name,port,args,extra]of [['api',3110,['--import','tsx','server/main.ts'],{API_PORT:'3110',GROQ_ASSISTANT_ENABLED:'false',GROQ_TRANSCRIPTION_ENABLED:'false',GROQ_TRANSLATION_ENABLED:'false',SARVAM_SYNTHESIS_ENABLED:'false',TTS_LIVE_CALLS_ENABLED:'false',TELEGRAM_OUTBOUND_ENABLED:'false',SPONSOR_LIVE_CALLS_ENABLED:live?'true':'false',SPONSOR_MAX_WEBSITES_PER_RESEARCH:live?'3':process.env.SPONSOR_MAX_WEBSITES_PER_RESEARCH||'2',SPONSOR_DIAGNOSTICS_PATH:live?'artifacts/procurement-p0/browser-provider-requests.jsonl':''}],['web',5180,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5180','--bypass-lock'],{VB_LOCAL_API_URL:'http://127.0.0.1:3110'}]]){
 let running=false;try{running=(await fetch('http://127.0.0.1:'+port+(name==='api'?'/api/health':''))).ok;}catch{}if(running){console.log(name+' already healthy on '+port);continue;}
 const log=fs.openSync(root+'/'+name+'.log','a'),child=spawn(path.resolve('node_modules/node/bin/node.exe'),args,{cwd:process.cwd(),env:{...process.env,...extra},detached:true,windowsHide:true,stdio:['ignore',log,log]});child.unref();fs.closeSync(log);fs.writeFileSync(root+'/'+name+'.pid',String(child.pid));
 let healthy=false;for(let i=0;i<60;i++){try{healthy=(await fetch('http://127.0.0.1:'+port+(name==='api'?'/api/health':''),{signal:AbortSignal.timeout(1000)})).ok;}catch{}if(healthy)break;await new Promise(r=>setTimeout(r,500));}if(!healthy)throw Error('Audit '+name+' did not become healthy.');console.log('Audit '+name+' ready on '+port);
}
