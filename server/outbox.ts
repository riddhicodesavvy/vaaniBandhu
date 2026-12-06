import {transaction} from './db.ts';
import {AppError} from './errors.ts';
export type Claim={id:string;organization_id:string;site_id:string|null;facility_id:string|null;recipient_id:string;dispatch_id:string;event_type:string;payload:unknown;lease_owner:string;lease_token:string;attempt_count:number;provider_message_id:string|null;dispatch_status:string};
export async function recoverExpiredLeases(organizationId:string){return transaction(null,async db=>{
 const uncertain=await db.query("UPDATE vb.outbox SET dispatch_status='uncertain',last_error='lease_expired_after_send_started',lease_owner=null,lease_token=null,lease_expires_at=null WHERE organization_id=$1 AND dispatch_status='sending' AND lease_expires_at<now() RETURNING id",[organizationId]);
 const retry=await db.query("UPDATE vb.outbox SET dispatch_status='retry',lease_owner=null,lease_token=null,lease_expires_at=null,next_retry_at=now(),last_error='unsent_claim_expired' WHERE organization_id=$1 AND dispatch_status='claimed' AND lease_expires_at<now() RETURNING id",[organizationId]);
 return {uncertain:uncertain.rowCount,reclaimed:retry.rowCount};
},true);}
export async function claimNotification(organizationId:string,owner:string,leaseSeconds=30,onlyId:string|null=null,channel:'all'|'telegram'='all',onlyIds:string[]|null=null):Promise<Claim|null>{
 if(!organizationId||!owner||owner.length>100)throw new AppError(400,'INVALID_DISPATCH_IDENTITY','A scoped dispatcher identity is required.');
 return transaction(null,async db=>{
  const r=await db.query(`WITH eligible AS (
   SELECT id FROM vb.outbox WHERE organization_id=$1 AND ($4::uuid IS NULL OR id=$4) AND ($6::uuid[] IS NULL OR id=ANY($6::uuid[])) AND ($5='all' OR (transport='telegram' AND payload->>'internalOnly' IS DISTINCT FROM 'true')) AND dispatch_status IN ('pending','retry') AND next_retry_at<=now() AND attempt_count<5
   ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1
  ) UPDATE vb.outbox o SET dispatch_status='claimed',lease_owner=$2,lease_token=gen_random_uuid(),lease_expires_at=now()+make_interval(secs=>$3::integer),attempt_count=attempt_count+1
   FROM eligible e WHERE o.id=e.id RETURNING o.*`,[organizationId,owner,Math.max(5,Math.min(180,leaseSeconds)),onlyId,channel,onlyIds]);
  return r.rows[0]??null;
 },true);
}
export async function markSending(claim:Claim){return transition(claim,"dispatch_status='sending'",[],'claimed');}
async function transition(claim:Claim,clause:string,parameters:unknown[],from='sending'){
 return transaction(null,async db=>{
  const offset=parameters.length;
  const row=(await db.query(`UPDATE vb.outbox SET ${clause} WHERE id=$${offset+1} AND organization_id=$${offset+2} AND lease_owner=$${offset+3} AND lease_token=$${offset+4} AND lease_expires_at>now() AND dispatch_status=$${offset+5} RETURNING *`,[...parameters,claim.id,claim.organization_id,claim.lease_owner,claim.lease_token,from])).rows[0];
  if(!row)throw new AppError(409,'STALE_DISPATCH_LEASE','Dispatcher lease is stale or no longer owns this notification.');
  return row;
 },true);
}
export type DispatchResult={kind:'accepted';providerMessageId:string}|{kind:'transient_rejection';safeError:string}|{kind:'permanent_rejection';safeError:string}|{kind:'uncertain';safeError:string}|{kind:'blocked';safeError:string};
export async function finishDispatch(claim:Claim,result:DispatchResult,from='sending'){
 if(result.kind==='accepted')return transition(claim,"dispatch_status='sent',provider_message_id=$1,last_error=null,lease_expires_at=null,lease_owner=null,lease_token=null",[result.providerMessageId],from);
 const status=result.kind==='transient_rejection'?(claim.attempt_count>=5?'dead_letter':'retry'):result.kind==='permanent_rejection'?'dead_letter':result.kind==='blocked'?'blocked':'uncertain';
 const backoff=Math.min(900,5*2**Math.max(0,claim.attempt_count-1));
 return transition(claim,"dispatch_status=$1,last_error=$2,next_retry_at=now()+make_interval(secs=>$3::integer),lease_expires_at=null,lease_owner=null,lease_token=null",[status,result.safeError.slice(0,160),backoff],from);
}
export async function dispatchOne(organizationId:string,owner:string,provider:(claim:Claim)=>Promise<DispatchResult>){
 const claim=await claimNotification(organizationId,owner);if(!claim)return null;
 await markSending(claim);
 let result:DispatchResult;
 try{result=await provider(claim);}catch{result={kind:'uncertain',safeError:'provider_transport_outcome_unknown'};}
 return finishDispatch(claim,result);
}
