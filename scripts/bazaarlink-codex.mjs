import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {parse} from 'dotenv';
// Deliberately a one-prompt smoke check, not an autonomous coding delegation.
// The local proxy enforces the same durable budget before each upstream call,
// caps output, disables model tools and strips credentials from all evidence.
const env=parse(fs.readFileSync('.env')),root=path.resolve('artifacts/design-lock/runtime'),cwd=path.join(root,'empty-cli-workspace');fs.mkdirSync(cwd,{recursive:true});
if(!env.BAZAARLINK_API_KEY||!env.VB_PROVIDER_BUDGET_ID)throw Error('An explicitly authorized capped provider budget is required.');
const {ProviderBudgetLedger}=await import('../server/provider-budget.ts');
const ledger=new ProviderBudgetLedger(path.resolve('artifacts/private-provider-budgets',env.VB_PROVIDER_BUDGET_ID+'.json')),requests=[];
const server=http.createServer(async(req,res)=>{
 try{
  if(req.method!=='POST'||!req.url?.endsWith('/responses')){res.writeHead(404).end();return;}
  const chunks=[];for await(const chunk of req)chunks.push(chunk);const body=JSON.parse(Buffer.concat(chunks).toString());
  if(body.model!==env.BAZAARLINK_MODEL)throw Error('Unapproved model');
  body.max_output_tokens=1200;body.store=false;body.tools=[];body.tool_choice='none';delete body.parallel_tool_calls;
  await ledger.reserve('bazaarlink',1200);
  const response=await fetch('https://api.bazaarlink.ai/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+env.BAZAARLINK_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});
  requests.push({provider:'bazaarlink',model:body.model,httpStatus:response.status,stream:body.stream===true,outputCap:1200});
  res.writeHead(response.status,{'Content-Type':response.headers.get('content-type')||'application/json'});if(response.body)for await(const chunk of response.body)res.write(chunk);res.end();
 }catch{res.writeHead(503,{'Content-Type':'application/json'}).end(JSON.stringify({error:{message:'The bounded CLI check could not complete. No automatic budget reset is allowed.',type:'bounded_provider_error'}}));}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const port=server.address().port,args=['exec','--ignore-user-config','--profile','bazaarlink-backup','--ephemeral','--skip-git-repo-check','--sandbox','read-only','--color','never','-C',cwd,'-c','model_providers.bazaarlink.base_url="http://127.0.0.1:'+port+'/v1"','-c','model_providers.bazaarlink.request_max_retries=0','-c','model_providers.bazaarlink.stream_max_retries=0','-c','web_search="disabled"','-c','model="'+env.BAZAARLINK_MODEL+'"','-c','model_provider="bazaarlink"','-c','model_providers.bazaarlink.name="BazaarLink"','-c','model_providers.bazaarlink.env_key="BAZAARLINK_API_KEY"','-c','model_providers.bazaarlink.wire_api="responses"','Reply with exactly one line: hello from BazaarLink. Do not use tools or read any files.'];
const child=spawn(process.env.VB_CODEX_BINARY||'codex.exe',args,{env:{...process.env,BAZAARLINK_API_KEY:env.BAZAARLINK_API_KEY},windowsHide:true,stdio:['ignore','pipe','pipe']});let output='',errors='';
child.stdout.on('data',chunk=>output+=chunk);child.stderr.on('data',chunk=>errors+=chunk);
const timeout=setTimeout(()=>child.kill(),90000);
try{const code=await new Promise((resolve,reject)=>{child.on('exit',resolve);child.on('error',reject);});const success=code===0&&/^hello from BazaarLink\s*$/m.test(output);fs.writeFileSync(path.join(root,'bazaarlink-codex-check.json'),JSON.stringify({success,exitCode:code,requests,answer:success?'hello from BazaarLink':null,diagnostic:success?null:errors.replaceAll(env.BAZAARLINK_API_KEY,'[redacted]').slice(-1600)},null,2));console.log(JSON.stringify({success,exitCode:code,requests,answer:success?'hello from BazaarLink':null}));if(!success)process.exitCode=1;}finally{clearTimeout(timeout);server.closeAllConnections();server.close();}
