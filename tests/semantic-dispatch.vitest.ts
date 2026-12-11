import {it,expect,vi,beforeEach} from 'vitest';
const fx=vi.hoisted(()=>({operational:vi.fn(async()=>({text:'2 unique workers',records:[{user_id:'a'},{user_id:'b'}],outputLocale:'en'})),financial:vi.fn(async()=>({text:'Recorded wages',records:[],outputLocale:'en'}))}));
vi.mock('../server/voice-queries.ts',async original=>({...await original<any>(),operationalRead:fx.operational}));
vi.mock('../server/financial-queries.ts',async original=>({...await original<any>(),financialRead:fx.financial}));
vi.mock('../server/sites.ts',async original=>({...await original<any>(),authorizedSites:async()=>[],organizationWorkers:async()=>[]}));
import {compoundRead} from '../server/compound-read.ts';import type {Principal} from '../server/db.ts';
beforeEach(()=>{fx.operational.mockClear();fx.financial.mockClear();});
it('dispatches equivalent headcount only once and returns actual flat unique records',async()=>{const r=await compoundRead({role:'contractor',locale:'en'} as Principal,['How many workers are in my team?','Count the workers'],true);expect(fx.operational).toHaveBeenCalledTimes(1);expect(r.records).toEqual([{user_id:'a'},{user_id:'b'}]);});
it('retains distinct trade and financial date/amount questions',async()=>{await compoundRead({role:'contractor',locale:'en'} as Principal,['Count painters','Count electricians'],true);expect(fx.operational).toHaveBeenCalledTimes(2);await compoundRead({role:'contractor',locale:'en'} as Principal,['Show paid wages on 2026-01-01','Show paid wages on 2026-01-02'],true);expect(fx.financial).toHaveBeenCalledTimes(2);fx.financial.mockClear();await compoundRead({role:'contractor',locale:'en'} as Principal,['Why was ₹125 paid?','Why was ₹225 paid?'],true);expect(fx.financial).toHaveBeenCalledTimes(2);});
