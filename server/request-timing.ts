import { AsyncLocalStorage } from 'node:async_hooks';

export interface TurnTrace {
  requestId: string;
  sessionId?: string;
  actorId?: string;
  role?: string;
  organizationId?: string;
  siteId?: string | null;
  registeredLocale?: string;
  detectedLocale?: string;
  routingPath?: 'fast_path' | 'canonical_orchestrator' | 'legacy_fallback' | 'error';
  semanticIntent?: string;
  subIntents?: string[];
  extractedSlotKeys?: string[];
  activeOperation?: string;
  suspendedOperations?: string[];
  domainOperation?: string;
  authOutcome?: string;
  dbSummary?: Record<string, number>;
  responseType?: string;
  cardTypes?: string[];
  providerUsage?: { provider: string; reservedUnits: number; httpStatus?:number; promptTokens?:number; completionTokens?:number; totalTokens?:number; requestCount?:number; usageReportedRequests?:number; requests?:{provider?:string;stage:string;model:string;reservedUnits:number;inputCapacity:number;latencyMs:number;httpStatus?:number;promptTokens?:number;completionTokens?:number;totalTokens?:number;errorCode?:string}[] };
  failureCode?: string;
}

const context = new AsyncLocalStorage<{
  requestId: string;
  stages: Record<string, { calls: number; ms: number }>;
  trace: TurnTrace;
}>();

export async function timed<T>(stage: string, work: () => Promise<T>): Promise<T> {
  const start = performance.now();
  try {
    return await work();
  } finally {
    const current = context.getStore();
    if (current) {
      const value = current.stages[stage] || { calls: 0, ms: 0 };
      value.calls++;
      value.ms += Math.round(performance.now() - start);
      current.stages[stage] = value;
    }
  }
}

export function annotateTurnTrace(patch: Partial<TurnTrace>) {
  const current = context.getStore();
  if (current) {
    Object.assign(current.trace, patch);
  }
}

export async function traced<T>(requestId: string, work: () => Promise<T>) {
  return context.run({ requestId, stages: {}, trace: { requestId } }, async () => {
    const start = performance.now();
    try {
      return await work();
    } finally {
      if (process.env.VB_TRACE_REQUESTS === 'true') {
        const store = context.getStore()!;
        console.log(
          JSON.stringify({
            component: 'request_timing',
            totalMs: Math.round(performance.now() - start),
            stages: store.stages,
            ...store.trace,
          }),
        );
      }
    }
  });
}
