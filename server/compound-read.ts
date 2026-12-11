import {financialQuestion,financialRead,financialPeriod} from './financial-queries.ts';
import {operationalQuestion,operationalRead} from './voice-queries.ts';
import {deterministicRequest,explicitReadScope} from './semantic-request.ts';
import {financialConcepts} from './financial-intent.ts';
import {authorizedSites,organizationWorkers,matchSites,principalAtSite} from './sites.ts';
import {resolveWorkerCandidates} from './worker-resolution.ts';
import {moneyReferences} from './money-reference.ts';
import type {Principal} from './db.ts';

export function relatedReadParts(text:string){
 const parts=text.split(/\s*(?:,\s*(?:and\s+)?|\band\s+|और\s+|এবং\s+|மற்றும்\s+)(?=(?:who|what|which|how|show|list|कौन|कितन|क्या|কারা|কত|কে|யார்|எத்தனை))/iu).map(p=>p.trim()).filter(Boolean);
 return parts.length>1&&parts.length<=4&&parts.every(p=>financialQuestion(p)||operationalQuestion(p))?parts:[];
}
export async function compoundRead(p:Principal,parts:string[],allSites:boolean){
 const results=[];const questions:string[]=[];const seen=new Set<string>();
 const sites=await authorizedSites(p),workers=p.role==='contractor'?await organizationWorkers(p):[];
 // Each branch uses the same authorized business services as an individual read.
 for(const part of parts){
  const refs=resolveWorkerCandidates(part,workers,part,part).map(w=>w.user_id),siteRefs=matchSites(part,sites).map(s=>s.id);
  const scope=siteRefs.length?siteRefs:(explicitReadScope(part)==='current'?['current']:allSites||explicitReadScope(part)==='all_authorized'?['all_authorized']:['current']);
  const key=readOperationKey(part,scope,refs,p.timezone);
  if(seen.has(key))continue;seen.add(key);questions.push(part);
  const at=siteRefs.length===1?await principalAtSite(p,siteRefs[0]):p;
  results.push(financialQuestion(part)?await financialRead(at,part,scope.includes('all_authorized')):await operationalRead(p,part,undefined,scope.includes('all_authorized')));
 }
 return {text:results.map(r=>r.text).join('\n'),outputLocale:results.every(r=>'outputLocale' in r&&r.outputLocale===p.locale)?p.locale:undefined,records:results.length===1?results[0].records:results.map((r,i)=>({question:questions[i],records:r.records}))};
}
export function readOperationKey(text:string,scope:string[],entities:string[],zone='Asia/Kolkata'){
 const r=deterministicRequest(text),f=financialConcepts(text);
 const operation=r?.operation||(/on\s+(?:a\s+)?break/i.test(text)?'on_break':/on\s+leave/i.test(text)?'on_leave':/working|present|clocked/i.test(text)?'attendance_current':null);
 if(!operation)return JSON.stringify(['unclassified',text.trim().toLowerCase(),scope]);
 const amounts=moneyReferences(text).match(/(?:₹|\bINR\s*|\bRs\.?\s*)\d+(?:\.\d{1,2})?/gi)||[];
 return JSON.stringify([operation,[...scope].sort(),[...new Set(entities)].sort(),financialPeriod(text,zone),r?.trade,f.rates?null:[f.earned,f.paid,f.outstanding,f.reason],amounts,/overdue|pending|completed|on_break/i.exec(text)?.[0]?.toLowerCase()||null]);
}
