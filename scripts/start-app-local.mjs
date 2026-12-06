import {parse} from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
// A local restart deliberately loads the current project environment, avoiding stale inherited provider credentials.
const localEnvironment=fs.existsSync('.env')?parse(fs.readFileSync('.env')):{};
fs.mkdirSync('artifacts/app',{recursive:true});
for(const [name,port,args] of [['api',3100,['--import','tsx','server/main.ts']],['web',5173,['node_modules/vite/bin/vite.js']],...(process.argv.includes('--worker')?[['worker',0,['--import','tsx','server/worker.ts']]]:[])]){
 if(name==='worker'&&fs.existsSync('artifacts/app/worker.pid')){const pid=Number(fs.readFileSync('artifacts/app/worker.pid','utf8'));try{process.kill(pid,0);console.log('Worker already running');continue;}catch{}}
 let ready=false;try{ready=(await fetch(`http://127.0.0.1:${port}/${name==='api'?'api/health':''}`,{signal:AbortSignal.timeout(2000)})).ok;}catch{}
 if(ready){console.log(`${name} already listening on ${port}`);continue;}
 const log=fs.openSync(`artifacts/app/${name}.log`,'a');
 const child=spawn(path.resolve('node_modules/node/bin/node.exe'),args,{cwd:process.cwd(),env:{...process.env,...localEnvironment},detached:true,windowsHide:true,stdio:['ignore',log,log]});
 child.unref();fs.closeSync(log);fs.writeFileSync(`artifacts/app/${name}.pid`,String(child.pid));console.log(name==='worker'?'Started durable receipt worker':`Started ${name} on loopback port ${port}`);
 if(port){let listening=false;for(let attempt=0;attempt<120;attempt++){try{listening=(await fetch(`http://127.0.0.1:${port}/${name==='api'?'api/health':''}`,{signal:AbortSignal.timeout(1000)})).ok;}catch{}if(listening)break;await new Promise(resolve=>setTimeout(resolve,500));}if(!listening)throw Error(`${name} did not become healthy; inspect its private local log before retrying.`);}
}
