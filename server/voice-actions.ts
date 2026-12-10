import {principalAtSite} from './sites.ts';
import {z} from 'zod';
import {transaction,type Principal} from './db.ts';
import {requireCondition} from './errors.ts';
import {confirmAction} from './domain.ts';

export const focusSchema=z.object({attendanceId:z.uuid().optional(),leaveId:z.uuid().optional(),allocationId:z.uuid().optional(),workerUserId:z.uuid().optional(),siteId:z.uuid().optional(),taskId:z.uuid().optional(),taskRevisionId:z.uuid().optional(),handoverId:z.uuid().optional(),mode:z.enum(['normal','teachback','message']).optional()}).strict();
export type Focus=z.infer<typeof focusSchema>;
// Anchored, explicit consent only. Questions, qualifications and embedded yes
// tokens never authorize an action. Authority still comes from confirmSpoken.
export const explicitYes=(text:string)=>/^(yes|yes please|yes(?:[.,!\s]+yes){1,4}|yes[.,!\s]+(?:confirm|assign|save|do|send|submit|approve)(?: it| this| that)?|sure[.,!\s]+(?:go ahead|confirm|assign|do)(?: it| this)?|confirm|confirm it|go ahead|okay[ ,]+(?:do it|confirm(?: it| this)?)|ok[ ,]+(?:do it|confirm(?: it| this)?)|हाँ|हां|जी हाँ|हाँ[ ,]+(?:ठीक है|कर दो|कर दें|सौंप दो|सौंप दें|इसे सौंप दो|इसे सौंप दें|पुष्टि करें)|हां[ ,]+(?:ठीक है|कर दो|कर दें|सौंप दो|सौंप दें|पुष्टि करें)|पुष्टि करें|হ্যাঁ|হ্যাঁ[ ,]+(?:করে দাও|দিন|দাও|বরাদ্দ করুন|নিশ্চিত করুন)|ঠিক আছে|নিশ্চিত করুন|ஆம்|ஆம்[ ,]+(?:செய்யுங்கள்|ஒதுக்குங்கள்|உறுதிப்படுத்துங்கள்)|சரி(?:[ ,]+(?:ஒதுக்குங்கள்|உறுதிப்படுத்துங்கள்))?|உறுதிப்படுத்து)[.!।\s]*$/iu.test(text.trim());
export const explicitCancel=(text:string)=>/^(cancel(?: it| that| this)?|don['’]?t do it|do not do it|stop that|cancel that|never mind(?:[.,!\s]+cancel(?: it)?)?|forget it|discard(?: it| that| this)?|no|no cancel|wait[ ,]+don['’]?t assign it|wait[ ,]+do not assign it|नहीं|नहीं करना|मत करो|रद्द|रद्द करो|रद्द करें|रहने दो|छोड़ो|না|বাতিল|বাতিল করুন|বাদ দিন|থাক|এটা করবেন না|இல்லை|ரத்து|ரத்து செய்|ரத்து செய்யுங்கள்|வேண்டாம்|இதைச் செய்யாதீர்கள்)[.!।\s]*$/iu.test(text.trim());
export function localDay(value:string|Date,timezone:string){return new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));}
export function scheduledToday<T extends {scheduled_start:string}>(tasks:T[],timezone:string,now=new Date()){const today=localDay(now,timezone);return tasks.filter(t=>localDay(t.scheduled_start,timezone)===today);}

export async function getConversation(p:Principal){return transaction(p,async db=>{
 const row=(await db.query('SELECT id,context FROM vb.conversation_sessions WHERE actor_id=$1 AND organization_id=$2 AND site_id IS NOT DISTINCT FROM $3 AND facility_id IS NOT DISTINCT FROM $4 AND channel=$5 AND expires_at>now() ORDER BY updated_at DESC LIMIT 1',[p.id,p.organizationId,p.siteId,p.facilityId,'pwa'])).rows[0];
 if(!row)return {sessionId:null,pendingAction:null};
 const id=row.context.pendingActionId;
 const draft=id?(await db.query('SELECT * FROM vb.pending_actions WHERE id=$1 AND actor_id=$2 AND consumed_at IS NULL AND cancelled_at IS NULL AND expires_at>now()',[id,p.id])).rows[0]:null;
 return {sessionId:row.id,pendingAction:draft||null};
});}
export async function startConversation(p:Principal,fresh=false){if(!fresh){const current=await getConversation(p);if(current.sessionId)return current;}return transaction(p,async db=>{const row=(await db.query("INSERT INTO vb.conversation_sessions(organization_id,site_id,facility_id,actor_id,channel,locale) VALUES($1,$2,$3,$4,'pwa',$5) RETURNING id",[p.organizationId,p.siteId,p.facilityId,p.id,p.locale])).rows[0];return {sessionId:row.id,pendingAction:null};});}
export async function replaceConversation(p:Principal,previousSessionId:string|null,disposition?:'preserve'|'discard'){
 return transaction(p,async db=>{
  if(previousSessionId){
   const old=(await db.query('SELECT id,context FROM vb.conversation_sessions WHERE id=$1 AND actor_id=$2 AND organization_id=$3 AND site_id IS NOT DISTINCT FROM $4 AND facility_id IS NOT DISTINCT FROM $5 FOR UPDATE',[previousSessionId,p.id,p.organizationId,p.siteId,p.facilityId])).rows[0];
   requireCondition(old,404,'SESSION_NOT_FOUND','This conversation is unavailable.');
   const context=old.context||{};
   const suspendedAction=Object.values(context.operationContexts||{}).some((v:any)=>v.pendingActionId);
   requireCondition(!context.pendingActionId&&!context.proposal&&!context.supplier&&!context.attendancePending&&!suspendedAction||disposition,409,'RESET_DISPOSITION_REQUIRED','Preserve the unfinished request as a draft, or discard it.');
   if(disposition==='discard'){
    const ids=[context.pendingActionId,...Object.values(context.operationContexts||{}).map((v:any)=>v.pendingActionId)].filter(Boolean);
    if(ids.length)await db.query('UPDATE vb.pending_actions SET cancelled_at=now() WHERE id=ANY($1::uuid[]) AND actor_id=$2 AND consumed_at IS NULL AND cancelled_at IS NULL',[ids,p.id]);
   }
   const archived={...context,archivedAt:new Date().toISOString(),draftDisposition:disposition||'preserve',turnGeneration:(context.turnGeneration||0)+1,recoverableActionId:disposition==='preserve'?context.pendingActionId:undefined,pendingActionId:undefined,pendingBinding:undefined,eligibleActionIds:[]};
   await db.query('UPDATE vb.conversation_sessions SET context=$1,expires_at=now(),updated_at=now() WHERE id=$2',[JSON.stringify(archived),old.id]);
  }
  const row=(await db.query("INSERT INTO vb.conversation_sessions(organization_id,site_id,facility_id,actor_id,channel,locale) VALUES($1,$2,$3,$4,'pwa',$5) RETURNING id",[p.organizationId,p.siteId,p.facilityId,p.id,p.locale])).rows[0];
  return {sessionId:row.id,pendingAction:null};
 });
}
export async function recoverableConversations(p:Principal){return transaction(p,async db=>{
 const rows=(await db.query("SELECT id,context,updated_at FROM vb.conversation_sessions WHERE actor_id=$1 AND organization_id=$2 AND ($3::uuid IS NULL OR site_id IS NULL OR site_id=$3) AND facility_id IS NOT DISTINCT FROM $4 AND context->>'draftDisposition' IS DISTINCT FROM 'discard' AND (context->>'draftDisposition'='preserve' OR context ? 'operationContexts') ORDER BY updated_at DESC LIMIT 20",[p.id,p.organizationId,p.siteId,p.facilityId])).rows;
 const actionIds=[...new Set(rows.flatMap(r=>[r.context?.recoverableActionId,r.context?.pendingActionId,...Object.values(r.context?.operationContexts||{}).map((v:any)=>v?.pendingActionId)].filter((v):v is string=>typeof v==='string')))];
 const liveActions=actionIds.length?new Set((await db.query('SELECT id FROM vb.pending_actions WHERE id=ANY($1::uuid[]) AND actor_id=$2 AND consumed_at IS NULL AND cancelled_at IS NULL AND expires_at>now()',[actionIds,p.id])).rows.map((r:any)=>r.id)):new Set<string>();
 const out:{id:string;operation:string;updatedAt:string;summary?:string}[]=[];
 for(const row of rows){
  const ctx=row.context||{};
  const topAction=ctx.recoverableActionId||ctx.pendingActionId;
  const topLive=!topAction||liveActions.has(topAction);
  if(ctx.draftDisposition==='preserve'&&topLive&&((ctx.supplier&&!ctx.supplier.researchId)||ctx.proposal||ctx.attendancePending||liveActions.has(topAction))){
   const req=ctx.supplier?.requirements;
   const summary=req?[req.quantity,req.unit,req.material,req.siteName||req.location].filter(Boolean).join(' '):undefined;
   out.push({id:row.id,operation:ctx.activeOperation||'request',updatedAt:row.updated_at,...(summary?{summary}:{})});
  }
  for(const [operation,sub] of Object.entries(ctx.operationContexts||{}) as [string,any][]){
   const subAction=sub?.pendingActionId;
   const subLive=!subAction||liveActions.has(subAction);
   if(subLive&&((sub?.supplier&&!sub.supplier.researchId)||sub?.proposal||sub?.attendancePending||liveActions.has(subAction))){
    const req=sub?.supplier?.requirements;
    const summary=req?[req.quantity,req.unit,req.material,req.siteName||req.location].filter(Boolean).join(' '):undefined;
    out.push({id:row.id,operation,updatedAt:row.updated_at,...(summary?{summary}:{})});
   }
  }
 }
 return out;
});}
export async function recoverConversation(p:Principal,sourceId:string,operation?:string,targetSessionId?:string){return transaction(p,async db=>{
 const source=(await db.query('SELECT context FROM vb.conversation_sessions WHERE id=$1 AND actor_id=$2 AND organization_id=$3 AND ($4::uuid IS NULL OR site_id IS NULL OR site_id=$4) AND facility_id IS NOT DISTINCT FROM $5 FOR UPDATE',[sourceId,p.id,p.organizationId,p.siteId,p.facilityId])).rows[0];
 requireCondition(source&&source.context.draftDisposition!=='discard',404,'DRAFT_NOT_FOUND','This saved request is unavailable.');
 const saved=operation&&source.context.operationContexts?.[operation]||source.context.draftDisposition==='preserve'&&source.context;
 requireCondition(saved,404,'DRAFT_NOT_FOUND','This saved request is unavailable.');
 const {pendingActionId,pendingBinding,eligibleActionIds,archivedAt,draftDisposition,recoverableActionId,operationContexts,...fields}=saved;
 const actionId=recoverableActionId||pendingActionId;
 const draft=actionId?(await db.query('SELECT * FROM vb.pending_actions WHERE id=$1 AND actor_id=$2 AND consumed_at IS NULL AND cancelled_at IS NULL AND expires_at>now()',[actionId,p.id])).rows[0]:null;
 requireCondition((!actionId||draft)&&(draft||fields.supplier&&!fields.supplier.researchId||fields.proposal||fields.attendancePending),404,'DRAFT_NOT_FOUND','This saved draft has already been completed or expired.');
 const target=targetSessionId?(await db.query('SELECT context FROM vb.conversation_sessions WHERE id=$1 AND actor_id=$2 AND organization_id=$3 AND site_id IS NOT DISTINCT FROM $4 AND facility_id IS NOT DISTINCT FROM $5 AND expires_at>now() FOR UPDATE',[targetSessionId,p.id,p.organizationId,p.siteId,p.facilityId])).rows[0]:null;
 requireCondition(!targetSessionId||target,404,'SESSION_NOT_FOUND','This conversation is unavailable.');
 const context={...fields,proposal:draft?undefined:fields.proposal,activeOperation:operation||fields.activeOperation,originSiteId:p.siteId,turnGeneration:target?.context?.turnGeneration||0,messages:target?.context?.messages||[]};
 const row=targetSessionId?(await db.query("UPDATE vb.conversation_sessions SET context=$1,updated_at=now() WHERE id=$2 RETURNING id",[JSON.stringify(context),targetSessionId])).rows[0]:(await db.query("INSERT INTO vb.conversation_sessions(organization_id,site_id,facility_id,actor_id,channel,locale,context) VALUES($1,$2,$3,$4,'pwa',$5,$6) RETURNING id",[p.organizationId,p.siteId,p.facilityId,p.id,p.locale,JSON.stringify(context)])).rows[0];
 const req=(fields as any).supplier?.requirements;
 const summaryText=req?`Draft restored: ${[req.quantity,req.unit,req.material].filter(Boolean).join(' ')}${req.siteName||req.location?' for '+(req.siteName||req.location):''}${req.requiredDate?' on '+req.requiredDate:''}. Tell me what to continue or change.`:undefined;
 return {sessionId:row.id,context,pendingAction:draft||null,...(summaryText?{summaryText}:{})};
});}
export async function bindDraft(p:Principal,sessionId:string,draftId:string){return transaction(p,async db=>{
 const session=(await db.query('SELECT * FROM vb.conversation_sessions WHERE id=$1 AND actor_id=$2 AND organization_id=$3 AND site_id IS NOT DISTINCT FROM $4 AND facility_id IS NOT DISTINCT FROM $5 AND expires_at>now() FOR UPDATE',[sessionId,p.id,p.organizationId,p.siteId,p.facilityId])).rows[0];
 requireCondition(session,404,'SESSION_NOT_FOUND','This conversation is unavailable.');
 const targetSite=session.context?.assignmentSiteId||p.siteId;if(targetSite)await principalAtSite(p,targetSite,db);
 const draft=(await db.query('SELECT * FROM vb.pending_actions WHERE id=$1 AND actor_id=$2 AND site_id IS NOT DISTINCT FROM $3 AND facility_id IS NOT DISTINCT FROM $4 AND consumed_at IS NULL AND cancelled_at IS NULL AND expires_at>now()',[draftId,p.id,targetSite,p.facilityId])).rows[0];
 requireCondition(draft,409,'STALE_CONFIRMATION','Review a current action first.');
 const context={...session.context,turnGeneration:(session.context?.turnGeneration||0)+1,proposal:undefined,pendingActionId:draft.id,pendingBinding:{id:draft.id,version:draft.version,payloadHash:draft.payload_hash},eligibleActionIds:[draft.id]};
 await db.query('UPDATE vb.conversation_sessions SET context=$1,updated_at=now() WHERE id=$2',[JSON.stringify(context),sessionId]);return draft;
});}
export async function confirmSpoken(p:Principal,sessionId:string,memory:{originSiteId?:string|null;turnGeneration?:number;pendingActionId?:string;pendingBinding?:{id:string;version:number;payloadHash:string};eligibleActionIds?:string[]},requestId:string){
 const binding=memory.pendingBinding;
 requireCondition(binding&&memory.pendingActionId===binding.id,409,'NO_SPOKEN_PREVIEW','Review the action before saying yes.');
 requireCondition(new Set(memory.eligibleActionIds||[binding.id]).size===1,409,'AMBIGUOUS_CONFIRMATION','Choose the action to confirm.');
 return confirmAction(p,binding!.id,binding!.version,binding!.payloadHash,`voice:${sessionId}:${binding!.id}:${binding!.version}`,requestId,{sessionId,generation:memory.turnGeneration,originSiteId:memory.originSiteId});
}

export function hospitalReceiptIntent(text:string){return !/do not|don't|नहीं|না|வேண்டாம்/iu.test(text)&&/acknowledge(?:.*(?:receipt|handover))?|confirm receipt|प्राप्ति.*पुष्टि|प्राप्ति.*दर्ज|हस्तांतरण.*स्वीकार|প্রাপ্তি.*স্বীকার|প্রাপ্তি.*নিশ্চিত|பெற்றதை.*உறுதிப்படுத்து|பெற்றதை.*ஒப்புக்கொள்|பெற்றதைப்.*பதிவு/iu.test(text);}
