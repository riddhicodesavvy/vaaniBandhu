import type {Principal} from './db.ts';
import {validateCanonicalPlan,type CanonicalOperationPlan} from './canonical-plan.ts';
import {prepareCanonicalAction} from './canonical-actions.ts';
import {applyCorrections} from './correction-reducer.ts';
import {enterOperation} from './conversation-context.ts';
import {addCalendarDays,localWallClock,localCalendarDay} from './temporal-contract.ts';
import * as domain from './domain.ts';

/** Native dates are interpreted once upstream. Leave uses explicit calendar or timestamp slots. */
export async function canonicalLeave(p:Principal,plan:CanonicalOperationPlan,memory:Record<string,any>,requestId:string){
 domain.roleGate(p,'apply_leave');
 const continued=['continue','correct','resume'].includes(plan.conversationRef);
 if(!continued)delete memory.pendingLeaveDays;
 enterOperation(memory,{mode:plan.conversationRef==='resume'?'resume':'operation',operation:'leave'});
 const previous=continued&&memory.proposal?.actionType==='apply_leave'?memory.proposal.slots:{};
 const zone=p.timezone||'Asia/Kolkata';
 const clarify=()=>({replyText:({en:'Please clarify the leave start, end or duration, and reason. Nothing has been submitted.',hi:'छुट्टी की शुरुआत, अंत या अवधि और कारण स्पष्ट करें। अभी आवेदन जमा नहीं हुआ है।',bn:'ছুটির শুরু, শেষ বা মেয়াদ এবং কারণ স্পষ্ট করুন। এখনও আবেদন জমা হয়নি।',ta:'விடுப்பின் தொடக்கம், முடிவு அல்லது கால அளவு மற்றும் காரணத்தைத் தெளிவாக்குங்கள். விண்ணப்பம் சமர்ப்பிக்கப்படவில்லை.'}[p.locale]),outputLocale:p.locale,records:[],authOutcome:'needs_clarification',domainOperation:'apply_leave'});
 if(plan.corrections.some(patch=>!['startsAt','endsAt','reason','scope','durationKind'].includes(patch.field)))return clarify();
 const from=plan.temporal.from;
 const through=plan.temporal.to;
 const days=plan.entities.leaveDays??(continued?memory.pendingLeaveDays:undefined);
 if(from&&through&&days&&addCalendarDays(from,days-1)!==through)return clarify();
 const durationKind=plan.entities.leaveDurationKind||previous.durationKind||((from&&through||days)?'full_day':undefined);
 let startsAt=plan.temporal.startsAt||previous.startsAt;
 let endsAt=plan.temporal.endsAt||previous.endsAt;
 if(durationKind==='full_day'){
  if(from)startsAt=localWallClock(from,'00:00',zone);
  const startDay=from||(startsAt?localCalendarDay(zone,new Date(startsAt)):undefined);
  if(through)endsAt=localWallClock(addCalendarDays(through,1),'00:00',zone);
  else if(startDay&&days)endsAt=localWallClock(addCalendarDays(startDay,days),'00:00',zone);
 }
 if(days&&(!startsAt||!endsAt))memory.pendingLeaveDays=days;
 else if(startsAt&&endsAt)delete memory.pendingLeaveDays;
 const source=memory.currentUtterance||previous.originalText||plan.entities.leaveReason;
 const base={...previous,locale:p.locale,scope:plan.scope==='all_authorized'?'organization':previous.scope||'site',...(durationKind?{durationKind}:{}),...(startsAt?{startsAt}:{}),...(endsAt?{endsAt}:{}),...(plan.entities.leaveReason?{reason:plan.entities.leaveReason}:{}),...(source?{originalText:source}:{})};
 const slots=applyCorrections(base,plan.corrections).slots;
 if(slots.startsAt&&slots.endsAt&&Date.parse(slots.endsAt)<=Date.parse(slots.startsAt))return clarify();
 const actionPlan=validateCanonicalPlan({...plan,action:{type:'apply_leave',payload:slots}});
 return prepareCanonicalAction(p,actionPlan,memory,requestId);
}
