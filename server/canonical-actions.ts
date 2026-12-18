import {applyInstructionEdits} from './instruction-edit.ts';
import {transaction,type Principal} from './db.ts';
import type {CanonicalOperationPlan} from './canonical-plan.ts';
import {actionSchemas,type ActionType} from './contracts.ts';
import * as domain from './domain.ts';
import {organizationWorkers,principalAtSite} from './sites.ts';
import {resolveWorkerCandidates} from './worker-resolution.ts';
import {missingQuestion} from './missing-question.ts';
import {enterOperation,type Operation} from './conversation-context.ts';
import {attendanceRecordsTyped} from './attendance-read.ts';
import {applyCorrections,resolvePluralWorkers} from './correction-reducer.ts';
import {draftSummaryText} from './draft-preview.ts';
import {rankWorkers,type WorkerAvailability} from './worker-availability.ts';
import {assignmentAvailabilityText,assignmentAvailabilityGuidance} from './assignment-availability.ts';
import {AppError} from './errors.ts';

/** Typed preparation only. All consequential changes retain domain confirmation. */
export async function prepareCanonicalAction(p:Principal,plan:CanonicalOperationPlan,memory:Record<string,any>,requestId:string,options:{requireSiteSelection?:boolean;unresolvedSite?:boolean;explicitSite?:boolean}={}){
 const action=plan.action!;
 domain.roleGate(p,action.type);
 const incomingRecordings=memory.incomingSourceRecordingIds||[];
 const currentUtterance=memory.currentUtterance;
 const freshTask=plan.conversationRef==='new'&&['create_task','create_group_task'].includes(action.type);
 if(freshTask&&!memory.focusBoundToCurrentTurn)delete memory.focus;
 const focus=memory.incomingFocus||memory.focus;
 const focusBound=memory.focusBoundToCurrentTurn===true&&plan.conversationRef!=='correct';
 if(focusBound&&focus?.siteId&&focus.siteId!==p.siteId)p=await principalAtSite(p,focus.siteId);
 const sourceChannel=memory.sourceChannel==='telegram'?'telegram':'pwa';
 const operation:Operation=action.type.includes('leave')?'leave':action.type.includes('wage')?'wages':action.type.includes('attendance')?'attendance':action.type.includes('procurement')?'procurement':action.type.includes('handover')?'hospital':action.type.includes('incident')?'safety':action.type.includes('unavailability')?'availability':'tasks';
 // Older sessions may have an exact binding without an operation tag. Keep it
 // until cancellation succeeds rather than losing it during context migration.
 if(!memory.activeOperation&&!memory.supplier&&!memory.proposal&&memory.pendingActionId)memory.activeOperation=operation;
 enterOperation(memory,{mode:plan.conversationRef==='resume'?'resume':'operation',operation});
 if(currentUtterance)memory.currentUtterance=currentUtterance;
 if(memory.focusBoundToCurrentTurn===true){memory.focus=focus;memory.focusBoundToCurrentTurn=true;}
 memory.sourceRecordingIds=plan.conversationRef==='new'?incomingRecordings:[...new Set([...(memory.sourceRecordingIds||[]),...incomingRecordings])].slice(-8);
 const same=plan.conversationRef==='continue'||plan.conversationRef==='correct'||plan.conversationRef==='resume';
 const previousProposal=same&&memory.proposal?.actionType===action.type?memory.proposal:undefined;
 const explicitWorker='workerUserId' in action.payload&&action.payload.workerUserId!=null;
 const workerRefs:string[]=plan.entities.workerRefs.length?plan.entities.workerRefs:!explicitWorker&&previousProposal?.entities?.workerRefs||[];
 const workerSelection=plan.entities.workerSelection||(plan.entities.workerRefs.length||explicitWorker?'named':previousProposal?.workerSelection)||'named';
 const chooseAvailable=action.type==='create_task'&&workerSelection==='available';
 const entities={...plan.entities,workerRefs:chooseAvailable?[]:workerRefs,pluralGroupRef:plan.entities.pluralGroupRef||previousProposal?.entities?.pluralGroupRef};
 let selectedSite=!options.unresolvedSite&&(!options.requireSiteSelection||!!(focusBound&&focus?.siteId));
 const proposalSite=!options.unresolvedSite&&same&&memory.proposal?.actionType===action.type?memory.proposal.siteId:undefined;
 if(options.requireSiteSelection&&proposalSite&&!focusBound&&!options.explicitSite){p=await principalAtSite(p,proposalSite);selectedSite=true;}
 let prior=same&&memory.proposal?.actionType===action.type?memory.proposal.slots:{};
 const activeDraftId=memory.pendingActionId||memory.recoverableActionId;
 if(same&&!options.unresolvedSite&&!Object.keys(prior).length&&activeDraftId){
  if(options.requireSiteSelection&&memory.assignmentSiteId&&!focusBound&&!options.explicitSite)p=await principalAtSite(p,memory.assignmentSiteId);
  const staged=await transaction(p,async db=>(await db.query('SELECT id,action_type,site_id,payload FROM vb.pending_actions WHERE id=$1 AND consumed_at IS NULL AND cancelled_at IS NULL AND expires_at>now()',[activeDraftId])).rows[0]);
  if(staged&&staged.action_type===action.type&&staged.payload&&typeof staged.payload==='object'){
   prior={...(staged.payload as Record<string,unknown>)};
   if(staged.site_id&&staged.site_id!==p.siteId&&!focusBound&&!options.explicitSite)p=await principalAtSite(p,staged.site_id);
   if(staged.site_id)selectedSite=true;
   memory.pendingActionId=staged.id;
  }
 }
 const slots:Record<string,any>=applyCorrections({...prior,...action.payload},plan.corrections).slots;
 const clarify=(fields:string[])=>{
  memory.proposal={kind:'draft',actionType:action.type,slots,entities,workerSelection,temporal:plan.temporal,...(selectedSite?{siteId:p.siteId}:{})};
  return {replyText:missingQuestion(fields,p.locale),outputLocale:p.locale,records:[],authOutcome:'needs_clarification',domainOperation:action.type};
 };
 // A known operation may still need clarification. Retain its supplied facts
 // for the next turn, but do not resolve records, replace a draft or stage one.
 if(plan.mode==='clarify'){
  const result=clarify(plan.missingParams.length?plan.missingParams:['details']);
  return {...result,replyText:plan.clarificationQuestion||result.replyText};
 }
 if(!selectedSite)return clarify(['siteId']);
 if(action.type==='create_group_task'&&workerSelection==='available')return clarify(['workerUserIds']);
 const boundWorker=!chooseAvailable&&focusBound&&focus?.workerUserId&&'workerUserId' in actionSchemas[action.type].shape;
 if(boundWorker)slots.workerUserId=focus.workerUserId;
 if(['create_task','create_group_task','set_worker_wage_agreement','create_shift','correct_worker_language'].includes(action.type)&&entities.workerRefs.length&&!boundWorker){
  const catalog=(await organizationWorkers(p)).filter(w=>w.site_id===p.siteId);
  const unique=[...new Map(catalog.map(w=>[w.user_id,w])).values()];
  const selected=[];
  const spokenEvidence=plan.conversationRef==='new'?(currentUtterance||''):((memory.messages||[]).map((m:any)=>String(m?.content||'')).join(' ')||currentUtterance||'');
  const allowGroupPlural=action.type==='create_group_task'&&entities.workerRefs.length===1&&!!entities.pluralGroupRef?.trim();
  for(const ref of entities.workerRefs){
   const matches=allowGroupPlural?resolvePluralWorkers(ref,unique):resolveWorkerCandidates(ref,unique,spokenEvidence||ref,currentUtterance||ref,action.type==='create_group_task'?undefined:slots.workerUserId,{referenceOnly:action.type==='create_group_task'});
   if(allowGroupPlural&&matches.length>1){selected.push(...matches.map(m=>m.user_id));continue;}
   if(matches.length!==1)return clarify(['workerUserId']);
   selected.push(matches[0].user_id);
  }
  if(action.type==='create_group_task')slots.workerUserIds=[...new Set(selected)];
  else {if(new Set(selected).size!==1)return clarify(['workerUserId']);slots.workerUserId=selected[0];}
 }
 if(chooseAvailable){
  const catalog=(await organizationWorkers(p)).filter(worker=>worker.site_id===p.siteId);
  const priorWorker=catalog.find(worker=>worker.user_id===slots.workerUserId);
  if(plan.entities.trade)slots.requiredTrade=plan.entities.trade;
  if(!slots.requiredTrade&&priorWorker?.trade)slots.requiredTrade=priorWorker.trade;
  delete slots.workerUserId;
  if(!slots.requiredTrade)return clarify(['requiredTrade']);
  const incomplete=actionSchemas.create_task.omit({workerUserId:true}).safeParse(slots);
  if(!incomplete.success)return clarify([...new Set(incomplete.error.issues.map(issue=>String(issue.path[0]||'details')))]);
  const ranked=await rankWorkers(p,slots.scheduledStart,slots.scheduledEnd,slots.requiredTrade);
  const eligible=ranked.filter(worker=>worker.eligible&&worker.siteId===p.siteId&&catalog.some(known=>known.user_id===worker.userId));
  if(!eligible.length){
   const result=clarify(['workerUserId']);
   const records=ranked.filter(worker=>worker.siteId===p.siteId&&catalog.some(known=>known.user_id===worker.userId)).map(worker=>({...worker,availabilityText:assignmentAvailabilityText(p,worker)}));
   const reasons=records.slice(0,5).map(worker=>worker.availabilityText);
   return {...result,replyText:[assignmentAvailabilityGuidance(p,true),...reasons].join('\n'),records};
  }
  slots.workerUserId=eligible[0].userId;
  slots.selectionBasis=`Server selection: ${eligible.length} eligible authorized workers; lowest recorded scheduled workload, then worker code and ID. Membership, trade, shifts, absence and allocation checks passed. Confirmation rechecks availability.`;
 }else delete slots.selectionBasis;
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
  const resolved=await domain.getTaskAcrossSites(p,id);if(options.explicitSite&&resolved.principal.siteId!==p.siteId)return clarify(['siteId']);p=resolved.principal;const task=resolved.task;
  slots.taskId=task.id;
  if(memory.focus?.taskId===id&&memory.focus?.taskRevisionId&&memory.focus.taskRevisionId!==task.current_revision_id)return clarify(['expectedVersion']);
  if('expectedVersion' in actionSchemas[action.type].shape){
   if(slots.expectedVersion!=null&&slots.expectedVersion!==task.version)return clarify(['expectedVersion']);
   slots.expectedVersion=task.version;
  }
  if(action.type==='revise_task'&&slots.instructionEdits){
   if(slots.instructions!==undefined)throw new AppError(422,'INSTRUCTION_PATCH_AMBIGUOUS','Supply either exact passage edits or complete instructions, not both. Nothing was changed.');
   slots.instructions=applyInstructionEdits(task.instructions,slots.instructionEdits);delete slots.instructionEdits;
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
 if(action.type==='report_incident'&&slots.simulated!==true&&!slots.location)return clarify(['location']);
 if(!parsed.success)return clarify([...new Set(parsed.error.issues.map(issue=>String(issue.path[0]||'details')))]);
 if(action.type==='create_task'||action.type==='create_group_task'){
  try{await domain.validateAssignment(p,action.type,parsed.data);}catch(error){
   const unavailable=(error as AppError&{availability?:WorkerAvailability}).availability;
   if(!(error instanceof AppError)||!unavailable||unavailable.eligible||unavailable.siteId!==p.siteId||!workerIds.includes(unavailable.userId))throw error;
   const result=clarify(['workerUserId']);
   return {...result,replyText:assignmentAvailabilityText(p,unavailable)+' '+assignmentAvailabilityGuidance(p),records:[{...unavailable,availabilityText:assignmentAvailabilityText(p,unavailable)}]};
  }
 }
 // Cancellation and replacement insert share a transaction: a failed insert
 // must leave the original preview usable. Publish memory only after commit.
 const draft=memory.pendingActionId
  ?await domain.draftAction(p,action.type as ActionType,parsed.data,requestId,memory.pendingActionId)
  :await domain.draftAction(p,action.type as ActionType,parsed.data,requestId);
 memory.assignmentSiteId=draft.site_id||p.siteId;
 memory.pendingActionId=draft.id;
 memory.pendingBinding={id:draft.id,version:draft.version,payloadHash:draft.payload_hash};
 memory.eligibleActionIds=[draft.id];memory.proposal=undefined;delete memory.recoverableActionId;
 const preview=await draftSummaryText(p,draft,p.locale).catch(()=>null);
 const fallback={en:'Review this exact action before confirming. Nothing has changed yet.',hi:'पुष्टि करने से पहले इस कार्रवाई की समीक्षा करें। अभी कोई बदलाव नहीं हुआ है।',bn:'নিশ্চিত করার আগে এই কাজের বিবরণ দেখুন। এখনও কিছু বদলায়নি।',ta:'உறுதிப்படுத்தும் முன் இந்தச் செயலின் விவரங்களை மதிப்பாய்வு செய்யுங்கள். இன்னும் மாற்றம் இல்லை.'}[p.locale];
 return {replyText:preview?.text||fallback,outputLocale:preview?.locale||p.locale,records:[draft],pendingAction:draft,authOutcome:'allow',domainOperation:action.type};
}
