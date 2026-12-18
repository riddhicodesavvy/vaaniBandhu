import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';

const result=await build({entryPoints:{api:'server/main.ts',worker:'server/worker.ts'},outdir:'dist-server',outExtension:{'.js':'.mjs'},bundle:true,platform:'node',target:'node24',format:'esm',packages:'external',metafile:true,sourcemap:false,logLevel:'info'});
const digest=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const inputs=Object.keys(result.metafile.inputs).sort();
if(inputs.some(file=>/(?:^|\/)(?:artifacts|tests|\.secrets)(?:\/|$)|indic-parler|\.py$/.test(file)))throw Error('Private, fixture or optional Python input in runtime bundle');
const outputs=Object.keys(result.metafile.outputs).sort();
const report={createdAt:new Date().toISOString(),checkpoint:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tool:JSON.parse(fs.readFileSync('node_modules/esbuild/package.json')).version,inputs:inputs.map(file=>({file,sha256:digest(file)})),outputs:outputs.map(file=>({file:path.basename(file),sha256:digest(file)})),externalImports:[...new Set(Object.values(result.metafile.outputs).flatMap(output=>output.imports.filter(item=>item.external).map(item=>item.path)))].sort(),scope:'Compiled API and persistent worker only;not a hosted deployment or durability certification'};
fs.writeFileSync('dist-server/manifest.json',JSON.stringify(report,null,2));
console.log(`Built ${outputs.length} runtime entrypoints from ${inputs.length} source files.`);
