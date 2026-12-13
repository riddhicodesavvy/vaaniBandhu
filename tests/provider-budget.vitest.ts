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

it('input-token capacity and model restrictions remain atomic across concurrent requests and process restarts',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'vb-input-budget-')),file=path.join(root,'ledger.json');
 try{
  await fs.writeFile(file,JSON.stringify({id:'test',expiresAt:new Date(Date.now()+60000).toISOString(),limits:{groq_chat:{calls:10,units:6000,perCall:600,inputUnits:1000,models:['openai/gpt-oss-20b']}},calls:[]}));
  const ledger=new ProviderBudgetLedger(file);
  await expect(ledger.reserve('groq_chat',600)).rejects.toMatchObject({code:'PROVIDER_INPUT_BUDGET_EXHAUSTED'});
  await expect(ledger.reserve('groq_chat',600,{inputUnits:100,model:'unapproved-model'})).rejects.toMatchObject({code:'PROVIDER_MODEL_NOT_AUTHORIZED'});
  const results=await Promise.allSettled(Array.from({length:4},()=>ledger.reserve('groq_chat',600,{inputUnits:400,model:'openai/gpt-oss-20b'})));
  expect(results.filter(result=>result.status==='fulfilled')).toHaveLength(2);
  const saved=JSON.parse(await fs.readFile(file,'utf8'));expect(saved.calls).toHaveLength(2);expect(saved.calls.reduce((n:number,c:any)=>n+c.inputUnits,0)).toBe(800);
  await expect(new ProviderBudgetLedger(file).reserve('groq_chat',600,{inputUnits:300,model:'openai/gpt-oss-20b'})).rejects.toMatchObject({code:'PROVIDER_INPUT_BUDGET_EXHAUSTED'});
  expect(JSON.parse(await fs.readFile(file,'utf8')).calls).toEqual(saved.calls);
 }finally{await fs.unlink(file);await fs.rmdir(root);}
});
