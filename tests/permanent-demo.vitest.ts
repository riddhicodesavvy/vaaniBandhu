import fs from 'node:fs';
import {it,expect,vi,afterEach} from 'vitest';
import {visibleDemoData,demoListQuery,DEMO_STATE_FILE} from '../server/demo-state.ts';
import {resolveWorkerCandidates} from '../server/worker-resolution.ts';
import {fixtureId,siteDay,scenarioTime,people} from '../scripts/permanent-demo.ts';
import type {Principal} from '../server/db.ts';
afterEach(()=>vi.restoreAllMocks());
const p={firebaseUid:'vb-manual-sunrise-contractor',organizationId:fixtureId('org')} as Principal;
it('archive presentation applies only to the permanent identity and exact organization, retaining new manual records',()=>{
 const original=fs.readFileSync.bind(fs);
 vi.spyOn(fs,'readFileSync').mockImplementation(((file:any,...args:any[])=>String(file)===DEMO_STATE_FILE?JSON.stringify({organizationId:p.organizationId,archivedIds:['old']}):(original as any)(file,...args)) as any);
 const data={tasks:[{id:'old'},{id:'new'},{id:'manual'}],requests:[{id:'request',task_id:'old'}]};
 expect(visibleDemoData(p,data)).toEqual({tasks:[{id:'new'},{id:'manual'}],requests:[]});
 expect(visibleDemoData({...p,organizationId:'other'},data)).toEqual(data);
 expect(visibleDemoData({...p,firebaseUid:'historical-fixture'},data)).toEqual(data);
 expect(data.tasks).toHaveLength(3);
});
it('full surnames preserve first-name ambiguity and permit only spoken trade/surname disambiguation',()=>{
 const workers=[{user_id:'one',display_name:'Rahul Sharma',worker_code:'SUN-PAINTER',trade:'Painter'},{user_id:'two',display_name:'Rahul Kumar',worker_code:'SUN-ELECTRICIAN',trade:'Electrician'}];
 expect(resolveWorkerCandidates('Rahul',workers,'Assign Rahul','Assign Rahul')).toHaveLength(2);
 expect(resolveWorkerCandidates('Rahul Sharma',workers,'Assign Rahul','Assign Rahul')).toHaveLength(2);
 expect(resolveWorkerCandidates('Rahul Painter',workers,'Rahul Painter','Rahul Painter').map(w=>w.user_id)).toEqual(['one']);
 expect(resolveWorkerCandidates('Rahul Kumar',workers,'Rahul Kumar','Rahul Kumar').map(w=>w.user_id)).toEqual(['two']);
});
it('archived fixtures are excluded before list limits without changing unrelated queries or interpolating IDs',async()=>{
 const original=fs.readFileSync.bind(fs);vi.spyOn(fs,'readFileSync').mockImplementation(((file:any,...args:any[])=>String(file)===DEMO_STATE_FILE?JSON.stringify({organizationId:p.organizationId,archivedIds:['00000000-0000-4000-a000-000000000001']}):(original as any)(file,...args)) as any);
 const query=vi.fn(async(_sql:string,_values?:unknown[])=>({rows:[]})),db={query} as any;
 await demoListQuery(db,p,'SELECT w.id FROM vb.worker_profiles w WHERE organization_id=$1 ORDER BY w.id LIMIT 50',[p.organizationId]);
 expect(query.mock.calls.find(call=>String(call[0]).startsWith('SELECT w.id'))).toEqual(['SELECT w.id FROM vb.worker_profiles w WHERE organization_id=$1 AND w.id<>ALL($2::uuid[]) ORDER BY w.id LIMIT 50',[p.organizationId,['00000000-0000-4000-a000-000000000001']]]);
 await demoListQuery(db,{...p,firebaseUid:'historical-fixture'},'SELECT * FROM vb.tasks ORDER BY created_at LIMIT 100');
 expect(query.mock.calls.find(call=>String(call[0]).startsWith('SELECT * FROM vb.tasks'))).toEqual(['SELECT * FROM vb.tasks ORDER BY created_at LIMIT 100',[]]);
});
it('relative scenario dates use the Chennai calendar across UTC midnight and month/year boundaries',()=>{
 expect(siteDay(new Date('2026-12-31T20:00:00Z'))).toBe('2027-01-01');
 expect(scenarioTime('2027-01-01',-1,8)).toBe('2026-12-31T02:30:00.000Z');
 expect(scenarioTime('2026-12-03',1,10)).toBe('2026-12-04T04:30:00.000Z');
 expect(new Set(people.map(p=>p.key)).size).toBe(8);expect(people.filter(p=>p.role==='worker')).toHaveLength(4);
});
