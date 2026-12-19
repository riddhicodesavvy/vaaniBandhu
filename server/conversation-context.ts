import {explicitYes,explicitCancel} from './voice-actions.ts';
import {financialQuestion} from './financial-queries.ts';
import {operationalQuestion} from './voice-queries.ts';
import {operationalText} from './speech-language.ts';
import {delegatedSelection} from './assignment-context.ts';

export type Operation='procurement'|'attendance'|'wages'|'tasks'|'leave'|'availability'|'safety'|'hospital';
export function latestTurn(text:string){
 if(explicitYes(text))return {mode:'confirm' as const};
 if(explicitCancel(text))return {mode:'cancel' as const};
 const normalized=operationalText(text);
 const delegated=delegatedSelection(text);
 if(delegated&&!/^(?:(?:who|which|what|how|show|list)\b|कौन|कितन|কারা|কোন\s|யார்|எந்த)/iu.test(text.trim()))return {mode:'operation' as const,operation:'tasks' as const};
 const operation:Operation|undefined=/supplier|procurement|cement|sand\b|steel|bricks?|सीमेंट|खरीद|সিমেন্ট|সরবরাহকারী|சிமெண்ட்|வழங்குநர்/iu.test(text)?'procurement':
 /wage|salary|earn|payable|वेतन|मजदूरी|कमाई|মজুরি|উপার্জন|ஊதிய|சம்பளம்/iu.test(text)?'wages':
 /leave|छुट्टी|ছুটি|விடுப்பு/iu.test(text)&&!/\bleave\s+(?:the|it|that|this|those|these)\b/iu.test(text)?'leave':
 delegated?'tasks':
 /attendance|present|clock (?:in|out)|start.*work|finish.*work|उपस्थित|हाजिर|काम शुरू|হাজির|উপস্থিত|কাজ শুরু|வருகை|வந்துள்ள|வந்திருக்கிற|வேலையைத் தொடங்கு/iu.test(normalized)?'attendance':
 /available|availability|उपलब्ध|পাওয়া|கிடைக்க/iu.test(text)?'availability':
 /hospital|handover|patient|अस्पताल|হাসপাতাল|மருத்துவமனை/iu.test(text)?'hospital':
 /safety|injur|accident|चोट|दुर्घटना|আহত|காயம்/iu.test(text)?'safety':
 /task|assign|work|काम|कर्मचारी|কাজ|কর্মী|பணி|வேலை/iu.test(text)?'tasks':undefined;
 const completeQuestion=/^(?:what|which|who|how|can you tell|could you tell)\b/iu.test(text)&&text.trim().split(/\s+/u).length>=4&&!/^(?:what|how) about\b/iu.test(text);
 const read=completeQuestion||financialQuestion(normalized)||operationalQuestion(normalized)||/^(?:which|what|who|how|show|list|read)\b|कौन|क्या|कितन|কোন|কারা|কত|কী|எந்த|யார்|எவ்வளவு/iu.test(text)&&!!operation;
 const resume=/^(?:resume|continue|return to)|जारी|চালিয়ে|தொடர/iu.test(text)&&!!operation;
 return {mode:resume?'resume' as const:read?'read' as const:operation?'operation' as const:'followup' as const,operation};
}

// Each operation owns its entities, clarification fields and confirmation binding.
// Suspended contexts are recoverable data, never eligible spoken confirmations.
const persistent=new Set(['messages','originSiteId','turnGeneration','operationContexts','activeOperation']);
// Metadata belongs to the incoming turn, never to a suspended operation. Keep
// it through a topic switch without archiving/restoring an old utterance.
const turnMetadata=new Set(['currentUtterance','incomingSourceRecordingIds','incomingFocus','sourceChannel','focusBoundToCurrentTurn']);
export function enterOperation(memory:Record<string,any>,turn:{mode:ReturnType<typeof latestTurn>['mode'];operation?:Operation}){
 if(turn.mode==='confirm'||turn.mode==='cancel'||turn.mode==='followup')return false;
 const active=(memory.activeOperation||(memory.supplier?'procurement':memory.attendancePending?'attendance':memory.proposal?.actionType?.includes('leave')?'leave':memory.proposal?.actionType?.includes('wage')?'wages':memory.proposal?.actionType?'tasks':undefined)) as Operation|undefined;
 const next=turn.operation;
 if(turn.mode!=='read'&&active===next)return false;
 const contexts={...memory.operationContexts};
 const snapshot=Object.fromEntries(Object.entries(memory).filter(([key])=>!persistent.has(key)&&!turnMetadata.has(key)&&!(key==='focus'&&memory.focusBoundToCurrentTurn===true&&!memory.incomingFocus)));
 if(active&&Object.keys(snapshot).length)contexts[active]=snapshot;
 for(const key of Object.keys(memory))if(!persistent.has(key)&&!turnMetadata.has(key))delete memory[key];
 // Transcript belongs to this conversation; only operation-owned slots and
 // confirmation bindings are suspended. Dropping turns breaks later references.
 memory.operationContexts=contexts;memory.activeOperation=turn.mode==='read'?undefined:next;
 if(turn.mode==='resume'&&next&&contexts[next]){
  const draft=Object.fromEntries(Object.entries(contexts[next]).filter(([key])=>!turnMetadata.has(key)&&!['pendingActionId','pendingBinding','eligibleActionIds'].includes(key)));
  Object.assign(memory,draft); // A saved action must be reviewed/bound again before yes.
 }
 return true;
}
