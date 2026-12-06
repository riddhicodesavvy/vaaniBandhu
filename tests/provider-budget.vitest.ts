import {SponsorTransport} from '../server/sponsors/transport.ts';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {it,expect,vi} from 'vitest';
import {ProviderBudgetLedger} from '../server/provider-budget.ts';
it('concurrent requests and restarts cannot exceed a durable provider budget; oversized and expired requests make no reservation',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'vb-budget-')),file=path.join(root,'budget.json'),budget={id:'test',expiresAt:new Date(Date.now()+60000).toISOString(),limits:{sarvam:{calls:2,units:10,perCall:6}},calls:[]};
 try{await fs.writeFile(file,JSON.stringify(budget));const ledger=new ProviderBudgetLedger(file);const results=await Promise.allSettled(Array.from({length:5},()=>ledger.reserve('sarvam',5)));expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(2);await expect(new ProviderBudgetLedger(file).reserve('sarvam',1)).rejects.toMatchObject({code:'PROVIDER_BUDGET_EXHAUSTED'});expect(JSON.parse(await fs.readFile(file,'utf8')).calls).toHaveLength(2);await fs.writeFile(file,JSON.stringify({...budget,expiresAt:new Date(0).toISOString()}));await expect(ledger.reserve('sarvam',1)).rejects.toMatchObject({code:'PROVIDER_BUDGET_EXHAUSTED'});await fs.writeFile(file,JSON.stringify(budget));await expect(ledger.reserve('sarvam',7)).rejects.toMatchObject({code:'PROVIDER_BUDGET_EXHAUSTED'});expect(JSON.parse(await fs.readFile(file,'utf8')).calls).toHaveLength(0);}finally{await fs.unlink(file);await fs.rmdir(root);}
});

it('disabled live supplier research reserves no provider credits and sends no request',async()=>{vi.stubEnv('SPONSOR_LIVE_CALLS_ENABLED','false');try{const reserve=vi.fn(),send=vi.fn();const transport=new SponsorTransport({reserve,finish:vi.fn()},send as any,{crustdata:'synthetic-test-key',olostep:'synthetic-test-key'});await expect(transport.request('crustdata','/company/search',{})).rejects.toMatchObject({code:'SPONSOR_LIVE_DISABLED'});expect(reserve).not.toHaveBeenCalled();expect(send).not.toHaveBeenCalled();}finally{vi.unstubAllEnvs();}});
