import {createHash} from 'node:crypto';
import type {Db,Principal} from './db.ts';
import {AppError} from './errors.ts';
export function canonical(value:unknown):string{
 if(value===null||typeof value!=='object')return JSON.stringify(value)??'null';
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 return '{'+Object.entries(value as Record<string,unknown>).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b,'en')).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}';
}
export function hash(value:unknown){return createHash('sha256').update(canonical(value)).digest('hex');}
export async function idempotent<T>(db:Db,principal:Principal,operation:string,key:string|undefined,payload:unknown,work:()=>Promise<{status:number;body:T}>):Promise<{status:number;body:T;replayed:boolean}>{
 if(!key||key.length<8||key.length>200)throw new AppError(400,'IDEMPOTENCY_KEY_REQUIRED','Use an Idempotency-Key of 8–200 characters.');
 const digest=hash(payload);
 let inserted:any;
 try{
  inserted=(await db.query("WITH guard AS MATERIALIZED (SELECT set_config('lock_timeout','5s',true)) INSERT INTO vb.idempotency_records(organization_id,actor_id,operation,idempotency_key,payload_hash,processing_status) SELECT $1::uuid,$2::uuid,$3::text,$4::text,$5::text,'processing' FROM guard ON CONFLICT DO NOTHING RETURNING *",[principal.organizationId,principal.id,operation,key,digest])).rows[0];
 }catch(error){if((error as {code?:string}).code==='55P03')throw new AppError(409,'REQUEST_IN_PROGRESS','An identical request is still in progress; retry with the same key.',true);throw error;}
 const row=inserted||(await db.query('SELECT * FROM vb.idempotency_records WHERE organization_id=$1 AND actor_id=$2 AND operation=$3 AND idempotency_key=$4 FOR UPDATE',[principal.organizationId,principal.id,operation,key])).rows[0];
 if(!row||row.payload_hash!==digest)throw new AppError(409,'IDEMPOTENCY_PAYLOAD_MISMATCH','This key was already used for a different request.');
 if(row.processing_status==='completed'||row.processing_status==='rejected')return {status:row.http_response_status,body:row.response_body,replayed:true};
 const result=await work();
 const serialized=JSON.stringify(result.body),body=JSON.parse(serialized) as T;
 await db.query("UPDATE vb.idempotency_records SET processing_status='completed',http_response_status=$1,response_body=$2 WHERE id=$3",[result.status,serialized,row.id]);
 return {...result,body,replayed:false};
}
