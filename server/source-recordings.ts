import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {transaction,type Db,type Principal} from './db.ts';
import {inspectRecording,type Locale} from './media.ts';
import {requireCondition,AppError} from './errors.ts';
const root=path.resolve('artifacts/private-recordings');
export async function retainRecording(p:Principal,bytes:Buffer,locale:Locale,consent:boolean){
 requireCondition(consent,400,'RECORDING_CONSENT_REQUIRED','Original audio retention requires explicit consent and a selected task site.');
 const info=await inspectRecording(bytes),id=randomUUID(),file=path.join(root,id);await fs.mkdir(root,{recursive:true});await fs.writeFile(file,bytes,{flag:'wx',mode:0o600});
 try{await transaction(p,db=>db.query('INSERT INTO vb.source_recordings(id,organization_id,site_id,actor_id,locale,mime_type,sha256,byte_size,consent_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,now())',[id,p.organizationId,null,p.id,locale,info.mimeType,createHash('sha256').update(bytes).digest('hex'),bytes.length]));}catch(e){await fs.unlink(file).catch(()=>{});throw e;}
 return id;
}
export async function validateSourceRecordings(p:Principal,ids:string[]){return transaction(p,async db=>{
 const rows=(await db.query('SELECT id FROM vb.source_recordings WHERE id=ANY($1::uuid[]) AND actor_id=$2 AND task_id IS NULL AND expires_at>now()',[ids,p.id])).rows;requireCondition(rows.length===ids.length,403,'RECORDING_UNAVAILABLE','This recording is unavailable in the current workspace.');
});}
export async function bindSourceRecordings(db:Db,p:Principal,ids:string[],task:any,messageId?:string){
 if(!ids.length)return;const result=await db.query("UPDATE vb.source_recordings SET task_id=$1,task_revision_id=$2,message_id=$3,site_id=$7,expires_at=consent_at+interval '30 days' WHERE id=ANY($4::uuid[]) AND actor_id=$5 AND organization_id=$6 AND task_id IS NULL AND expires_at>now() RETURNING id",[task.id,task.current_revision_id,messageId||null,ids,p.id,p.organizationId,p.siteId]);requireCondition(result.rowCount===ids.length,409,'RECORDING_CHANGED','The original recording is no longer available. Review the action again.');
}
export async function originalRecording(p:Principal,id:string){
 const row=await transaction(p,async db=>(await db.query('SELECT * FROM vb.source_recordings WHERE id=$1 AND expires_at>now()',[id])).rows[0]);requireCondition(row,404,'RECORDING_UNAVAILABLE','This original recording is unavailable or its retention period ended.');
 if(row.task_id)await transaction(p,async db=>{const version=(await db.query('SELECT id FROM vb.task_versions WHERE id=$1 AND task_id=$2',[row.task_revision_id,row.task_id])).rows[0];requireCondition(version,403,'RECORDING_UNAVAILABLE','This recording revision is unavailable.');});
 try{const bytes=await fs.readFile(path.join(root,row.id));requireCondition(createHash('sha256').update(bytes).digest('hex')===row.sha256,404,'RECORDING_UNAVAILABLE','The original recording failed its integrity check.');return {bytes,mimeType:row.mime_type};}catch{throw new AppError(404,'RECORDING_UNAVAILABLE','This original recording is unavailable.');}
}
export async function purgeExpiredRecordings(p:Principal){return transaction(p,async db=>{
 const rows=(await db.query('SELECT id FROM vb.source_recordings WHERE actor_id=$1 AND expires_at<=now()',[p.id])).rows;for(const row of rows)await fs.unlink(path.join(root,row.id)).catch(()=>{});return rows.length;
});}

// Access expires in the database first. Physical consented clips are purged
// hourly at the maximum 30-day retention bound, including abandoned uploads.
export async function expireSourceFiles(){let files;try{files=await fs.readdir(root,{withFileTypes:true});}catch{return 0;}let removed=0;for(const entry of files){if(!entry.isFile()||!/^[-a-f0-9]{36}$/.test(entry.name))continue;const file=path.join(root,entry.name),stat=await fs.stat(file).catch(()=>null);if(stat&&Date.now()-stat.mtimeMs>=30*86400000){await fs.unlink(file);removed++;}}return removed;}
