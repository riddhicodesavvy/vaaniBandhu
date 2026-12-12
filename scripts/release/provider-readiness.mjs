import fs from 'node:fs';
import {parse} from 'dotenv';
const env=parse(fs.readFileSync('.env'));
const root='artifacts/production-release-20261213';
const number=value=>typeof value==='number'&&Number.isFinite(value)?value:null;
const checks=[
 {provider:'groq',key:env.GROQ_API_KEY,url:'https://api.groq.com/openai/v1/models',kind:'model_metadata'},
 {provider:'bazaarlink',key:env.BAZAARLINK_API_KEY,url:'https://api.bazaarlink.ai/v1/models',kind:'model_metadata'},
 {provider:'crustdata',key:env.CRUSTDATA_API_KEY,url:'https://api.crustdata.com/account/credits',kind:'account_credits'},
 {provider:'olostep',key:env.OLOSTEP_API_KEY,url:'https://api.olostep.com/user/credits/info',kind:'account_credits'},
];
const accounts=await Promise.all(checks.map(async check=>{
 const base={provider:check.provider,credentialConfigured:!!check.key,requestKind:check.kind,inferenceOrSearchRequests:0};
 if(!check.key)return {...base,sent:false};
 const at=performance.now();
 try{
  const response=await fetch(check.url,{headers:{Authorization:'Bearer '+check.key,...(check.provider==='crustdata'?{'x-api-version':'2025-11-01'}:{})},redirect:'error',signal:AbortSignal.timeout(15000)});
  const body=await response.json().catch(()=>null);
  const raw=body?.account?.credits??body?.credits;
  const credits=number(raw)??number(raw?.remaining)??number(raw?.balance);
  const models=check.kind==='model_metadata'&&Array.isArray(body?.data)?body.data.filter(m=>typeof m?.id==='string').map(m=>m.id):undefined;
  return {...base,sent:true,httpStatus:response.status,latencyMs:Math.round(performance.now()-at),credits,allowUsage:typeof body?.allow_usage==='boolean'?body.allow_usage:null,...(models?{models}:{}),billingBalanceVerified:check.kind==='account_credits'&&credits!==null&&response.ok};
 }catch{return {...base,sent:true,httpStatus:null,error:'ACCOUNT_METADATA_UNAVAILABLE',latencyMs:Math.round(performance.now()-at),billingBalanceVerified:false};}
}));
const directory='artifacts/private-provider-budgets';
const allowances=[];
for(const file of fs.readdirSync(directory).filter(file=>file.endsWith('.json'))){
 try{const budget=JSON.parse(fs.readFileSync(directory+'/'+file));if(budget.purpose==='OFFLINE_SYNTHETIC_NO_NETWORK'||!budget.limits)continue;
 allowances.push({id:budget.id,expiresAt:budget.expiresAt,expired:Date.parse(budget.expiresAt)<=Date.now(),remaining:Object.fromEntries(Object.entries(budget.limits).map(([provider,limit])=>{const calls=(budget.calls||[]).filter(c=>c.provider===provider);return [provider,{calls:Math.max(0,limit.calls-calls.length),units:Math.max(0,limit.units-calls.reduce((n,c)=>n+c.units,0))}];}))});
 }catch{/* Non-ledger receipt files do not authorize usage. */}
}
const report={at:new Date().toISOString(),accounts,allowances,sarvam:{credentialConfigured:!!env.SARVAM_API_KEY,billingBalanceVerified:false,reason:'No verified account-balance endpoint used'},limitsChanged:false,ledgersChanged:false,billableVerificationRequests:0};
fs.writeFileSync(root+'/provider-readiness.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({accounts:accounts.map(({provider,httpStatus,credits,billingBalanceVerified,credentialConfigured})=>({provider,httpStatus,credits,billingBalanceVerified,credentialConfigured})),validAllowances:allowances.filter(a=>!a.expired).length,billableVerificationRequests:0}));
