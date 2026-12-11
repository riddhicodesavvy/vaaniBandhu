import path from 'node:path';
import {env} from './config.ts';
import {requireCondition} from './errors.ts';
import {ProviderBudgetLedger} from './provider-budget.ts';
/** Interpretation always uses its explicit bounded allowance, including failures. */
export async function reserveInterpretation(){
 requireCondition(env.GROQ_ASSISTANT_ENABLED!=='false',503,'ASSISTANT_DISABLED','Semantic interpretation is disabled. Use the manual controls.');
 requireCondition(env.GROQ_API_KEY,503,'ASSISTANT_AUTH_ERROR','The interpretation provider key is missing. Use the manual controls.');
 const id=env.VB_SEMANTIC_BUDGET_ID;
 requireCondition(id&&/^[a-f0-9-]{36}$/.test(id),503,'SEMANTIC_BUDGET_REQUIRED','A separately authorized interpretation allowance is required.');
 return new ProviderBudgetLedger(path.resolve('artifacts/private-provider-budgets',id+'.json')).reserve('groq_chat',600);
}
