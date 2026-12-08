import {procurementLanguage} from './procurement-language.ts';
import {resolveSchedule} from './voice-schedule.ts';
import type {Requirements} from './sponsors/providers.ts';
export type ProcurementPhase='COLLECTING_REQUIREMENTS'|'AWAITING_CLARIFICATION'|'READY_TO_SEARCH'|'SEARCHING'|'RESULTS'|'NO_RESULTS'|'FAILED';
export function missingProcurement(r:Partial<Requirements>){return [!r.material?'material':null,!r.quantity||!r.unit?'quantity and unit':null,!r.location?'delivery city':null,!r.requiredDate&&!r.requiredAt?'required delivery date or time':null].filter((v):v is string=>!!v);}
export function researchConsent(text:string):boolean|undefined{
 const t=text.normalize('NFKC').trim().replace(/[.!।,]+/gu,' ').replace(/\s+/gu,' ').trim();
 if(/\b(?:not|don't|do not|never|wait|cancel|purchase|order|pay|contact|call|send)\b|नहीं|मत|না|வேண்டாம்/iu.test(t))return false;
 if(/^(?:yes|yeah|yep|sure|okay|ok|go ahead|go for it|do it|please search|search now|हाँ|हां|जी हाँ|হ্যাঁ|ঠিক আছে|ஆம்|சரி)(?:\s+(?:please|go|ahead|for|it|search|find|the|suppliers|and|do|yes|them|now))*$/iu.test(t))return true;
 if(/^(?:retry|try again|search again|look again|फिर|আবার|மீண்டும்)/iu.test(t))return true;
 if(/\b(?:search|find|look for|discover)\b.*\b(?:suppliers?|dealers?|distributors?|retailers?|them|it)\b|\bshow me where\b.*\b(?:get|buy|find)\b|खोज|ढूँढ|খুঁজ|தேடு/iu.test(t))return true;
 return undefined;
}
export function deliveryTiming(text:string,zone='Asia/Kolkata',now=new Date()):Partial<Requirements>{
 let canonical=procurementLanguage(text).toLowerCase();const originalCanonical=canonical;
 if(!/tomorrow|today|next|this|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{4}-\d{2}-\d{2}|\bnoon\b|\d.*(?:january|february|march|april|may|june|july|august|september|october|november|december)/iu.test(canonical))return {};
 canonical=canonical.replace(/\b(\d{1,2})(?::(\d{2}))?\s*(?:o['’]?clock\s*)?(?:in\s+(?:the\s+)?)?(morning|afternoon|evening|night)\b/giu,(_all,h,m,period)=>`${h}:${m||'00'} ${period==='morning'?'am':'pm'}`);
 const time=resolveSchedule(canonical,false,zone,now);if(!time)return {};
 const explicit=/\bnoon\b|\d\s*(?:am|pm)\b|\d:\d{2}|morning|afternoon|evening/iu.test(canonical);
 const requiredDate=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(time));
 const requiredTime=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(time));
 return {requiredDate,...(explicit?{requiredAt:time,requiredTime}:{}),deliveryWindow:/morning/iu.test(originalCanonical)?'morning':/afternoon/iu.test(originalCanonical)?'afternoon':/evening/iu.test(originalCanonical)?'evening':''};
}
