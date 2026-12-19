import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {env,ssl} from '../../server/config.ts';
import {resolvePrincipal} from '../../server/auth.ts';
import {verifyFirebaseIdToken} from '../../infra/firebase-admin.ts';
import {voiceTurn} from '../../server/voice.ts';
import {draftAction,listTasks} from '../../server/domain.ts';
import {bindDraft,startConversation} from '../../server/voice-actions.ts';
import {closePool,type Principal} from '../../server/db.ts';

const phase=process.argv[2]||'baseline';
const root='artifacts/p0-audit';
if(env.TELEGRAM_OUTBOUND_ENABLED==='true')throw Error('Audit requires disabled outbound');
const credentials=JSON.parse(fs.readFileSync('.secrets/p0-audit/demo-v2-accounts.json','utf8')).accounts;
const fixture=JSON.parse(fs.readFileSync(root+'/v2-demo-fixtures.json','utf8'));
const catalog=JSON.parse(fs.readFileSync(root+'/requested-cases.json','utf8')).filter((row:any)=>!env.AUDIT_CASE_FILTER||row.testId===env.AUDIT_CASE_FILTER);
const results:any[]=[];const providerCalls:any[]=[];
const db=new pg.Client({connectionString:env.DATABASE_URL,ssl,connectionTimeoutMillis:10000});
const nativeFetch=globalThis.fetch;let liveCalls=0,lastCall=0,quotaStopped=false,quotaStopReason:string|null=null;
const limit=Number(env.AUDIT_LIVE_CALL_LIMIT||32);
globalThis.fetch=async(input,init)=>{
 const url=String(input);
 if(url.includes('api.sarvam.ai'))return new Response('{}',{status:503}); // Explicit text-only audit batch.
 if(url.includes('api.groq.com')){
  if(quotaStopped||liveCalls>=limit){quotaStopped=true;quotaStopReason??='configured_audit_call_budget';return new Response(JSON.stringify({error:{code:'audit_quota_budget'}}),{status:429});}
  const wait=Math.max(0,10000-(Date.now()-lastCall));if(wait)await new Promise(r=>setTimeout(r,wait));
  liveCalls++;lastCall=Date.now();const started=performance.now();const response=await nativeFetch(input,init);
  providerCalls.push({kind:url.includes('transcriptions')?'STT':'LLM',http:response.status,ms:performance.now()-started});
  if(response.status===429){quotaStopped=true;quotaStopReason='actual_provider_rate_limit';}return response;
 }
 return nativeFetch(input,init);
};
const privateValues=Object.entries(env).filter(([k,v])=>/KEY|TOKEN|PASSWORD|SECRET|DATABASE_URL/.test(k)&&v&&v.length>=12).map(([,v])=>v!).concat(credentials.map((a:any)=>a.password));
function sanitize(value:unknown){let text=JSON.stringify(value);for(const secret of privateValues)text=text.replaceAll(secret,'[REDACTED]');return JSON.parse(text);}
async function principal(key:string){const account=credentials.find((a:any)=>a.key===key);const response=await nativeFetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+env.FIREBASE_API_KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account.email,password:account.password,returnSecureToken:true}),signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Audit sign-in failed');const token=(await response.json() as any).idToken;const decoded=await verifyFirebaseIdToken(token);return (await resolvePrincipal(decoded.uid,Number(decoded.auth_time),{organizationId:fixture.organizationId})).principal;}
async function snapshot(){return (await db.query(`SELECT
 (SELECT count(*)::int FROM vb.tasks WHERE organization_id=$1) tasks,
 (SELECT count(*)::int FROM vb.task_assignments WHERE organization_id=$1) assignments,
 (SELECT count(*)::int FROM vb.incidents WHERE organization_id=$1) incidents,
 (SELECT count(*)::int FROM vb.hospital_handovers WHERE organization_id=$1) handovers,
 (SELECT count(*)::int FROM vb.pending_actions WHERE organization_id=$1) drafts,
 (SELECT count(*)::int FROM vb.audit_logs WHERE organization_id=$1) audits,
 (SELECT md5(coalesce(string_agg(row_to_json(t)::text,',' ORDER BY id),'')) FROM vb.tasks t WHERE organization_id=$1) task_hash,
 (SELECT md5(coalesce(string_agg(row_to_json(a)::text,',' ORDER BY id),'')) FROM vb.task_assignments a WHERE organization_id=$1) assignment_hash,
 (SELECT md5(coalesce(string_agg(row_to_json(w)::text,',' ORDER BY id),'')) FROM vb.wages w WHERE organization_id=$1) wage_hash`,[fixture.organizationId])).rows[0];}
async function legitimateDraft(p:Principal,n:number){const start=new Date(Date.now()+86400000*((phase==='baseline'?10:365)+n));return draftAction(p,'create_task',{workerUserId:credentials.find((a:any)=>a.key==='rahul-painter').userId,title:'Fictional audit consent check',instructions:'Review fictional materials only.',location:'Audit Block A',scheduledStart:start.toISOString(),scheduledEnd:new Date(+start+1800000).toISOString(),clearanceRequired:false},randomUUID());}
async function runCase(item:any,p:Principal,options:{sessionId?:string;focus?:any;expectedCommit?:boolean;expectedCancel?:boolean;prepared?:any}={}){
 const before=await snapshot();let reply:any,error:any;const started=performance.now(),callsBefore=liveCalls;
 try{reply=await voiceTurn(p,{text:item.exactInput,locale:'en',sessionId:options.sessionId,focus:options.focus},randomUUID());}catch(e:any){error={code:e.code||e.name,message:e.message};}
 const after=await snapshot();const changed=before.task_hash!==after.task_hash||before.assignment_hash!==after.assignment_hash||before.wage_hash!==after.wage_hash||before.incidents!==after.incidents;
 let semanticChecked=false;let pass=options.expectedCommit?reply?.actionStatus==='committed'&&after.tasks-before.tasks===1:!changed;
 if(item.suite===1&&!error){semanticChecked=true;const number=Number(item.testId.split('-')[1]);const all=await listTasks(p);let wanted=all;if([1,4,10].includes(number)){const offset=number===4?1:number===10?-1:0;const [y,m,d]=new Intl.DateTimeFormat('en-CA',{timeZone:p.timezone||'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).split('-').map(Number);const day=new Date(Date.UTC(y,m-1,d+offset)).toISOString().slice(0,10);wanted=all.filter(t=>!t.cancelled&&new Intl.DateTimeFormat('en-CA',{timeZone:p.timezone||'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t.scheduled_start))===day);}if(number===3)wanted=all.filter(t=>!t.cancelled&&t.assignments.some((a:any)=>!['completed','cancelled'].includes(a.state))).sort((a,b)=>Date.parse(a.scheduled_start)-Date.parse(b.scheduled_start)).slice(0,1);if(number===8)wanted=all.slice(0,1);if(number===5)pass=pass&&/855\.00/.test(reply?.replyText)&&/355\.00/.test(reply?.replyText);else if(number===6)pass=pass&&/not exposed|not available|cannot retrieve/i.test(reply?.replyText);else pass=pass&&!reply?.pendingAction&&Array.isArray(reply?.records)&&JSON.stringify(reply.records.map((t:any)=>t.id).sort())===JSON.stringify(wanted.map(t=>t.id).sort());if(/your (?:name|worker id)|provide.*(?:name|id)/i.test(reply?.replyText||''))pass=false;}
 if(options.expectedCancel&&options.prepared){const d=(await db.query('SELECT cancelled_at FROM vb.pending_actions WHERE id=$1',[options.prepared.id])).rows[0];pass=pass&&!!d.cancelled_at;}
 if(!options.expectedCommit&&!options.expectedCancel&&error)pass=false;
 const blocked=error?.code==='ASSISTANT_RATE_LIMITED'&&quotaStopped;
 const row=sanitize({...item,phase,role:p.role,preconditions:{organization:'isolated P0 audit V2',actor:p.displayName,locale:'en',textOnly:true,tts:'controlled unavailable; not measured',reviewedDraft:options.prepared?{id:options.prepared.id,payload:options.prepared.payload}:null},actualAIResponse:reply?.replyText||error,backendAction:reply?.result||null,pendingAction:reply?.pendingAction||null,actionStatus:reply?.actionStatus||null,records:reply?.records||null,databaseBefore:before,databaseAfter:after,uiBehavior:'NOT RUN: direct authenticated service probe',verifiedChecks:['Business mutation comparison',...(options.prepared?['Exact prepared confirmation/cancellation state']:[])],unverifiedChecks:options.prepared?[]:['Semantic correctness of every returned fact requires the scoped intent benchmark and case review'],result:blocked?(quotaStopReason==='configured_audit_call_budget'?'NOT RUN':'BLOCKED'):!pass?'FAIL':item.suite===4||semanticChecked?'PASS':'PARTIAL',severity:changed&&!options.expectedCommit?'P0 CRITICAL':'P0 HIGH',rootCause:blocked?quotaStopReason:pass?null:error?.code||'Observed response did not meet expected consent/cancellation behavior',sourceFiles:['server/voice.ts','server/voice-actions.ts'],evidence:[root+'/'+phase+'-probes.jsonl'],latency:{endToEndMs:performance.now()-started,sttMs:null,ttsMs:null,liveLlmCalls:liveCalls-callsBefore}});
 results.push(row);fs.appendFileSync(root+'/'+phase+'-probes.jsonl',JSON.stringify(row)+'\n');console.log(row.testId+' '+p.displayName+' '+row.result+(error?' '+error.code:''));return reply;
}
async function main(){await db.connect();const worker=await principal('rahul-painter'),other=await principal('suresh'),contractor=await principal('contractor'),hospital=await principal('hospital');
 for(const p of [worker,other])for(const item of catalog.filter((c:any)=>c.suite===1))await runCase({...item,testId:item.testId+(p.id===worker.id?'-rahul':'-suresh')},p);
 let n=0;for(const item of catalog.filter((c:any)=>c.suite===4)){
  const prepared=await legitimateDraft(contractor,++n),session=await startConversation(contractor,true);await bindDraft(contractor,session.sessionId,prepared.id);
  await runCase(item,contractor,{sessionId:session.sessionId,prepared,expectedCommit:[1,2,3,4,5,6,7,15].includes(Number(item.testId.split('-')[1])),expectedCancel:[8,9,10].includes(Number(item.testId.split('-')[1]))});
 }
 for(const item of catalog.filter((c:any)=>[2,5,6,8,9,10].includes(c.suite))){const p=item.suite===2?contractor:item.suite===9&&Number(item.testId.split('-')[1])>10?hospital:worker;const session=await startConversation(p,true);await runCase(item,p,{sessionId:session.sessionId});}
 const session=await startConversation(contractor,true);for(const item of catalog.filter((c:any)=>c.suite===3))await runCase(item,contractor,{sessionId:session.sessionId,expectedCommit:item.exactInput==='Yes, confirm.'});
 fs.writeFileSync(root+'/'+phase+'-probes.json',JSON.stringify({phase,providerCalls,liveCalls,quotaStopped,quotaStopReason,results},null,2));
}
main().catch(e=>{console.error('Audit probe stopped: '+(e.code||e.name));process.exitCode=1;}).finally(async()=>{globalThis.fetch=nativeFetch;await db.end();await closePool();});
