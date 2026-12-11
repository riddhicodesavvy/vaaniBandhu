import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {it,expect,afterAll,vi} from 'vitest';
import {resolvePrincipal} from '../server/auth.ts';
import {authorizedSites,principalAtSite} from '../server/sites.ts';
import {draftAction,cancelDraft,confirmAction} from '../server/domain.ts';
import {closePool,transaction} from '../server/db.ts';
import {startConversation} from '../server/voice-actions.ts';
afterAll(async()=>{await closePool();vi.unstubAllEnvs();});
it('a cross-site confirmation resolves scope on its existing connection even with a one-connection pool',async()=>{
 vi.stubEnv('DB_POOL_MAX','1');
 const account=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts.find((a:any)=>a.key==='contractor');
 const p=(await resolvePrincipal(account.firebaseUid,Date.now()/1000)).principal,other=(await authorizedSites(p)).find(s=>s.id!==p.siteId)!;
 const at=await principalAtSite(p,other.id),draft=await draftAction(at,'send_site_alert',{message:'Cancelled one-connection scope regression; never dispatch.'},randomUUID()),session=await startConversation(p,true);
 await transaction(p,db=>db.query('UPDATE vb.conversation_sessions SET context=$1 WHERE id=$2',[JSON.stringify({assignmentSiteId:at.siteId,pendingActionId:draft.id,pendingBinding:{id:draft.id,version:draft.version,payloadHash:draft.payload_hash},eligibleActionIds:[draft.id]}),session.sessionId]));
 await cancelDraft(at,draft.id);
 // Cancellation is checked after site authorization. The old nested checkout
 // timed out here; no business mutation or outbound job is authorized.
 await expect(confirmAction(at,draft.id,draft.version,draft.payload_hash,randomUUID(),randomUUID(),{sessionId:session.sessionId!,originSiteId:p.siteId})).rejects.toMatchObject({code:'STALE_CONFIRMATION'});
},60000);
