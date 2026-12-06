import {resolveSchedule} from '../server/voice-schedule.ts';
import {recommendWorkers} from '../server/p1-operations.ts';
import fs from 'node:fs';
import {env} from '../server/config.ts';
import {verifyFirebaseIdToken} from '../infra/firebase-admin.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {transaction,closePool} from '../server/db.ts';
import {listTasks} from '../server/domain.ts';
const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
try{
 const account=accounts.find((a:any)=>a.key==='contractor');
 const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+env.FIREBASE_API_KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account.email,password:account.password,returnSecureToken:true})});
 if(!response.ok)throw Error('Private demonstration sign-in failed');const token=await response.json() as any,decoded=await verifyFirebaseIdToken(token.idToken);
 const state=JSON.parse(fs.readFileSync('.secrets/permanent-demo/state.json','utf8')),p=(await resolvePrincipal(decoded.uid,Number(decoded.auth_time),{organizationId:state.organizationId,siteId:state.siteId})).principal;
 const data=await transaction(p,async db=>({sessions:(await db.query('SELECT channel,context,updated_at FROM vb.conversation_sessions WHERE actor_id=$1 ORDER BY updated_at DESC LIMIT 12',[p.id])).rows.map(r=>({channel:r.channel,updatedAt:r.updated_at,messages:r.context?.messages?.length||0,action:r.context?.proposal?.actionType||null,retainedFields:Object.keys(r.context?.proposal?.slots||{}),hasPendingPreview:!!r.context?.pendingActionId,hasTaskFocus:!!r.context?.focus?.taskId})),queue:(await db.query('SELECT transport,event_type,dispatch_status,last_error,count(*)::int count FROM vb.outbox GROUP BY transport,event_type,dispatch_status,last_error ORDER BY transport,event_type')).rows,drafts:(await db.query('SELECT action_type,count(*)::int total,count(consumed_at)::int confirmed,count(cancelled_at)::int cancelled FROM vb.pending_actions WHERE actor_id=$1 GROUP BY action_type',[p.id])).rows}));
 const start=resolveSchedule('tomorrow morning',false,p.timezone)!,end=resolveSchedule('day after tomorrow',true,p.timezone)!,availability=await recommendWorkers(p,{startsAt:start,endsAt:end,trade:'Painter'});
 const tasks=await listTasks(p),report={checkedAt:new Date().toISOString(),identity:{name:p.displayName,role:p.role,workspace:p.name,expectedAccount:decoded.uid===account.firebaseUid},...data,paintingAcceptanceSchedule:{startsAt:start,endsAt:end,workers:availability.workers.filter(w=>w.trade.toLowerCase()==='painter').map(({name,trade,eligible,reasons})=>({name,trade,eligible,reasons}))},taskCount:tasks.length,taskTitles:tasks.map(t=>t.title),flags:Object.fromEntries(['TELEGRAM_POLLING_ENABLED','TELEGRAM_AI_ENABLED','TELEGRAM_OUTBOUND_ENABLED','SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED','TTS_BROWSER_FALLBACK_ENABLED'].map(k=>[k,env[k]])),speechPolicySecretConfigured:(env.TTS_SPEECH_POLICY_SECRET||'').length>=32,approvedJobsEmpty:env.TELEGRAM_APPROVED_OUTBOX_IDS==='',readOnly:true};
 fs.mkdirSync('artifacts/acceptance',{recursive:true});fs.writeFileSync('artifacts/acceptance/permanent-diagnosis.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await closePool();}
