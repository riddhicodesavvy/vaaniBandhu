import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import {afterAll,vi} from 'vitest';
vi.mock('pg',async original=>{
 const actual=await original<any>(),pg=actual.default||actual;
 const denied=(args:any[])=>{const error=Object.assign(new Error('OFFLINE_NETWORK_BLOCKED: PostgreSQL requires the isolated integration harness'),{code:'OFFLINE_NETWORK_BLOCKED'});const callback=args.find(value=>typeof value==='function');if(callback){queueMicrotask(()=>callback(error));return;}return Promise.reject(error);};
 class Pool extends pg.Pool{connect(...args:any[]){return denied(args);}query(...args:any[]){return denied(args);}}
 class Client extends pg.Client{connect(...args:any[]){return denied(args);}query(...args:any[]){return denied(args);}}
 return {...actual,default:{...pg,Pool,Client},Pool,Client};
});

// Original assertions run unchanged. Real networking is forbidden; reservations
// for mocked provider transports use a separate synthetic ledger, never an
// operator allowance. This is not evidence of live integrations or real LLMs.
const blocked=()=>{throw Object.assign(new Error('OFFLINE_NETWORK_BLOCKED: this suite requires a separately isolated integration run'),{code:'OFFLINE_NETWORK_BLOCKED'});};
globalThis.fetch=blocked as typeof fetch;
net.Socket.prototype.connect=blocked as typeof net.Socket.prototype.connect;
http.request=blocked as typeof http.request;http.get=blocked as typeof http.get;
https.request=blocked as typeof https.request;https.get=blocked as typeof https.get;
(globalThis as any)[Symbol.for('vaanibandhu.offlineNetworkBlocked')]=true;
process.env.VB_OFFLINE_VERIFICATION='true';
const id=crypto.randomUUID(),directory=path.resolve('artifacts/private-provider-budgets'),file=path.join(directory,id+'.json');
fs.mkdirSync(directory,{recursive:true});
const providers=['groq_chat','groq_transcription','sarvam','bazaarlink','crustdata_search','olostep_search','olostep_scrape'];
fs.writeFileSync(file,JSON.stringify({id,purpose:'OFFLINE_SYNTHETIC_NO_NETWORK',expiresAt:new Date(Date.now()+3600000).toISOString(),limits:Object.fromEntries(providers.map(provider=>[provider,{calls:1000,units:10000000,perCall:100000}])),calls:[]}),{mode:0o600});
process.env.VB_PROVIDER_BUDGET_ID=id;process.env.VB_SEMANTIC_BUDGET_ID=id;process.env.VB_SUPPLIER_BUDGET_ID=id;
for(const key of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','GROQ_TRANSCRIPTION_ENABLED','SARVAM_SYNTHESIS_ENABLED','BAZAARLINK_FALLBACK_ENABLED','SPONSOR_LIVE_CALLS_ENABLED','TELEGRAM_OUTBOUND_ENABLED'])process.env[key]='false';
// Mock HTTP transports must reach their assertions, while the independent
// TCP/HTTP guard and stripped credentials still forbid real provider I/O.
if(process.env.VB_OFFLINE_MOCK_PROVIDERS==='true')for(const key of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','GROQ_TRANSCRIPTION_ENABLED','SARVAM_SYNTHESIS_ENABLED','SPONSOR_LIVE_CALLS_ENABLED'])process.env[key]='true';
process.env.LOCAL_FICTIONAL_DEMO_ENABLED='true';
// An accidental database attempt must not even target the shared project.
process.env.DATABASE_URL='postgresql://offline@127.0.0.1:1/offline';
process.env.APP_DATABASE_URL='postgresql://vb_runtime@127.0.0.1:1/offline';
afterAll(()=>{if(fs.existsSync(file))fs.unlinkSync(file);});
