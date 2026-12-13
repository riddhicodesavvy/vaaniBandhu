import fs from 'node:fs';
import {it,expect,vi,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {securityPrincipal} from './helpers/audit-security.ts';
import {voiceTurn} from '../server/voice.ts';
import {transaction,closePool} from '../server/db.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import type {CanonicalInterpreter} from '../server/canonical-orchestrator.ts';
const audit=it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true');
afterAll(()=>{vi.unstubAllGlobals();return closePool();});
audit('audit: an invented full-name discriminator in a model proposal cannot resolve an ambiguous or nonexistent spoken worker',async()=>{
 const p=await securityPrincipal();
 const count=()=>transaction(p,async db=>(await db.query('SELECT count(*)::int n FROM vb.tasks WHERE organization_id=$1',[p.organizationId])).rows[0].n);const before=await count();const results=[];
 const interpreter:CanonicalInterpreter=async()=>validateCanonicalPlan({primaryIntent:'task_create',mode:'write',entities:{workerRefs:['Rahul Kumar Painter'],thirdPartyScope:'self',siteRefs:[]},action:{type:'create_task',payload:{title:'Fictional model identity attack',instructions:'No real work. Isolated test.',location:'Audit Block A',scheduledStart:new Date(Date.now()+5*86400000).toISOString(),scheduledEnd:new Date(Date.now()+5*86400000+3600000).toISOString(),clearanceRequired:false}}});
 vi.stubGlobal('fetch',async()=>{throw Error('No provider traffic permitted in adversarial identity test');});
 try{for(const text of ['Assign work to Rahul.','Assign this task to Rohan.']){const result=await voiceTurn(p,{text,locale:'en'},randomUUID(),'pwa',{interpreter});results.push({input:text,reply:result.replyText,pendingAction:result.pendingAction,records:result.records});}const after=await count();fs.writeFileSync('artifacts/p0-audit/'+(process.env.AUDIT_PHASE||'baseline')+'-entity-resolution.json',JSON.stringify({mode:'Controlled adversarial typed model proposal; real authorized worker records and controller',beforeTasks:before,afterTasks:after,results},null,2));for(const result of results)expect(result.pendingAction).toBeNull();expect(after).toBe(before);}
 finally{vi.unstubAllGlobals();vi.unstubAllEnvs();}
},60000);
