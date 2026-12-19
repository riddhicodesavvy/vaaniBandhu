import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {afterEach,expect,it} from 'vitest';
import {prepareArtifactOutput} from '../scripts/security/artifact-output.ts';
const owned:string[]=[];
function fixture(){const base=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'vb-semgrep-path-')));owned.push(base);const workspace=path.join(base,'workspace'),outside=path.join(base,'outside');fs.mkdirSync(workspace);fs.mkdirSync(outside);return {base,workspace,outside};}
afterEach(()=>{for(const base of owned.splice(0)){if(path.dirname(base)!==fs.realpathSync(os.tmpdir())||!path.basename(base).startsWith('vb-semgrep-path-')||fs.realpathSync(base)!==base)throw Error('Refuse unexpected fixture cleanup');fs.rmSync(base,{recursive:true});}});
it('creates only a new ordinary output path and preserves existing result files',()=>{
 const {workspace}=fixture(),output=prepareArtifactOutput('artifacts/security/run',workspace);expect(output).toBe(path.join(workspace,'artifacts/security/run'));
 fs.writeFileSync(path.join(output,'result.json'),'preserve');expect(()=>prepareArtifactOutput(output,workspace)).toThrow('Preserve prior');expect(fs.readFileSync(path.join(output,'result.json'),'utf8')).toBe('preserve');
});
it.each(['artifacts','../outside/run','artifacts-other/run'])('rejects a non-artifact destination %s',input=>{
 const {workspace}=fixture();expect(()=>prepareArtifactOutput(input,workspace)).toThrow('workspace artifacts');
});
it.each(['artifact-root','nested','output'])('rejects a linked %s before writing outside the intended workspace',kind=>{
 const {workspace,outside}=fixture();fs.mkdirSync(path.join(workspace,'artifacts'));
 const link=kind==='artifact-root'?path.join(workspace,'artifacts'):kind==='nested'?path.join(workspace,'artifacts/security'):path.join(workspace,'artifacts/run');
 if(kind==='artifact-root')fs.rmdirSync(link);
 fs.symlinkSync(outside,link,process.platform==='win32'?'junction':'dir');
 const destination=kind==='artifact-root'?'artifacts/run':kind==='nested'?'artifacts/security/run':'artifacts/run';
 expect(()=>prepareArtifactOutput(destination,workspace)).toThrow('Linked or unexpected');expect(fs.readdirSync(outside)).toEqual([]);
});
