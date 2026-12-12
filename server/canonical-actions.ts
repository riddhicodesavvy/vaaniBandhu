import type {Principal} from './db.ts';
import type {CanonicalOperationPlan} from './canonical-plan.ts';
import {actionSchemas,type ActionType} from './contracts.ts';
import * as domain from './domain.ts';
import {organizationWorkers,principalAtSite} from './sites.ts';
import {resolveWorkerCandidates} from './worker-resolution.ts';
import {missingQuestion} from './missing-question.ts';
import {enterOperation,type Operation} from './conversation-context.ts';
import {attendanceRecordsTyped} from './attendance-read.ts';
import {applyCorrections} from './correction-reducer.ts';

/** Typed preparation only. All consequential changes retain domain confirmation. */
export async function prepareCanonicalAction(p:Principal,plan:CanonicalOperationPlan,memory:Record<string,any>,requestId:string){
 const action=plan.action!;
 domain.roleGate(p,action.type);
 const incomingRecordings=memory.incomingSourceRecordingIds||[];
 const currentUtterance=memory.currentUtterance;
 const focus=memory.focus;
 const focusBound=memory.focusBoundToCurrentTurn===true&&plan.conversationRef!=='correct';
 if(focusBound&&focus?.siteId&&focus.siteId!==p.siteId)p=await principalAtSite(p,focus.siteId);
 const sourceChannel=memory.sourceChannel==='telegram'?'telegram':'pwa';
 const operation:Operation=action.type.includes('leave')?'leave':action.type.includes('wage')?'wages':action.type.includes('attendance')?'attendance':action.type.includes('procurement')?'procurement':action.type.includes('handover')?'hospital':action.type.includes('incident')?'safety':action.type.includes('unavailability')?'availability':'tasks';
 // Older sessions may have an exact binding without an operation tag. Keep it
 // until cancellation succeeds rather than losing it during context migration.
 if(!memory.activeOperation&&!memory.supplier&&!memory.proposal&&memory.pendingActionId)memory.activeOperation=operation;
 enterOperation(memory,{mode:plan.conversationRef==='resume'?'resume':'operation',operation});
 if(currentUtterance)memory.currentUtterance=currentUtterance;
 if(focusBound){memory.focus=focus;memory.focusBoundToCurrentTurn=true;}
 memory.sourceRecordingIds=plan.conversationRef==='new'?incomingRecordings:[...new Set([...(memory.sourceRecordingIds||[]),...incomingRecordings])].slice(-8);
 const same=plan.conversationRef==='continue'||plan.conversationRef==='correct';
 const prior=same&&memory.proposal?.actionType===action.type?memory.proposal.slots:{};
 const slots:Record<string,any>=applyCorrections({...prior,...action.payload},plan.corrections).slots;
 const clarify=(fields:string[])=>{
  memory.proposal={kind:'draft',actionType:action.type,slots};
  return {replyText:missingQuestion(fields,p.locale),outputLocale:p.locale,records:[],authOutcome:'needs_clarification',domainOperation:action.type};
 };
 const boundWorker=focusBound&&focus?.workerUserId&&'workerUserId' in actionSchemas[action.type].shape;
 if(boundWorker)slots.workerUserId=focus.workerUserId;
 if(['create_task','create_group_task','set_worker_wage_agreement','create_shift','correct_worker_language'].includes(action.type)&&plan.entities.workerRefs.length&&!boundWorker){
  const catalog=(await organizationWorkers(p)).filter(w=>w.site_id===p.siteId);
  const unique=[...new Map(catalog.map(w=>[w.user_id,w])).values()];
  const selected=[];
  for(const ref of plan.entities.workerRefs){
   const matches=resolveWorkerCandidates(ref,unique,ref,ref);
   if(matches.length!==1)return clarify(['workerUserId']);
   selected.push(matches[0].user_id);
  }
  if(action.type==='create_group_task')slots.workerUserIds=[...new Set(selected)];
  else {if(new Set(selected).size!==1)return clarify(['workerUserId']);slots.workerUserId=selected[0];}
 }
 const workerIds=[...(slots.workerUserId?[slots.workerUserId]:[]),...(Array.isArray(slots.workerUserIds)?slots.workerUserIds:[])];
 if(workerIds.length){
  if(p.role==='worker'&&workerIds.some(id=>id!==p.id))return {replyText:({en:'You can only change records authorized for your own account.',hi:'आप केवल अपने खाते के अधिकृत रिकॉर्ड बदल सकते हैं।',bn:'আপনি কেবল নিজের অ্যাকাউন্টের অনুমোদিত নথি পরিবর্তন করতে পারেন।',ta:'உங்கள் கணக்கிற்கு அனுமதிக்கப்பட்ட பதிவுகளை மட்டுமே மாற்ற முடியும்.'}[p.locale]),outputLocale:p.locale,records:[],authOutcome:'refuse_privacy',domainOperation:action.type};
  if(p.role==='contractor'){const catalog=(await organizationWorkers(p)).filter(worker=>worker.site_id===p.siteId);if(workerIds.some(id=>!catalog.some(worker=>worker.user_id===id)))return clarify(['workerUserId']);}
 }
 if('attendanceId' in actionSchemas[action.type].shape){
  const id=focusBound&&focus?.attendanceId?focus.attendanceId:slots.attendanceId;
  if(!id&&p.role!=='worker')return clarify(['attendanceId']);
  const records=await attendanceRecordsTyped(p,{period:{from:'0001-01-01',to:'9999-12-31'},...(id?{attendanceId:id}:{states:['working','on_break']}),...(p.role==='worker'?{workerUserIds:[p.id]}:{})});
  if(records.length!==1||id&&records[0].id!==id)return clarify(['attendanceId']);
  const record=records[0];slots.attendanceId=record.id;
  if('expectedVersion' in actionSchemas[action.type].shape){
   if(slots.expectedVersion!=null&&slots.expectedVersion!==record.version)return clarify(['expectedVersion']);
   slots.expectedVersion=record.version;
  }
 }
 if('taskId' in actionSchemas[action.type].shape){
  const id=focusBound&&focus?.taskId?focus.taskId:plan.entities.taskId||slots.taskId||memory.focus?.taskId;
  if(!id)return clarify(['taskId']);
  const resolved=await domain.getTaskAcrossSites(p,id);p=resolved.principal;const task=resolved.task;
  slots.taskId=task.id;
  if(memory.focus?.taskId===id&&memory.focus?.taskRevisionId&&memory.focus.taskRevisionId!==task.current_revision_id)return clarify(['expectedVersion']);
  if('expectedVersion' in actionSchemas[action.type].shape){
   if(slots.expectedVersion!=null&&slots.expectedVersion!==task.version)return clarify(['expectedVersion']);
   slots.expectedVersion=task.version;
  }
  if('assignmentId' in actionSchemas[action.type].shape&&!slots.assignmentId){
   const candidates=task.assignments.filter((a:any)=>p.role==='worker'?a.worker_user_id===p.id:memory.focus?.workerUserId?a.worker_user_id===memory.focus.workerUserId:false);
   if(candidates.length!==1)return clarify(['assignmentId']);
   slots.assignmentId=candidates[0].id;
  }
 }
 if(currentUtterance&&'sourceUtterance' in actionSchemas[action.type].shape)slots.sourceUtterance=currentUtterance;
 if(currentUtterance&&'originalText' in actionSchemas[action.type].shape)slots.originalText=currentUtterance;
 if(['create_task','create_group_task','revise_task','send_task_message'].includes(action.type))slots.sourceRecordingIds=memory.sourceRecordingIds||[];
 if(action.type==='send_task_message')slots.sourceChannel=sourceChannel;
 const parsed=actionSchemas[action.type].safeParse(slots);
 if(!parsed.success)return clarify([...new Set(parsed.error.issues.map(issue=>String(issue.path[0]||'details')))]);
 // Cancellation and replacement insert share a transaction: a failed insert
 // must leave the original preview usable. Publish memory only after commit.
 const draft=memory.pendingActionId
  ?await domain.draftAction(p,action.type as ActionType,parsed.data,requestId,memory.pendingActionId)
  :await domain.draftAction(p,action.type as ActionType,parsed.data,requestId);
 memory.assignmentSiteId=draft.site_id||p.siteId;
 memory.pendingActionId=draft.id;
 memory.pendingBinding={id:draft.id,version:draft.version,payloadHash:draft.payload_hash};
 memory.eligibleActionIds=[draft.id];memory.proposal=undefined;delete memory.recoverableActionId;
 return {replyText:({en:'Review this exact action before confirming. Nothing has changed yet.',hi:'पुष्टि करने से पहले इस कार्रवाई की समीक्षा करें। अभी कोई बदलाव नहीं हुआ है।',bn:'নিশ্চিত করার আগে এই কাজটি পর্যালোচনা করুন। এখনও কিছু বদলায়নি।',ta:'உறுதிப்படுத்தும் முன் இந்தச் செயலை மதிப்பாய்வு செய்யுங்கள். இன்னும் மாற்றம் ஏதும் இல்லை.'}[p.locale]),outputLocale:p.locale,records:[draft],pendingAction:draft,authOutcome:'allow',domainOperation:action.type};
}
