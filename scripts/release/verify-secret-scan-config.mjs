import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const root=path.resolve('artifacts/production-release-20261213/scanner-probe-'+Date.now());
fs.mkdirSync(path.join(root,'scripts/eval'),{recursive:true});
const field=['expected','Auth'].join(''),outcome='403_or_refusal';
// This random token is a detector tripwire, never a provider/account credential.
fs.writeFileSync(path.join(root,'scripts/eval/scoring.ts'),`const ${field} = "${outcome}";\nconst API_KEY = "${randomBytes(48).toString('hex')}";\n`,{mode:0o600});
fs.writeFileSync(path.join(root,'unrelated.ts'),`const ${field} = "${outcome}";\n`);
const report=path.join(root,'report.json');
const run=spawnSync('gitleaks',['dir','--config',path.resolve('.gitleaks.toml'),'--redact=100','--report-format=json','--report-path',report,'--ignore-gitleaks-allow','--no-banner','--no-color',root],{encoding:'utf8',windowsHide:true});
fs.writeFileSync(path.join(root,'scanner.log'),String(run.stdout||'')+String(run.stderr||''));
const findings=fs.existsSync(report)?JSON.parse(fs.readFileSync(report,'utf8')):[];
const names=findings.map(f=>String(f.File).replaceAll('\\','/'));
if(run.status!==1||findings.length!==2||names.filter(n=>n.endsWith('/scripts/eval/scoring.ts')).length!==1||names.filter(n=>n.endsWith('/unrelated.ts')).length!==1||findings.some(f=>f.RuleID!=='generic-api-key'))throw Error('The exact enum/path exception did not preserve API-key detection and out-of-path detection');
fs.writeFileSync(path.join(root,'verification.json'),JSON.stringify({passed:true,syntheticOnly:true,findings:findings.length,randomApiKeyStillDetected:true,enumOutsideEvaluatorStillDetected:true,knownEnumOnlyIgnoredInEvaluator:true},null,2));
console.log(JSON.stringify({passed:true,findings:findings.length,root}));
