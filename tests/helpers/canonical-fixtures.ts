import {expect} from 'vitest';
import fs from 'node:fs';
import {validatePlan} from '../../server/voice.ts';
import {validateCanonicalPlan,type CanonicalOperationPlan} from '../../server/canonical-plan.ts';
import {canonicalJsonResponse} from './canonical-test-harness.ts';

/** Converts scripted fixture DATA, never natural language, to the current wire.
 * Production does not import this module. It establishes controller/domain
 * behavior; it is not live linguistic or provider compatibility evidence. */
export function actionFixture(name:string,fields:Record<string,any>,options:Record<string,any>={}){
 const legacy=validatePlan({tool_calls:[{function:{name,arguments:JSON.stringify(fields)}}]});
 return validateCanonicalPlan({primaryIntent:'domain_action',mode:'write',conversationRef:options.reference||legacy.contextMode||'new',
  entities:{workerRefs:legacy.workerQuery?[legacy.workerQuery]:options.workerRefs||[],siteRefs:legacy.siteQuery?[legacy.siteQuery]:options.siteRefs||[],...(legacy.selectionMode==='delegate'?{workerSelection:'available'}:{}),...options.entities},
  action:{type:legacy.actionType!,payload:{...legacy.slots,...(legacy.instructionEdits?{instructionEdits:legacy.instructionEdits}:{})}},...options.plan});
}
export function readFixture(intent:CanonicalOperationPlan['primaryIntent']='task_query',fields:Record<string,any>={}){
 return validateCanonicalPlan({primaryIntent:intent,mode:'read',...fields,entities:{thirdPartyScope:'all_authorized',...fields.entities}});
}
export function expectSemanticReservations(file:string,stages:string[]){
 const calls=JSON.parse(fs.readFileSync(file,'utf8')).calls.filter((c:any)=>c.provider==='groq_chat');
 expect(calls).toHaveLength(stages.length);
 for(const call of calls){expect(call.units).toBe(1200);expect(call.inputUnits).toBeGreaterThan(4096);expect(call.model).toMatch(/^openai\/gpt-oss-(20|120)b$/);}
}
export function scriptedCanonicalTransport(next:()=>CanonicalOperationPlan,translation='सत्यापित তথ্য உறுதி'){
 let active:CanonicalOperationPlan|undefined;
 const stages:string[]=[];
 const send=async(url:any,init:any)=>{
  expect(String(url)).toBe('https://api.groq.com/openai/v1/chat/completions');
  const body=JSON.parse(init.body);
  if(!body.response_format){stages.push('translation');return Response.json({choices:[{message:{content:translation}}]});}
  const stage=body.response_format.json_schema.name;stages.push(stage);
  if(stage==='vaanibandhu_selection'||stage==='vaanibandhu_action_slots'&&stages.at(-2)===stage)active=next();
  if(!active)throw Error('No scripted canonical plan for this turn');
  return canonicalJsonResponse(active,body);
 };
 return {send,stages};
}
