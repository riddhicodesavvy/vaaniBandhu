import {env} from './config.ts';
import {transaction,type Principal} from './db.ts';
export async function telegramRuntimeStatus(){
 const row=await transaction(null,async db=>(await db.query('SELECT lease_until FROM vb.telegram_polling_cursors WHERE bot_id=$1',[env.TELEGRAM_BOT_ID||'0'])).rows[0],true);
 return {pollingConfigured:env.TELEGRAM_POLLING_ENABLED==='true',pollingActive:env.TELEGRAM_POLLING_ENABLED==='true'&&!!row?.lease_until&&Date.parse(row.lease_until)>Date.now(),outboundEnabled:env.TELEGRAM_OUTBOUND_ENABLED==='true',aiEnabled:env.TELEGRAM_AI_ENABLED==='true',approvalFilter:env.TELEGRAM_APPROVED_OUTBOX_IDS===undefined?'unbounded':env.TELEGRAM_APPROVED_OUTBOX_IDS.trim()?'exact_jobs':'empty'};
}
export function notificationState(linked:boolean,dispatch:string,delivery:string,lastError:string|null,runtime:{outboundEnabled:boolean;aiEnabled:boolean;approvalFilter:string;pollingActive:boolean}){
 if(delivery==='failed'||['dead_letter','uncertain'].includes(dispatch))return {state:'delivery_failed',reason:lastError||dispatch};
 if(['sent','delivered','read'].includes(dispatch)||['delivered','read'].includes(delivery))return {state:delivery==='delivered'||delivery==='read'?delivery:'accepted',reason:'Telegram accepted the message; this is not evidence of listening.'};
 if(!linked)return {state:'recipient_unavailable',reason:'The recipient must link their own Telegram account. The task is saved in the PWA.'};
 if(!runtime.outboundEnabled)return {state:'outbound_disabled',reason:'Outbound is intentionally disabled for testing. The task is saved.'};
 if(runtime.approvalFilter==='empty')return {state:'approval_required',reason:'No exact outbox jobs are approved.'};
 if(!runtime.aiEnabled)return {state:'ai_disabled',reason:'Paid translation and voice processing are disabled.'};
 return {state:dispatch==='blocked'?'blocked':'queued',reason:lastError||'Awaiting authorized dispatch.'};
}
export async function recipientNotificationStates(p:Principal,jobs:any[]){
 const ids=[...new Set(jobs.map(j=>j.recipient_id))];
 const linksPromise=ids.length?transaction(null,async db=>(await db.query('SELECT user_id FROM vb.telegram_links WHERE bot_id=$1 AND organization_id=$2 AND site_id=$3 AND user_id=ANY($4::uuid[]) AND revoked_at IS NULL AND consent_at IS NOT NULL',[env.TELEGRAM_BOT_ID||'0',p.organizationId,p.siteId,ids])).rows,true):[];
 const [links,runtime]=await Promise.all([linksPromise,telegramRuntimeStatus()]);return jobs.map(j=>({id:j.id,eventType:j.event_type,recipientId:j.recipient_id,...notificationState(links.some(l=>l.user_id===j.recipient_id),j.dispatch_status,j.delivery_status,j.last_error,runtime)}));
}
