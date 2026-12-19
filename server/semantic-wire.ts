import {z} from 'zod';
import {actionSchemas,type ActionType} from './contracts.ts';
import {canonicalOperationPlanSchema,correctionPatchSchema,validateCanonicalPlan} from './canonical-plan.ts';

// Provider transport contracts are deliberately separate from authoritative
// canonical/domain contracts. Selection emits no arbitrary mutation payload;
// only a selected action's schema is needed for its subsequent slot extraction.
const {action,schemaVersion,requiresConfirmation,...selectionFields}=canonicalOperationPlanSchema.shape;
const wireCorrection=z.object({
 ...correctionPatchSchema.shape,
 previousValue:z.union([z.string(),z.number()]).nullable().optional(),
 newValue:z.union([z.string(),z.number()]).nullable().optional(),
}).strict();
const actionTypes=Object.keys(actionSchemas) as [ActionType,...ActionType[]];
export const semanticSelectionSchema=z.object({
 ...selectionFields,
 corrections:z.array(wireCorrection).max(12).default([]),
 actionType:z.enum(actionTypes).nullable().optional(),
}).strict();

type JsonSchema=Record<string,any>;
/** Groq strict output requires every property, using null for omitted slots.
 * Runtime Zod validation still enforces dates, bounds and cross-field rules. */
export function strictProviderSchema(schema:z.ZodType):JsonSchema{
 const input=z.toJSONSchema(schema,{io:'input',reused:'ref'}) as JsonSchema;
 const visit=(node:any):any=>{
  if(Array.isArray(node))return node.map(visit);
  if(!node||typeof node!=='object')return node;
  const result:JsonSchema={};
  for(const [key,value]of Object.entries(node))if(!['$schema','default'].includes(key))result[key]=visit(value);
  if(node.type==='object'){
   const required=new Set(node.required||[]);
   result.properties=Object.fromEntries(Object.entries(node.properties||{}).map(([key,value])=>{
    const property=visit(value);return [key,required.has(key)?property:{anyOf:[property,{type:'null'}]}];
   }));
   result.required=Object.keys(result.properties);result.additionalProperties=false;
  }
  return result;
 };
 return visit(input);
}

// Null means "not extracted" on this wire. False and zero remain explicit.
// Consequential clearing of a known field uses a typed remove correction,
// never a provider filling unused optional properties with null.
export function omitWireNulls(value:unknown):any{
 if(Array.isArray(value))return value.map(omitWireNulls);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([,v])=>v!==null).map(([k,v])=>[k,omitWireNulls(v)]));
 return value;
}

export function decodeSemanticSelection(value:unknown){
 const parsed=semanticSelectionSchema.parse(omitWireNulls(value));
 const {actionType,...plan}=parsed;
 // The same canonical validator rejects invalid modes, privacy scopes,
 // contradictory dates, malformed corrections and mismatched action families.
 const canonical=validateCanonicalPlan({...plan,...(actionType?{action:{type:actionType,payload:{}}}:{})});
 return {plan:canonical,actionType:actionType||undefined};
}

const serverOwned=new Set(['summary','sourceRecordingIds','sourceChannel','sourceUtterance','originalText','sourceLocale','selectionBasis']);
export function actionSlotSchema(type:ActionType){
 const fields=Object.fromEntries(Object.entries(actionSchemas[type].shape).filter(([key])=>!serverOwned.has(key)));
 return z.object(fields).partial().strict();
}
export function decodeActionSlots(type:ActionType,value:unknown){
 return actionSlotSchema(type).parse(omitWireNulls(value));
}

export const selectionProviderSchema=strictProviderSchema(semanticSelectionSchema);
