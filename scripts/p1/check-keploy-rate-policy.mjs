import fs from 'node:fs';
import yaml from 'js-yaml';
const root='artifacts/p1/docker/recordings/keploy/reports';
const checks=[];
// Capture traffic originates in the fixture client container; Keploy replay
// originates at loopback. Only client partition and rolling counters may vary.
for(const run of fs.readdirSync(root))for(const file of fs.readdirSync(root+'/'+run).filter(f=>f.endsWith('-report.yaml'))){const r=yaml.load(fs.readFileSync(root+'/'+run+'/'+file,'utf8'));for(const test of r.tests){for(const header of test.result.headers_result||[]){if(header.actual?.key!=='Ratelimit-Policy')continue;const canonical=v=>JSON.stringify(v).replace(/pk=:[A-Za-z0-9+/=_-]+:/g,'pk=:CLIENT:');if(canonical(header.expected.value)!==canonical(header.actual.value))throw Error('Rate policy limit/window changed: '+test.test_case_id);checks.push({run,test:test.test_case_id,policyLimitsAndWindowsMatch:true});}}}
if(!checks.length)throw Error('No rate policies verified');fs.writeFileSync('artifacts/p1/docker/rate-policy-proof.json',JSON.stringify({checks},null,2));console.log(checks.length+' recorded/replayed rate policies retain identical limits and windows.');
