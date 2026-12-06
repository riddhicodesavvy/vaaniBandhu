import {it,expect,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {securityPrincipal} from './helpers/audit-security.ts';
import {transaction,closePool} from '../server/db.ts';
import {draftAction,confirmAction,listWorkers} from '../server/domain.ts';
afterAll(closePool);
it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('profile language correction requires an authorized supervisor, an exact prior preference, and an audit record',async()=>{
 const p=await securityPrincipal(),worker=await securityPrincipal('rahul-painter'),original=worker.locale,target=original==='hi'?'en':'hi';
 const current=()=>transaction(worker,async db=>(await db.query('SELECT locale FROM vb.users WHERE id=$1',[worker.id])).rows[0].locale);
 const change=async(expectedLocale:string,locale:string)=>{const d=await draftAction(p,'correct_worker_language',{workerUserId:worker.id,expectedLocale,locale,reason:'Isolated authorized profile correction acceptance.'},randomUUID());return confirmAction(p,d.id,d.version,d.payload_hash,randomUUID(),randomUUID());};
 await expect(draftAction(worker,'correct_worker_language',{workerUserId:worker.id,expectedLocale:original,locale:target,reason:'Unauthorized self correction.'},randomUUID())).rejects.toMatchObject({code:'CONTRACTOR_REQUIRED'});
 try{await change(original,target);expect(await current()).toBe(target);expect((await listWorkers(p)).find(w=>w.user_id===worker.id)?.locale).toBe(target);await expect(change(original,original)).rejects.toMatchObject({code:'PROFILE_CHANGED'});const logs=await transaction(p,async db=>(await db.query("SELECT metadata FROM vb.audit_logs WHERE record_id=$1 AND action='profile.language_corrected' ORDER BY created_at DESC",[worker.id])).rows);expect(logs.some(r=>r.metadata.from===original&&r.metadata.to===target)).toBe(true);}finally{const value=await current();if(value!==original)await change(value,original);}
},90000);
