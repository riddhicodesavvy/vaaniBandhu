import fs from 'node:fs';
import yaml from 'js-yaml';
const root='artifacts/p1/docker/recordings/keploy/reports';
const summary=[];
for(const run of fs.readdirSync(root))for(const file of fs.readdirSync(root+'/'+run).filter(f=>f.endsWith('-report.yaml'))){const r=yaml.load(fs.readFileSync(root+'/'+run+'/'+file,'utf8'));summary.push({run,set:r.name,status:r.status,passed:r.success,failed:r.failure,total:r.total,tests:r.tests.map(t=>({id:t.test_case_id,status:t.status,http:t.result.status_code,headerDifferences:t.result.headers_result?.filter(x=>!x.normal).map(x=>({key:x.actual?.key,expected:x.expected?.value,actual:x.actual?.value})),bodyDifferences:t.result.body_result?.filter(x=>!x.normal)}))});}
fs.writeFileSync('artifacts/p1/docker/replay-summary.json',JSON.stringify(summary,null,2));
for(const row of summary)console.log(JSON.stringify(row));
