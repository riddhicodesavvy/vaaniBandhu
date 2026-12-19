import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns';
import https from 'node:https';
import {randomUUID} from 'node:crypto';
import {parse} from 'dotenv';
const file=path.resolve(process.argv[2]||'');
if(!file.startsWith(path.resolve('.secrets/telegram')+path.sep)||!fs.existsSync(file))throw Error('Existing private link challenge required');
const state=JSON.parse(fs.readFileSync(file));
const code=/^\/link ([a-f0-9]{32})$/.exec(state.challenge?.command||'')?.[1];
if(!code||Date.parse(state.challenge.expiresAt)<=Date.now())throw Error('Challenge expired; prepare a fresh link after authentication');
const local=parse(fs.readFileSync('.env'));Object.assign(process.env,local);
if(process.env.FIREBASE_AUTH_EMULATOR_HOST||local.LOCAL_FICTIONAL_DEMO_ENABLED!=='true'||local.NODE_ENV==='production'||local.TELEGRAM_BOT_ID!==state.bot.id)throw Error('Existing local bot/workspace configuration required');
for(const name of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','GROQ_TRANSCRIPTION_ENABLED','SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED','BAZAARLINK_FALLBACK_ENABLED','SPONSOR_LIVE_CALLS_ENABLED','TELEGRAM_AI_ENABLED','TELEGRAM_OUTBOUND_ENABLED'])process.env[name]='false';
process.env.TELEGRAM_POLLING_ENABLED='true';process.env.TELEGRAM_APPROVED_OUTBOX_IDS='';dns.setDefaultResultOrder('ipv4first');
// This bounded Windows linking process needs an IPv4 connection, rather than
// just DNS ordering. Preserve certificate verification and never retry a send.
const originalFetch=globalThis.fetch;
globalThis.fetch=async(input,init={})=>{
 const url=new URL(String(input));if(url.hostname!=='api.telegram.org')return originalFetch(input,init);
 if(!['getMe','getWebhookInfo','getUpdates'].includes(url.pathname.split('/').at(-1)))throw Error('Link receiver permits only Telegram metadata and incoming updates');
 return new Promise((resolve,reject)=>{
  const request=https.request(url,{family:4,method:init.method||'GET',headers:Object.fromEntries(new Headers(init.headers)),signal:init.signal||undefined},response=>{
   const chunks=[];let size=0;response.on('data',chunk=>{size+=chunk.length;if(size>8*1024*1024){request.destroy(Error('Telegram update size exceeded'));return;}chunks.push(chunk);});
   response.on('end',()=>resolve(new Response(Buffer.concat(chunks),{status:response.statusCode,headers:response.headers['content-type']?{'Content-Type':response.headers['content-type']}:{}})));response.on('error',reject);
  });request.on('error',reject);if(init.body){if(typeof init.body!=='string'){request.destroy();reject(Error('Link receiver accepts JSON requests only'));return;}request.write(init.body);}request.end();
 });
};
const {transaction,closePool}=await import('../server/db.ts');
const {resolvePrincipal}=await import('../server/auth.ts');
const {pollTelegram,processTelegramUpdate}=await import('../server/telegram.ts');
const {getTelegramLink}=await import('../server/telegram-linking.ts');
const {telegramCall}=await import('../server/telegram-api.ts');
const owner='account-link-'+randomUUID(),statusFile=file.replace(/\.json$/,'.status.json');
const commands=['/link '+code,'/start '+code,'LINK '+code,'/link@'+state.bot.username+' '+code,'/start@'+state.bot.username+' '+code].map(value=>value.toLowerCase());
const status={key:state.key,startedAt:new Date().toISOString(),expiresAt:state.challenge.expiresAt,state:'starting',outboundMessages:0,paidCalls:0};
const save=()=>fs.writeFileSync(statusFile,JSON.stringify(status,null,2),{mode:0o600});
let stopping=false;process.on('SIGTERM',()=>stopping=true);process.on('SIGINT',()=>stopping=true);
try{
 const webhook=await telegramCall('getWebhookInfo');if(webhook.url)throw Error('An existing webhook receiver must be preserved');
 status.state='waiting_for_own_account_start';save();console.log(JSON.stringify({key:state.key,state:status.state,expiresAt:status.expiresAt}));
 while(!stopping&&Date.now()<Date.parse(state.challenge.expiresAt)){
  await pollTelegram(owner);
  // Preserve all other durable receipts. Claim only this exact one-time command;
  // the normal handler still enforces private sender, expiry, consent and scope.
  const receipt=await transaction(null,async db=>(await db.query("WITH c AS (SELECT id FROM vb.telegram_updates WHERE bot_id=$1 AND state IN ('pending','retry') AND next_attempt_at<=now() AND attempts<5 AND lower(btrim(payload->'message'->>'text'))=ANY($3::text[]) ORDER BY update_id FOR UPDATE SKIP LOCKED LIMIT 1) UPDATE vb.telegram_updates u SET state='claimed',attempts=attempts+1,lease_owner=$2,lease_token=gen_random_uuid(),lease_until=now()+interval '3 minutes' FROM c WHERE u.id=c.id RETURNING u.*",[state.bot.id,owner,commands])).rows[0],true);
  if(receipt){
   const result=await processTelegramUpdate(receipt);
   if(!result?.linked||result.userId!==state.principal.id)throw Error('Link handler did not verify the requested account');
   const {principal}=await resolvePrincipal(state.principal.firebaseUid,state.principal.authTime,{organizationId:state.principal.organizationId,siteId:state.principal.siteId});
   const linked=await getTelegramLink(principal);if(!linked.linked||!linked.link?.consent_at)throw Error('Final scoped link verification failed');
   status.state='linked_verified';status.verifiedAt=new Date().toISOString();status.userId=principal.id;status.locale=principal.locale;save();console.log(JSON.stringify(status));break;
  }
  await new Promise(resolve=>setTimeout(resolve,750));
 }
 if(status.state!=='linked_verified'){status.state=stopping?'stopped':'expired_without_link';save();}
}catch(error){status.state='failed';status.errorCode=error.code||error.name;save();console.error(JSON.stringify({key:state.key,state:status.state,code:status.errorCode}));process.exitCode=1;}
finally{await closePool();}
