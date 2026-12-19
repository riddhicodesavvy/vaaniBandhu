import {randomBytes,randomUUID} from 'node:crypto';
import {acquireConnection,transaction,type Principal} from './db.ts';
import {hash,idempotent} from './idempotency.ts';
import {AppError,requireCondition} from './errors.ts';
import {audit} from './domain.ts';
import {assertLocalDemoEnvironment} from './local-demo-guard.ts';
export async function createEnrollment(p:Principal,key:string|undefined,requestId:string){requireCondition(p.role==='contractor'&&p.siteId,403,'CONTRACTOR_REQUIRED','Only the site supervisor may invite workers.');return transaction(p,db=>idempotent(db,p,'enrollment.create',key,{},async()=>{
 const code=randomBytes(16).toString('hex');
 const row=(await db.query('INSERT INTO vb.enrollment_codes(organization_id,site_id,code_hash,created_by) VALUES($1,$2,$3,$4) RETURNING id,expires_at',[p.organizationId,p.siteId,hash(code),p.id])).rows[0];
 await audit(db,p,'enrollment.created',row.id,requestId);return {status:201,body:{...row,code,assignedRole:'worker',status:'pending_approval_on_redemption'}};
}));}
export async function redeemEnrollment(firebaseUid:string,input:{code:string;displayName:string;trade:string;locale:string}){
 assertLocalDemoEnvironment(firebaseUid);
 const db=await acquireConnection();try{
  await db.query('BEGIN');await db.query("SELECT set_config('app.firebase_uid',$1,true),set_config('app.actor_id','',true),set_config('app.organization_id','',true),set_config('app.service','false',true)",[firebaseUid]);
  let user=(await db.query('SELECT id FROM vb.users WHERE firebase_uid=$1',[firebaseUid])).rows[0];
  if(!user)user=(await db.query('INSERT INTO vb.users(id,firebase_uid,locale) VALUES($1,$2,$3) RETURNING id',[randomUUID(),firebaseUid,input.locale])).rows[0];
  await db.query("SELECT set_config('app.actor_id',$1,true)",[user.id]);
  const result=(await db.query('SELECT vb.redeem_enrollment($1,$2,$3,$4) AS result',[hash(input.code),input.displayName,input.trade,input.locale])).rows[0].result;
  await db.query('COMMIT');return result;
 }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
}
export async function approveWorker(p:Principal,userId:string,key:string|undefined,requestId:string){return transaction(p,db=>idempotent(db,p,'enrollment.approve',key,{userId},async()=>{
 requireCondition(p.role==='contractor'&&p.siteId,403,'CONTRACTOR_REQUIRED','Only a supervisor can approve membership.');
 const result=(await db.query('SELECT vb.approve_worker($1,$2,$3) AS approved',[p.organizationId,p.siteId,userId])).rows[0];
 requireCondition(result.approved,404,'MEMBERSHIP_NOT_FOUND','Pending worker membership unavailable.');
 // Membership approval does not establish a wage agreement. The contractor must
 // separately review the actual negotiated rate and policy before payroll can
 // calculate amounts; enrollment must never invent financial terms.
 await audit(db,p,'enrollment.approved',userId,requestId);return {status:200,body:{approved:true,userId}};
}));}
