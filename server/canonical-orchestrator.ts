import { z } from 'zod';
import { env } from './config.ts';
import { AppError, requireCondition } from './errors.ts';
import { reserveInterpretation } from './interpretation-budget.ts';
import type { Principal } from './db.ts';
import type { Locale } from './media.ts';
import * as domain from './domain.ts';
import { authorizedSites, principalAtSite, matchSites } from './sites.ts';
import { resolveSchedule } from './voice-schedule.ts';
import { enterOperation } from './conversation-context.ts';
import { financialReadTyped } from './financial-queries.ts';
import { operationalReadTyped } from './voice-queries.ts';
import { financialRefusal } from './financial-response.ts';
import {
  canonicalOperationPlanSchema,
  validateCanonicalPlan,
  type CanonicalOperationPlan,
} from './canonical-plan.ts';
import { applyCorrections } from './correction-reducer.ts';

export type CanonicalInterpreter = (
  text: string,
  context: {
    role: Principal['role'];
    locale: Locale;
    timezone: string;
    activeOperation?: string;
    suspendedOperations: string[];
    sites: { id: string; name: string; address?: string }[];
  },
) => Promise<CanonicalOperationPlan>;

export async function groqCanonicalInterpreter(
  text: string,
  context: Parameters<CanonicalInterpreter>[1],
): Promise<CanonicalOperationPlan> {
  await reserveInterpretation();
  let response: Response;
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.GROQ_API_KEY, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        model: env.GROQ_LLM_MODEL || 'openai/gpt-oss-20b',
        temperature: 0,
        max_completion_tokens: 600,
        messages: [
          {
            role: 'system',
            content:
              'You are VaaniBandhu semantic interpreter. Output ONLY a validated CanonicalOperationPlan tool call. Never authorize, compute wages, or invent records. Handle EN/HI/BN/TA + romanized + code-mixed text, negation (excludedFacets), compound subIntents, temporal conditions (conditional_if_empty), corrections (ordered replace/remove), and thirdPartyScope (self vs named_other vs colleagues vs all_authorized). Context: ' +
              JSON.stringify(context),
          },
          { role: 'user', content: text },
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'emit_canonical_plan',
              description: 'Emit strict CanonicalOperationPlan without executing any mutation.',
              parameters: z.toJSONSchema(canonicalOperationPlanSchema),
            },
          },
        ],
        tool_choice: { type: 'function', function: { name: 'emit_canonical_plan' } },
        parallel_tool_calls: false,
      }),
    });
  } catch {
    throw new AppError(503, 'ASSISTANT_UNAVAILABLE', 'The assistant timed out. Use the manual controls or retry.', true);
  }
  if (!response.ok) {
    throw new AppError(response.status === 429 ? 429 : 503, response.status === 429 ? 'ASSISTANT_RATE_LIMITED' : 'ASSISTANT_UNAVAILABLE', 'The voice assistant is temporarily unavailable. Your draft is preserved.', true);
  }
  try {
    const body = (await response.json()) as any;
    const calls = body.choices?.[0]?.message?.tool_calls;
    if (!Array.isArray(calls) || calls.length !== 1 || calls[0]?.function?.name !== 'emit_canonical_plan' || body.choices?.[0]?.finish_reason === 'length') throw new Error('Incomplete or unexpected canonical tool response');
    const raw = JSON.parse(calls[0].function.arguments);
    return validateCanonicalPlan(raw);
  } catch {
    throw new AppError(422, 'INVALID_SEMANTIC_RESPONSE', 'Could not understand the request clearly. Nothing was changed; please clarify.');
  }
}

function resolvedFinancialPeriod(temporal: CanonicalOperationPlan['temporal']) {
  if (temporal.from || temporal.to) return !!temporal.from && !!temporal.to;
  return ['today', 'yesterday', 'historical', 'all'].includes(temporal.kind);
}

function periodFromTemporal(temporal: CanonicalOperationPlan['temporal'], timezone: string, now = new Date()) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  if (temporal.from && temporal.to) return { from: temporal.from, to: temporal.to };
  if (temporal.kind === 'today') return { from: day, to: day };
  if (temporal.kind === 'yesterday') {
    const prev = new Date(Date.parse(day + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
    return { from: prev, to: prev };
  }
  if (temporal.kind === 'historical') {
    const prev = new Date(Date.parse(day + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
    return { from: '0000-01-01', to: prev };
  }
  return { from: '0000-01-01', to: '9999-12-31' };
}

export async function executeCanonicalPlan(
  origin: Principal,
  plan: CanonicalOperationPlan,
  memory: Record<string, any>,
  allSites: boolean,
  requestId: string,
): Promise<{
  replyText: string;
  outputLocale?: Locale;
  records: unknown;
  pendingAction?: any;
  authOutcome: string;
  domainOperation: string;
}> {
  plan=validateCanonicalPlan(plan);
  const clarify=(question?:string)=>({replyText:question||({en:'Please clarify the missing operation, person or site. Nothing has changed.',hi:'काम, व्यक्ति या साइट की अधूरी जानकारी स्पष्ट करें। कोई बदलाव नहीं हुआ।',bn:'কাজ, ব্যক্তি বা কর্মস্থলের অসম্পূর্ণ তথ্য স্পষ্ট করুন। কিছু বদলায়নি।',ta:'செயல், நபர் அல்லது தளத்தின் விடுபட்ட தகவலைத் தெளிவாக்குங்கள். மாற்றம் இல்லை.'}[origin.locale]),outputLocale:origin.locale,records:[],authOutcome:'needs_clarification',domainOperation:'clarify'});
  if(plan.mode==='clarify'||plan.missingParams.length||plan.confidence<0.5)return clarify(plan.clarificationQuestion||undefined);
  if(plan.mode==='refuse')return {replyText:financialRefusal(origin.locale),outputLocale:origin.locale,records:[],authOutcome:'refuse_privacy',domainOperation:'refuse'};
  const operations=[{intent:plan.primaryIntent,entities:plan.entities},...plan.subIntents];
  if(origin.role==='worker'&&operations.some(op=>op.intent==='financial_query'&&(op.entities.thirdPartyScope!=='self'||op.entities.workerRefs.some(ref=>![(origin.displayName||'').trim().toLocaleLowerCase(),'self','me','my','i'].includes(ref.trim().toLocaleLowerCase())))))return {replyText:financialRefusal(origin.locale),outputLocale:origin.locale,records:[],authOutcome:'refuse_privacy',domainOperation:'financial_query'};
  if(origin.role==='hospital'&&operations.some(op=>!['hospital_handover','safety_incident','clarify','out_of_scope'].includes(op.intent)))return {replyText:({en:'This account cannot access workforce or wage records.',hi:'इस खाते को कर्मचारियों या वेतन के रिकॉर्ड देखने की अनुमति नहीं है।',bn:'এই অ্যাকাউন্ট কর্মী বা মজুরির নথি দেখতে পারে না।',ta:'இந்தக் கணக்கிற்கு தொழிலாளர் அல்லது ஊதியப் பதிவுகளை அணுக அனுமதி இல்லை.'}[origin.locale]),outputLocale:origin.locale,records:[],authOutcome:'refuse_privacy',domainOperation:'refuse'};
  if (!plan.subIntents.length && plan.primaryIntent === 'financial_query' && !resolvedFinancialPeriod(plan.temporal)) return clarify();
  let p = origin;
  const zone = p.timezone || 'Asia/Kolkata';
  let useAll = allSites || plan.scope === 'all_authorized';
  if(plan.entities.siteRefs.length){
    const sites=await authorizedSites(origin),matched=plan.entities.siteRefs.map(ref=>matchSites(ref,sites));
    if(matched.some(rows=>rows.length!==1)||new Set(matched.map(rows=>rows[0].id)).size!==1)return clarify();
    p=await principalAtSite(origin,matched[0][0].id);useAll=false;
  }

  // Semantic privacy gate before any privileged data retrieval
  if (
    p.role === 'hospital' &&
    ['financial_query', 'attendance_query', 'attendance_adjustment_query', 'task_query', 'workforce_query'].includes(plan.primaryIntent)
  ) {
    return {
      replyText: 'Facility staff cannot access worker wage or workforce records.',
      outputLocale: 'en',
      records: [],
      authOutcome: 'refuse_privacy',
      domainOperation: plan.primaryIntent,
    };
  }
  if (
    p.role === 'worker' &&
    plan.primaryIntent === 'financial_query' &&
    (plan.entities.thirdPartyScope === 'named_other' || plan.entities.thirdPartyScope === 'colleagues' || plan.entities.thirdPartyScope === 'all_authorized')
  ) {
    return {
      replyText: financialRefusal(p.locale),
      outputLocale: p.locale,
      records: [],
      authOutcome: 'refuse_privacy',
      domainOperation: 'financial_query',
    };
  }

  // Suspend active write operation safely for independent read queries (IND-10)
  if (plan.conversationRef === 'suspend_for_read' || (plan.mode === 'read' && memory.activeOperation && memory.activeOperation !== 'read')) {
    enterOperation(memory, { mode: 'read' });
  }

  // Resolve every child before any domain service executes.
  // Children form the complete ordered list of a compound read.
  if (plan.subIntents.length && plan.mode === 'read') {
    const children = plan.subIntents.map(sub => {
      const {intent, ...fields} = sub;
      return validateCanonicalPlan({...fields, primaryIntent:intent, mode:'read', confidence:plan.confidence});
    });
    const sites = children.some(child => child.entities.siteRefs.length) ? await authorizedSites(origin) : [];
    for (const child of children) {
      if (child.entities.siteRefs.length) {
        const matches = child.entities.siteRefs.map(ref => matchSites(ref, sites));
        if (matches.some(rows => rows.length !== 1) || new Set(matches.map(rows => rows[0].id)).size !== 1) return clarify();
      }
      if (child.primaryIntent === 'financial_query' && !resolvedFinancialPeriod(child.temporal)) return clarify();
    }
    const results = [];
    for (const child of children) results.push(await executeCanonicalPlan(origin, child, memory, child.scope === 'all_authorized', requestId));
    const denied = results.find(result => result.authOutcome !== 'allow');
    return {
      replyText: results.map(result => result.replyText).join(' '), outputLocale:origin.locale,
      records:results.map((result,i)=>({intent:children[i].primaryIntent,records:result.records})),
      authOutcome:denied?.authOutcome || 'allow',
      domainOperation:'compound:'+children.map(child=>child.primaryIntent).join('+'),
    };
  }

  if (plan.primaryIntent === 'financial_query') {
    const res = await financialReadTyped(p, {
      allSites: useAll,
      workerRefs: plan.entities.workerRefs,
      thirdPartyScope: plan.entities.thirdPartyScope,
      period: periodFromTemporal(plan.temporal, zone),
      isTodayQuery: plan.temporal.kind === 'today',
      facets: plan.facets,
      excludedFacets: plan.excludedFacets,
      positiveBalanceOnly: plan.positiveBalanceOnly,
      paymentAmountPaise: plan.entities.paymentAmountPaise != null ? String(plan.entities.paymentAmountPaise) : null,
    });
    return {
      replyText: res.text,
      outputLocale: 'outputLocale' in res ? res.outputLocale : undefined,
      records: res.records,
      authOutcome: 'authOutcome' in res && res.authOutcome ? res.authOutcome : 'clarification' in res && res.clarification ? 'needs_clarification' : 'allow',
      domainOperation: 'financial_query',
    };
  }

  if (plan.primaryIntent === 'attendance_adjustment_query') {
    const res = await operationalReadTyped(p, { operation: 'attendance_adjustments', allSites: useAll });
    return { replyText: res.text, outputLocale: ('outputLocale' in res ? res.outputLocale : undefined) as Locale | undefined, records: res.records, authOutcome: 'allow', domainOperation: 'attendance_adjustments' };
  }

  if (['workforce_query', 'attendance_query', 'task_query'].includes(plan.primaryIntent)) {
    const op = plan.primaryIntent === 'workforce_query' ? 'workforce_count' : plan.primaryIntent === 'attendance_query' ? 'attendance_current' : 'task_query';
    const res = await operationalReadTyped(p, {
      operation: op,
      allSites: useAll,
      workerRefs: plan.entities.workerRefs,
      pluralGroupRef: plan.entities.pluralGroupRef,
      siteRefs: plan.entities.siteRefs,
      trade: plan.entities.trade,
      temporalKind: plan.temporal.kind,
      includeOverdueWhenTodayEmpty: plan.temporal.includeOverdueWhenTodayEmpty,
      unfinishedOnly: plan.temporal.includeOverdueWhenTodayEmpty || plan.temporal.kind === 'conditional_if_empty',
      taskId: plan.entities.taskId || undefined,
    });
    return { replyText: res.text, outputLocale: ('outputLocale' in res ? res.outputLocale : undefined) as Locale | undefined, records: res.records, authOutcome: 'clarification' in res && res.clarification ? 'needs_clarification' : 'allow', domainOperation: op };
  }

  if (plan.primaryIntent === 'procurement_request') {
    const baseReq = {
      ...(memory.supplier?.requirements || {}),
      ...(plan.entities.material ? { material: plan.entities.material } : {}),
      ...(plan.entities.quantity ? { quantity: plan.entities.quantity } : {}),
      ...(plan.entities.unit ? { unit: plan.entities.unit } : {}),
      ...(plan.entities.deliveryDestination ? { location: plan.entities.deliveryDestination } : {}),
      ...(plan.entities.deliveryWindow ? { deliveryWindow: plan.entities.deliveryWindow } : {}),
    };
    const { slots: reduced, changedFields } = applyCorrections(baseReq, plan.corrections);
    const sites = p.role === 'contractor' ? await authorizedSites(p) : [];
    const targetLocation = String(reduced.location || '');
    const matchedSites = targetLocation ? matchSites(targetLocation, sites) : [];
    const siteId = matchedSites.length === 1 ? matchedSites[0].id : memory.supplier?.siteId || p.siteId || undefined;
    memory.activeOperation = 'procurement';
    memory.operationVersion = (memory.operationVersion || 0) + (changedFields.length ? 1 : 0);
    if (changedFields.length && memory.pendingActionId) {
      await domain.cancelDraft(p, memory.pendingActionId).catch(() => {});
      memory.pendingActionId = undefined;
      memory.pendingBinding = undefined;
      memory.eligibleActionIds = [];
    }
    memory.supplier = {
      ...(memory.supplier || {}),
      siteId,
      phase: reduced.material && reduced.quantity && reduced.location ? 'READY_TO_SEARCH' : 'COLLECTING',
      awaitingResearch: !!(reduced.material && reduced.quantity && reduced.location),
      awaitingSite: !siteId && sites.length > 1,
      requirements: reduced,
    };
    const missing: string[] = [];
    if (!reduced.material) missing.push('material');
    if (!reduced.quantity) missing.push('quantity and unit');
    if (!reduced.location) missing.push('delivery site or city');
    const replyText = missing.length
      ? `Please provide: ${missing.join(', ')}.`
      : `Should I search for suppliers for ${reduced.quantity} ${reduced.unit || 'units'} ${reduced.material} for ${reduced.location}?`;
    return {
      replyText,
      records: [{ requirements: reduced }],
      authOutcome: 'allow',
      domainOperation: 'procurement_request',
    };
  }

  if (plan.primaryIntent === 'leave_apply') {
    domain.roleGate(p, 'apply_leave');
    const baseLeave = {
      ...(memory.proposal?.actionType === 'apply_leave' ? memory.proposal.slots : {}),
      locale: p.locale,
      scope: plan.scope === 'all_authorized' ? 'organization' : 'site',
      durationKind: plan.entities.leaveDurationKind || 'full_day',
      ...(plan.entities.leaveReason ? { reason: plan.entities.leaveReason } : {}),
    } as Record<string, any>;
    const { slots } = applyCorrections(baseLeave, plan.corrections);
    const startIso = plan.temporal.from
      ? resolveSchedule(plan.temporal.from + 'T00:00', false, zone)
      : plan.temporal.rawExpression
        ? resolveSchedule(plan.temporal.rawExpression, false, zone)
        : slots.startsAt;
    const days = plan.entities.leaveDays || 1;
    let endIso = plan.temporal.to ? resolveSchedule(plan.temporal.to + 'T23:59', true, zone) : slots.endsAt;
    if (startIso && !endIso) {
      const startDay = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date(startIso));
      const endDay = new Date(Date.parse(startDay + 'T12:00:00Z') + days * 86400000).toISOString().slice(0, 10);
      endIso = resolveSchedule(endDay + 'T00:00', true, zone);
    }
    if (startIso) slots.startsAt = startIso;
    if (endIso) slots.endsAt = endIso;
    if (slots.startsAt && slots.endsAt && slots.reason) {
      const draft = await domain.draftAction(p, 'apply_leave', {
        startsAt: slots.startsAt,
        endsAt: slots.endsAt,
        scope: slots.scope || 'site',
        durationKind: slots.durationKind || 'full_day',
        reason: String(slots.reason),
        originalText: plan.entities.leaveReason || String(slots.reason),
        locale: p.locale,
      }, requestId);
      memory.pendingActionId = draft.id;
      memory.pendingBinding = { id: draft.id, version: draft.version, payloadHash: draft.payload_hash };
      memory.eligibleActionIds = [draft.id];
      return {
        replyText: `Leave draft ready (${String(slots.startsAt).slice(0, 10)} to ${String(slots.endsAt).slice(0, 10)}, ${slots.reason}). Say yes to confirm or cancel.`,
        records: [draft],
        pendingAction: draft,
        authOutcome: 'allow',
        domainOperation: 'apply_leave',
      };
    }
    memory.proposal = { kind: 'draft', actionType: 'apply_leave', slots };
    return {
      replyText: plan.clarificationQuestion || 'Please confirm the leave dates and reason.',
      records: [],
      authOutcome: 'allow',
      domainOperation: 'apply_leave_clarify',
    };
  }

  return {
    replyText: plan.clarificationQuestion || 'Please clarify what you would like to check or update. Nothing has changed.',
    outputLocale: p.locale,
    records: [],
    authOutcome: 'allow',
    domainOperation: plan.primaryIntent,
  };
}
