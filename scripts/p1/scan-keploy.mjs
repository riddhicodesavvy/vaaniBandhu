import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import {parse} from 'dotenv';
const root='artifacts/p1/docker/recordings';if(!fs.existsSync(root))throw Error('No Docker recording directory');
const env=fs.existsSync('.env')?parse(fs.readFileSync('.env')):{};const sensitive=Object.entries(env).filter(([name,value])=>/KEY|SECRET|TOKEN|PASSWORD|DATABASE_URL/.test(name)&&value.length>10);
const files=[];function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())walk(p);else if(/\.ya?ml$|\.json$/.test(entry.name))files.push(p);}}walk(root);
let redactedHeaders=0;function sanitize(value){if(!value||typeof value!=='object')return;for(const key of Object.keys(value)){if(/^(authorization|proxy-authorization|cookie|set-cookie|x-api-key|api-subscription-key)$/i.test(key)){delete value[key];redactedHeaders++;}else sanitize(value[key]);}}
for(const file of files){if(/\.ya?ml$/.test(file)){const docs=yaml.loadAll(fs.readFileSync(file,'utf8'));for(const doc of docs)sanitize(doc);fs.writeFileSync(file,docs.map(doc=>yaml.dump(doc,{lineWidth:-1,noRefs:true})).join('---\n'));}}
const findings=[];for(const file of files){const text=fs.readFileSync(file,'utf8');for(const [name,value]of sensitive)if(text.includes(value))findings.push({file,kind:'matches '+name});if(/eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*|-----BEGIN (?:RSA )?PRIVATE KEY-----|(?:gsk_|olostep_|cd_)[A-Za-z0-9_-]{24,}|postgres(?:ql)?:\/\/[^\s@]*:[^\s@]+@/.test(text))findings.push({file,kind:'credential signature'});if(/kind:\s*(Postgres|PostgreSQL)/i.test(text))findings.push({file,kind:'Postgres capture should be excluded by passthrough'});}
const result={filesScanned:files.length,redactedHeaders,findings,sensitiveValuesPrinted:false};fs.writeFileSync('artifacts/p1/docker/privacy-scan.json',JSON.stringify(result,null,2));console.log(JSON.stringify({filesScanned:files.length,redactedHeaders,findings:findings.length}));if(!files.length||findings.length)process.exitCode=1;
