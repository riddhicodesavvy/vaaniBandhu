import {spawnSync} from 'node:child_process';
const r=spawnSync(process.execPath,['scripts/start-app-local.mjs','--worker'],{stdio:'inherit',windowsHide:true});process.exitCode=r.status||0;
