import {timed} from './request-timing.ts';
import {backgroundDatabaseWork,BackgroundAdmission} from './db-priority.ts';
import pg,{type PoolClient} from 'pg';
// SQL DATE is a calendar day, not a local-midnight instant. Keep its wire date
// intact across server/browser timezones and persisted idempotency responses.
pg.types.setTypeParser(1082,value=>value);
import {runtimeConnection,ssl,isProjectSessionPooler,env} from './config.ts';
import {verifiedDatabaseTransport} from './database-transport.ts';
import {AppError} from './errors.ts';
export type Db=PoolClient;
export type Principal={id:string;firebaseUid:string;organizationId:string;siteId:string|null;facilityId:string|null;role:'contractor'|'worker'|'hospital';locale:'en'|'hi'|'bn'|'ta';authTime:number;displayName?:string;organizationName?:string;name?:string;timezone?:string;customerService?:{serviceStatus:'pilot'|'suspended';providerAccessEnabled:boolean}|null};
let instance:pg.Pool|undefined;
let backgroundAdmission:BackgroundAdmission|undefined;
export function pool(){if(!instance){const configured=Number(process.env.DB_POOL_MAX||4);if(!Number.isInteger(configured)||configured<1||configured>10)throw new Error('DB_POOL_MAX must be an integer from 1 to 10.');instance=new pg.Pool({connectionString:runtimeConnection(),ssl,max:configured,connectionTimeoutMillis:10000,idleTimeoutMillis:60000,application_name:'vaanibandhu-runtime',statement_timeout:15000,keepAlive:true,keepAliveInitialDelayMillis:10000});instance.on('connect',client=>{client.on('error',()=>{console.error('A database connection closed; any interrupted transaction must be retried with its original idempotency key.');});});instance.on('error',()=>{console.error('An idle database connection closed; the pool will reconnect for subsequent requests.');});}return instance;}
export async function acquireConnection(){
 const currentPool=pool();
 // Admit record reads before entering pg's FIFO, leaving one existing slot for
 // interactive authentication and commands. Each checkout retains its RLS setup.
 const releaseAdmission=backgroundDatabaseWork()?await (backgroundAdmission??=new BackgroundAdmission(Math.max(1,currentPool.options.max!-1))).acquire():undefined;
 try{const client=await currentPool.connect();if(releaseAdmission){const release=client.release.bind(client);client.release=(error?:Error|boolean)=>{try{release(error);}finally{releaseAdmission();}};}return client;}
 catch(error){releaseAdmission?.();if(error instanceof Error&&/timeout exceeded when trying to connect|connection terminated due to connection timeout/i.test(error.message))throw new AppError(503,'DATABASE_UNAVAILABLE','The workspace database is busy. Wait briefly and retry the same action.',true);throw error;}
}
export async function transaction<T>(principal:Principal|null,work:(db:Db)=>Promise<T>,service=false):Promise<T>{
 const db=await timed('db.acquire',acquireConnection);let broken=false;
 try{
  const settings=[['app.actor_id',principal?.id||''],['app.firebase_uid',principal?.firebaseUid||''],['app.organization_id',principal?.organizationId||''],['app.service',service?'true':'false'],['app.site_id',principal?.siteId||''],['app.facility_id',principal?.facilityId||'']];
  // A single simple-protocol batch executes BEGIN and scope setup in order.
  // pg.escapeLiteral quotes every value; no generated identifiers or user SQL.
  await db.query('BEGIN; SELECT '+settings.map(([key,value])=>'set_config('+pg.escapeLiteral(key)+','+pg.escapeLiteral(value)+',true)').join(','));
  const result=await timed('db.business',()=>work(db));await db.query('COMMIT');return result;
 }catch(error){try{await db.query('ROLLBACK');}catch{broken=true;}throw error;}finally{db.release(broken);}
}
export async function closePool(){if(instance){await instance.end();instance=undefined;}}

/** Readiness checks infrastructure only, under an empty authorization scope. */
export async function databaseReadiness(){
 return transaction(null,async db=>{
  if(!verifiedDatabaseTransport(db))return false;
  // pg_stat_ssl describes the pooler-to-Postgres leg, not the app's TLS socket.
  // Only the configured project's session-pooler route may terminate that TLS.
  // Direct connections must still demonstrate server-side SSL as well.
  const sessionPooler=isProjectSessionPooler(runtimeConnection(),env.SUPABASE_URL);
  const result=await db.query(`SELECT current_user='vb_runtime'
   AND NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND (rolsuper OR rolbypassrls))
   AND ($1::boolean OR COALESCE((SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()),false))
   AND (SELECT count(*)=6 FROM pg_class WHERE oid=ANY(ARRAY[
    'vb.tasks'::regclass,'vb.task_assignments'::regclass,'vb.wages'::regclass,
    'vb.incidents'::regclass,'vb.incident_events'::regclass,'vb.site_memberships'::regclass])
    AND relrowsecurity AND relforcerowsecurity) AS ready`,[sessionPooler]);
  return result.rows[0]?.ready===true;
 });
}
