import {afterEach,expect,it,vi} from 'vitest';
import {reserveProvider,reserveSupplierProvider} from '../server/provider-budget.ts';
import {ProviderBudgetLedger} from '../server/provider-budget.ts';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
afterEach(()=>vi.unstubAllEnvs());
it('missing general allowance cannot silently enable unaccounted provider calls',async()=>{vi.stubEnv('VB_PROVIDER_BUDGET_ID','');await expect(reserveProvider('groq_chat',1200)).rejects.toMatchObject({code:'PROVIDER_BUDGET_REQUIRED'});});
it('missing supplier allowance cannot silently enable unaccounted research',async()=>{vi.stubEnv('VB_SUPPLIER_BUDGET_ID','');await expect(reserveSupplierProvider('crustdata_search',3)).rejects.toMatchObject({code:'PROVIDER_BUDGET_REQUIRED'});});
it('synthetic offline ledgers cannot authorize an ordinary provider operation',async()=>{const directory=fs.mkdtempSync(path.join(os.tmpdir(),'vb-offline-ledger-')),file=path.join(directory,'ledger.json');vi.stubEnv('VB_OFFLINE_VERIFICATION','false');try{fs.writeFileSync(file,JSON.stringify({id:'synthetic',purpose:'OFFLINE_SYNTHETIC_NO_NETWORK',expiresAt:new Date(Date.now()+60000).toISOString(),limits:{groq_chat:{calls:1,units:600,perCall:600}},calls:[]}));await expect(new ProviderBudgetLedger(file).reserve('groq_chat',600)).rejects.toMatchObject({code:'OFFLINE_BUDGET_FORBIDDEN'});expect(JSON.parse(fs.readFileSync(file,'utf8')).calls).toHaveLength(0);}finally{fs.unlinkSync(file);fs.rmdirSync(directory);}});
