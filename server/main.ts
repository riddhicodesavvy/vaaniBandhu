import {expireSourceFiles} from './source-recordings.ts';
import {createApi} from './api.ts';
import {closePool} from './db.ts';
import {env} from './config.ts';
import {apiListener} from './runtime-config.ts';
import {firebaseAdminAuth} from '../infra/firebase-admin.ts';
import {checkMediaProbe} from './media-probe.ts';
if(env.NODE_ENV==='production'&&env.LOCAL_FICTIONAL_DEMO_ENABLED==='true')throw new Error('LOCAL_FICTIONAL_DEMO_ENABLED cannot be true in production.');
if(env.NODE_ENV==='production'){firebaseAdminAuth();await checkMediaProbe();}
const {host,port}=apiListener();
const server=createApi().listen(port,host,()=>console.log(`VaaniBandhu API listening on port ${port}.`));
server.requestTimeout=60000;server.headersTimeout=10000;
const cleanup=setInterval(()=>void expireSourceFiles().catch(()=>console.error('Recording retention cleanup failed.')),3600000);cleanup.unref();void expireSourceFiles().catch(()=>{});
const stop=()=>{clearInterval(cleanup);server.close(()=>{void closePool().finally(()=>process.exit(0));});};
process.on('SIGTERM',stop);process.on('SIGINT',stop);
server.on('error',()=>{console.error('API listener unavailable; check port and configuration.');process.exitCode=1;});
