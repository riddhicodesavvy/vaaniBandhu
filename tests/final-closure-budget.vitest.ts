import {it,expect,vi} from 'vitest';
import fs from 'node:fs';import {randomUUID} from 'node:crypto';import {translate} from '../server/voice.ts';
it('reserves every Groq translation before HTTP and blocks exhausted or disabled operations',async()=>{
 const id=randomUUID(),file='artifacts/private-provider-budgets/'+id+'.json';fs.writeFileSync(file,JSON.stringify({id,expiresAt:new Date(Date.now()+60000).toISOString(),limits:{groq_chat:{calls:1,units:1200,perCall:1200}},calls:[]}));
 vi.stubEnv('VB_PROVIDER_BUDGET_ID',id);vi.stubEnv('GROQ_API_KEY','controlled-fixture-value');vi.stubEnv('GROQ_TRANSLATION_ENABLED','true');vi.stubEnv('BAZAARLINK_FALLBACK_ENABLED','false');const send=vi.fn(async()=>new Response(JSON.stringify({choices:[{message:{content:'সংরক্ষিত ব্যাখ্যা'}}]})));vi.stubGlobal('fetch',send);
 try{expect(await translate('Saved explanation','bn')).toBe('সংরক্ষিত ব্যাখ্যা');expect(await translate('Second explanation','bn')).toBe('Second explanation');expect(send).toHaveBeenCalledTimes(1);expect(JSON.parse(fs.readFileSync(file,'utf8')).calls).toHaveLength(1);vi.stubEnv('GROQ_TRANSLATION_ENABLED','false');expect(await translate('Disabled explanation','bn')).toBe('Disabled explanation');expect(send).toHaveBeenCalledTimes(1);}
 finally{vi.unstubAllGlobals();vi.unstubAllEnvs();fs.unlinkSync(file);}
});
