// Real filesystem accounting on newly created offline-only ledgers; no HTTP.
import fs from 'node:fs';
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {createSyntheticTestLedger} from './helpers/canonical-test-harness.ts';
import {reserveBackupInterpretation} from '../server/interpretation-budget.ts';
let ledger:ReturnType<typeof createSyntheticTestLedger>;
const model='openai/gpt-5.4-mini',capacity={model,inputUnits:400};
beforeEach(()=>{
 ledger=createSyntheticTestLedger();vi.stubEnv('VB_OFFLINE_VERIFICATION','true');vi.stubEnv('GROQ_ASSISTANT_ENABLED','true');vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','true');vi.stubEnv('BAZAARLINK_API_KEY','OFFLINE-ONLY-FIXTURE');vi.stubEnv('VB_PROVIDER_BUDGET_ID',ledger.id);
 const value=JSON.parse(fs.readFileSync(ledger.file,'utf8'));value.limits={groq_chat:{calls:5,units:6000,perCall:1200},bazaarlink:{calls:2,units:2400,perCall:1200,inputUnits:800,models:[model]}};
 fs.writeFileSync(ledger.file,JSON.stringify(value));
});
afterEach(()=>{ledger.cleanup();vi.unstubAllEnvs();});
const saved=()=>JSON.parse(fs.readFileSync(ledger.file,'utf8'));
it.each(['GROQ_ASSISTANT_ENABLED','BAZAARLINK_FALLBACK_ENABLED'])('disabled %s prevents even a backup reservation',async key=>{
 vi.stubEnv(key,'false');await expect(reserveBackupInterpretation(1200,capacity)).rejects.toMatchObject({code:'BACKUP_UNAVAILABLE'});expect(saved().calls).toEqual([]);
});
it('a primary semantic budget alone does not authorize backup spending',async()=>{
 vi.stubEnv('VB_SEMANTIC_BUDGET_ID',ledger.id);vi.stubEnv('VB_PROVIDER_BUDGET_ID','');
 await expect(reserveBackupInterpretation(1200,capacity)).rejects.toMatchObject({code:'PROVIDER_BUDGET_REQUIRED'});expect(saved().calls).toEqual([]);
});
it('a provider ledger with no explicit BazaarLink allowance cannot spend Groq capacity',async()=>{
 const value=saved();delete value.limits.bazaarlink;fs.writeFileSync(ledger.file,JSON.stringify(value));
 await expect(reserveBackupInterpretation(1200,capacity)).rejects.toMatchObject({code:'PROVIDER_BUDGET_EXHAUSTED'});expect(saved().calls).toEqual([]);
});
it('reserves backup input, output and model capacity atomically under concurrent requests',async()=>{
 const attempts=await Promise.allSettled(Array.from({length:5},()=>reserveBackupInterpretation(1200,capacity)));
 expect(attempts.filter(result=>result.status==='fulfilled')).toHaveLength(2);
 expect(saved().calls).toHaveLength(2);expect(saved().calls.every((call:any)=>call.provider==='bazaarlink'&&call.model===model&&call.inputUnits===400&&call.units===1200)).toBe(true);
 await expect(reserveBackupInterpretation(1200,capacity)).rejects.toMatchObject({code:'PROVIDER_BUDGET_EXHAUSTED'});expect(saved().calls).toHaveLength(2);
});
it('refuses unauthorized model/input capacity and expiry without adding a reservation',async()=>{
 await expect(reserveBackupInterpretation(1200,{...capacity,model:'auto'})).rejects.toMatchObject({code:'PROVIDER_MODEL_NOT_AUTHORIZED'});
 await expect(reserveBackupInterpretation(1200,{...capacity,inputUnits:801})).rejects.toMatchObject({code:'PROVIDER_INPUT_BUDGET_EXHAUSTED'});
 expect(saved().calls).toEqual([]);
 const value=saved();value.expiresAt=new Date(0).toISOString();fs.writeFileSync(ledger.file,JSON.stringify(value));
 await expect(reserveBackupInterpretation(1200,capacity)).rejects.toMatchObject({code:'PROVIDER_BUDGET_EXHAUSTED'});expect(saved().calls).toEqual([]);
});
it('does not let a synthetic offline ledger authorize live use',async()=>{
 vi.stubEnv('VB_OFFLINE_VERIFICATION','false');
 await expect(reserveBackupInterpretation(1200,capacity)).rejects.toMatchObject({code:'OFFLINE_BUDGET_FORBIDDEN'});expect(saved().calls).toEqual([]);
});
