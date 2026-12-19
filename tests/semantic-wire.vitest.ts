import {expect,it} from 'vitest';
import {z} from 'zod';
import {canonicalOperationPlanSchema} from '../server/canonical-plan.ts';
import {actionSchemas} from '../server/contracts.ts';
import {actionSlotSchema,decodeActionSlots,decodeSemanticSelection,omitWireNulls,selectionProviderSchema,strictProviderSchema} from '../server/semantic-wire.ts';

it('uses a substantially smaller selection schema without the universal action-payload union',()=>{
 const original=JSON.stringify(z.toJSONSchema(canonicalOperationPlanSchema,{io:'input'}));
 const wire=JSON.stringify(selectionProviderSchema);
 expect(wire.length).toBeLessThan(original.length/2);expect(wire).not.toContain('workerUserIds');
});
it('closes every provider object and requires all its listed properties',()=>{
 const inspect=(node:any)=>{if(!node||typeof node!=='object')return;if(node.type==='object'){expect(node.additionalProperties).toBe(false);expect([...node.required].sort()).toEqual(Object.keys(node.properties).sort());}for(const value of Object.values(node))Array.isArray(value)?value.forEach(inspect):inspect(value);};
 inspect(selectionProviderSchema);inspect(strictProviderSchema(actionSlotSchema('set_worker_wage_agreement')));
});
it('nulls cannot accidentally clear fields while explicit false and zero survive decoding',()=>{
 expect(omitWireNulls({unknown:null,paidBreaks:false,expectedVersion:0})).toEqual({paidBreaks:false,expectedVersion:0});
 expect(decodeActionSlots('set_worker_wage_agreement',{paidBreaks:false,expectedVersion:0,ratePaise:null})).toEqual({paidBreaks:false,expectedVersion:0});
});
it('read selection preserves independent facets, historical scope and negation',()=>{
 const {plan,actionType}=decodeSemanticSelection({primaryIntent:'financial_query',mode:'read',temporal:{kind:'historical'},facets:['outstanding'],excludedFacets:['paid'],actionType:null});
 expect(plan).toMatchObject({primaryIntent:'financial_query',temporal:{kind:'historical'},facets:['outstanding'],excludedFacets:['paid']});expect(actionType).toBeUndefined();expect(plan.action).toBeUndefined();
});
it('action selection produces only typed empty slots, never an executable action',()=>{
 const {plan,actionType}=decodeSemanticSelection({primaryIntent:'domain_action',mode:'write',actionType:'create_task',entities:{workerRefs:['Fixture person']}});
 expect(actionType).toBe('create_task');expect(plan.action?.payload).not.toHaveProperty('workerUserId');expect(plan.action?.payload).not.toHaveProperty('instructions');expect(actionSchemas.create_task.safeParse(plan.action?.payload).success).toBe(false);
 expect(()=>decodeSemanticSelection({primaryIntent:'financial_query',mode:'read',actionType:'update_wage'})).toThrow();
});
it('downstream canonical validation still rejects impossible dates and invalid correction values',()=>{
 expect(()=>decodeSemanticSelection({primaryIntent:'task_query',mode:'read',temporal:{kind:'range',from:'2027-02-30',to:'2027-03-01'}})).toThrow();
 expect(()=>decodeSemanticSelection({primaryIntent:'procurement_request',mode:'write',corrections:[{field:'quantity',newValue:'many',sequence:1}]})).toThrow();
});
it('selected action slots reject invented properties, wrong types and server-owned provenance',()=>{
 expect(()=>decodeActionSlots('clock_in_attendance',{workerUserId:'made-up'})).toThrow();
 expect(()=>decodeActionSlots('set_worker_wage_agreement',{ratePaise:'free'})).toThrow();
 expect(()=>decodeActionSlots('create_task',{sourceRecordingIds:['invented']})).toThrow();
 expect(()=>decodeSemanticSelection({primaryIntent:'task_query',mode:'read',action:{type:'create_task',payload:{}}})).toThrow();
});
