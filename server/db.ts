import pg,{type PoolClient} from 'pg';
// SQL DATE is a calendar day, not a local-midnight instant. Keep its wire date
// intact across server/browser timezones and persisted idempotency responses.
pg.types.setTypeParser(1082,value=>value);
import {runtimeConnection,ssl} from './config.ts';
import {AppError} from './errors.ts';
export type Db=PoolClient;
export type Principal={id:string;firebaseUid:string;organizationId:string;siteId:string|null;facilityId:string|null;role:'contractor'|'worker'|'hospital';locale:'en'|'hi'|'bn'|'ta';authTime:number;displayName?:string;organizationName?:string;name?:string;timezone?:string};
let instance:pg.Pool|undefined;
export function pool(){if(!instance){const configured=Number(process.env.DB_POOL_MAX||4);if(!Number.isInteger(configured)||configured<1||configured>10)throw new Error('DB_POOL_MAX must be an integer from 1 to 10.');instance=new pg.Pool({connectionString:runtimeConnection(),ssl,max:configured,connectionTimeoutMillis:10000,idleTimeoutMillis:5000,application_name:'vaanibandhu-runtime',statement_timeout:15000,keepAlive:true,keepAliveInitialDelayMillis:10000});instance.on('connect',client=>{client.on('error',()=>{console.error('A database connection closed; any interrupted transaction must be retried with its original idempotency key.');});});instance.on('error',()=>{console.error('An idle database connection closed; the pool will reconnect for subsequent requests.');});}return instance;}
export async function acquireConnection(){try{return await pool().connect();}catch(error){if(error instanceof Error&&/timeout exceeded when trying to connect|connection terminated due to connection timeout/i.test(error.message))throw new AppError(503,'DATABASE_UNAVAILABLE','The workspace database is busy. Wait briefly and retry the same action.',true);throw error;}}
export async function transaction<T>(principal:Principal|null,work:(db:Db)=>Promise<T>,service=false):Promise<T>{
 const db=await acquireConnection();
 try{
  await db.query('BEGIN');
  await db.query("SELECT set_config('app.actor_id',$1,true),set_config('app.firebase_uid',$2,true),set_config('app.organization_id',$3,true),set_config('app.service',$4,true),set_config('app.site_id',$5,true),set_config('app.facility_id',$6,true)",[principal?.id||'',principal?.firebaseUid||'',principal?.organizationId||'',service?'true':'false',principal?.siteId||'',principal?.facilityId||'']);
  const result=await work(db);await db.query('COMMIT');return result;
 }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
}
export async function closePool(){if(instance){await instance.end();instance=undefined;}}
