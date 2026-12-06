import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const results=[];
for(const kind of ['materials','internal']){
 const command=spawnSync('docker',['exec','-e','N8N_RUNNERS_BROKER_PORT=5689','vaanibandhu-infra-n8n-1','n8n','execute','--id=vbP1'+kind],{encoding:'utf8',windowsHide:true,timeout:60000,maxBuffer:8*1024*1024});
 const start=command.stdout?.indexOf('{\n')??-1;if(command.status!==0||start<0)throw Error('n8n execution unavailable; raw metadata withheld.');
 const result=JSON.parse(command.stdout.slice(start));
 const rows=Object.values(result.data?.resultData?.runData||{}).flat().flatMap(x=>x?.data?.main?.flat()||[]).map(x=>x?.json).filter(x=>x&&'externalMessagesSent'in x);
 const safe={kind,status:result.status,finished:result.finished,results:rows.map(row=>Object.fromEntries(Object.entries(row).filter(([key])=>['kind','candidates','queued','claimed','storedInApp','externalMessagesSent'].includes(key))))};
 if(safe.status!=='success'||!safe.finished||!safe.results.length||safe.results.some(r=>r.externalMessagesSent!==0))throw Error('Internal workflow did not pass.');results.push(safe);
}
fs.writeFileSync('artifacts/manual-demo/n8n-results.json',JSON.stringify({verifiedAt:new Date().toISOString(),results,schedulesActivated:false},null,2));console.log(JSON.stringify(results));
