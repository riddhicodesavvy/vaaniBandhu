import {listTasks} from '../server/domain.ts';
import fs from 'node:fs';
import {it,expect,vi,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {securityPrincipal} from './helpers/audit-security.ts';
import {voiceTurn} from '../server/voice.ts';
import {closePool} from '../server/db.ts';
import type {CanonicalInterpreter} from '../server/canonical-orchestrator.ts';
afterAll(()=>{vi.unstubAllGlobals();return closePool();});
it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('audit: translation unavailability survives the outer voice envelope with its verified source',async()=>{
 const p=await securityPrincipal('rahul-painter'),task=(await listTasks(p)).find(t=>!t.cancelled)!,results=[];expect(task).toBeTruthy();
 vi.stubGlobal('fetch',async()=>new Response('{}',{status:503}));
 const interpreter:CanonicalInterpreter=async()=>({schemaVersion:'1.0',primaryIntent:'task_query',mode:'read',scope:'current',subIntents:[],facets:[],excludedFacets:[],positiveBalanceOnly:false,filters:{unfinishedOnly:false},negatedActions:[],temporal:{kind:'all',includeOverdueWhenTodayEmpty:false},entities:{workerRefs:[],thirdPartyScope:'self',siteRefs:[],taskId:task.id},corrections:[],conversationRef:'new',requiredParams:[],missingParams:[],requiresConfirmation:false,confidence:1});
 try{for(const [locale,text]of [['ta','இந்தப் பணியில் என்ன செய்ய வேண்டும்?'],['hi','इस काम में क्या करना है?']] as const){const reply=await voiceTurn(p,{text,locale,focus:{taskId:task.id}},randomUUID(),'pwa',{interpreter});results.push({locale,reply:reply.replyText,translationStatus:reply.translationStatus,sourceText:reply.sourceText,actionStatus:reply.actionStatus});}fs.writeFileSync('artifacts/p0-audit/'+(process.env.AUDIT_PHASE||'baseline')+'-translation-envelope.json',JSON.stringify(results,null,2));for(const reply of results){expect(reply.translationStatus).toBe('unavailable_source_fallback');expect(reply.sourceText).toContain(task.title);expect(reply.actionStatus).toBe('read_only');}}
 finally{vi.unstubAllGlobals();}
},60000);
