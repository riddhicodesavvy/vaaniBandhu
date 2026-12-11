import {it,expect,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {securityPrincipal} from './helpers/audit-security.ts';
import {transaction,closePool} from '../server/db.ts';
import {draftAction} from '../server/domain.ts';
afterAll(closePool);
it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('registered language remains unchanged when worker or contractor attempts an ordinary correction',async()=>{
 const p=await securityPrincipal(),worker=await securityPrincipal('rahul-painter');
 const current=()=>transaction(worker,async db=>(await db.query('SELECT locale FROM vb.users WHERE id=$1',[worker.id])).rows[0].locale);const original=await current();
 for(const actor of [worker,p])await expect(draftAction(actor,'correct_worker_language',{workerUserId:worker.id,expectedLocale:original,locale:original==='hi'?'en':'hi',reason:'Ordinary corrections are forbidden by the final registered-language requirement.'},randomUUID())).rejects.toMatchObject({code:'PROFILE_LANGUAGE_MANAGED'});
 expect(await current()).toBe(original);
},90000);
