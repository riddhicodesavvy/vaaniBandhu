import fs from 'node:fs';
import {env} from '../../server/config.ts';
import {verifyFirebaseIdToken} from '../../infra/firebase-admin.ts';
import {resolvePrincipal} from '../../server/auth.ts';
import {signInEndpoint} from './auth-endpoint.ts';
const isolated=env.NODE_ENV==='test'&&env.VB_RELEASE_TEST_AUTH==='true'&&env.FIREBASE_PROJECT_ID==='demo-vaanibandhu-release';
const directory=isolated?'.secrets/release-multisite':'.secrets/multi-site';
export const multi=JSON.parse(fs.readFileSync(directory+'/state.json','utf8'));
export const demoAccounts=[...JSON.parse(fs.readFileSync(isolated?directory+'/base-accounts.json':'.secrets/manual-demo-accounts.json','utf8')).accounts,...JSON.parse(fs.readFileSync(directory+'/accounts.json','utf8')).accounts];
export const site=(key:string)=>multi.sites.find((s:any)=>s.key===key);
export const at=(offset:number,hour:number)=>new Date(Date.parse(multi.anchorDay+'T00:00:00+05:30')+offset*86400000+hour*3600000).toISOString();
export async function authenticateDemo(key:string,siteKey='courtyard'){
 const a=demoAccounts.find(a=>a.key===key),response=await fetch(signInEndpoint(env.FIREBASE_API_KEY||''),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:a.email,password:a.password,returnSecureToken:true})});if(!response.ok)throw Error('Private demo sign-in failed');const data=await response.json() as any,token=await verifyFirebaseIdToken(data.idToken);return {token:data.idToken,...await resolvePrincipal(token.uid,Number(token.auth_time),{organizationId:multi.organizationId,siteId:site(siteKey).id})};
}
