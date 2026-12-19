import type { Principal } from './db.ts';
import type { Locale } from './media.ts';
import * as domain from './domain.ts';
import { authorizedSites, principalAtSite, matchSites } from './sites.ts';
import { enterOperation } from './conversation-context.ts';
import { financialReadTyped } from './financial-queries.ts';
import { operationalReadTyped } from './voice-queries.ts';
import { financialRefusal } from './financial-response.ts';
import {
  validateCanonicalPlan,
  type CanonicalOperationPlan,
} from './canonical-plan.ts';
import {prepareCanonicalAction} from './canonical-actions.ts';
import {canonicalProcurement} from './canonical-procurement.ts';
import {calendarPeriod} from './temporal-contract.ts';
import {canonicalLeave} from './canonical-leave.ts';

export type CanonicalInterpreter = (
  text: string,
  context: {
    role: Principal['role'];
    locale: Locale;
    timezone: string;
    activeOperation?: string;
    suspendedOperations: string[];
    sites: { id: string; name: string; address?: string; city?: string; state?: string; country?: string }[];
    currentDateTime?: string;
    identity?: {displayName?:string};
    conversation?: {messages: {role:string;content:string}[];proposal?:unknown;focus?:unknown;supplier?:unknown};
  },
) => Promise<CanonicalOperationPlan>;

export {interpretCanonicalRequest as groqCanonicalInterpreter} from './canonical-provider.ts';

function resolvedFinancialPeriod(temporal: CanonicalOperationPlan['temporal']) {
  if (temporal.from || temporal.to) return !!temporal.from && !!temporal.to;
  return ['today', 'yesterday', 'historical', 'all'].includes(temporal.kind);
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
  const deferMissingToDomain=['procurement_request','leave_apply'].includes(plan.primaryIntent)||!!plan.action;
  if((plan.mode==='clarify'&&!plan.action)||plan.confidence<0.5||(plan.missingParams.length&&!deferMissingToDomain))return clarify(plan.clarificationQuestion||undefined);
  if((plan.mode==='write'||plan.action)&&plan.negatedActions.some(action=>action===plan.primaryIntent||action===plan.action?.type))return clarify();
  if(plan.mode==='refuse')return {replyText:financialRefusal(origin.locale),outputLocale:origin.locale,records:plan.primaryIntent==='out_of_scope'?null:[],authOutcome:'refuse_privacy',domainOperation:'refuse'};
  const operations=[{intent:plan.primaryIntent,entities:plan.entities},...plan.subIntents];
  if(origin.role==='worker'&&operations.some(op=>op.intent==='financial_query'&&(op.entities.thirdPartyScope!=='self'||op.entities.workerRefs.some(ref=>![(origin.displayName||'').trim().toLocaleLowerCase(),'self','me','my','i'].includes(ref.trim().toLocaleLowerCase())))))return {replyText:financialRefusal(origin.locale),outputLocale:origin.locale,records:[],authOutcome:'refuse_privacy',domainOperation:'financial_query'};
  if(plan.action)domain.roleGate(origin,plan.action.type);
  if(origin.role==='hospital'&&operations.some(op=>!['hospital_handover','safety_incident','domain_action','clarify','out_of_scope'].includes(op.intent)))return {replyText:({en:'This account cannot access workforce or wage records.',hi:'इस खाते को कर्मचारियों या वेतन के रिकॉर्ड देखने की अनुमति नहीं है।',bn:'এই অ্যাকাউন্ট কর্মী বা মজুরির নথি দেখতে পারে না।',ta:'இந்தக் கணக்கிற்கு தொழிலாளர் அல்லது ஊதியப் பதிவுகளை அணுக அனுமதி இல்லை.'}[origin.locale]),outputLocale:origin.locale,records:[],authOutcome:'refuse_privacy',domainOperation:'refuse'};
  if (!plan.subIntents.length && plan.primaryIntent === 'financial_query' && !resolvedFinancialPeriod(plan.temporal)) return clarify();
  let p = origin;
  let useAll = allSites || plan.scope === 'all_authorized';
  if(plan.entities.siteRefs.length){
    const sites=await authorizedSites(origin),matched=plan.entities.siteRefs.map(ref=>matchSites(ref,sites));
    if(matched.some(rows=>rows.length!==1)||new Set(matched.map(rows=>rows[0].id)).size!==1){
      if(plan.action){const result=await prepareCanonicalAction(origin,{...plan,mode:'clarify',missingParams:['siteId'],clarificationQuestion:null},memory,requestId,{requireSiteSelection:true,unresolvedSite:true});return {...result,records:sites};}
      return clarify();
    }
    p=await principalAtSite(origin,matched[0][0].id);useAll=false;
  }

  const zone=p.timezone||'Asia/Kolkata';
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
  if(plan.action){
    const newTask=['create_task','create_group_task'].includes(plan.action.type);
    const sites=(newTask||plan.action.type==='report_incident')&&useAll?await authorizedSites(origin):[];
    const requireSiteSelection=sites.length>1;
    const result=await prepareCanonicalAction(p,plan,memory,requestId,{requireSiteSelection,explicitSite:plan.entities.siteRefs.length>0});
    return requireSiteSelection&&result.authOutcome==='needs_clarification'&&!memory.proposal?.siteId?{...result,records:sites}:result;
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
      period: calendarPeriod(plan.temporal, zone),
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

  if (['attendance_adjustment_query','workforce_query','attendance_query','task_query','availability_query','leave_status'].includes(plan.primaryIntent)) {
    const operations = {attendance_adjustment_query:'attendance_adjustments',workforce_query:'workforce_count',attendance_query:'attendance_current',task_query:'task_query',availability_query:'availability',leave_status:'leave_status'} as const;
    const operation=operations[plan.primaryIntent as keyof typeof operations];
    const bounds=calendarPeriod(plan.temporal,zone);
    const period=plan.temporal.kind==='all'&&!plan.temporal.from&&!plan.temporal.to&&plan.filters.attendanceMode!=='history'&&plan.filters.attendanceMode!=='verification_queue'?undefined:bounds;
    const res=await operationalReadTyped(p,{
      operation,allSites:useAll,workerRefs:plan.entities.workerRefs,pluralGroupRef:plan.entities.pluralGroupRef,
      siteRefs:plan.entities.siteRefs,trade:plan.entities.trade,temporalKind:plan.temporal.kind,period,
      interval:plan.temporal.startsAt&&plan.temporal.endsAt?{startsAt:plan.temporal.startsAt,endsAt:plan.temporal.endsAt}:undefined,
      taskStates:plan.filters.taskStates,leaveStates:plan.filters.leaveStates,
      attendanceStates:plan.filters.attendanceStates||(plan.filters.attendanceMode==='verification_queue'?['submitted_for_verification','needs_correction']:undefined),
      includeOverdueWhenTodayEmpty:plan.temporal.includeOverdueWhenTodayEmpty,
      unfinishedOnly:plan.filters.unfinishedOnly||plan.temporal.kind==='conditional_if_empty',
      taskId:plan.entities.taskId||undefined,
    });
    return {replyText:res.text,outputLocale:res.outputLocale,records:res.records,authOutcome:'authOutcome' in res&&typeof res.authOutcome==='string'?res.authOutcome:'clarification' in res&&res.clarification?'needs_clarification':'allow',domainOperation:operation,...('translationStatus' in res&&res.translationStatus?{translationStatus:res.translationStatus}:{}),...('sourceText' in res&&res.sourceText?{sourceText:res.sourceText}:{})};
  }

  if (['procurement_request','procurement_research','procurement_select'].includes(plan.primaryIntent)) return canonicalProcurement(p,plan,memory,requestId);

  if (plan.primaryIntent === 'leave_apply') return canonicalLeave(p,plan,memory,requestId);

  return {
    replyText: plan.clarificationQuestion || 'Please clarify what you would like to check or update. Nothing has changed.',
    outputLocale: p.locale,
    records: [],
    authOutcome: 'needs_clarification',
    domainOperation: plan.primaryIntent,
  };
}
