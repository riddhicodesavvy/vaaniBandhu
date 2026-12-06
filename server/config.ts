import 'dotenv/config';
import fs from 'node:fs';
export const env=process.env;
export const ssl={rejectUnauthorized:true,...(env.SUPABASE_SSL_ROOT_CERT?{ca:fs.readFileSync(env.SUPABASE_SSL_ROOT_CERT,'utf8')}:{})};
export function runtimeConnection(){
 if(!env.APP_DATABASE_URL)throw new Error('APP_DATABASE_URL required; run the additive migration setup first.');
 const url=new URL(env.APP_DATABASE_URL);
 if(url.username!=='vb_runtime')throw new Error('Application database must use the restricted runtime role.');
 return env.APP_DATABASE_URL;
}
export function publicFirebaseConfig(){return {apiKey:env.FIREBASE_API_KEY,appId:env.FIREBASE_APP_ID,authDomain:env.FIREBASE_AUTH_DOMAIN,projectId:env.FIREBASE_PROJECT_ID};}
