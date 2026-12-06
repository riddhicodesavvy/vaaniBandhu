import fs from 'node:fs';import path from 'node:path';
export function artifact(value:string){if(process.env.VB_AUDIT_ISOLATED!=='true')return value;const mapped=value.replace(/^artifacts\/v2\//,process.env.VB_AUDIT_OUTPUT?process.env.VB_AUDIT_OUTPUT+'/':'artifacts/p0-audit/browser/');fs.mkdirSync(path.dirname(mapped),{recursive:true});return mapped;}
