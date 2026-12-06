import {it,expect,vi,afterAll} from 'vitest';
vi.mock('pg',async importOriginal=>{const actual=await importOriginal<any>();return {...actual,default:{...actual.default,Pool:class{on(){return this;}async connect(){throw Error('timeout exceeded when trying to connect');}async end(){}}}};});
import {transaction,closePool} from '../server/db.ts';
import {resolvePrincipal} from '../server/auth.ts';
import {voiceFailureText} from '../server/voice-feedback.ts';
afterAll(closePool);
it('connection acquisition failure is a redacted retryable database error for both reads and authentication',async()=>{
 for(const work of [()=>transaction(null,async()=>1,true),()=>resolvePrincipal('new-identity',Date.now()/1000)])await expect(work()).rejects.toMatchObject({status:503,code:'DATABASE_UNAVAILABLE',retryable:true});
 for(const locale of ['en','hi','bn','ta'] as const)expect(voiceFailureText('DATABASE_UNAVAILABLE',locale)).not.toBe(voiceFailureText('ASSISTANT_UNAVAILABLE',locale));
});
