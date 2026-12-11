// Local acceptance harness: real API/auth/domain/database, mocked paid HTTP.
import fs from 'node:fs';
import {createApi} from '../server/api.ts';
if(process.env.VB_MOCK_PROVIDERS!=='true')throw Error('Mock-provider harness must be explicitly selected');
process.env.SARVAM_SYNTHESIS_ENABLED='false';process.env.TTS_LIVE_CALLS_ENABLED='false';process.env.TELEGRAM_AI_ENABLED='false';process.env.TELEGRAM_OUTBOUND_ENABLED='false';process.env.TELEGRAM_APPROVED_OUTBOX_IDS='';
const realFetch=globalThis.fetch,queueFile='.secrets/multi-site/model-queue.json';
globalThis.fetch=async(input:any,init:any)=>{
 const url=new URL(typeof input==='string'?input:input.url||String(input));
 if(url.hostname==='api.groq.com'){
  const queue=fs.existsSync(queueFile)?JSON.parse(fs.readFileSync(queueFile,'utf8')):[],next=queue.shift();if(!next)throw Error('No deterministic model response was approved for this test turn');fs.writeFileSync(queueFile,JSON.stringify(queue),{mode:0o600});
  return Response.json({choices:[{message:{tool_calls:[{function:{name:next.name||'prepare_create_task',arguments:JSON.stringify(next.fields)}}]}}]});
 }
 if(/sarvam|crustdata|olostep/.test(url.hostname))throw Error('Paid provider blocked by acceptance harness');
 return realFetch(input,init);
};
const server=createApi().listen(3102,'127.0.0.1',()=>console.log('Real-auth, mocked-provider acceptance API ready on loopback 3102.'));
process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
