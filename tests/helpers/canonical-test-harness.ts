import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import './release-network-guard.mjs';
import type { CanonicalOperationPlan } from '../../server/canonical-plan.ts';
import {validateCanonicalPlan} from '../../server/canonical-plan.ts';
import {actionSlotSchema} from '../../server/semantic-wire.ts';

const PROVIDERS = [
  'groq_chat',
  'groq_transcription',
  'sarvam',
  'bazaarlink',
  'crustdata_search',
  'olostep_search',
  'olostep_scrape',
];

export function createSyntheticTestLedger(purpose = 'OFFLINE_SYNTHETIC_NO_NETWORK') {
  const id = randomUUID();
  const dir = path.resolve('artifacts/private-provider-budgets');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${id}.json`);
  fs.writeFileSync(
    file,
    JSON.stringify({
      id,
      purpose,
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      limits: Object.fromEntries(
        PROVIDERS.map((provider) => [provider, { calls: 1000, units: 10_000_000, perCall: 100_000 }]),
      ),
      calls: [],
    }),
    { mode: 0o600 },
  );
  return {
    id,
    file,
    cleanup: () => {
      try {
        fs.rmSync(file, { force: true });
      } catch {
        // Ignore cleanup errors on temp synthetic test ledgers
      }
    },
  };
}

/** Test-only harness allowing DB-backed tests to stub provider budgets when fetch is mocked. */
export function applySyntheticTestProviderEnv(
  stubEnv: (name: string, value: string) => void,
  opts: { sarvam?: boolean } = {},
) {
  const ledger = createSyntheticTestLedger();
  stubEnv('VB_PROVIDER_BUDGET_ID', ledger.id);
  stubEnv('VB_SEMANTIC_BUDGET_ID', ledger.id);
  stubEnv('VB_SUPPLIER_BUDGET_ID', ledger.id);
  stubEnv('GROQ_ASSISTANT_ENABLED', 'true');
  stubEnv('GROQ_TRANSLATION_ENABLED', 'true');
  stubEnv('SPONSOR_LIVE_CALLS_ENABLED', 'true');
  if (!process.env.GROQ_API_KEY) stubEnv('GROQ_API_KEY', 'mock-only');
  if (opts.sarvam) {
    stubEnv('SARVAM_SYNTHESIS_ENABLED', 'true');
    stubEnv('TTS_LIVE_CALLS_ENABLED', 'true');
    if (!process.env.SARVAM_API_KEY) stubEnv('SARVAM_API_KEY', 'mock-only');
  }
  return {
    id: ledger.id,
    file: ledger.file,
    cleanup: () => {
      ledger.cleanup();
    },
  };
}

export function isConversationSaveSql(sql: string) {
  return /^\s*(?:WITH\s+saved\s+AS\s*\(\s*)?UPDATE\s+vb\.conversation_sessions\b/i.test(sql);
}

export function canonicalJsonResponse(
  plan: Partial<CanonicalOperationPlan> & Pick<CanonicalOperationPlan, 'primaryIntent' | 'mode'>,
  request: any,
) {
  const canonical=validateCanonicalPlan(plan);
  const stage=request?.response_format?.json_schema?.name;
  if(request?.response_format?.type!=='json_schema'||request.response_format.json_schema.strict!==true)throw Error('Expected strict canonical JSON request');
  let value:unknown;
  if(stage==='vaanibandhu_selection'){
    const {action,schemaVersion,requiresConfirmation,...selection}=canonical;
    value={...selection,...(action?{actionType:action.type}:{})};
  }else if(stage==='vaanibandhu_action_slots'&&canonical.action){
    const allowed=actionSlotSchema(canonical.action.type).shape;
    value=Object.fromEntries(Object.entries(canonical.action.payload).filter(([key])=>key in allowed));
  }else throw Error('Unexpected canonical extraction stage');
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(value)}}]});
}
