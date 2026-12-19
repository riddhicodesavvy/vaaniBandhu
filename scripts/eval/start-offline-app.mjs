import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';import {parse} from 'dotenv';
const root='artifacts/remediation-20261210',environment={...process.env,...parse(fs.readFileSync('.env')),VB_TRACE_REQUESTS:'true'};
for(const [name,port,args] of [['api',3100,['--import','./scripts/audit/no-paid-providers.ts','--import','tsx','server/main.ts']],['web',5173,['node_modules/vite/bin/vite.js']],['preview',4173,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort']]]){
 const log=fs.openSync(root+'/'+name+'-offline.log','a');const child=spawn(path.resolve('node_modules/node/bin/node.exe'),args,{cwd:process.cwd(),env:environment,windowsHide:true,detached:true,stdio:['ignore',log,log]});child.unref();fs.closeSync(log);fs.writeFileSync(root+'/'+name+'-offline.pid',String(child.pid));
 let ready=false;for(let i=0;i<80;i++){try{ready=(await fetch('http://127.0.0.1:'+port+(name==='api'?'/api/health':'/'),{signal:AbortSignal.timeout(1000)})).ok;}catch{}if(ready)break;await new Promise(r=>setTimeout(r,500));}if(!ready)throw Error(name+' failed to become reachable');console.log(name+' reachable on '+port);
}
