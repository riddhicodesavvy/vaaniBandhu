import path from 'node:path';
import {createRequire} from 'node:module';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const require=createRequire(import.meta.url);
export function mediaProbePath(settings:NodeJS.ProcessEnv=process.env){
 const configured=settings.FFPROBE_PATH;
 if(configured){
  if(!path.isAbsolute(configured))throw Error('FFPROBE_PATH must be an absolute executable path.');
  return configured;
 }
 if(settings.NODE_ENV==='production'||settings.VERCEL==='1'||settings.VERCEL_ENV)throw Error('A maintained FFPROBE_PATH is required in production.');
 // Existing local fixtures retain their decoder. Production never silently
 // falls back to the legacy npm binary; its image supplies a pinned build.
 return (require('ffprobe-static') as {path:string}).path;
}
export function checkProbeVersion(output:string){
 const version=/^ffprobe version (\d+)\.(\d+)(?:\.|[-\s])/m.exec(output);
 if(!version||Number(version[1])<9||(Number(version[1])===9&&Number(version[2])<1))throw Error('Production FFprobe must be a supported release at least 9.1.');
 return version[1]+'.'+version[2];
}
export async function checkMediaProbe(){
 const {stdout}=await promisify(execFile)(mediaProbePath(),['-version'],{timeout:5000,maxBuffer:16384,windowsHide:true});
 return checkProbeVersion(stdout);
}
