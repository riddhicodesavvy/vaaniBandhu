import { z } from 'zod';
import {actionSchemas,type ActionType} from './contracts.ts';

export type CanonicalAction = {[K in ActionType]:{type:K;payload:Partial<z.input<typeof actionSchemas[K]>>}}[ActionType];
// Partial typed slots permit clarification. The full domain schema is mandatory
// before a preview is created; model output is never an authorization decision.
export const canonicalActionSchema = z.discriminatedUnion('type',Object.entries(actionSchemas).map(([type,schema])=>z.object({type:z.literal(type),payload:z.object(schema.shape).partial().strict()}).strict()) as any) as unknown as z.ZodType<CanonicalAction>;

export const canonicalIntentEnum = z.enum([
  'financial_query',
  'attendance_query',
  'attendance_adjustment_query',
  'task_query',
  'task_create',
  'task_revise',
  'task_cancel',
  'task_message',
  'leave_apply',
  'leave_status',
  'procurement_request',
  'procurement_research',
  'procurement_select',
  'safety_incident',
  'hospital_handover',
  'workforce_query',
  'availability_query',
  'out_of_scope',
  'clarify',
  'domain_action',
]);

export type CanonicalIntent = z.infer<typeof canonicalIntentEnum>;
export const canonicalReadIntents=new Set<CanonicalIntent>(['financial_query','attendance_query','attendance_adjustment_query','task_query','leave_status','workforce_query','availability_query']);
export const canonicalWriteIntents=new Set<CanonicalIntent>(['task_create','task_revise','task_cancel','task_message','leave_apply','procurement_request','procurement_research','procurement_select','safety_incident','hospital_handover','domain_action']);
const calendarDate=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value=>{const date=new Date(value+'T12:00:00Z');return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value;},'Use an actual ISO calendar date');

export const temporalSpecSchema = z.object({
  kind: z.enum(['today', 'yesterday', 'historical', 'range', 'future', 'relative', 'conditional_if_empty', 'all']).default('all'),
  from: calendarDate.nullable().optional(),
  to: calendarDate.nullable().optional(),
  rawExpression: z.string().max(160).nullable().optional(),
  includeOverdueWhenTodayEmpty: z.boolean().default(false),
  startsAt:z.iso.datetime({offset:true}).nullable().optional(),
  endsAt:z.iso.datetime({offset:true}).nullable().optional(),
}).strict().superRefine((value,ctx)=>{
 if(value.startsAt&&value.endsAt&&Date.parse(value.endsAt)<=Date.parse(value.startsAt))ctx.addIssue({code:'custom',path:['endsAt'],message:'End must be after start'});
 if(value.from&&value.to&&value.to<value.from)ctx.addIssue({code:'custom',path:['to'],message:'End date precedes start date'});
 if(value.kind==='range'&&(!value.from||!value.to))ctx.addIssue({code:'custom',message:'A range requires both calendar dates'});
});

export const entityRefsSchema = z.object({
  workerRefs: z.array(z.string().max(160)).max(10).default([]),
  pluralGroupRef: z.string().max(120).nullable().optional(),
  workerSelection:z.enum(['named','available']).nullable().optional(),
  thirdPartyScope: z.enum(['self', 'named_other', 'colleagues', 'all_authorized']).default('self'),
  siteRefs: z.array(z.string().max(200)).max(10).default([]),
  trade: z.string().max(80).nullable().optional(),
  material: z.string().max(80).nullable().optional(),
  quantity: z.number().positive().nullable().optional(),
  unit: z.string().max(40).nullable().optional(),
  deliveryDestination: z.string().max(160).nullable().optional(),
  deliveryWindow: z.enum(['morning', 'afternoon', 'evening', '']).nullable().optional(),
  taskId: z.string().uuid().nullable().optional(),
  instructions: z.string().max(2000).nullable().optional(),
  leaveReason: z.string().max(1000).nullable().optional(),
  leaveDays: z.number().int().min(1).max(366).nullable().optional(),
  leaveDurationKind: z.enum(['full_day', 'partial_day']).nullable().optional(),
  paymentAmountPaise: z.number().int().nonnegative().nullable().optional(),
  supplierChoice:z.union([
    z.object({index:z.number().int().min(1).max(100)}).strict(),
    z.object({id:z.string().min(1).max(300)}).strict(),
    z.object({name:z.string().trim().min(1).max(160)}).strict(),
  ]).optional(),
}).strict();

const correctionValues={material:z.string().min(1).max(80),quantity:z.number().positive().finite(),unit:z.string().min(1).max(40),location:z.string().min(1).max(200),deliveryWindow:z.enum(['morning','afternoon','evening','']),requiredDate:calendarDate,specification:z.string().max(1000),notes:z.string().max(2000),startsAt:z.iso.datetime({offset:true}),endsAt:z.iso.datetime({offset:true}),reason:z.string().min(1).max(1000),scope:z.enum(['site','organization']),durationKind:z.enum(['full_day','partial_day'])};
export const correctionPatchSchema = z.object({
  field: z.enum(Object.keys(correctionValues) as [keyof typeof correctionValues,...(keyof typeof correctionValues)[]]),
  previousValue: z.unknown().optional(),
  newValue: z.unknown().optional(),
  mode: z.enum(['replace', 'remove']).default('replace'),
  sequence: z.number().int().nonnegative(),
}).strict().superRefine((value,ctx)=>{
 if(value.mode==='replace'&&!correctionValues[value.field].safeParse(value.newValue).success)ctx.addIssue({code:'custom',path:['newValue'],message:'Correction value does not match its field'});
});

export const queryFiltersSchema=z.object({
 unfinishedOnly:z.boolean().optional(),
 taskStates:z.array(z.enum(['assigned','acknowledged','in_progress','paused','blocked','submitted','completed','cancelled'])).max(8).optional(),
 attendanceStates:z.array(z.enum(['working','on_break','submitted_for_verification','verified','rejected','needs_correction'])).max(6).optional(),
 attendanceMode:z.enum(['current','history','verification_queue']).optional(),
 leaveStates:z.array(z.enum(['pending','approved','rejected','clarification_requested','cancelled'])).max(5).optional(),
}).strict();
export const subIntentSchema = z.object({
  intent: canonicalIntentEnum,
  scope: z.enum(['current', 'all_authorized']).default('current'),
  temporal: temporalSpecSchema.default({ kind: 'all', includeOverdueWhenTodayEmpty: false }),
  facets: z.array(z.enum(['earned', 'paid', 'outstanding', 'rates', 'proposed'])).max(5).default([]),
  excludedFacets: z.array(z.enum(['earned', 'paid', 'outstanding', 'rates', 'proposed'])).max(5).default([]),
  positiveBalanceOnly: z.boolean().default(false),
  filters:queryFiltersSchema.default({}),
  entities: entityRefsSchema.default({
    workerRefs: [],
    thirdPartyScope: 'self',
    siteRefs: [],
  }),
}).strict();

export const canonicalOperationPlanSchema = z.object({
  schemaVersion: z.literal('1.0').default('1.0'),
  primaryIntent: canonicalIntentEnum,
  mode: z.enum(['read', 'write', 'clarify', 'refuse']),
  scope: z.enum(['current', 'all_authorized']).default('current'),
  subIntents: z.array(subIntentSchema).max(4).default([]),
  facets: z.array(z.enum(['earned', 'paid', 'outstanding', 'rates', 'proposed'])).max(5).default([]),
  excludedFacets: z.array(z.enum(['earned', 'paid', 'outstanding', 'rates', 'proposed'])).max(5).default([]),
  positiveBalanceOnly: z.boolean().default(false),
  filters:queryFiltersSchema.default({}),
  negatedActions: z.array(z.string().max(80)).max(5).default([]),
  temporal: temporalSpecSchema.default({ kind: 'all', includeOverdueWhenTodayEmpty: false }),
  entities: entityRefsSchema.default({
    workerRefs: [],
    thirdPartyScope: 'self',
    siteRefs: [],
  }),
  corrections: z.array(correctionPatchSchema).max(12).default([]),
  conversationRef: z.enum(['new', 'continue', 'suspend_for_read', 'resume', 'cancel', 'correct']).default('new'),
  requiredParams: z.array(z.string().max(60)).max(12).default([]),
  missingParams: z.array(z.string().max(60)).max(12).default([]),
  ambiguityReason: z.string().max(240).nullable().optional(),
  requiresConfirmation: z.boolean().default(false),
  clarificationQuestion: z.string().max(800).nullable().optional(),
  confidence: z.number().min(0).max(1).default(0.9),
  action: canonicalActionSchema.optional(),
}).strict().superRefine((plan,ctx)=>{
 const expectedAction:Record<string,string[]>={task_create:['create_task','create_group_task'],task_revise:['revise_task'],task_cancel:['cancel_task'],task_message:['send_task_message'],leave_apply:['apply_leave'],safety_incident:['report_incident'],hospital_handover:['handover_event','transfer_handover']};
 if(plan.action&&plan.primaryIntent!=='domain_action'&&!expectedAction[plan.primaryIntent]?.includes(plan.action.type))ctx.addIssue({code:'custom',path:['action'],message:'Action type does not match primary intent'});
 if(plan.action&&plan.mode!=='write'&&plan.mode!=='clarify')ctx.addIssue({code:'custom',path:['action'],message:'Actions require a write or clarification plan'});
 if(plan.primaryIntent==='domain_action'&&!plan.action)ctx.addIssue({code:'custom',path:['action'],message:'A domain action requires typed action slots'});
 if(plan.mode==='read'&&!canonicalReadIntents.has(plan.primaryIntent))ctx.addIssue({code:'custom',path:['mode'],message:'A read requires a read intent'});
 if(plan.mode==='write'&&!canonicalWriteIntents.has(plan.primaryIntent))ctx.addIssue({code:'custom',path:['mode'],message:'A write requires a supported mutation intent'});
 if(plan.subIntents.some(sub=>!canonicalReadIntents.has(sub.intent)))ctx.addIssue({code:'custom',path:['subIntents'],message:'Compound plans contain read operations only'});
 if(plan.subIntents.length&&plan.mode==='write')ctx.addIssue({code:'custom',path:['subIntents'],message:'Compound mutations require separate confirmation boundaries'});
 if(new Set(plan.corrections.map(p=>p.sequence)).size!==plan.corrections.length)ctx.addIssue({code:'custom',path:['corrections'],message:'Correction sequence numbers must be unique'});
});

export type CanonicalOperationPlan = z.infer<typeof canonicalOperationPlanSchema>;
export type CorrectionPatch = z.infer<typeof correctionPatchSchema>;

export function validateCanonicalPlan(raw: unknown): CanonicalOperationPlan {
  return canonicalOperationPlanSchema.parse(raw);
}
