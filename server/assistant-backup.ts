import {env} from './config.ts';
import {AppError,requireCondition} from './errors.ts';
import {reserveProvider} from './provider-budget.ts';
export function responseRequest(messages:{role:string;content:string}[],tools?:any[],maxOutputTokens=1200){
 return {model:env.BAZAARLINK_MODEL||'gpt-5.4-mini',store:false,instructions:messages.filter(m=>m.role==='system').map(m=>m.content).join('\n'),input:messages.filter(m=>m.role!=='system').map(m=>({role:m.role,content:m.content})),max_output_tokens:maxOutputTokens,...(tools?{tools:tools.map(t=>({type:'function',...t.function})),tool_choice:'required',parallel_tool_calls:false}:{})};
}
export function responseMessage(data:any){
 requireCondition(data?.status==='completed'&&Array.isArray(data.output),503,'BACKUP_INCOMPLETE','The backup assistant did not complete the request. Nothing was changed.');
 const calls=data.output.filter((x:any)=>x.type==='function_call');
 if(calls.length)return {tool_calls:calls.map((x:any)=>({id:x.call_id,type:'function',function:{name:x.name,arguments:x.arguments}}))};
 return {content:data.output.filter((x:any)=>x.type==='message').flatMap((x:any)=>x.content||[]).filter((x:any)=>x.type==='output_text').map((x:any)=>x.text).join('\n')};
}
export async function backupCompletion(messages:{role:string;content:string}[],tools?:any[]){
 requireCondition(env.BAZAARLINK_FALLBACK_ENABLED==='true'&&env.BAZAARLINK_API_KEY&&env.VB_PROVIDER_BUDGET_ID,503,'BACKUP_UNAVAILABLE','The authorized backup assistant is unavailable.');
 await reserveProvider('bazaarlink',1200);
 let response:Response;try{response=await fetch('https://api.bazaarlink.ai/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+env.BAZAARLINK_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(responseRequest(messages,tools)),signal:AbortSignal.timeout(30000)});}catch{throw new AppError(503,'BACKUP_UNAVAILABLE','The backup assistant did not respond. Try again or use the records.');}
 console.info(JSON.stringify({component:'assistant_backup',provider:'bazaarlink',httpStatus:response.status}));
 requireCondition(response.ok,503,'BACKUP_UNAVAILABLE','The backup assistant could not complete the request.');
 return responseMessage(await response.json());
}
