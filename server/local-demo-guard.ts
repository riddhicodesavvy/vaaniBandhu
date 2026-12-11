import type {Request} from 'express';
import {env} from './config.ts';
import {AppError} from './errors.ts';
export const isLocalDemoIdentity=(uid:string)=>uid.startsWith('vb-manual-sunrise-');
type Environment=Record<string,string|undefined>;
const localHost=(host:string)=>['localhost','127.0.0.1','[::1]'].includes(host.toLowerCase());
export function assertLocalDemoEnvironment(uid:string,settings:Environment=env){
 if(!isLocalDemoIdentity(uid))return;
 if(settings.LOCAL_FICTIONAL_DEMO_ENABLED!=='true'||settings.NODE_ENV==='production'||['VERCEL','NETLIFY','RENDER','RAILWAY_ENVIRONMENT','FLY_APP_NAME','K_SERVICE','WEBSITE_SITE_NAME','AWS_LAMBDA_FUNCTION_NAME','CI'].some(name=>!!settings[name]))throw new AppError(403,'DEMO_LOCAL_ONLY','These fictional demonstration accounts are restricted to direct local testing.');
}
export function assertLocalDemoRequest(uid:string,req:Pick<Request,'headers'|'socket'>,settings:Environment=env){
 assertLocalDemoEnvironment(uid,settings);if(!isLocalDemoIdentity(uid))return;
 const deny=()=>{throw new AppError(403,'DEMO_LOCAL_ONLY','These fictional demonstration accounts are restricted to direct local testing.');};
 if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||''))deny();
 if(['forwarded','x-forwarded-for','x-forwarded-host','x-forwarded-proto','x-real-ip','cf-connecting-ip','cf-ray','fly-client-ip','true-client-ip'].some(name=>req.headers[name]!==undefined))deny();
 try{const host=new URL('http://'+req.headers.host);if(!localHost(host.hostname)||host.username||host.password)deny();const origin=req.headers.origin;if(origin){const parsed=new URL(origin);if(!['http:','https:'].includes(parsed.protocol)||!localHost(parsed.hostname)||parsed.username||parsed.password)deny();}}
 catch{deny();}
}
