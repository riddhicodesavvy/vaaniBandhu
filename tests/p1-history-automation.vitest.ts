import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {it,expect,beforeAll,afterAll,vi} from 'vitest';
import {demoPrincipal} from './helpers/demo.ts';
import {transaction,closePool,type Principal} from '../server/db.ts';
import {draftAction,confirmAction,listWages} from '../server/domain.ts';
import {internalNotificationTick} from '../server/automation.ts';
const audit=it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true');let c:Principal,w:Principal;const evidence:any={};
beforeAll(async()=>{if(process.env.VB_AUDIT_ISOLATED!=='true')return;[c,w]=await Promise.all(['contractor','asha'].map(async key=>(await demoPrincipal(key)).principal));});
afterAll(async()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();fs.writeFileSync('artifacts/p1/history-automation-evidence.json',JSON.stringify(evidence,null,2));await closePool();});
async function act(p:Principal,type:any,payload:any){const d=await draftAction(p,type,payload,randomUUID());return (await confirmAction(p,d.id,d.version,d.payload_hash,randomUUID(),randomUUID())).body.record;}
audit('P1 dispute resolution preserves the original contractor reply and never changes recorded wages',async()=>{
 const wages=await listWages(w),question=await act(w,'open_wage_dispute',{wageId:wages[0].id,statement:'Fictional response-history audit.'}),reply=await act(c,'reply_wage_dispute',{disputeId:question.id,expectedVersion:question.version,response:'Original fictional contractor reply.'}),resolved=await act(c,'resolve_wage_dispute',{disputeId:reply.id,expectedVersion:reply.version,response:'Additional fictional resolution.'});expect(resolved.state).toBe('resolved');expect(resolved.response).toContain('Original fictional contractor reply.');expect(resolved.response).toContain('Resolution: Additional fictional resolution.');expect(await listWages(w)).toEqual(wages);evidence.dispute={originalReplyPreserved:true,resolutionRecorded:true,wagesUnchanged:true};
});
audit('P1 low-stock alert is idempotent and the leased dispatcher stores it only in app',async()=>{
 const draft=await draftAction(c,'create_material',{item:'Fictional low stock '+randomUUID().slice(0,8),unit:'bags',quantityMilli:0,reorderPointMilli:1000,reason:'Fictional automation acceptance.'},randomUUID()),key=randomUUID(),results=await Promise.all(Array.from({length:3},()=>confirmAction(c,draft.id,draft.version,draft.payload_hash,key,randomUUID())));expect(results.filter(x=>!x.replayed)).toHaveLength(1);const material=results[0].body.record,rows=(await transaction(c,db=>db.query("SELECT id,payload FROM vb.outbox WHERE recipient_id=$1 AND payload->>'recordId'=$2 AND event_type='p1.material_low_stock'",[c.id,material.id]))).rows;expect(rows).toHaveLength(1);expect(rows[0].payload.internalOnly).toBe(true);vi.stubEnv('P1_AUTOMATION_ORGANIZATION_ID',c.organizationId);const network=vi.fn(async()=>{throw Error('No network in internal alert dispatch');});vi.stubGlobal('fetch',network);const dispatched=await internalNotificationTick('p1-acceptance',rows[0].id);expect(dispatched).toMatchObject({claimed:true,storedInApp:true,externalMessagesSent:0});expect(network).not.toHaveBeenCalled();evidence.lowStock={oneLogicalAlert:true,storedInApp:true,externalMessagesSent:0};
});
