import {businessTranslation} from '../../server/business-translation.ts';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {env} from '../../server/config.ts';
import {resolvePrincipal} from '../../server/auth.ts';
import {translate,voiceTurn} from '../../server/voice.ts';
import {synthesize,readAudio,type Locale} from '../../server/media.ts';
import {closePool} from '../../server/db.ts';
import {startConversation} from '../../server/voice-actions.ts';
import {authorizedSites,principalAtSite} from '../../server/sites.ts';
import {rankWorkers} from '../../server/worker-availability.ts';
import {cancelDraft,listTasks} from '../../server/domain.ts';
const file='artifacts/workflow-acceptance/live-provider-ledger.json';
if(!process.argv.includes('--authorized-eight-groq-four-sarvam'))throw Error('The separate bounded demo-payload authorization is required.');
fs.mkdirSync('artifacts/workflow-acceptance',{recursive:true});
const report:any=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{authorization:'2026-12-06: up to 8 Groq calls / 9600 output tokens and 4 Sarvam calls / 1600 input characters; demo payload only; no commits or outbound messages',calls:[],checks:[],committedTasks:0,messagesSent:0};
const save=()=>fs.writeFileSync(file,JSON.stringify(report,null,2));const send=globalThis.fetch;
globalThis.fetch=async(input:any,init:any)=>{
 const url=String(input),groq=url==='https://api.groq.com/openai/v1/chat/completions',sarvam=url==='https://api.sarvam.ai/text-to-speech';
 if(!groq&&!sarvam)throw Error('This acceptance run permits only the approved Groq/Sarvam endpoints.');
 const body=JSON.parse(init.body),kind=groq?'groq':'sarvam',prior=report.calls.filter((c:any)=>c.provider===kind);
 if(groq&&(prior.length>=8||body.max_completion_tokens>1200))throw Error('Groq authorization limit reached.');
 if(sarvam&&(prior.length>=4||prior.reduce((n:number,c:any)=>n+c.inputCharacters,0)+body.text.length>1600))throw Error('Sarvam authorization limit reached.');
 const call:any={provider:kind,sequence:prior.length+1,model:body.model,requestBytes:Buffer.byteLength(init.body),...(groq?{maximumOutputTokens:body.max_completion_tokens}:{inputCharacters:body.text.length,locale:body.language_code}),attemptedAt:new Date().toISOString()};
 report.calls.push(call);save();const response=await send(input,init);call.httpStatus=response.status;
 const result=await response.clone().json().catch(()=>({})) as any;call.usage=result.usage;call.errorCode=result.error?.code||null;save();return response;
};
let draftId:string|undefined,draftPrincipal:any;
try{
 env.TELEGRAM_OUTBOUND_ENABLED='false';env.SARVAM_SYNTHESIS_ENABLED='false';env.TTS_LIVE_CALLS_ENABLED='false';
 const account=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts.find((a:any)=>a.key==='contractor');
 const p=(await resolvePrincipal(account.firebaseUid,Date.now()/1000)).principal;
 const source='Painting work for Rahul Sharma at Sunrise Business Park starts on 9 December at 9 AM and ends on 10 December at 6 PM. This is an audio test; no assignment was committed.';
 for(const locale of ['en','hi','bn','ta'] as Locale[]){
  if(report.checks.some((c:any)=>c.kind==='speech'&&c.locale===locale))continue;
  const text=await translate(source,locale,['Rahul Sharma']);
  const translated=locale==='en'||text!==source;
  env.SARVAM_SYNTHESIS_ENABLED='true';env.TTS_LIVE_CALLS_ENABLED='true';
  const audioRef=translated?await synthesize(p,text,locale):null;
  env.SARVAM_SYNTHESIS_ENABLED='false';env.TTS_LIVE_CALLS_ENABLED='false';
  let bytes=0;if(audioRef){const audio=await readAudio(p,audioRef);bytes=audio.bytes.length;fs.writeFileSync('artifacts/workflow-acceptance/speech-'+locale+'.wav',audio.bytes);}
  report.checks.push({kind:'speech',locale,translated,privateRetrieval:!!audioRef,bytes,passed:translated&&bytes>44});save();
 }
 if(!report.checks.some((c:any)=>c.kind==='assignment_preview')){
  let selected:any;for(const site of await authorizedSites(p)){const at=await principalAtSite(p,site.id);for(const offset of [12,13,14]){const day=new Date(Date.now()+offset*86400000).toISOString().slice(0,10),start=day+'T14:00:00+05:30',end=day+'T15:00:00+05:30',worker=(await rankWorkers(at,start,end,'Painter')).find(w=>w.eligible);if(worker){selected={p:at,site,start,end,worker};break;}}if(selected)break;}
  if(!selected)throw Error('No eligible recorded future shift; preview test requires fixture review.');
  const session=await startConversation(p,true),reply=await voiceTurn(p,{sessionId:session.sessionId,locale:'en',contextSiteId:selected.site.id,focus:{workerUserId:selected.worker.userId,siteId:selected.site.id},text:`Prepare a preview only. Assign ${selected.worker.name}, worker code ${selected.worker.workerCode}, to inspect the paint sample at ${selected.site.name}. Instructions: Inspect the paint sample and report its condition; no physical construction work is authorized. Location: Sample inspection area. Start: ${selected.start}. End: ${selected.end}. Required trade: Painter. Separate clearance required: false.`},randomUUID());
  draftId=reply.pendingAction?.id;draftPrincipal=selected.p;report.checks.push({kind:'assignment_preview',status:reply.actionStatus,passed:!!draftId&&reply.pendingAction?.payload.workerUserId===selected.worker.userId});
 }
 if(process.argv.includes('--populate-translations'))for(const locale of ['hi','bn','ta'] as Locale[]){if(report.checks.some((c:any)=>c.kind==='business_translation'&&c.locale===locale))continue;let selected:any;for(const site of await authorizedSites(p)){const at=await principalAtSite(p,site.id),tasks=await listTasks(at);const task=tasks.find(t=>!t.cancelled&&t.assignments.some((a:any)=>a.state!=='cancelled'))||tasks[0];if(task){selected={p:at,task};break;}}if(!selected)throw Error('No authorized source task for translation acceptance.');const translated=await businessTranslation(selected.p,'task',selected.task.id,locale);report.checks.push({kind:'business_translation',locale,taskId:selected.task.id,siteId:selected.p.siteId,status:translated.translationStatus,passed:translated.translationStatus==='machine_unreviewed'||translated.translationStatus==='source'});save();}
}catch(e:any){report.failure={code:e.code||'ACCEPTANCE_FAILED',message:e.message};process.exitCode=1;}
finally{globalThis.fetch=send;if(draftId)await cancelDraft(draftPrincipal,draftId);report.previewCancelled=!!draftId;report.completedAt=new Date().toISOString();report.passed=report.checks.length===(process.argv.includes('--populate-translations')?8:5)&&report.checks.every((c:any)=>c.passed);save();console.log(JSON.stringify({passed:report.passed,checks:report.checks,calls:report.calls.map((c:any)=>({provider:c.provider,httpStatus:c.httpStatus,sequence:c.sequence})),failure:report.failure}));await closePool();}
