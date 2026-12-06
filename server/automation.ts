import {createHash,randomUUID,timingSafeEqual} from 'node:crypto';
import type {Request,Response,NextFunction} from 'express';
import {env} from './config.ts';
import {AppError,requireCondition} from './errors.ts';
import {transaction} from './db.ts';
import {claimNotification,markSending,finishDispatch,recoverExpiredLeases} from './outbox.ts';
import {dispatchScoped} from './telegram.ts';
export function automationAuth(req:Request,_res:Response,next:NextFunction){
 const expected=env.INTERNAL_AUTOMATION_KEY,received=req.header('x-vaani-automation');
 if(!expected||expected.length<32||!received||!timingSafeEqual(createHash('sha256').update(expected).digest(),createHash('sha256').update(received).digest())){next(new AppError(401,'AUTOMATION_UNAUTHORIZED','Automation credential required.'));return;}next();
}
export async function automationTick(mode:'dispatch'|'probe',owner:'n8n'|'backend'){
 const organizationId=env.AUTOMATION_ORGANIZATION_ID;requireCondition(organizationId&&/^[a-f0-9-]{36}$/.test(organizationId),503,'AUTOMATION_SCOPE_REQUIRED','Configure the authorized automation organization.');
 if(mode==='dispatch'){
  const scopes=[...new Set([organizationId,env.TELEGRAM_AUTOMATION_ORGANIZATION_ID].filter((v):v is string=>!!v))];
  requireCondition(scopes.every(v=>/^[a-f0-9-]{36}$/.test(v)),503,'AUTOMATION_SCOPE_REQUIRED','Configure exact authorized automation organizations.');
  const results=[];for(const scope of scopes){await recoverExpiredLeases(scope);results.push(await dispatchScoped(scope,owner));}
  return {status:'ok',claimed:results.some(r=>r&&!(r as any).disabled),disabled:results.every(r=>(r as any)?.disabled),scopes:scopes.length};
 }
 const id=await transaction(null,async db=>{
  const user=(await db.query('SELECT * FROM vb.automation_coordinator($1)',[organizationId])).rows[0];requireCondition(user,503,'AUTOMATION_FIXTURE_REQUIRED','No scoped test coordinator is available.');
  return (await db.query("INSERT INTO vb.outbox(organization_id,site_id,recipient_id,event_key,event_type,payload) VALUES($1,$2,$3,$4,'automation.probe','{\"fixture\":true}') RETURNING id",[organizationId,user.site_id,user.user_id,'automation-probe:'+randomUUID()])).rows[0].id;
 },true);
 const claim=await claimNotification(organizationId!,owner,30,id);requireCondition(claim,409,'PROBE_CLAIM_FAILED','The isolated automation probe was not claimed.');await markSending(claim!);await finishDispatch(claim!,{kind:'blocked',safeError:'automation_probe_no_external_send'});
 return {status:'ok',probe:true,exclusiveClaimVerified:true,dispatcher:owner,externalMessagesSent:0,dispatchId:claim!.dispatch_id};
}
export async function reminderTick(kind:'procurement'|'materials'|'assignments'|'wages'|'hospital'){
 const organizationId=env.P1_AUTOMATION_ORGANIZATION_ID||env.AUTOMATION_ORGANIZATION_ID;requireCondition(organizationId&&/^[a-f0-9-]{36}$/.test(organizationId),503,'AUTOMATION_SCOPE_REQUIRED','Configure the authorized automation organization.');
 return transaction(null,async db=>{const rows=(await db.query('SELECT * FROM vb.p1_reminder_candidates($1,$2)',[organizationId,kind])).rows;let inserted=0;for(const row of rows){const result=await db.query("INSERT INTO vb.outbox(organization_id,site_id,recipient_id,event_key,event_type,payload) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(event_key) DO NOTHING RETURNING id",[organizationId,row.site_id,row.recipient_id,row.event_key,row.event_type,JSON.stringify({recordId:row.record_id,eventType:row.event_type,internalOnly:true})]);if(result.rowCount){inserted++;await db.query('INSERT INTO vb.notifications(organization_id,site_id,user_id,record_ref,event_type) VALUES($1,$2,$3,$4,$5)',[organizationId,row.site_id,row.recipient_id,row.record_id,row.event_type]);}}return {kind,candidates:rows.length,queued:inserted,externalMessagesSent:0};},true);
}
export async function internalNotificationTick(owner='n8n',onlyId:string|null=null){
 const organizationId=env.P1_AUTOMATION_ORGANIZATION_ID||env.AUTOMATION_ORGANIZATION_ID;requireCondition(organizationId&&/^[a-f0-9-]{36}$/.test(organizationId),503,'AUTOMATION_SCOPE_REQUIRED','Configure the authorized automation organization.');
 const candidate=await transaction(null,async db=>(await db.query("SELECT id FROM vb.outbox WHERE organization_id=$1 AND ($2::uuid IS NULL OR id=$2) AND payload->>'internalOnly'='true' AND dispatch_status IN ('pending','retry') AND next_retry_at<=now() ORDER BY created_at LIMIT 1",[organizationId,onlyId])).rows[0],true);if(!candidate)return {claimed:false,externalMessagesSent:0};const claim=await claimNotification(organizationId!,owner,30,candidate.id);if(!claim)return {claimed:false,externalMessagesSent:0};await markSending(claim);const stored=await transaction(null,async db=>(await db.query('SELECT vb.p1_internal_notification($1,$2,$3,$4) AS id',[organizationId,claim.recipient_id,(claim.payload as any).recordId,claim.event_type])).rows[0]?.id,true);await finishDispatch(claim,stored?{kind:'accepted',providerMessageId:'inapp:'+stored}:{kind:'permanent_rejection',safeError:'internal_notification_missing'});return {claimed:true,storedInApp:Boolean(stored),externalMessagesSent:0,dispatchId:claim.dispatch_id};
}
