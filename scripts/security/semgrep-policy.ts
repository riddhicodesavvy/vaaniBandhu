/** Refine one upstream transport detector; no rule/path/severity is disabled. */
export const transportRuleId='typescript.react.security.react-insecure-request.react-insecure-request';
export const upstreamTransportRegex='^([Hh][Tt][Tt][Pp]:\\/\\/(?!localhost).*)';
export const scopedTransportRegex='^([Hh][Tt][Tt][Pp]:\\/\\/(?!(?:[Ll][Oo][Cc][Aa][Ll][Hh][Oo][Ss][Tt]|127\\.0\\.0\\.1|\\[::1\\])(?::[0-9]+)?(?:/|$)).*)';
export function refineSemgrepPack(input:unknown){
 if(!input||typeof input!=='object'||!Array.isArray((input as any).rules))throw Error('Invalid pinned rule pack');
 const config=structuredClone(input) as {rules:Record<string,any>[]};let changed=0;
 for(const rule of config.rules){
  if(rule.id!==transportRuleId)continue;
  const clauses=rule.patterns?.filter((clause:any)=>clause['metavariable-regex']?.metavariable==='$URL');
  if(changed||clauses?.length!==1||clauses[0]['metavariable-regex'].regex!==upstreamTransportRegex)throw Error('Upstream HTTP detector changed; review required');
  clauses[0]['metavariable-regex'].regex=scopedTransportRegex;changed++;
 }
 return {config,changed};
}
