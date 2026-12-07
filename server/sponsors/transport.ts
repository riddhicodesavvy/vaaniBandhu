import {randomUUID} from 'node:crypto';
import {env} from '../config.ts';
import {transaction,type Principal} from '../db.ts';
import {hash} from '../idempotency.ts';
import {AppError,requireCondition} from '../errors.ts';
import {boundedJson} from './security.ts';
import {reserveSupplierProvider} from '../provider-budget.ts';
import fs from 'node:fs';
function trace(value:unknown){if(env.SPONSOR_DIAGNOSTICS_PATH)fs.appendFileSync(env.SPONSOR_DIAGNOSTICS_PATH,JSON.stringify(value)+'\n');}
export type Provider='crustdata'|'olostep';
export type ProviderResult={data:any;cached:boolean;retrievedAt:string;httpStatus:number;creditsUsed:number|null};
export interface SponsorStore{reserve(provider:Provider,endpoint:string,key:string):Promise<{cached?:ProviderResult;id?:string}>;finish(id:string,provider:Provider,endpoint:string,key:string,result:ProviderResult|null,error:string|null,latency:number):Promise<void>}
export function providerError(status:number){const code=status===401?'SPONSOR_INVALID_CREDENTIALS':status===402?'SPONSOR_QUOTA_EXHAUSTED':status===404?'PROVIDER_NOT_FOUND':status===403?'SPONSOR_ACCESS_DENIED':status===429?'SPONSOR_RATE_LIMITED':'SPONSOR_UNAVAILABLE';return new AppError(503,code,status===402?'Supplier research credits are unavailable. Existing saved results remain available.':status===429?'Supplier research is rate limited. Retry later.':'Supplier research is temporarily unavailable.',status===429||status>=500);}
export const setting=(name:string,fallback:number,max:number)=>{const n=Number(env[name]);return Number.isSafeInteger(n)&&n>=0?Math.min(n,max):fallback;};
export class PostgresSponsorStore implements SponsorStore{
 constructor(private p:Principal){}
 async reserve(provider:Provider,endpoint:string,key:string){return transaction(this.p,async db=>{
  requireCondition(this.p.role==='contractor'&&this.p.siteId,403,'CONTRACTOR_REQUIRED','Only site contractors can research suppliers.');
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['sponsor:'+this.p.organizationId+':'+provider]);
  const row=(await db.query('SELECT *,expires_at>now() AS cache_fresh,lease_until>now() AS leased FROM vb.sponsor_cache WHERE organization_id=$1 AND site_id=$2 AND provider=$3 AND endpoint=$4 AND request_hash=$5',[this.p.organizationId,this.p.siteId,provider,endpoint,key])).rows[0];
  if(row?.result&&row.cache_fresh)return {cached:{...row.result,cached:true} as ProviderResult};
  requireCondition(!row||!row.leased,409,'SPONSOR_REQUEST_IN_PROGRESS','This supplier request is already in progress.');
  const used=(await db.query("SELECT count(*)::int n FROM vb.sponsor_requests WHERE organization_id=$1 AND provider=$2 AND created_at>=date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'",[this.p.organizationId,provider])).rows[0].n;
  const cap=setting(provider==='crustdata'?'CRUSTDATA_DAILY_REQUEST_LIMIT':'OLOSTEP_DAILY_REQUEST_LIMIT',8,50);requireCondition(used<cap,429,'SPONSOR_BUDGET_REACHED','The daily supplier research request budget has been reached.');
  const id=randomUUID();await db.query("INSERT INTO vb.sponsor_requests(id,organization_id,site_id,actor_id,provider,endpoint,request_hash,state) VALUES($1,$2,$3,$4,$5,$6,$7,'reserved')",[id,this.p.organizationId,this.p.siteId,this.p.id,provider,endpoint,key]);
  await db.query("INSERT INTO vb.sponsor_cache(organization_id,site_id,provider,endpoint,request_hash,lease_until) VALUES($1,$2,$3,$4,$5,now()+interval '90 seconds') ON CONFLICT(organization_id,site_id,provider,endpoint,request_hash) DO UPDATE SET lease_until=excluded.lease_until",[this.p.organizationId,this.p.siteId,provider,endpoint,key]);return {id};
 });}
 async finish(id:string,provider:Provider,endpoint:string,key:string,result:ProviderResult|null,error:string|null,latency:number){await transaction(this.p,async db=>{
  await db.query("UPDATE vb.sponsor_requests SET state=$1,http_status=$2,credits_used=$3,latency_ms=$4,safe_error=$5,finished_at=now() WHERE id=$6",[result?'succeeded':['SPONSOR_TIMEOUT','SPONSOR_NETWORK_UNAVAILABLE'].includes(error||'')?'uncertain':'failed',result?.httpStatus??null,result?.creditsUsed??null,Math.round(latency),error,id]);
  await db.query("UPDATE vb.sponsor_cache SET result=$1,expires_at=now()+($2*interval '1 second'),lease_until=now() WHERE organization_id=$3 AND site_id=$4 AND provider=$5 AND endpoint=$6 AND request_hash=$7",[result?JSON.stringify(result):null,result?setting('SPONSOR_CACHE_TTL_SECONDS',21600,86400):0,this.p.organizationId,this.p.siteId,provider,endpoint,key]);
 });}
}
export class SponsorTransport{
 private calls=0;
 constructor(private store:SponsorStore,private send:typeof fetch=fetch,private keys={crustdata:env.CRUSTDATA_API_KEY,olostep:env.OLOSTEP_API_KEY}){}
 async request(provider:Provider,endpoint:string,body?:unknown):Promise<ProviderResult>{
  requireCondition(/^\/(company\/search|scrapes(?:\/[a-zA-Z0-9_-]+)?|searches(?:\/[a-zA-Z0-9_-]+)?|answers(?:\/[a-zA-Z0-9_-]+)?|retrieve(?:\?[^#]*)?)$/.test(endpoint),400,'UNSUPPORTED_PROVIDER_ENDPOINT','Unsupported supplier provider operation.');
  requireCondition(this.keys[provider],503,'SPONSOR_NOT_CONFIGURED','Supplier research provider is not configured.');
  requireCondition(env.SPONSOR_LIVE_CALLS_ENABLED!=='false',503,'SPONSOR_LIVE_DISABLED','Live supplier research is disabled. Open saved evidence or obtain a separate bounded research authorization.');
  const key=hash({endpoint,body:body??null}),reserved=await this.store.reserve(provider,endpoint,key);if(reserved.cached){trace({provider,endpoint,parameters:body,sent:false,cached:true,httpStatus:reserved.cached.httpStatus});return reserved.cached;}
  const started=performance.now();let result:ProviderResult|null=null,errorCode:string|null=null,sent=false,httpStatus:number|null=null;
  try{requireCondition(this.calls++<setting('SPONSOR_MAX_REQUESTS_PER_RESEARCH',5,10),429,'SPONSOR_RUN_BUDGET_REACHED','This research request reached its provider budget.');await reserveSupplierProvider(provider==='crustdata'?'crustdata_search':endpoint==='/searches'?'olostep_search':'olostep_scrape',provider==='crustdata'?Number((body as any)?.limit||3):1);sent=true;const response=await this.send((provider==='crustdata'?'https://api.crustdata.com':'https://api.olostep.com/v1')+endpoint,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+this.keys[provider],'Content-Type':'application/json',...(provider==='crustdata'?{'x-api-version':'2025-11-01'}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(setting('SPONSOR_TIMEOUT_MS',45000,60000))});httpStatus=response.status;if(!response.ok){await response.body?.cancel();throw providerError(response.status);}const data=await boundedJson(response);requireCondition(!data.error,502,'PROVIDER_RESPONSE_ERROR','Supplier research returned an error rather than search results.');const credits=response.headers.get('x-credits-used')??data.credits_consumed??data.result?.credits_consumed;result={data,cached:false,retrievedAt:new Date().toISOString(),httpStatus:response.status,creditsUsed:credits===null||credits===undefined?null:Number.isFinite(Number(credits))?Number(credits):null};return result;
  }catch(error){const safe=error instanceof AppError?error:error instanceof Error&&['AbortError','TimeoutError'].includes(error.name)?new AppError(503,'SPONSOR_TIMEOUT','Supplier research timed out. No automatic retry was made.',true):new AppError(503,'SPONSOR_NETWORK_UNAVAILABLE','Supplier research could not connect or complete a verified connection. No automatic retry was made.',true);errorCode=safe.code;throw safe;}finally{trace({provider,endpoint,parameters:body,sent,cached:false,httpStatus,errorCode,latencyMs:Math.round(performance.now()-started),candidates:result?.data?.companies?.length??result?.data?.result?.links?.length??null});await this.store.finish(reserved.id!,provider,endpoint,key,result,errorCode,performance.now()-started);}
 }
}
