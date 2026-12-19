import {afterAll,expect,it} from 'vitest';
import {databaseReadiness,transaction,closePool} from '../server/db.ts';
afterAll(closePool);
it('the real empty-scope restricted TLS connection satisfies database readiness without reading business data',async()=>{
 expect(await databaseReadiness()).toBe(true);
 const records=await transaction(null,async db=>(await db.query('SELECT id FROM vb.wages LIMIT 1')).rows);
 expect(records).toEqual([]);
});
