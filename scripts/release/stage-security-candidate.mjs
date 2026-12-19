import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const tag=process.argv[2];if(!tag||!/^[a-z0-9-]+$/.test(tag))throw Error('Unique security candidate tag required');
const workspace=fs.realpathSync('.'),root=path.resolve('artifacts/production-release-20261213/security-'+tag),snapshot=path.join(root,'source');
if(fs.existsSync(root))throw Error('Preserve the existing security candidate/report');
const files=[...new Set(execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean))].sort();
const manifest=[];fs.mkdirSync(snapshot,{recursive:true});
for(const file of files){
 if(!fs.existsSync(file))continue;
 if(/(?:^|\/)(?:\.git|\.secrets|artifacts|node_modules|dist|\.vercel)(?:\/|$)/.test(file)||/(?:^|\/)\.env(?:$|\.)/.test(file)&&!file.endsWith('.example'))throw Error('Private/generated path in publication candidate: '+file);
 const source=fs.realpathSync(file),target=path.resolve(snapshot,file);
 if(!source.startsWith(workspace+path.sep)||!target.startsWith(snapshot+path.sep)||!fs.lstatSync(file).isFile())throw Error('Unexpected candidate source path');
 fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(source,target);
 manifest.push({file,sha256:createHash('sha256').update(fs.readFileSync(source)).digest('hex')});
}
fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify({at:new Date().toISOString(),head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),scope:'Current tracked/unignored source snapshot,not a deployment or complete release acceptance;Git history is scanned separately',files:manifest,sourceAggregate:createHash('sha256').update(JSON.stringify(manifest)).digest('hex')},null,2));
console.log(JSON.stringify({root,files:manifest.length}));
