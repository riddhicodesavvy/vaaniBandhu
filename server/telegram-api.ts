import {env} from './config.ts';
import {AppError,requireCondition} from './errors.ts';
export async function telegramCall(method:string,data:Record<string,unknown>|FormData={},send:typeof fetch=fetch):Promise<any>{
 requireCondition(/^[A-Za-z]+$/.test(method)&&!!env.TELEGRAM_BOT_TOKEN,503,'TELEGRAM_CONFIGURATION','Telegram configuration unavailable.');
 if(['sendMessage','sendVoice'].includes(method))requireCondition(env.TELEGRAM_OUTBOUND_ENABLED==='true',403,'EXTERNAL_SEND_DISABLED','External sending is disabled.');
 let response:Response;try{response=await send('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/'+method,{method:'POST',redirect:'error',headers:data instanceof FormData?undefined:{'Content-Type':'application/json'},body:data instanceof FormData?data:JSON.stringify(data),signal:AbortSignal.timeout(method==='getUpdates'?35000:15000)});}catch{throw new AppError(503,'TELEGRAM_TRANSPORT_UNCERTAIN','Telegram request outcome is unknown.');}
 const result=await response.json().catch(()=>null) as any;
 if(response.status>=500)throw new AppError(503,'TELEGRAM_TRANSPORT_UNCERTAIN','Telegram request outcome is unknown.');
 if(!response.ok||result?.ok!==true){const error=new AppError(response.status===429?429:502,'TELEGRAM_REJECTED_'+(result?.error_code||response.status),'Telegram rejected the request.',response.status===429);Object.assign(error,{providerCode:result?.error_code||response.status,retryAfter:result?.parameters?.retry_after});throw error;}
 return result.result;
}
export const BOT_COMMANDS=[{command:'start',description:'Start or securely link your account'},{command:'link',description:'Link using a code from your signed-in workspace'},{command:'help',description:'Show supported commands and safety information'},{command:'tasks',description:'Read your authorized tasks'},{command:'language',description:'Set en, hi, bn or ta'},{command:'status',description:'Check account and processing status'},{command:'unlink',description:'Revoke this Telegram account link'}];
