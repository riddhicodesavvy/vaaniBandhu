import {z} from 'zod';
import {transaction,type Db,type Principal} from './db.ts';
export const voiceJobSchema=z.object({kind:z.enum(['assignment','task_message']),taskId:z.uuid(),revisionId:z.uuid(),actorId:z.uuid(),assignmentId:z.uuid().optional(),messageId:z.uuid().optional()}).strict();
export type VoiceJob=z.infer<typeof voiceJobSchema>;
export async function assignmentVoiceJob(db:Db,actor:Principal,taskId:string,recipientId:string):Promise<VoiceJob>{
 const row=(await db.query('SELECT t.current_revision_id,a.id FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE t.id=$1 AND t.organization_id=$2 AND t.site_id=$3 AND a.worker_user_id=$4',[taskId,actor.organizationId,actor.siteId,recipientId])).rows[0];
 if(!row)throw Error('Confirmed assignment recipient unavailable');
 return {kind:'assignment',taskId,revisionId:row.current_revision_id,assignmentId:row.id,actorId:actor.id};
}
export async function enqueueTaskMessageVoice(db:Db,p:Principal,message:any,revisionId:string){
 const job:VoiceJob={kind:'task_message',taskId:message.task_id,revisionId,actorId:p.id,messageId:message.id};
 await db.query("INSERT INTO vb.outbox(organization_id,site_id,recipient_id,event_key,event_type,payload,transport) VALUES($1,$2,$3,$4,'task.voice_message',$5,'telegram')",[p.organizationId,p.siteId,message.recipient_id,'telegram:task-message:'+message.id+':'+message.recipient_id,JSON.stringify({recordId:message.id,voiceJob:job,simulated:true})]);
}
// Call only after obtaining the participant-filtered message list under RLS.
// Service read is bounded to those exact authorized IDs, organization and site.
export async function withMessageDeliveries<T extends {id:string}>(p:Principal,messages:T[]):Promise<(T&{telegramDelivery?:any})[]>{
 if(!messages.length)return messages;
 const rows=await transaction(null,async db=>(await db.query("SELECT payload->'voiceJob'->>'messageId' AS message_id,dispatch_status,delivery_status,last_error,payload->'prepared' AS prepared FROM vb.outbox WHERE organization_id=$1 AND site_id=$2 AND transport='telegram' AND event_type='task.voice_message' AND payload->'voiceJob'->>'messageId'=ANY($3::text[])",[p.organizationId,p.siteId,messages.map(m=>m.id)])).rows,true);
 return messages.map(m=>({...m,telegramDelivery:rows.find(r=>r.message_id===m.id)}));
}
