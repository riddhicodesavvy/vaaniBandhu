import {listTasks,draftAction,confirmAction} from '../server/domain.ts';
import fs from 'node:fs';
import {it,expect,vi,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {securityPrincipal} from './helpers/audit-security.ts';
import {voiceTurn} from '../server/voice.ts';
import {closePool} from '../server/db.ts';
import type {CanonicalInterpreter} from '../server/canonical-orchestrator.ts';
afterAll(()=>{vi.unstubAllGlobals();return closePool();});
it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('audit: translation unavailability survives the outer voice envelope with its verified source',async()=>{
 const contractor=await securityPrincipal('contractor'),accounts=await Promise.all([securityPrincipal('asha'),securityPrincipal('rahul-painter')]),results=[];
 const act=async(type:any,payload:any)=>{const draft=await draftAction(contractor,type,payload,randomUUID());return (await confirmAction(contractor,draft.id,draft.version,draft.payload_hash,randomUUID(),randomUUID())).body.record;};
 const start=new Date(Date.now()+30*86400000),end=new Date(+start+3600000);
 const cases=[];
 for(const [index,p]of accounts.entries()){
  const locale=index===0?'ta':'hi';expect(p.locale).toBe(locale);
  await act('create_shift',{workerUserId:p.id,startsAt:start.toISOString(),endsAt:end.toISOString(),label:'Isolated translation source test'});
  const created=await act('create_task',{workerUserId:p.id,title:'Inspect isolated translation fixture',instructions:'Inspect the labelled training sample only.',location:'Isolated test area',scheduledStart:start.toISOString(),scheduledEnd:end.toISOString(),sourceLocale:'en'});
  const task=(await listTasks(p)).find(t=>t.id===created.id);expect(task).toBeTruthy();cases.push({p,task:task!,locale,text:index===0?'இந்தப் பணியில் என்ன செய்ய வேண்டும்?':'इस काम में क्या करना है?'});
 }
 vi.stubGlobal('fetch',async()=>new Response('{}',{status:503}));
 try{for(const {p,task,locale,text}of cases){const interpreter:CanonicalInterpreter=async()=>({schemaVersion:'1.0',primaryIntent:'task_query',mode:'read',scope:'current',subIntents:[],facets:[],excludedFacets:[],positiveBalanceOnly:false,filters:{unfinishedOnly:false},negatedActions:[],temporal:{kind:'all',includeOverdueWhenTodayEmpty:false},entities:{workerRefs:[],thirdPartyScope:'self',siteRefs:[],taskId:task.id},corrections:[],conversationRef:'new',requiredParams:[],missingParams:[],requiresConfirmation:false,confidence:1});const reply=await voiceTurn(p,{text,locale:p.locale,focus:{taskId:task.id}},randomUUID(),'pwa',{interpreter});results.push({locale,reply:reply.replyText,translationStatus:reply.translationStatus,sourceText:reply.sourceText,actionStatus:reply.actionStatus,sourceTitle:task.title});}fs.writeFileSync('artifacts/p0-audit/'+(process.env.AUDIT_PHASE||'baseline')+'-translation-envelope.json',JSON.stringify(results,null,2));for(const reply of results){expect(reply.translationStatus).toBe('unavailable_source_fallback');expect(reply.sourceText).toContain(reply.sourceTitle);expect(reply.actionStatus).toBe('read_only');}}
 finally{vi.unstubAllGlobals();}
},60000);
