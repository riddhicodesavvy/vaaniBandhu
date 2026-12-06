import {env} from './config.ts';
import {transaction} from './db.ts';
import {AppError,requireCondition} from './errors.ts';
import {claimNotification,markSending,finishDispatch,type Claim,type DispatchResult} from './outbox.ts';
import {linkedPrincipal,botId} from './telegram-linking.ts';
import {voiceSnapshot,renderVoice,type PreparedVoice} from './channel-content.ts';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';
import {resolvePrincipal} from './auth.ts';
import {readAudio} from './media.ts';
import {telegramCall} from './telegram-api.ts';
async function authorize(c:Claim){
 requireCondition(env.TELEGRAM_OUTBOUND_ENABLED==='true',403,'EXTERNAL_SEND_DISABLED','External sending disabled.');
 const link=await transaction(null,async db=>(await db.query('SELECT * FROM vb.telegram_links WHERE bot_id=$1 AND user_id=$2 AND organization_id=$3 AND revoked_at IS NULL',[botId(),c.recipient_id,c.organization_id])).rows[0],true);
 requireCondition(link?.consent_at&&link.site_id===c.site_id&&!c.facility_id,403,'TELEGRAM_LINK_REQUIRED','Exact consent-linked workspace required.');
 const p=await linkedPrincipal(String(link.sender_id));requireCondition(p?.id===c.recipient_id&&p.organizationId===c.organization_id&&p.siteId===c.site_id,403,'CHANNEL_SCOPE_CHANGED','Current linked membership required.');return {p:p!,link};
}
async function snapshot(p:any,c:Claim){
 const v=await voiceSnapshot(p,c),uid=await transaction(null,async db=>(await db.query('SELECT vb.channel_identity($1) AS uid',[v.job.actorId])).rows[0]?.uid,true);requireCondition(uid,403,'SOURCE_IDENTITY_REVOKED','Original sender unavailable.');
 const user=await firebaseAdminAuth().getUser(uid);requireCondition(!user.disabled,403,'SOURCE_IDENTITY_REVOKED','Original sender disabled.');
 const current=await resolvePrincipal(uid,0,{organizationId:c.organization_id,siteId:c.site_id||undefined});requireCondition(current.principal.id===v.job.actorId&&current.principal.role!=='hospital',403,'SOURCE_IDENTITY_REVOKED','Original sender membership revoked.');return v;
}
export async function telegramProvider(c:Claim,start=()=>markSending(c)):Promise<DispatchResult>{
 if((c.payload as any).internalOnly===true)return {kind:'blocked',safeError:'internal_notification_only'};
 if(env.TELEGRAM_OUTBOUND_ENABLED!=='true')return {kind:'blocked',safeError:'EXTERNAL_SEND_DISABLED'};
 const payload=c.payload as any;requireCondition(payload.internalOnly!==true,403,'INTERNAL_ONLY','Internal notification only.');
 const first=await authorize(c);let prepared:PreparedVoice|undefined=payload.prepared;
 if(payload.voiceJob){
  requireCondition(env.TELEGRAM_AI_ENABLED==='true',403,'TELEGRAM_AI_DISABLED','Paid preparation disabled.');
  const source=await snapshot(first.p,c);let usable=prepared?.sourceHash===source.sourceHash;
  if(usable&&prepared?.audioRef){try{await readAudio(first.p,prepared.audioRef);}catch{usable=false;}}
  if(!usable)prepared=await renderVoice(source,first.p);
  requireCondition((await snapshot(first.p,c)).sourceHash===prepared?.sourceHash,409,'VOICE_JOB_STALE','Task/language changed during preparation.');
  const saved=await transaction(null,db=>db.query("UPDATE vb.outbox SET payload=jsonb_set(payload,'{prepared}',$1::jsonb) WHERE id=$2 AND organization_id=$3 AND lease_token=$4 AND lease_owner=$5 AND dispatch_status='claimed' AND lease_expires_at>now()",[JSON.stringify(prepared),c.id,c.organization_id,c.lease_token,c.lease_owner]),true);requireCondition(saved.rowCount===1,409,'STALE_DISPATCH_LEASE','Preparation lease expired.');
 }
 const text=prepared?.text||payload.replyText||'VaaniBandhu: '+c.event_type.replaceAll('.',' ')+'. Review your signed-in workspace.';
 const ref=prepared?.audioRef||payload.audioRef;let audio:any;if(ref&&!payload.pendingActionId)audio=await readAudio(first.p,ref);
 if(audio)requireCondition(audio.mimeType==='audio/ogg'&&audio.bytes.length<=16*1024*1024&&audio.bytes.subarray(0,128).includes(Buffer.from('OpusHead')),415,'TELEGRAM_AUDIO_FORMAT','Bounded Ogg Opus required.');
 else requireCondition(text.length<=4000,413,'TEXT_LIMIT','Complete text exceeds message limit.');
 const final=await authorize(c);requireCondition(String(final.link.chat_id)===String(first.link.chat_id),409,'CHANNEL_SCOPE_CHANGED','Recipient changed.');
 if(payload.voiceJob)requireCondition((await snapshot(final.p,c)).sourceHash===prepared?.sourceHash,409,'VOICE_JOB_STALE','Task changed before delivery.');
 await start();const lease=await transaction(null,async db=>(await db.query("SELECT id FROM vb.outbox WHERE id=$1 AND lease_token=$2 AND lease_owner=$3 AND dispatch_status='sending' AND lease_expires_at>now()",[c.id,c.lease_token,c.lease_owner])).rows[0],true);requireCondition(lease,409,'STALE_DISPATCH_LEASE','Sending lease expired.');
 let result:any;
 if(audio){const form=new FormData();form.set('chat_id',String(final.link.chat_id));form.set('protect_content','true');form.set('voice',new Blob([new Uint8Array(audio.bytes)],{type:'audio/ogg'}),'message.ogg');result=await telegramCall('sendVoice',form);}
 else result=await telegramCall('sendMessage',{chat_id:String(final.link.chat_id),text,protect_content:true,link_preview_options:{is_disabled:true}});
 if(!Number.isSafeInteger(result?.message_id)||String(result?.chat?.id)!==String(final.link.chat_id))return {kind:'uncertain',safeError:'TELEGRAM_ACCEPTANCE_UNCONFIRMED'};
 return {kind:'accepted',providerMessageId:'telegram:'+result.chat.id+':'+result.message_id};
}
export async function dispatchScoped(organizationId:string,owner:string){
 if(env.TELEGRAM_OUTBOUND_ENABLED!=='true')return {disabled:true};
 const ids=env.TELEGRAM_APPROVED_OUTBOX_IDS===undefined?null:env.TELEGRAM_APPROVED_OUTBOX_IDS.split(',').map(v=>v.trim()).filter(Boolean);
 if(ids&&(!ids.length||ids.some(id=>!(/^[a-f0-9-]{36}$/i.test(id)))))return {disabled:true,reason:'NO_APPROVED_JOBS'};
 const c=await claimNotification(organizationId,owner,180,null,'telegram',ids);if(!c)return null;let started=false,result:DispatchResult;
 try{result=await telegramProvider(c,async()=>{await markSending(c);started=true;});}
 catch(e){result=e instanceof AppError?{kind:e.retryable?'transient_rejection':e.code==='TELEGRAM_TRANSPORT_UNCERTAIN'?'uncertain':e.code.startsWith('TELEGRAM_REJECTED_')?'permanent_rejection':'blocked',safeError:e.code}:{kind:started?'uncertain':'transient_rejection',safeError:'TELEGRAM_UNAVAILABLE'};}
 return finishDispatch(c,result,started?'sending':'claimed');
}
