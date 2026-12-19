import 'dotenv/config';
import fs from 'node:fs';
export const env=process.env;
export const ssl={rejectUnauthorized:true,...(env.SUPABASE_SSL_ROOT_CERT?{ca:fs.readFileSync(env.SUPABASE_SSL_ROOT_CERT,'utf8')}:{})};
export function isProjectSessionPooler(connectionString:string,supabaseUrl:string|undefined){
 try{
  const url=new URL(connectionString),projectRef=supabaseUrl?new URL(supabaseUrl).hostname.split('.')[0]:undefined;
  return !!projectRef&&['postgres:','postgresql:'].includes(url.protocol)&&url.hostname.endsWith('.pooler.supabase.com')&&url.port==='5432'&&url.username==='vb_runtime.'+projectRef;
 }catch{return false;}
}
export function runtimeConnection(){
 if(!env.APP_DATABASE_URL)throw new Error('APP_DATABASE_URL required; run the additive migration setup first.');
 const url=new URL(env.APP_DATABASE_URL);
 // Supavisor encodes routing in the username; the underlying SQL role remains
 // vb_runtime. Accept only this project's authenticated session-pooler route.
 const sessionPooler=isProjectSessionPooler(env.APP_DATABASE_URL,env.SUPABASE_URL);
 if(url.username!=='vb_runtime'&&!sessionPooler)throw new Error('Application database must use the restricted runtime role.');
 return env.APP_DATABASE_URL;
}
export function publicFirebaseConfig(){return {apiKey:env.FIREBASE_API_KEY,appId:env.FIREBASE_APP_ID,authDomain:env.FIREBASE_AUTH_DOMAIN,projectId:env.FIREBASE_PROJECT_ID};}
export function publicAuthEmulatorUrl(){
 if(env.NODE_ENV!=='test'||env.VB_RELEASE_TEST_AUTH!=='true'||env.FIREBASE_PROJECT_ID!=='demo-vaanibandhu-release'||env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099')return undefined;
 const database=new URL(env.APP_DATABASE_URL||'invalid:');
 return database.hostname==='127.0.0.1'&&database.port==='65434'&&database.pathname==='/vb_release_20261213'&&database.username==='vb_runtime'?'http://127.0.0.1:9099':undefined;
}
