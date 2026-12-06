import {createHash} from 'node:crypto';
import type {Principal} from './db.ts';
import {transaction} from './db.ts';
import {getTask} from './domain.ts';
import {requireCondition} from './errors.ts';
import {voiceJobSchema,type VoiceJob} from './channel-jobs.ts';
import {translate} from './voice.ts';
import {synthesize} from './media.ts';
import type {Claim} from './outbox.ts';
export type VoiceSnapshot={job:VoiceJob;text:string;sourceLocale:Principal['locale'];targetLocale:Principal['locale'];sourceHash:string;senderName:string;taskTitle:string;location:string;protectedValues:string[]};
export async function voiceSnapshot(recipient:Principal,claim:Claim):Promise<VoiceSnapshot>{
 const job=voiceJobSchema.parse((claim.payload as any).voiceJob);
 requireCondition(recipient.id===claim.recipient_id&&recipient.organizationId===claim.organization_id&&recipient.siteId===claim.site_id&&!recipient.facilityId,403,'VOICE_JOB_SCOPE','Delivery workspace changed.');
 const task=await getTask(recipient,job.taskId);
 requireCondition(!task.cancelled&&task.current_revision_id===job.revisionId,409,'VOICE_JOB_STALE','Task changed; this notification is not current.');
 let text:string,sourceLocale:Principal['locale']='en',senderName:string;
 const supervisor=await transaction(recipient,async db=>(await db.query('SELECT display_name,vb.supervisor_active(organization_id,site_id,user_id) active FROM vb.contractor_profiles WHERE organization_id=$1 AND site_id=$2 AND user_id=$3',[claim.organization_id,claim.site_id,task.creator_id])).rows[0]);
 requireCondition(supervisor?.active,403,'VOICE_SUPERVISOR_REVOKED','Task supervisor no longer active.');
 if(job.kind==='assignment'){
  const assignment=task.assignments.find((a:any)=>a.id===job.assignmentId&&a.worker_user_id===recipient.id&&a.state!=='cancelled');
  requireCondition(recipient.role==='worker'&&assignment&&job.actorId===task.creator_id,403,'VOICE_JOB_RECIPIENT','Exact assigned worker required.');
  senderName=supervisor.display_name;
  const version=await transaction(recipient,async db=>(await db.query('SELECT snapshot FROM vb.task_versions WHERE id=$1 AND task_id=$2',[job.revisionId,task.id])).rows[0]);sourceLocale=version?.snapshot?.sourceLocale||'en';
  text=`Fictional site task from ${senderName}. For ${recipient.displayName}. ${task.title}. Location: ${task.location}. Starts: ${new Date(task.scheduled_start).toISOString()}. Deadline: ${new Date(task.scheduled_end).toISOString()}. Instructions: ${task.instructions}. ${task.clearance_required?'Separate supervisor clearance is required. Comprehension alone does not permit starting. Safety requirements: '+task.checklist?.instructions:'Follow the approved site procedures.'}`;
 }else{
  const message=await transaction(recipient,async db=>(await db.query('SELECT * FROM vb.task_messages WHERE id=$1 AND task_id=$2 AND recipient_id=$3',[job.messageId,task.id,recipient.id])).rows[0]);
  requireCondition(message&&message.sender_id===job.actorId&&message.recipient_id===recipient.id&&message.task_id===task.id,403,'VOICE_MESSAGE_RECIPIENT','Exact task-message recipient required.');
  if(message.sender_id===task.creator_id){requireCondition(recipient.role==='worker'&&task.assignments.some((a:any)=>a.worker_user_id===recipient.id&&a.state!=='cancelled'),403,'VOICE_MESSAGE_PARTICIPANT','Active assigned worker required.');senderName=supervisor.display_name;}
  else{requireCondition(recipient.role==='contractor'&&recipient.id===task.creator_id&&task.assignments.some((a:any)=>a.worker_user_id===message.sender_id&&a.state!=='cancelled'),403,'VOICE_MESSAGE_PARTICIPANT','Task supervisor and original participant required.');senderName=task.assignments.find((a:any)=>a.worker_user_id===message.sender_id)!.display_name;}
  sourceLocale=message.locale;
  // Translate the original message separately from its English context header.
  text=message.text;
 }
 const protectedValues=[senderName,recipient.displayName||"",task.title,task.location,...(text.match(/\d+(?:[.,]\d+)?\s*(?:bags?|litres?|units?|kg|m3|metres?|minutes?|hours?|rupees|INR|₹)/giu)||[])];
 return {job,text,sourceLocale,targetLocale:recipient.locale,senderName,taskTitle:task.title,location:task.location,protectedValues,sourceHash:createHash('sha256').update(JSON.stringify({text,sourceLocale,target:recipient.locale,revision:job.revisionId,senderName})).digest('hex')};
}
export type PreparedVoice={text:string;sourceText:string;sourceLocale:string;targetLocale:string;sourceHash:string;revisionId:string;senderName:string;translationStatus:'source'|'machine_unreviewed';audioRef:string|null;preparedAt:string};
export async function renderVoice(snapshot:VoiceSnapshot,recipient:Principal,deps={translate,synthesize}):Promise<PreparedVoice>{
 const translated=await deps.translate(snapshot.text,snapshot.targetLocale,snapshot.protectedValues,snapshot.sourceLocale);
 requireCondition(snapshot.sourceLocale===snapshot.targetLocale||translated!==snapshot.text,503,'VOICE_TRANSLATION_UNAVAILABLE','Translation unavailable; the original was not sent in another language.');
 const labels={en:['Fictional site message','From','Task','Location'],hi:['काल्पनिक कार्यस्थल संदेश','भेजने वाला','काम','स्थान'],bn:['কাল্পনিক কর্মস্থলের বার্তা','প্রেরক','কাজ','স্থান'],ta:['கற்பனைப் பணித்தளச் செய்தி','அனுப்புநர்','பணி','இடம்']}[snapshot.targetLocale];
 const header=snapshot.job.kind==='task_message'?`${labels[0]}. ${labels[1]}: ${snapshot.senderName}. ${labels[2]}: ${snapshot.taskTitle}. ${labels[3]}: ${snapshot.location}.`:'';
 const text=[header,translated].filter(Boolean).join(' ');
 let audioRef:string|null=null;try{audioRef=await deps.synthesize(recipient,text,recipient.locale,'opus',[{taskId:snapshot.job.taskId,taskRevisionId:snapshot.job.revisionId}]);}catch{/* Authorized translated text is the complete fallback. */}
 return {text,sourceText:snapshot.text,sourceLocale:snapshot.sourceLocale,targetLocale:snapshot.targetLocale,sourceHash:snapshot.sourceHash,revisionId:snapshot.job.revisionId,senderName:snapshot.senderName,translationStatus:snapshot.sourceLocale===snapshot.targetLocale?'source':'machine_unreviewed',audioRef,preparedAt:new Date().toISOString()};
}
