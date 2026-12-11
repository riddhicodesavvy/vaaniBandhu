import {createHash,randomUUID} from 'node:crypto';
import {inflateSync} from 'node:zlib';
import {z} from 'zod';
import {transaction,type Principal} from './db.ts';
import {requireCondition} from './errors.ts';
import {idempotent} from './idempotency.ts';
import {audit,notify} from './domain.ts';
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
export function crc32(bytes:Buffer){let value=0xffffffff;for(const byte of bytes){value^=byte;for(let n=0;n<8;n++)value=(value>>>1)^((value&1)?0xedb88320:0);}return (value^0xffffffff)>>>0;}
export function sanitizePhoto(bytes:Buffer){
 requireCondition(bytes.length<=2097152&&bytes.subarray(0,8).equals(signature),415,'PNG_REQUIRED','Convert the photograph to PNG before upload.');
 let offset=8,width=0,height=0,channels=0,ended=false;const parts:Buffer[]=[signature],data:Buffer[]=[];
 while(offset<bytes.length){requireCondition(offset+12<=bytes.length,415,'INVALID_PHOTO','Truncated PNG.');const size=bytes.readUInt32BE(offset),end=offset+12+size;requireCondition(end<=bytes.length,415,'INVALID_PHOTO','Invalid PNG size.');const type=bytes.subarray(offset+4,offset+8).toString('ascii'),chunk=bytes.subarray(offset+8,offset+8+size);requireCondition(crc32(bytes.subarray(offset+4,end-4))===bytes.readUInt32BE(end-4),415,'INVALID_PHOTO','Invalid PNG checksum.');
 if(type==='IHDR'){requireCondition(!width&&offset===8&&size===13,415,'INVALID_PHOTO','Invalid image header.');width=chunk.readUInt32BE(0);height=chunk.readUInt32BE(4);channels=chunk[9]===6?4:chunk[9]===2?3:0;requireCondition(width>0&&height>0&&width<=2048&&height<=2048&&width*height<=4194304&&chunk[8]===8&&channels>0&&chunk[10]===0&&chunk[11]===0&&chunk[12]===0,415,'PHOTO_DIMENSIONS','Use a non-interlaced RGB/RGBA PNG no larger than 2048 × 2048.');parts.push(bytes.subarray(offset,end));}
 else if(type==='IDAT'){requireCondition(width>0&&!ended,415,'INVALID_PHOTO','Image header required.');data.push(chunk);parts.push(bytes.subarray(offset,end));}
 else if(type==='IEND'){requireCondition(size===0&&data.length>0&&end===bytes.length,415,'INVALID_PHOTO','Invalid image ending.');parts.push(bytes.subarray(offset,end));ended=true;}
 else requireCondition(/^[a-z]/.test(type),415,'INVALID_PHOTO','Unsupported critical PNG chunk.');
 offset=end;
 }
 requireCondition(ended,415,'INVALID_PHOTO','Incomplete image.');const row=width*channels+1,expected=row*height;let pixels:Buffer;try{pixels=inflateSync(Buffer.concat(data),{maxOutputLength:expected});}catch{requireCondition(false,415,'INVALID_PHOTO','Image pixels cannot be decoded.');}
 requireCondition(pixels!.length===expected,415,'INVALID_PHOTO','Image pixel size does not match its header.');for(let y=0;y<height;y++)requireCondition(pixels![y*row]<=4,415,'INVALID_PHOTO','Invalid image filter.');
 // Ancillary chunks, including EXIF, geolocation and free text, are dropped.
 return {content:Buffer.concat(parts),width,height};
}
export async function uploadCompletionPhoto(p:Principal,taskId:string,fields:unknown,bytes:Buffer,key:string|undefined,requestId:string){
 requireCondition(p.role==='worker',403,'WORKER_REQUIRED','Only the assigned worker may upload completion evidence.');const v=z.object({expectedVersion:z.coerce.number().int().positive(),caption:z.string().trim().min(1).max(500)}).strict().parse(fields),image=sanitizePhoto(bytes),digest=createHash('sha256').update(image.content).digest('hex');
 return transaction(p,db=>idempotent(db,p,'completion.photo',key,{taskId,...v,sha256:digest},async()=>{
 await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['task:'+taskId]);const task=(await db.query('SELECT * FROM vb.tasks WHERE id=$1',[taskId])).rows[0];requireCondition(task&&!task.cancelled,404,'TASK_NOT_FOUND','Choose an active assigned task.');requireCondition(task.version===v.expectedVersion,409,'VERSION_CONFLICT','The task changed. Review its current revision.');const assignment=(await db.query("SELECT id FROM vb.task_assignments WHERE task_id=$1 AND worker_user_id=$2 AND state IN ('in_progress','submitted')",[taskId,p.id])).rows[0];requireCondition(assignment,409,'PHOTO_STATE_REQUIRED','Start the assignment before adding completion evidence.');const count=(await db.query('SELECT count(*)::int n FROM vb.completion_photos WHERE task_id=$1 AND worker_user_id=$2',[taskId,p.id])).rows[0].n;requireCondition(count<5,409,'PHOTO_LIMIT','At most five photographs per worker/task are supported.');const photo=(await db.query('INSERT INTO vb.completion_photos(id,organization_id,site_id,task_id,worker_user_id,task_revision_id,caption,sha256,mime_type,content,width,height) VALUES($1,$2,$3,$4,$5,$6,$7,$8,\'image/png\',$9,$10,$11) RETURNING id,task_id,worker_user_id,task_revision_id,caption,sha256,width,height',[randomUUID(),p.organizationId,p.siteId,taskId,p.id,task.current_revision_id,v.caption,digest,image.content,image.width,image.height])).rows[0];await audit(db,p,'p1.completion_photo',photo.id,requestId,{sha256:digest,taskRevisionId:task.current_revision_id});await notify(db,p,task.creator_id,'p1.completion_photo',photo.id,'p1:photo:'+photo.id);return {status:201,body:{photo,completionVerified:false,taskStateChanged:false,externalUploads:0}};
 }));
}
export async function readCompletionPhoto(p:Principal,id:string){return transaction(p,async db=>{const photo=(await db.query('SELECT content,mime_type FROM vb.completion_photos WHERE id=$1',[id])).rows[0];requireCondition(photo,404,'PHOTO_NOT_FOUND','Photograph unavailable in this workspace.');return photo;});}
