import {randomUUID} from 'node:crypto';
import {env} from './config.ts';
import {transaction,type Principal} from './db.ts';
import {pool} from './db.ts';
import {AppError,requireCondition} from './errors.ts';
import {telegramCall,BOT_COMMANDS} from './telegram-api.ts';
import {botId,privateSender,consumeTelegramLink,linkedPrincipal,revokeTelegramLink} from './telegram-linking.ts';
import {voiceTurn,readAloud} from './voice.ts';
import {transcribe} from './media.ts';
export type TelegramReceipt={id:string;update_id:string;payload:any;lease_owner:string;lease_token:string;attempts:number};
export async function pollTelegram(owner:string){
 if(env.TELEGRAM_POLLING_ENABLED!=='true')return {disabled:true};
 const claim=await transaction(null,async db=>{
  await db.query('INSERT INTO vb.telegram_polling_cursors(bot_id) VALUES($1) ON CONFLICT DO NOTHING',[botId()]);
  return (await db.query("UPDATE vb.telegram_polling_cursors SET lease_owner=$2,lease_token=gen_random_uuid(),lease_until=now()+interval '60 seconds' WHERE bot_id=$1 AND (lease_until IS NULL OR lease_until<now()) RETURNING *",[botId(),owner])).rows[0];
 },true);if(!claim)return {busy:true};
 try{
  const updates=await telegramCall('getUpdates',{offset:Number(claim.next_offset),limit:100,timeout:25,allowed_updates:['message']});
  requireCondition(Array.isArray(updates)&&updates.every(u=>Number.isSafeInteger(u.update_id)&&u.update_id>=0),502,'TELEGRAM_UPDATES_INVALID','Invalid updates.');
  await transaction(null,async db=>{
   const current=(await db.query('SELECT * FROM vb.telegram_polling_cursors WHERE bot_id=$1 AND lease_token=$2 AND lease_owner=$3 AND lease_until>now() FOR UPDATE',[botId(),claim.lease_token,owner])).rows[0];requireCondition(current,409,'STALE_POLL_LEASE','Polling lease expired.');
   for(const u of updates)await db.query('INSERT INTO vb.telegram_updates(bot_id,update_id,payload) VALUES($1,$2,$3) ON CONFLICT(bot_id,update_id) DO NOTHING',[botId(),u.update_id,JSON.stringify(u)]);
   const offset=Math.max(Number(current.next_offset),...updates.map(u=>u.update_id+1));
   await db.query('UPDATE vb.telegram_polling_cursors SET next_offset=$2,lease_owner=null,lease_token=null,lease_until=null WHERE bot_id=$1 AND lease_token=$3',[botId(),offset,claim.lease_token]);
  },true);return {stored:updates.length};
 }catch(error){await transaction(null,db=>db.query('UPDATE vb.telegram_polling_cursors SET lease_owner=null,lease_token=null,lease_until=null WHERE bot_id=$1 AND lease_token=$2',[botId(),claim.lease_token]),true);throw error;}
}
export async function claimTelegramUpdate(owner:string):Promise<TelegramReceipt|null>{return transaction(null,async db=>{
 await db.query("UPDATE vb.telegram_updates SET state=CASE WHEN attempts>=5 THEN 'dead_letter' ELSE 'retry' END,lease_owner=null,lease_token=null,lease_until=null WHERE bot_id=$1 AND state='claimed' AND lease_until<now()",[botId()]);
 return (await db.query("WITH c AS (SELECT id FROM vb.telegram_updates WHERE bot_id=$1 AND state IN ('pending','retry') AND next_attempt_at<=now() AND attempts<5 ORDER BY update_id FOR UPDATE SKIP LOCKED LIMIT 1) UPDATE vb.telegram_updates u SET state='claimed',attempts=attempts+1,lease_owner=$2,lease_token=gen_random_uuid(),lease_until=now()+interval '3 minutes' FROM c WHERE u.id=c.id RETURNING u.*",[botId(),owner])).rows[0]||null;
},true);}
export function parseTelegramCommand(text:string){const m=/^\/(start|link|help|tasks|language|status|unlink)(?:@([A-Za-z0-9_]+))?(?:\s+([\s\S]*))?$/i.exec(text.trim());if(!m||(m[2]&&m[2].toLowerCase()!==(env.TELEGRAM_BOT_USERNAME||'').toLowerCase()))return null;return {name:m[1].toLowerCase(),argument:(m[3]||'').trim()};}
async function queueReply(p:Principal,id:string,reply:any){await transaction(null,db=>db.query("INSERT INTO vb.outbox(organization_id,site_id,recipient_id,event_key,event_type,payload,transport) VALUES($1,$2,$3,$4,'assistant.reply',$5,'telegram') ON CONFLICT(event_key) DO NOTHING",[p.organizationId,p.siteId,p.id,'telegram:reply:'+id,JSON.stringify({replyText:reply.replyText,audioRef:reply.audioRef||null,pendingActionId:reply.pendingAction?.id||null,recordId:id})]),true);}
export async function downloadTelegramVoice(fileId:string){
 requireCondition(env.TELEGRAM_AI_ENABLED==='true',403,'TELEGRAM_AI_DISABLED','Paid processing is disabled.');
 const file=await telegramCall('getFile',{file_id:fileId});requireCondition(typeof file.file_path==='string'&&/^voice\/[A-Za-z0-9_.-]+$/.test(file.file_path)&&Number(file.file_size)<=10*1024*1024,413,'TELEGRAM_AUDIO_LIMIT','Unsupported or oversized voice file.');
 let r:Response;try{r=await fetch('https://api.telegram.org/file/bot'+env.TELEGRAM_BOT_TOKEN+'/'+file.file_path,{redirect:'error',signal:AbortSignal.timeout(15000)});}catch{throw new AppError(503,'AUDIO_DOWNLOAD_UNAVAILABLE','Voice download unavailable.',true);}
 requireCondition(r.ok&&Number(r.headers.get('content-length')||0)<=10*1024*1024,413,'TELEGRAM_AUDIO_LIMIT','Voice download unavailable or oversized.');
 const chunks:Uint8Array[]=[];let bytes=0;for await(const chunk of r.body! as any){bytes+=chunk.length;requireCondition(bytes<=10*1024*1024,413,'TELEGRAM_AUDIO_LIMIT','Voice too large.');chunks.push(chunk);}return Buffer.concat(chunks);
}
export async function processTelegramUpdate(receipt:TelegramReceipt){
 try{
  const prior=await transaction(null,async db=>(await db.query('SELECT processing_result FROM vb.telegram_updates WHERE id=$1 AND bot_id=$2',[receipt.id,botId()])).rows[0]?.processing_result,true);
  let result=prior;
  if(!result){
   const message=receipt.payload.message;
   if(!message){result={ignored:'unsupported_update'};}
   else{
    const {sender}=privateSender(message),command=parseTelegramCommand(message.text||''),legacy=/^LINK ([a-f0-9]{32})$/i.exec((message.text||'').trim());
    if((command&&['start','link'].includes(command.name)&&command.argument)||legacy){result=await consumeTelegramLink(message,command?.argument||legacy![1]);}
    else{
     const p=await linkedPrincipal(sender);
     if(!p)result={unlinkedReply:{chat:sender,text:'VaaniBandhu: sign in to your PWA Account and create a one-time Telegram /link command. Send it here or use its private start link. Commands: '+BOT_COMMANDS.map(c=>'/'+c.command).join(', ')+'. Tasks and work operations require a linked account.'},supportedCommands:BOT_COMMANDS.map(c=>c.command)};
     else{
      await transaction(null,db=>db.query('UPDATE vb.telegram_links SET last_inbound_at=now() WHERE bot_id=$1 AND user_id=$2 AND revoked_at IS NULL',[botId(),p.id]),true);
      let reply:any;
      if(command?.name==='unlink'){result=await revokeTelegramLink(p);}
      else if(command?.name==='language'){
       if(!['en','hi','bn','ta'].includes(command.argument))reply={replyText:'Use /language en, /language hi, /language bn or /language ta.'};
       else{await transaction(p,db=>db.query('UPDATE vb.users SET locale=$1 WHERE id=$2',[command.argument,p.id]));reply={replyText:'Preferred language saved: '+command.argument+'.'};}
      }else if(command&&['help','start','link'].includes(command.name))reply={replyText:'VaaniBandhu. Use '+BOT_COMMANDS.map(c=>'/'+c.command).join(', ')+'. Generate a one-time /link command in your signed-in PWA Account. Work changes require explicit confirmation. AI and sending require separate activation.'};
      else if(command?.name==='status')reply={replyText:'Linked to '+p.displayName+' in '+p.organizationName+' / '+p.name+'. Language: '+p.locale+'. AI: '+(env.TELEGRAM_AI_ENABLED==='true'?'enabled':'disabled')+'.'};
      else if(env.TELEGRAM_AI_ENABLED!=='true'){
       await transaction(null,db=>db.query("UPDATE vb.telegram_updates SET state='retry',attempts=greatest(attempts-1,0),next_attempt_at=now()+interval '5 minutes',last_error='telegram_ai_disabled',lease_owner=null,lease_token=null,lease_until=null WHERE id=$1 AND lease_token=$2",[receipt.id,receipt.lease_token]),true);return {deferred:true};
      }else if(command?.name==='tasks')reply=await readAloud(p,{kind:'tasks',locale:p.locale},'opus');
      else{
       requireCondition(!message.voice||message.voice.file_size<=10*1024*1024&&message.voice.duration<=180,413,'TELEGRAM_AUDIO_LIMIT','Short voice notes only.');
       const text=message.voice?await transcribe(await downloadTelegramVoice(message.voice.file_id),p.locale):String(message.text||'').slice(0,2000);
       const sessionId=await transaction(p,async db=>(await db.query("SELECT id FROM vb.conversation_sessions WHERE actor_id=$1 AND site_id=$2 AND channel='telegram' AND expires_at>now() ORDER BY updated_at DESC LIMIT 1",[p.id,p.siteId])).rows[0]?.id);
       reply=text?await voiceTurn(p,{text,locale:p.locale,sessionId},receipt.id,'telegram'):{replyText:'Use text or a short Telegram voice note.'};
      }
      if(reply)result={reply,principal:p};
     }
    }
   }
   await transaction(null,async db=>{const r=await db.query('UPDATE vb.telegram_updates SET processing_result=$1 WHERE id=$2 AND lease_token=$3 AND lease_until>now()',[JSON.stringify(result),receipt.id,receipt.lease_token]);requireCondition(r.rowCount===1,409,'STALE_RECEIPT_LEASE','Update lease expired.');},true);
  }
  if(result?.reply)await queueReply(result.principal,receipt.id,result.reply);
  // Public onboarding help has no application identity to address in the
  // business outbox. Fence this one control reply in the durable update itself.
  // It is suppressed in linking-only and exact-job test modes.
  if(result?.unlinkedReply&&env.TELEGRAM_OUTBOUND_ENABLED==='true'&&env.TELEGRAM_APPROVED_OUTBOX_IDS===undefined&&!result.controlSendStatus){
   result.controlSendStatus='sending';
   const owned=await transaction(null,db=>db.query("UPDATE vb.telegram_updates SET processing_result=$1 WHERE id=$2 AND lease_token=$3 AND lease_until>now() AND NOT (processing_result ? 'controlSendStatus')",[JSON.stringify(result),receipt.id,receipt.lease_token]),true);
   if(owned.rowCount===1){try{const sent=await telegramCall('sendMessage',{chat_id:result.unlinkedReply.chat,text:result.unlinkedReply.text});result.controlSendStatus='accepted';result.controlMessageId=sent.message_id;}catch{result.controlSendStatus='uncertain_no_retry';}}
   await transaction(null,db=>db.query('UPDATE vb.telegram_updates SET processing_result=$1 WHERE id=$2 AND lease_token=$3',[JSON.stringify(result),receipt.id,receipt.lease_token]),true);
  }
  await transaction(null,db=>db.query("UPDATE vb.telegram_updates SET state='done',last_error=null,lease_owner=null,lease_token=null,lease_until=null WHERE id=$1 AND lease_token=$2",[receipt.id,receipt.lease_token]),true);return result;
 }catch(error:any){await transaction(null,db=>db.query("UPDATE vb.telegram_updates SET state=$1,last_error=$2,next_attempt_at=now()+interval '30 seconds',lease_owner=null,lease_token=null,lease_until=null WHERE id=$3 AND lease_token=$4",[error instanceof AppError&&!error.retryable||receipt.attempts>=5?'dead_letter':'retry',error instanceof AppError?error.code:'PROCESSING_UNAVAILABLE',receipt.id,receipt.lease_token]),true);return {failed:true};}
}
export {dispatchScoped,telegramProvider} from './telegram-delivery.ts';
