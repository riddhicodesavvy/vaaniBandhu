import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root='artifacts/architecture-verification-20261211';
const inventory=JSON.parse(fs.readFileSync(path.join(root,'source-branch-call-inventory.json')));
const classifications={
 classifyVoiceIntent:'Dormant compatibility classifier: no server imports or application callers. Audit/test CLI callers remain.',
 session:'Conversation lookup, scope checks and generation reservation; no language classification.',
 translateCompletion:'Presentation-only provider call; no executable tools. Separate accounted reservation.',
 validatePlan:'Dormant compatibility tool parser: exported for legacy tests; no application callers.',
 verifiedRead:'Explicit structured read enum from authenticated HTTP/UI controls, not natural-language interpretation.',
 translate:'Presentation translation and protected-fact validation, not intent routing.',
 readAloud:'Explicit read/presentation route with schema and source checks, not intent routing.',
 previewDraft:'Exact draft presentation, recording bindings and translated summary; no natural-language intent routing.',
 voiceTurnImpl:'Application turn entry. Whole-utterance yes/cancel/recovery controls only; all other text returns through the canonical interpreter and typed dispatcher.',
};
const branches=inventory.branches.map(branch=>({...branch,classification:classifications[branch.owner]||'UNCLASSIFIED'}));
if(branches.some(branch=>branch.classification==='UNCLASSIFIED'))throw Error('An audited branch has no reachability classification');
const server=fs.readdirSync('server',{recursive:true}).filter(file=>String(file).endsWith('.ts')).map(file=>'server/'+String(file).replaceAll('\\','/'));
const patterns=['canonicalRead','classifyVoiceIntent','interpretRequest','deterministicRequest','latestTurn','financialRead','operationalRead','compoundRead','supplierVoice','leaveVoicePlan'];
const references=[];
for(const file of server){const lines=fs.readFileSync(file,'utf8').split(/\r?\n/);lines.forEach((text,index)=>{for(const symbol of patterns)if(new RegExp('\\b'+symbol+'\\b').test(text))references.push({file,line:index+1,symbol,text:text.slice(0,350)});});}
const graph=`flowchart TD
  HTTP[Authenticated API voice turn] --> Turn[voiceTurn]
  TG[Telegram receipt handler] --> Turn
  Turn --> Control{Whole utterance control?}
  Control -->|yes/cancel/recover| Binding[Exact actor/session/version/hash binding]
  Control -->|other text| Budget[Explicit semantic ledger reservation]
  Budget --> Groq[Single canonical Groq interpreter]
  Groq --> Schema[CanonicalOperationPlan validation]
  Schema --> Privacy[Whole-plan role and privacy gate]
  Privacy --> Resolve[Authorized sites, identities and typed temporal bounds]
  Resolve --> Compound[Independent child scope preflight]
  Compound --> Finance[Typed financial and agreement reads]
  Compound --> Operational[Typed attendance/task/leave/availability reads]
  Resolve --> Prepare[Typed action, leave or procurement preparation]
  Prepare --> Preview[Confirmation preview only]
  Preview --> Binding
  Binding --> Commit[Idempotent confirmed domain transaction]
  Finance --> RLS[Scoped restricted runtime SQL and RLS]
  Operational --> RLS
  Commit --> RLS
  RLS --> Cards[Grounded responses and typed result cards]
  Cards --> Presentation[Separately budgeted presentation translation/speech]
  Legacy[Archived regex classifiers and English round-trip helpers] -. no application call edge .-> Archived[Legacy tests and CLI evaluations]
`;
const locate=(file,needle)=>({file,line:fs.readFileSync(file,'utf8').split(/\r?\n/).findIndex(line=>line.includes(needle))+1});
const roots=[
 {root:'Regex-first natural-language interception',status:'REMOVED from application turn entry; archived classifiers remain',references:[locate('server/voice.ts','if (!explicitCancel'),locate('server/voice-intents.ts','export function classifyVoiceIntent')]},
 {root:'Typed plan serialized to English and reparsed',status:'NO application canonicalRead callers; definition and legacy unit-test callers remain',references:[locate('server/semantic-request.ts','export function canonicalRead'),locate('server/canonical-orchestrator.ts','financialReadTyped(p')]},
 {root:'Split-brain interpretation',status:'Single application default; duplicate archived schema/provider still exists for old CLI/tests',references:[locate('server/voice.ts','options?.interpreter || groqCanonicalInterpreter'),locate('server/semantic-provider.ts','export async function interpretRequest')]},
 {root:'Actual multilingual semantic correctness',status:'UNRESOLVED: previous accounted live calls failed schema or business intent; current prompt has no authorized live retest',references:[locate('server/canonical-orchestrator.ts','export async function groqCanonicalInterpreter')]},
 {root:'Generic action reference coverage',status:'PARTIAL: tasks, manual worker focus and attendance are resolved; leave/allocation/handover references still depend on supplied typed IDs and require further workflow coverage',references:[locate('server/canonical-actions.ts',"if('attendanceId'"),locate('server/canonical-actions.ts',"if('taskId'")]},
 {root:'Original mandatory suite closure',status:'UNRESOLVED: retained failures/blocked integration and stale fixture contracts; assertions were not weakened',references:[{file:'artifacts/architecture-verification-20261211/original-offline-all-20261212-mock-transport.json',line:1}]},
 {root:'Authenticated browser reliability and full workflows',status:'PARTIAL: all roles reached across read-only runs; intermittent 15-second workspace failures, loading captures and blocked translation; no semantic/mutation browser closure',references:[{file:'artifacts/architecture-verification-20261211/browser-readonly-rerun/results.json',line:1}]},
 {root:'Concurrency and broad financial reconciliation',status:'UNVERIFIED beyond current serial rollback fixture; original integration suites need compliant isolated execution',references:[{file:'tests/canonical-isolated-rollback.vitest.ts',line:6}]},
];
fs.writeFileSync(path.join(root,'dependency-graph.mmd'),graph);
fs.writeFileSync(path.join(root,'source-reachability-audit.json'),JSON.stringify({at:new Date().toISOString(),head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),sourceHashes:server.map(file=>({file,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')})),method:'Compiler AST branch inventory plus manual function/caller tracing; not an automatic proof of all program behavior',branchCount:branches.length,branches,references,roots,flagInventory:inventory.flags,configuration:{VB_CANONICAL_ORCHESTRATOR:'Retired; cannot enable legacy routing',GROQ_ASSISTANT_ENABLED:'false blocks canonical provider before network',VB_SEMANTIC_BUDGET_ID:'Mandatory explicit valid ledger',VB_PROVIDER_BUDGET_ID:'Mandatory for paid presentation calls',VB_SUPPLIER_BUDGET_ID:'Mandatory for paid supplier calls',syntheticOfflineLedger:'Requires offline mode and hard network-block marker; cannot authorize ordinary live operations'}},null,2));
console.log(JSON.stringify({branches:branches.length,unclassified:0,unresolvedOrPartial:roots.filter(root=>/UNRESOLVED|PARTIAL|UNVERIFIED/.test(root.status)).length}));
