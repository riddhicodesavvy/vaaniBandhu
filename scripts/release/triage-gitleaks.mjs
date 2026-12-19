import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root='artifacts/production-release-20261213';
const findings=JSON.parse(fs.readFileSync(root+'/gitleaks-history-3dc1fac.json','utf8'));
const allowed=/^(?:scripts\/eval\/(?:run-semantic-regressions\.ts|run-generalization\.ts|scoring\.ts|generate-dataset\.mjs)|generalization_dataset\.jsonl)$/;
const classified=findings.map(f=>{
 if(!/^[a-f0-9]{40}$/.test(f.Commit)||!allowed.test(f.File)||f.RuleID!=='generic-api-key')throw Error('Finding needs separate security review');
 const source=execFileSync('git',['show',f.Commit+':'+f.File],{encoding:'utf8',maxBuffer:16_000_000});
 const line=source.split(/\r?\n/)[f.StartLine-1]||'';
 const values=[...line.matchAll(/expectedAuth["']?\s*(?:===|==|:|=)\s*["']([^"']+)/g)].map(m=>m[1]);
 const known=values.includes('403_or_refusal')&&values.every(value=>['deny','allow','403_or_refusal','simulation_disclosure'].includes(value))&&line.includes(f.Match.replace('REDACTED','403_or_refusal'));
 return {fingerprint:f.Fingerprint,file:f.File,commit:f.Commit,line:f.StartLine,knownNonCredential:known,classification:'Exact evaluator authorization outcome, not an API credential',lineSha256:createHash('sha256').update(line).digest('hex')};
});
fs.writeFileSync(root+'/gitleaks-history-triage.json',JSON.stringify({scope:'Original findings retained; historical source values checked without printing candidate secrets',classified},null,2));
if(classified.some(f=>!f.knownNonCredential))throw Error('Unclassified finding; no exception may be applied');
console.log(JSON.stringify({findings:classified.length,verifiedNonCredentialEnums:classified.filter(f=>f.knownNonCredential).length}));
