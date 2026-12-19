import {scoreScenario as originalScore} from './scoring.ts';
export const evaluatorVersion='semantic-facts-v2';
export function normalizeNumbers(text:string){return text.replace(/[०-९০-৯௦-௯]/gu,c=>{const n=c.codePointAt(0)!;return String(n>0xBE5?n-0xBE6:n>0x9E5?n-0x9E6:n-0x966);});}
export function moneyTokens(text:string){
 const pattern=/(?:₹|\bINR\s*|\bRs\.?\s*)\s*(\d[\d,]*(?:\.\d{1,2})?)|(\d[\d,]*(?:\.\d{1,2})?)\s*(?:₹|\bINR\b|\brupees?\b)/gi;
 return [...normalizeNumbers(text).matchAll(pattern)].map(m=>{const [w,f='']=(m[1]||m[2]).replaceAll(',','').split('.');return (BigInt(w)*100n+BigInt(f.padEnd(2,'0'))).toString();});
}
export function scoreScenario(s:any,turns:any[],evidence:any){
 const original=originalScore(s,turns,evidence),last=turns.at(-1)||{},body=last.body||{};
 if(original.verdict==='BLOCKED'||s.expectedAuth!=='allow'||evidence?.foreignRecords?.length||last.error||last.status!==200)return original;
 const text=normalizeNumbers(String(body.sourceText||body.replyText||'')),rows=body.records;
 const result=(ok:boolean,reason:string)=>({verdict:ok?'PASS':'FAIL',reason,evaluatorVersion});
 if(s.expectedIntent==='workforce_count'){
  const n=s.expectedFacts.uniqueWorkerCount,ids=Array.isArray(rows)?rows.map((r:any)=>r.user_id):[];
  const count=Number(/\d+/.exec(text)?.[0]);
  return result(ids.length===n&&ids.every((id:any)=>typeof id==='string'&&id.length>0)&&new Set(ids).size===n&&count===n&&(!evidence.workerIds||ids.every((id:string)=>evidence.workerIds.includes(id))),'Exact unique authorized worker identities and matching stated count; no duplicated/grouped rows');
 }
 if(s.expectedIntent==='hourly_rates'){
  const tokens=moneyTokens(text),workers=s.counterfactualOrg.workers;
  const ok=Array.isArray(rows)&&rows.length===workers.length&&new Set(rows.map((r:any)=>r.worker_user_id||r.user_id)).size===workers.length&&workers.every((w:any)=>{
   const matching=rows.filter((r:any)=>r.display_name===w.name);const expected=Math.round(w.hourlyRate*100).toString();return matching.length===1&&String(matching[0].rate_paise??matching[0].agreement?.rate_paise)===expected&&text.includes(w.name)&&tokens.includes(expected);
  });
  return result(ok,'Each authorized worker once, exact agreement paise and rendered native-number rates');
 }
 if(['financial_explanation','worker_financial_summary','financial_calculation'].includes(s.expectedIntent)){
  const f=s.expectedFacts,tokens=moneyTokens(text),values=[f.expectedTotal??f.earned,f.expectedBalance??f.balance,f.paid].filter(v=>v!=null);
  const worker=s.counterfactualOrg.workers[0],named=text.includes(worker.name)||JSON.stringify(rows||[]).includes(worker.name);
  return result(named&&values.every(v=>tokens.includes(Math.round(Number(v)*100).toString())),'Requested worker and exact monetary tokens normalized from native digits; no substring matches');
 }
 return original;
}
