import {financialQuestion,financialRead} from './financial-queries.ts';
import {operationalQuestion,operationalRead} from './voice-queries.ts';
import type {Principal} from './db.ts';

export function relatedReadParts(text:string){
 const parts=text.split(/\s*(?:,\s*(?:and\s+)?|\band\s+|और\s+|এবং\s+|மற்றும்\s+)(?=(?:who|what|which|how|show|list|कौन|कितन|क्या|কারা|কত|কে|யார்|எத்தனை))/iu).map(p=>p.trim()).filter(Boolean);
 return parts.length>1&&parts.length<=4&&parts.every(p=>financialQuestion(p)||operationalQuestion(p))?parts:[];
}
export async function compoundRead(p:Principal,parts:string[],allSites:boolean){
 const results=[];
 // Each branch uses the same authorized business services as an individual read.
 for(const part of parts)results.push(financialQuestion(part)?await financialRead(p,part,allSites):await operationalRead(p,part,undefined,allSites));
 return {text:results.map(r=>r.text).join('\n'),records:results.map((r,i)=>({question:parts[i],records:r.records}))};
}
