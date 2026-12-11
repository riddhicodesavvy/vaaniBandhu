import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {env} from '../config.ts';
import {transaction,type Principal} from '../db.ts';
import {requireCondition} from '../errors.ts';
import {browserFallbackEnabled,synthesisEnabled} from './engine.ts';
import {z} from 'zod';
const binding=z.object({taskId:z.uuid(),taskRevisionId:z.uuid()}).strict();
const claims=z.object({actor:z.uuid(),organization:z.uuid(),site:z.uuid().nullable(),facility:z.uuid().nullable(),locale:z.enum(['en','hi','bn','ta']),textHash:z.string().regex(/^[a-f0-9]{64}$/),expires:z.number(),bindings:z.array(binding).max(100),draft:z.object({id:z.uuid(),version:z.number(),hash:z.string()}).nullable()}).strict();
const digest=(text:string)=>createHash('sha256').update(text).digest('hex');
export async function withBrowserSpeech<T extends Record<string,any>>(p:Principal,result:T,locale:Principal['locale']):Promise<T&{speechTicket?:string}>{
 result={...result,audioSiteId:p.siteId,speechAvailability:{primaryEnabled:synthesisEnabled(),browserEnabled:browserFallbackEnabled(),generatedAudio:!!result.audioRef}};
 if(!(browserFallbackEnabled()||synthesisEnabled())||!env.TTS_SPEECH_POLICY_SECRET||env.TTS_SPEECH_POLICY_SECRET.length<32||typeof result.replyText!=='string'||!result.replyText.trim())return result;
 try{const bindings=[...(result.audioBindings||[])];for(const task of Array.isArray(result.records)?result.records:[])if(task.id&&task.current_revision_id)bindings.push({taskId:task.id,taskRevisionId:task.current_revision_id});
  const draft=result.pendingAction||null,record=result.result?.record;
  if(record?.current_revision_id)bindings.push({taskId:record.id,taskRevisionId:record.current_revision_id});
  const taskId=draft?.payload?.taskId||record?.task_id;
  if(taskId&&!bindings.some(b=>b.taskId===taskId)){const task=await transaction(p,async db=>(await db.query('SELECT id,current_revision_id,version,cancelled FROM vb.tasks WHERE id=$1',[taskId])).rows[0]);if(!task||task.cancelled||draft?.payload?.expectedVersion&&task.version!==draft.payload.expectedVersion)return result;bindings.push({taskId:task.id,taskRevisionId:task.current_revision_id});}
  const body=claims.parse({actor:p.id,organization:p.organizationId,site:p.siteId,facility:p.facilityId,locale,textHash:digest(result.replyText),expires:Date.now()+120000,bindings:[...new Map(bindings.map(b=>[b.taskId,b])).values()],draft:draft?{id:draft.id,version:draft.version,hash:draft.payload_hash}:null});
  const encoded=Buffer.from(JSON.stringify(body)).toString('base64url'),signature=createHmac('sha256',env.TTS_SPEECH_POLICY_SECRET).update(encoded).digest('base64url');return {...result,speechTicket:encoded+'.'+signature};
 }catch{return result;}
}
export const speechAuthorizationInput=z.object({ticket:z.string().max(40000),text:z.string().min(1).max(24000),locale:z.enum(['en','hi','bn','ta'])}).strict();
export async function authorizeBrowserSpeech(p:Principal,input:z.infer<typeof speechAuthorizationInput>,primary=false){
 requireCondition((primary?synthesisEnabled():browserFallbackEnabled())&&env.TTS_SPEECH_POLICY_SECRET,403,'SPEECH_DISABLED','Speech is disabled. Read the complete text.');
 const [encoded,signature,...extra]=input.ticket.split('.');requireCondition(encoded&&signature&&!extra.length,403,'SPEECH_EXPIRED','Request a current reading.');
 const expected=createHmac('sha256',env.TTS_SPEECH_POLICY_SECRET!).update(encoded).digest(),actual=Buffer.from(signature,'base64url');requireCondition(actual.length===expected.length&&timingSafeEqual(actual,expected),403,'SPEECH_EXPIRED','Request a current reading.');
 const body=claims.parse(JSON.parse(Buffer.from(encoded,'base64url').toString()));requireCondition(body.actor===p.id&&body.organization===p.organizationId&&body.site===p.siteId&&body.facility===p.facilityId&&body.expires>Date.now()&&body.locale===input.locale&&body.textHash===digest(input.text),403,'SPEECH_EXPIRED','Request a current reading.');
 await transaction(p,async db=>{
  if(body.bindings.length){const rows=(await db.query('SELECT id,current_revision_id,cancelled FROM vb.tasks WHERE id=ANY($1::uuid[])',[body.bindings.map(b=>b.taskId)])).rows;requireCondition(body.bindings.every(b=>rows.some(t=>t.id===b.taskId&&t.current_revision_id===b.taskRevisionId&&!t.cancelled)),409,'AUDIO_STALE','The task changed. Request its current instructions.');}
  if(body.draft){const d=(await db.query('SELECT version,payload_hash,expires_at,consumed_at,cancelled_at FROM vb.pending_actions WHERE id=$1 AND actor_id=$2',[body.draft.id,p.id])).rows[0];requireCondition(d&&d.version===body.draft.version&&d.payload_hash===body.draft.hash&&!d.consumed_at&&!d.cancelled_at&&+new Date(d.expires_at)>Date.now(),409,'AUDIO_STALE','Review the current preview.');}
 });return {authorized:true,...(primary?{bindings:body.bindings}:{})};
}
