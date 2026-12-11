import { z } from 'zod';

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
  'safety_incident',
  'hospital_handover',
  'workforce_query',
  'availability_query',
  'out_of_scope',
  'clarify',
]);

export type CanonicalIntent = z.infer<typeof canonicalIntentEnum>;

export const temporalSpecSchema = z.object({
  kind: z.enum(['today', 'yesterday', 'historical', 'range', 'future', 'relative', 'conditional_if_empty', 'all']).default('all'),
  from: z.string().max(40).nullable().optional(),
  to: z.string().max(40).nullable().optional(),
  rawExpression: z.string().max(160).nullable().optional(),
  includeOverdueWhenTodayEmpty: z.boolean().default(false),
}).strict();

export const entityRefsSchema = z.object({
  workerRefs: z.array(z.string().max(160)).max(10).default([]),
  pluralGroupRef: z.string().max(120).nullable().optional(),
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
}).strict();

export const correctionPatchSchema = z.object({
  field: z.string().min(1).max(60),
  previousValue: z.unknown().optional(),
  newValue: z.unknown().optional(),
  mode: z.enum(['replace', 'remove']).default('replace'),
  sequence: z.number().int().nonnegative(),
}).strict();

export const subIntentSchema = z.object({
  intent: canonicalIntentEnum,
  scope: z.enum(['current', 'all_authorized']).default('current'),
  temporal: temporalSpecSchema.default({ kind: 'all', includeOverdueWhenTodayEmpty: false }),
  facets: z.array(z.enum(['earned', 'paid', 'outstanding', 'rates', 'proposed'])).max(5).default([]),
  excludedFacets: z.array(z.enum(['earned', 'paid', 'outstanding', 'rates', 'proposed'])).max(5).default([]),
  positiveBalanceOnly: z.boolean().default(false),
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
}).strict();

export type CanonicalOperationPlan = z.infer<typeof canonicalOperationPlanSchema>;
export type CorrectionPatch = z.infer<typeof correctionPatchSchema>;

export function validateCanonicalPlan(raw: unknown): CanonicalOperationPlan {
  return canonicalOperationPlanSchema.parse(raw);
}
