import {afterEach,expect,it,vi} from 'vitest';
import {reserveProvider,reserveSupplierProvider} from '../server/provider-budget.ts';
afterEach(()=>vi.unstubAllEnvs());
it('missing general allowance cannot silently enable unaccounted provider calls',async()=>{vi.stubEnv('VB_PROVIDER_BUDGET_ID','');await expect(reserveProvider('groq_chat',1200)).rejects.toMatchObject({code:'PROVIDER_BUDGET_REQUIRED'});});
it('missing supplier allowance cannot silently enable unaccounted research',async()=>{vi.stubEnv('VB_SUPPLIER_BUDGET_ID','');await expect(reserveSupplierProvider('crustdata_search',3)).rejects.toMatchObject({code:'PROVIDER_BUDGET_REQUIRED'});});
