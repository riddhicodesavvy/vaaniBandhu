import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root=path.resolve('artifacts/production-release-20261213');
const profile=JSON.parse(fs.readFileSync(path.join(root,'database-profile.json')));
const target=new URL(profile.DATABASE_URL);
if(target.hostname!=='127.0.0.1'||target.port!=='65434'||target.pathname!=='/vb_release_20261213'||target.username!=='postgres')throw Error('Only the owned local release database is allowed');
const password=decodeURIComponent(target.password);target.password='';target.searchParams.set('sslmode','verify-full');
const [operation,...extra]=process.argv.slice(2);
if(!['query','pull','advisors'].includes(operation))throw Error('Use query, pull or advisors');
if(extra.some(value=>/^--(?:remote|password|workdir|profile|stack)/.test(value)))throw Error('Target overrides are not allowed');
const args=['node_modules/supabase/dist/supabase.js','db',operation,'--remote='+target.href,...extra];
const log=path.join(root,'sql-'+operation+'-'+Date.now()+'.log');
const redact=value=>String(value||'').replaceAll(password,'[redacted]').replaceAll(encodeURIComponent(password),'[redacted]');
try{
 const result=execFileSync(process.execPath,args,{env:{...process.env,PGPASSWORD:password,PGSSLROOTCERT:profile.SUPABASE_SSL_ROOT_CERT},encoding:'utf8',windowsHide:true,timeout:operation==='pull'?600000:120000,maxBuffer:16*1024*1024});fs.writeFileSync(log,redact(result),{flag:'wx'});console.log(redact(result));
}catch(error){
 const output=JSON.stringify({operation,code:error.code,status:error.status,signal:error.signal})+'\n'+redact(error.stdout)+'\n'+redact(error.stderr);fs.writeFileSync(log,output,{flag:'wx'});console.error(output);process.exitCode=1;
}
