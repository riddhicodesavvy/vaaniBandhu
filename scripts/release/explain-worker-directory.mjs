import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const batch=process.argv[2];
if(!batch||!/^[a-z0-9-]+$/.test(batch))throw Error('Provide a preserved release batch');
const root=path.resolve('artifacts/production-release-20261213');
const profile=JSON.parse(fs.readFileSync(path.join(root,'database-profile.json')));
const target=new URL(profile.APP_DATABASE_URL);
if(target.hostname!=='127.0.0.1'||target.port!=='65434'||target.pathname!=='/vb_release_20261213')throw Error('Isolated release database required');
Object.assign(process.env,profile,{NODE_ENV:'test',VB_OFFLINE_VERIFICATION:'true'});
await import('../../tests/helpers/release-network-guard.mjs');
const accounts=JSON.parse(fs.readFileSync(path.join(root,'batches',batch,'workspace/.secrets/demo-accounts.json'))).accounts;
const account=accounts.find(a=>a.key==='contractor');
const {resolvePrincipal}=await import('../../server/auth.ts');
const p=(await resolvePrincipal(account.firebaseUid,Date.now()/1000)).principal;
const reports=[];
try{
 for(const [label,directory]of [['before',path.join(root,'batches',batch,'workspace/server')],['after',path.resolve('server')]]){
  const {listWorkers}=await import(pathToFileURL(path.join(directory,'domain.ts')));
  const {transaction,closePool}=await import(pathToFileURL(path.join(directory,'db.ts')));
  try{await transaction(p,async db=>listWorkers(p,'',{query:async(sql,params)=>{
   if(sql.startsWith('SELECT w.id,w.user_id')){
    const plan=(await db.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+sql,params)).rows[0]['QUERY PLAN'][0];
    reports.push({label,plan});
   }
   return db.query(sql,params);
  }}));}finally{await closePool();}
 }
 const output=path.join(root,'directory-query-plans-'+batch+'.json');
 fs.writeFileSync(output,JSON.stringify({at:new Date().toISOString(),database:'owned isolated release fixture',fixtureBatch:batch,actualRestrictedRole:true,reports},null,2));
 for(const report of reports){const functions=[];const visit=node=>{if(node['Function Name']==='authorized_worker_directory')functions.push({loops:node['Actual Loops'],rows:node['Actual Rows'],timeMs:node['Actual Total Time']});for(const child of node.Plans||[])visit(child);};visit(report.plan.Plan);console.log(JSON.stringify({label:report.label,executionMs:report.plan['Execution Time'],directoryFunctionScans:functions}));}
}finally{await (await import('../../server/db.ts')).closePool();}
