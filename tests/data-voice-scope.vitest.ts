import {it,expect,vi} from 'vitest';
vi.mock('../server/sites.ts',()=>({authorizedSites:async()=>[{id:'one',name:'Site one',timezone:'Asia/Kolkata'},{id:'two',name:'Site two',timezone:'Asia/Kolkata'}],matchSites:()=>[],principalAtSite:async(p:any,siteId:string)=>({...p,siteId})}));
vi.mock('../server/domain.ts',()=>({
 listTasks:async(p:any)=>[{id:p.siteId,site_id:p.siteId,version:1,title:'Task at '+p.siteId,instructions:'Task at '+p.siteId,location:'Review room',scheduled_start:new Date().toISOString(),scheduled_end:new Date(Date.now()+3600000).toISOString(),cancelled:false,assignments:[{state:'assigned',display_name:'New worker'}]}],
 getTask:async(p:any,id:string)=>({id,site_id:p.siteId,version:1,title:'Task at '+p.siteId,instructions:'Task at '+p.siteId,location:'Review room',source_locale:'en',site_name:p.name||p.siteId})
}));
import {operationalRead} from '../server/voice-queries.ts';
it('worker operational voice reads respect all authorized sites as well as a selected site',async()=>{
 const p={id:'worker',role:'worker',siteId:'one',timezone:'Asia/Kolkata'} as any;
 const all=(await operationalRead(p,'What tasks are remaining?',undefined,true)).records,selected=(await operationalRead(p,'What tasks are remaining?',undefined,false)).records;
 expect(Array.isArray(all)).toBe(true);expect(Array.isArray(selected)).toBe(true);
 expect((all as any[]).map(r=>r.id)).toEqual(['one','two']);expect((selected as any[]).map(r=>r.id)).toEqual(['one']);
});
