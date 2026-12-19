import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {afterAll,afterEach,expect,it,vi} from 'vitest';
import {demoPrincipal} from './helpers/demo.ts';
import {closePool,transaction} from '../server/db.ts';
import {demoListQuery,DEMO_STATE_FILE} from '../server/demo-state.ts';
import {isLocalDemoIdentity} from '../server/local-demo-guard.ts';
afterAll(closePool);afterEach(()=>vi.restoreAllMocks());
it.each(['before-order','trailing'] as const)('a %s line comment cannot swallow the added exclusion',async placement=>{
 const {principal}=await demoPrincipal('contractor');expect(isLocalDemoIdentity(principal.firebaseUid)).toBe(true);
 const archived=randomUUID(),current=randomUUID(),read=fs.readFileSync.bind(fs);
 vi.spyOn(fs,'readFileSync').mockImplementation(((file:any,...args:any[])=>String(file)===DEMO_STATE_FILE?JSON.stringify({organizationId:principal.organizationId,archivedIds:[archived]}):(read as any)(file,...args)) as any);
 const sql='SELECT t.id FROM (VALUES ($1::uuid,1),($2::uuid,2)) t(id,position) -- ORDER BY is comment text'+(placement==='before-order'?'\nORDER BY t.position LIMIT 1':'');
 const rows=await transaction(principal,async db=>(await demoListQuery(db,principal,sql,[archived,current])).rows);
 expect(rows).toEqual([{id:current}]);
});
it.each([true,false])('an excluded parent never consumes the outer list limit (outer WHERE=%s)',async outerWhere=>{
 const {principal}=await demoPrincipal('contractor');expect(isLocalDemoIdentity(principal.firebaseUid)).toBe(true);
 const archived=randomUUID(),current=randomUUID(),read=fs.readFileSync.bind(fs);
 vi.spyOn(fs,'readFileSync').mockImplementation(((file:any,...args:any[])=>String(file)===DEMO_STATE_FILE?JSON.stringify({organizationId:principal.organizationId,archivedIds:[archived]}):(read as any)(file,...args)) as any);
 const sql=`SELECT t.id,sr.value FROM (VALUES ($1::uuid,1),($2::uuid,2)) t(id,position)
 LEFT JOIN LATERAL (SELECT 'snapshot ORDER BY LIMIT'::text AS value WHERE t.id IS NOT NULL ORDER BY value LIMIT 1) sr ON true
 ${outerWhere?'WHERE t.position>0':''} ORDER BY t.position LIMIT 1`;
 const rows=await transaction(principal,async db=>(await demoListQuery(db,principal,sql,[archived,current])).rows);
 expect(rows).toEqual([{id:current,value:'snapshot ORDER BY LIMIT'}]);
});
