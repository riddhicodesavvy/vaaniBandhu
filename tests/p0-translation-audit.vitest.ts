import {listTasks} from '../server/domain.ts';
import fs from 'node:fs';
import {it,expect,vi,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {securityPrincipal} from './helpers/audit-security.ts';
import {voiceTurn} from '../server/voice.ts';
import {closePool} from '../server/db.ts';
afterAll(()=>{vi.unstubAllGlobals();return closePool();});
it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('audit: translation unavailability survives the outer voice envelope with its verified source',async()=>{
 const p=await securityPrincipal('rahul-painter'),task=(await listTasks(p)).find(t=>!t.cancelled)!,results=[];expect(task).toBeTruthy();
 vi.stubGlobal('fetch',async()=>new Response('{}',{status:503}));
 try{for(const [locale,text]of [['ta','இந்தப் பணியில் என்ன செய்ய வேண்டும்?'],['hi','इस काम में क्या करना है?']] as const){const reply=await voiceTurn(p,{text,locale,focus:{taskId:task.id}},randomUUID());results.push({locale,reply:reply.replyText,translationStatus:reply.translationStatus,sourceText:reply.sourceText,actionStatus:reply.actionStatus});}fs.writeFileSync('artifacts/p0-audit/'+(process.env.AUDIT_PHASE||'baseline')+'-translation-envelope.json',JSON.stringify(results,null,2));for(const reply of results){expect(reply.translationStatus).toBe('unavailable_source_fallback');expect(reply.sourceText).toContain(task.title);expect(reply.actionStatus).toBe('read_only');}}
 finally{vi.unstubAllGlobals();}
},60000);
