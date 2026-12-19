import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns';
import {parse} from 'dotenv';
const key=process.argv[2];if(!key||!/^[a-z0-9-]+$/.test(key))throw Error('Supply the requested existing account key');
const local=parse(fs.readFileSync('.env'));Object.assign(process.env,local);
if(process.env.FIREBASE_AUTH_EMULATOR_HOST||local.LOCAL_FICTIONAL_DEMO_ENABLED!=='true'||local.NODE_ENV==='production')throw Error('Use the existing direct local workspace, never an emulator or production host');
for(const name of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','GROQ_TRANSCRIPTION_ENABLED','SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED','BAZAARLINK_FALLBACK_ENABLED','SPONSOR_LIVE_CALLS_ENABLED','TELEGRAM_AI_ENABLED','TELEGRAM_OUTBOUND_ENABLED'])process.env[name]='false';
process.env.TELEGRAM_APPROVED_OUTBOX_IDS='';dns.setDefaultResultOrder('ipv4first');
const {verifyFirebaseIdToken}=await import('../infra/firebase-admin.ts');
const {resolvePrincipal}=await import('../server/auth.ts');
const {getTelegramLink,createTelegramLink}=await import('../server/telegram-linking.ts');
const {telegramCall}=await import('../server/telegram-api.ts');
const {closePool}=await import('../server/db.ts');
try{
 const account=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json')).accounts.find(row=>row.key===key);
 const scope=JSON.parse(fs.readFileSync('.secrets/permanent-demo/state.json'));
 if(!account||account.role==='hospital')throw Error('Requested worker/contractor account unavailable');
 const me=await telegramCall('getMe'),webhook=await telegramCall('getWebhookInfo');
 if(String(me.id)!==local.TELEGRAM_BOT_ID||me.username.toLowerCase()!==local.TELEGRAM_BOT_USERNAME.toLowerCase()||webhook.url)throw Error('Bot identity differs or an existing webhook receiver must be preserved');
 const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+local.FIREBASE_API_KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account.email,password:account.password,returnSecureToken:true}),signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('Fresh account sign-in unavailable (HTTP '+response.status+')');
 const signed=await response.json();if(signed.localId!==account.firebaseUid)throw Error('Stored identity mismatch');
 const decoded=await verifyFirebaseIdToken(signed.idToken);
 const {principal}=await resolvePrincipal(decoded.uid,Number(decoded.auth_time),{organizationId:scope.organizationId,siteId:scope.siteId});
 if(principal.id!==account.userId||principal.role!==account.role||principal.locale!==account.locale)throw Error('Authenticated scope or registered identity differs');
 const current=await getTelegramLink(principal);
 if(current.linked||current.linkedOtherSite){console.log(JSON.stringify({key,linked:current.linked,linkedOtherSite:current.linkedOtherSite,changeMade:false}));}
 else{
  const challenge=await createTelegramLink(principal),directory=path.resolve('.secrets/telegram');fs.mkdirSync(directory,{recursive:true});
  const file=path.join(directory,'account-link-'+key+'-'+Date.now()+'.json');
  fs.writeFileSync(file,JSON.stringify({createdAt:new Date().toISOString(),key,name:account.name,principal,bot:{id:String(me.id),username:me.username},challenge},null,2),{flag:'wx',mode:0o600});
  console.log(JSON.stringify({key,linked:false,prepared:true,expiresAt:challenge.expiresAt,privateFile:path.relative(process.cwd(),file),outboundMessages:0,paidCalls:0}));
 }
}catch(error){console.error(JSON.stringify({prepared:false,code:error.code||error.name,message:error.message}));process.exitCode=1;}
finally{await closePool();}
