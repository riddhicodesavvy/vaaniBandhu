import fs from 'node:fs';
import {parse} from 'dotenv';
const e=parse(fs.readFileSync('.env')),state=JSON.parse(fs.readFileSync('.secrets/permanent-demo/state.json'));
if(e.TELEGRAM_AI_ENABLED!=='false'||e.TELEGRAM_OUTBOUND_ENABLED!=='false'||e.TELEGRAM_APPROVED_OUTBOX_IDS!=='')throw Error('Keep live gates disabled during linking');
const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json')).accounts;
const all=process.argv.includes('--all'),selected=accounts.filter(a=>a.role!=='hospital'&&(all||['contractor','kavya'].includes(a.key))),result=[];
for(const a of selected){
 const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+e.FIREBASE_API_KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:a.email,password:a.password,returnSecureToken:true}),signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('Stored sign-in unavailable for '+a.key);const signed=await r.json();if(signed.localId!==a.firebaseUid)throw Error('Firebase identity mismatch');
 const headers={Authorization:'Bearer '+signed.idToken,'X-Organization-Id':state.organizationId,'X-Site-Id':state.siteId};
 const me=await fetch('http://127.0.0.1:3100/api/me',{headers}).then(r=>r.json());if(me.principal?.id!==a.userId||me.principal.organizationId!==state.organizationId||me.principal.siteId!==state.siteId||me.principal.role!==a.role||me.principal.locale!==a.locale)throw Error('Permanent scope/role/locale mismatch');
 const existing=await fetch('http://127.0.0.1:3100/api/telegram/link',{headers}).then(r=>r.json());
 if(existing.linked){result.push({key:a.key,name:a.name,email:a.email,linked:true});continue;}
 const response=await fetch('http://127.0.0.1:3100/api/telegram/link',{method:'POST',headers});if(!response.ok)throw Error('Challenge unavailable for '+a.key+' HTTP '+response.status);const c=await response.json();result.push({key:a.key,name:a.name,email:a.email,role:a.role,locale:a.locale,...c});
}
fs.mkdirSync('.secrets/telegram',{recursive:true});fs.writeFileSync('.secrets/telegram/linking.json',JSON.stringify({createdAt:new Date().toISOString(),bot:'https://t.me/VaaniBandhubot',accounts:result},null,2),{mode:0o600});
fs.writeFileSync('.secrets/telegram/LINKING_GUIDE.md',['# Private Telegram linking','No bot message has been sent. Use each account\'s command only in that person\'s private Telegram conversation with @VaaniBandhubot.','',...result.map(a=>a.linked?`${a.name}: already linked.`:`${a.name} (${a.email})\n\n${a.command}\n\nPrivate start link: ${a.deepLink}\nExpires: ${new Date(a.expiresAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST\n`),'If expired, generate a new command after fresh sign-in through PWA Account → Telegram → Link. Do not share codes or passwords. Tell the agent after both genuine messages are sent so it can verify the stored links.'].join('\n'),{mode:0o600});
console.log(JSON.stringify({prepared:result.map(a=>({key:a.key,linked:!!a.linked,expiresAt:a.expiresAt})),privateGuide:'.secrets/telegram/LINKING_GUIDE.md',messagesSent:0,paidCalls:0}));
