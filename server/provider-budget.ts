import fs from 'node:fs/promises';
import path from 'node:path';
import {AppError,requireCondition} from './errors.ts';
export type BudgetProvider='groq_chat'|'groq_transcription'|'sarvam'|'bazaarlink'|'crustdata_search'|'olostep_search'|'olostep_scrape';
type Limit={calls:number;units:number;perCall:number};
export type ProviderBudget={id:string;expiresAt:string;limits:Partial<Record<BudgetProvider,Limit>>;calls:{provider:BudgetProvider;units:number;reservedAt:string}[]};
export class ProviderBudgetLedger{
 constructor(private file:string){}
 async reserve(provider:BudgetProvider,units:number){
  const lock=this.file+'.lock';let acquired=false;
  for(let i=0;i<40;i++){try{await fs.mkdir(lock);acquired=true;break;}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;await new Promise(r=>setTimeout(r,25));}}
  requireCondition(acquired,503,'PROVIDER_BUDGET_BUSY','The provider budget is busy. Retry the same request.');
  try{const budget=JSON.parse(await fs.readFile(this.file,'utf8')) as ProviderBudget,limit=budget.limits[provider],calls=budget.calls.filter(c=>c.provider===provider);
   if((budget as ProviderBudget&{purpose?:string}).purpose==='OFFLINE_SYNTHETIC_NO_NETWORK')requireCondition(process.env.VB_OFFLINE_VERIFICATION==='true'&&(globalThis as any)[Symbol.for('vaanibandhu.offlineNetworkBlocked')]===true,503,'OFFLINE_BUDGET_FORBIDDEN','A synthetic offline ledger cannot authorize live provider requests.');
   requireCondition(Date.parse(budget.expiresAt)>Date.now()&&limit&&Number.isFinite(units)&&units>0&&units<=limit.perCall&&calls.length<limit.calls&&calls.reduce((sum,c)=>sum+c.units,0)+units<=limit.units,503,'PROVIDER_BUDGET_EXHAUSTED','The authorized provider budget is exhausted or expired. Text and committed records remain available.');
   budget.calls.push({provider,units,reservedAt:new Date().toISOString()});const temporary=this.file+'.'+process.pid+'.tmp';await fs.writeFile(temporary,JSON.stringify(budget,null,2),{mode:0o600});await fs.rename(temporary,this.file);return {remainingCalls:limit.calls-calls.length-1};
  }catch(e){if(e instanceof AppError)throw e;throw new AppError(503,'PROVIDER_BUDGET_UNAVAILABLE','The authorized provider budget could not be verified. No provider call was made.');}finally{await fs.rmdir(lock);}
 }
}
export async function reserveProvider(provider:BudgetProvider,units:number){
 const id=process.env.VB_PROVIDER_BUDGET_ID;
 requireCondition(id,503,'PROVIDER_BUDGET_REQUIRED','A separately authorized provider allowance is required.');
 requireCondition(/^[a-f0-9-]{36}$/.test(id),503,'PROVIDER_BUDGET_UNAVAILABLE','The provider budget configuration is invalid.');
 return new ProviderBudgetLedger(path.resolve('artifacts/private-provider-budgets',id+'.json')).reserve(provider,units);
}
export async function reserveSupplierProvider(provider:BudgetProvider,units:number){
 const id=process.env.VB_SUPPLIER_BUDGET_ID;
 requireCondition(id,503,'PROVIDER_BUDGET_REQUIRED','A separately authorized supplier allowance is required.');
 requireCondition(/^[a-f0-9-]{36}$/.test(id),503,'PROVIDER_BUDGET_UNAVAILABLE','The supplier budget configuration is invalid.');
 return new ProviderBudgetLedger(path.resolve('artifacts/private-provider-budgets',id+'.json')).reserve(provider,units);
}
