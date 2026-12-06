import {it,expect} from 'vitest';
import {groupWorkers} from '../server/live-workspace.ts';
import {activeTask,attentionTask,todayTask} from '../web/src/services/workspace-metrics.ts';
import {copy} from '../web/src/i18n-v2.ts';
import {wageCalculation} from '../server/domain.ts';
import {resolveWorkerCandidates} from '../server/worker-resolution.ts';
import {formatPaise} from '../web/src/services/money.ts';
it('A/B/C: five identities retain ten memberships and never merge equal names',()=>{
 const rows=Array.from({length:5},(_,i)=>Array.from({length:[2,2,2,1,3][i]},(_,site)=>({id:`${i}:${site}`,user_id:`worker-${i}`,display_name:i<2?'Rahul Sharma':'Worker '+i,site_id:'site-'+site,membership_active:true,qualifications:['Trade '+site]}))).flat();
 const grouped=groupWorkers(rows);expect(grouped).toHaveLength(5);expect(grouped.reduce((n,w)=>n+w.memberships.length,0)).toBe(10);expect(grouped.filter(w=>w.display_name==='Rahul Sharma')).toHaveLength(2);
 expect(grouped.find(w=>w.user_id==='worker-4').qualifications).toHaveLength(3);
});
it('O/P/M: one group task counts once, partial completion stays active, cancelled and completed work is excluded',()=>{
 const task={cancelled:false,scheduled_start:new Date().toISOString(),assignments:[{id:'a',state:'completed'},{id:'b',state:'assigned'}]};
 expect([task].filter(activeTask)).toHaveLength(1);expect(activeTask({...task,cancelled:true})).toBe(false);expect(activeTask({...task,assignments:[{state:'completed'}]})).toBe(false);expect(todayTask({...task,cancelled:true},'Asia/Kolkata')).toBe(false);
 expect(attentionTask({...task,assignments:[{state:'submitted'}]})).toBe(true);expect(attentionTask({...task,cancelled:true,assignments:[{state:'submitted'}]})).toBe(false);
});
it('Z/V: four languages have role/scope/error labels and no named demo instruction',()=>{
 for(const locale of ['en','hi','bn','ta'] as const){const c=copy(locale);for(const key of ['allSites','constructionSite','wageManagement','recordedWages','wageFailed','scheduleHint','unknownAvailability'] as const)expect(c[key].length).toBeGreaterThan(4);expect(c.commandExample).not.toMatch(/Rahul|राहुल|রাহুল|ராகுல்/);expect(c.demoPolicy).not.toMatch(/fictional|demo/i);}
});
it('historical rate snapshots use deterministic nearest-paisa arithmetic and recorded paid amounts',()=>{
 expect(wageCalculation({rate_paise:11250,regular_minutes:480,overtime_minutes:60,overtime_multiplier_bps:9725,paid_recorded_paise:90000})).toMatchObject({earned_paise:100941,balance_paise:10941});
 expect(()=>wageCalculation({rate_paise:NaN,regular_minutes:480,overtime_minutes:0,overtime_multiplier_bps:10000,paid_recorded_paise:0})).toThrow();
});
it('new names resolve from actual profiles in each supported script without name-specific aliases',()=>{
 const workers=[{user_id:'new-1',display_name:'Meera Iyer',worker_code:'NEW-1',trade:'Painter'},{user_id:'new-2',display_name:'Meera Das',worker_code:'NEW-2',trade:'Mason'}];
 for(const name of ['Meera Iyer','मीरा अय्यर','মীরা আইয়ার','மீரா ஐயர்'])expect(resolveWorkerCandidates('',workers,name,name).map(w=>w.user_id)).toEqual(['new-1']);
});
it('financial totals preserve the exact paise above Number.MAX_SAFE_INTEGER and for small negative balances',()=>{
 expect(formatPaise(900719925474099301n,'en-US')).toContain('9,007,199,254,740,993.01');expect(formatPaise(-1n,'en-US')).toContain('-₹0.01');
});
