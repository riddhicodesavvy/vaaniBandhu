import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {env} from '../../server/config.ts';
import {resolvePrincipal} from '../../server/auth.ts';
import {closePool} from '../../server/db.ts';
import {voiceTurn,verifiedRead} from '../../server/voice.ts';
import {startConversation} from '../../server/voice-actions.ts';
import {cancelDraft} from '../../server/domain.ts';
import {authorizedSites,principalAtSite} from '../../server/sites.ts';
import {rankWorkers} from '../../server/worker-availability.ts';
const previous=fs.existsSync('artifacts/data-audit/live-groq.json')?JSON.parse(fs.readFileSync('artifacts/data-audit/live-groq.json','utf8')):null;
const send=globalThis.fetch,calls:any[]=[...(previous?.calls||[])],report:any={authorizedMaximumCalls:2,authorizedMaximumOutputTokens:2400,committedTasks:0,messagesSent:0,checks:[],...(previous?{earlierAttempt:previous.failure}: {})};
// This script is deliberately opt-in; ordinary regression tests never run it.
if(!process.argv.includes('--authorized-two-calls'))throw Error('Separate bounded authorization is required.');
env.SARVAM_SYNTHESIS_ENABLED='false';env.TTS_LIVE_CALLS_ENABLED='false';env.TELEGRAM_OUTBOUND_ENABLED='false';
globalThis.fetch=async(input:any,init:any)=>{
 const url=String(input);if(url!=='https://api.groq.com/openai/v1/chat/completions')throw Error('This bounded run allows only Groq inference.');
 if(calls.length>=2)throw Error('Authorized Groq call limit reached');
 const body=JSON.parse(init.body);if(body.max_completion_tokens>1200)throw Error('Output token allowance exceeded');
 const entry:any={sequence:calls.length+1,model:body.model,maxCompletionTokens:body.max_completion_tokens};calls.push(entry);
 const response=await send(input,init);entry.httpStatus=response.status;const data=await response.clone().json().catch(()=>({})) as any;entry.usage=data.usage||null;entry.errorCode=data.error?.code||null;return response;
};
let previewPrincipal:any,previewId:string|undefined;
try{
 const account=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts.find((a:any)=>a.key==='contractor'),p=(await resolvePrincipal(account.firebaseUid,Date.now()/1000)).principal;
 let session=await startConversation(p,true);
 if(!calls.length){const read=await voiceTurn(p,{sessionId:session.sessionId,text:'Please bring up our worker directory. Use read_records with read workers; do not propose a change.',locale:'en',allSites:true},randomUUID());report.checks.push({kind:'live_conversational_directory_read',actionStatus:read.actionStatus,recordCount:Array.isArray(read.records)?read.records.length:null,passed:read.actionStatus==='read_only'&&Array.isArray(read.records)&&read.records.length>0});}
 else {const read=await verifiedRead(p,'workers',undefined,true);const count=Array.isArray(read.records)?read.records.length:0;report.checks.push({kind:'authoritative_directory_read_retry_without_additional_inference',priorLiveInferenceHttpStatus:calls[0].httpStatus,recordCount:count,passed:calls[0].httpStatus===200&&count>0});}
 if(calls.length<2){
  const multi=JSON.parse(fs.readFileSync('.secrets/multi-site/state.json','utf8')),anchor=Date.parse(multi.anchorDay+'T00:00:00+05:30');let selected:any;
  for(const site of await authorizedSites(p)){for(const offset of [12,13,14]){const start=new Date(anchor+offset*86400000+14*3600000).toISOString(),end=new Date(Date.parse(start)+3600000).toISOString(),at=await principalAtSite(p,site.id),person=(await rankWorkers(at,start,end,'Painter')).find(w=>w.eligible);if(person){selected={site,p:at,person,start,end};break;}}if(selected)break;}
  if(!selected)throw Error('No recorded eligible future schedule found; no additional provider call was made.');
  session=await startConversation(p,true);
  const reply=await voiceTurn(p,{sessionId:session.sessionId,locale:'en',contextSiteId:selected.site.id,focus:{workerUserId:selected.person.userId,siteId:selected.site.id},text:`Prepare an assignment preview only. Assign ${selected.person.name}, worker code ${selected.person.workerCode}, to inspect the paint sample at ${selected.site.name}. Title: Paint sample inspection. Instructions: Inspect the sample and report its condition; no physical construction work is authorized. Location: Sample inspection area. Start: ${selected.start}. End: ${selected.end}. Required trade: Painter. Separate clearance required: false. Ask for confirmation; do not commit.`},randomUUID());
  previewId=reply.pendingAction?.id;previewPrincipal=selected.p;
  report.checks.push({kind:'live_assignment_preview',actionStatus:reply.actionStatus,sitePreserved:reply.pendingAction?.site_id===selected.site.id,workerPreserved:reply.pendingAction?.payload.workerUserId===selected.person.userId,passed:reply.actionStatus==='awaiting_confirmation'&&reply.pendingAction?.site_id===selected.site.id&&reply.pendingAction?.payload.workerUserId===selected.person.userId});
 }
}catch(e:any){report.failure={code:e.code||'AUDIT_CHECK_FAILED',message:e.message};process.exitCode=1;}
finally{
 globalThis.fetch=send;if(previewId)await cancelDraft(previewPrincipal,previewId);report.cancelledPreview=!!previewId;report.calls=calls;report.completedAt=new Date().toISOString();report.passed=report.checks.length===2&&report.checks.every((c:any)=>c.passed)&&calls.length<=2;
 fs.mkdirSync('artifacts/data-audit',{recursive:true});fs.writeFileSync('artifacts/data-audit/live-groq.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(!report.passed)process.exitCode=1;await closePool();
}
