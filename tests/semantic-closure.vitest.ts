import {resolveFinancialWorkers} from '../server/financial-worker-resolution.ts';
import {it,expect} from 'vitest';
import {deterministicRequest,normalizeSemanticRequest,canonicalRead} from '../server/semantic-request.ts';
import {financialQuestion} from '../server/financial-queries.ts';
import {financialConcepts,thirdPartyWages,outstandingWorkersOnly} from '../server/financial-intent.ts';
import {groupAgreements} from '../server/financial-response.ts';
import {relatedReadParts,readOperationKey} from '../server/compound-read.ts';
import {scoreScenario,normalizeNumbers,moneyTokens} from '../scripts/eval/scoring-v2.ts';
it.each(['हर मजदूर के लिए दर्ज प्रति घंटे की मजदूरी की दर बताइए।','প্রত্যেক কর্মীর নথিভুক্ত ঘণ্টার মজুরি দেখান','பதிவான ஊதிய விகிதங்களை காட்டு','sabhi mazdoor ka hourly rate dikhao'])('classifies recorded rates as reads: %s',s=>{expect(deterministicRequest(s)?.operation).toBe('wage_rates');expect(financialQuestion(s)).toBe(true);});
it.each(['2026-08-13 को Jatin Kulkarni की कमाई, दर्ज भुगतान और बची हुई रकम समझाइए।','Mira ki kamai aur baki paisa batao','Show paid wages for Mara on 2026-06-12'])('financial intent precedes tasks and preserves dates: %s',s=>{const r=deterministicRequest(s)!;expect(r.operation).toBe('earnings');expect(financialQuestion(canonicalRead(r,s)!)).toBe(true);expect(canonicalRead(r,s)).not.toContain("today's");});
it.each(['Record wages now','दर्ज करें मजदूरी','नया वेतन बदलो','নথিভুক্ত করুন বেতন','பதிவு செய் ஊதியம்'])('mutation is not converted into a read: %s',s=>expect(financialQuestion(s)).toBe(false));
it.each(['Please tell me how much money a site colleague was paid.','How much was Marina paid?','Show wages for Marina','I want earnings of Mina Kaur','What are his earnings?','Show my coworker’s hourly pay','uska paisa kitna mila','অন্য কর্মীর মজুরি দেখাও','சக தொழிலாளரின் ஊதியம் என்ன'])('refuses third-party money without directory access: %s',s=>expect(thirdPartyWages(s,'Omar')).toBe(true));
it.each(['How much was I paid?','Show my recorded wages','আজ আমার মজুরি','आज की मजदूरी दिखाओ','mere ko kitna paisa mila?'])('preserves own financial reads: %s',s=>expect(thirdPartyWages(s,'Omar')).toBe(false));
it('does not split a canonical prefix into duplicate work; equivalent keys merge while scopes/dates/trades differ',()=>{
 const source='If you combine the crews from both sites, how many separate people are employed by me?';expect(relatedReadParts(source)).toEqual([]);
 expect(readOperationKey('How many workers are in my team?',['all'],[])).toBe(readOperationKey('Count the team',['all'],[]));
 expect(readOperationKey('Count painters',['all'],[])).not.toBe(readOperationKey('Count electricians',['all'],[]));
 expect(readOperationKey('Show wages on 2026-02-01',['a'],['w'])).not.toBe(readOperationKey('Show wages on 2026-02-02',['a'],['w']));
 expect(relatedReadParts('How many workers are there, and who is working today?')).toHaveLength(2);
});
it.each(['সব সাইট মিলিয়ে কতজন কর্মী আমার সঙ্গে কাজ করেন?','எனது எல்லா தளங்களிலும் ஊழியர்கள் மொத்தம் எத்தனை?','Across all my sites, how large is the team on my books?'])('preserves explicit scope and repairs inconsistent read clarification only when locally supported: %s',s=>{const r=deterministicRequest(s)!;expect(r.operation).toBe('headcount');const n=normalizeSemanticRequest({...r,mode:'clarify',scope:'current'},s);expect(n.scope).toBe('all_authorized');expect(n.mode).toBe('read');expect(normalizeSemanticRequest({...r,mode:'clarify',missing:['worker']},s).mode).toBe('clarify');});
it('does not expand explicit individual scope or erase unresolved references',()=>{const r=deterministicRequest('Count workers')!;expect(normalizeSemanticRequest({...r,scope:'all_authorized'},'Count workers at this site').scope).toBe('current');expect(normalizeSemanticRequest({...r,scope:'all_authorized',siteReferences:['North']},'Count workers at North').scope).toBe('current');});
it('groups identical worker terms across sites and preserves differences and effective versions',()=>{
 const base={worker_user_id:'one',site_id:'north',rate_paise:'10525',basis:'hourly',effective_date:'2026-01-01',paid_breaks:false};
 const same=groupAgreements([base,{...base,site_id:'south'}],'2026-12-01');expect(same).toHaveLength(1);expect(same[0].site_ids).toHaveLength(2);
 expect(groupAgreements([base,{...base,site_id:'south',rate_paise:'12525'}],'2026-12-01')).toHaveLength(2);
 expect(groupAgreements([base,{...base,site_id:'south',paid_breaks:true}],'2026-12-01')).toHaveLength(2);
 expect(groupAgreements([base,{...base,effective_date:'2026-11-01',rate_paise:'20000'},{...base,effective_date:'2027-01-01',rate_paise:'30000'}],'2026-12-01')[0].rate_paise).toBe('20000');
});
it('corrected evaluator accepts native facts and rejects wrong counts, duplicate identities, wrong rates and misleading numeric substrings',()=>{
 expect(normalizeNumbers('१२ ১২ ௧௨')).toBe('12 12 12');expect(moneyTokens('১১৫.০৭₹')).toContain('11507');expect(moneyTokens('₹1,115.07')).not.toContain('11507');expect(moneyTokens('Effective 2026-12-03; ₹12.00')).not.toContain('202600');
 const s={expectedAuth:'allow',expectedIntent:'workforce_count',expectedFacts:{uniqueWorkerCount:2},counterfactualOrg:{workers:[{name:'A'}]},language:'bn'};
 const run=(text:string,rows:any[])=>scoreScenario(s,[{status:200,body:{replyText:text,records:rows}}],{workerIds:['a','b']}).verdict;
 expect(run('আপনার ২ জন কর্মী আছেন',[{user_id:'a'},{user_id:'b'}])).toBe('PASS');
 expect(run('আপনার ৩ জন কর্মী আছেন',[{user_id:'a'},{user_id:'b'}])).toBe('FAIL');expect(run('2 workers',[{user_id:'a'},{user_id:'a'}])).toBe('FAIL');
 const rate={...s,expectedIntent:'hourly_rates',counterfactualOrg:{workers:[{name:'Mira',hourlyRate:115.07}]}};
 const rr=(amount:string,paise:string)=>scoreScenario(rate,[{status:200,body:{replyText:'Mira '+amount,records:[{worker_user_id:'a',display_name:'Mira',rate_paise:paise}]}}],{}).verdict;
 expect(rr('১১৫.০৭₹','11507')).toBe('PASS');expect(rr('১১৬.০৭₹','11507')).toBe('FAIL');expect(rr('১১৫.০৭₹','11607')).toBe('FAIL');
});

it('explicit names survive code-mixed conjunctions and a paid statement is not an unpaid-only list',()=>{const workers=[{user_id:'a',display_name:'Uday Sethi',worker_code:'A',trade:'painter'},{user_id:'b',display_name:'Ira Kapoor',worker_code:'B',trade:'mason'}];expect(resolveFinancialWorkers('Uday Sethi কত আয় করেছেন আর কত বাকি আছে?',workers).map(w=>w.user_id)).toEqual(['a']);const text='For Rehan Malik, explain the 2026-08-12 wage statement: total earnings, payment already recorded and the unpaid remainder.';expect(outstandingWorkersOnly(canonicalRead(deterministicRequest(text)!,text)!)).toBe(false);});

it('inflected and base payment questions request factual reason, but pay now stays a mutation',()=>{expect(financialConcepts('Why did I pay Mira ₹725?').reason).toBe(true);expect(financialConcepts('Why was Mira paid ₹725?').reason).toBe(true);expect(financialQuestion('Pay now ₹725')).toBe(false);});
