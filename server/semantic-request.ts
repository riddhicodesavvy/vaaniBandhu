import {z} from 'zod';
import {operationalText} from './speech-language.ts';
import {financialConcepts} from './financial-intent.ts';
export function explicitReadScope(text:string):'all_authorized'|'current'|null{
 if(/\b(?:all|both|every|across)\b.{0,70}\bsites?\b|सभी.*(?:साइट|जगह)|सब.*साइट|সব.*সাইট|সাইট.*মিলিয়ে|அனைத்து.*தள|எல்லா.*தள|sabhi.*site|shob.*site/iu.test(text))return 'all_authorized';
 if(/\b(?:this|current|selected|only\s+this)\s+site\b|इस\s+साइट|এই\s+সাইট|இந்த.*தள/iu.test(text))return 'current';
 return null;
}
export const semanticRequestSchema=z.object({
 operation:z.enum(['headcount','attendance_current','attendance_pending','earnings','wage_rates','tasks','availability','procurement','clarify']),
 mode:z.enum(['read','mutation','clarify']),scope:z.enum(['current','all_authorized']),
 workerReferences:z.array(z.string().max(160)).max(10),siteReferences:z.array(z.string().max(200)).max(10),
 dateExpression:z.string().max(160).nullable(),timeExpression:z.string().max(80).nullable(),
 quantities:z.array(z.object({value:z.string().regex(/^\d+(?:\.\d+)?$/),unit:z.string().max(40)}).strict()).max(10),
 wageAmount:z.string().regex(/^\d+(?:\.\d{1,2})?$/).nullable(),trade:z.string().max(80).nullable(),
 conversationReference:z.enum(['new','continue','correct']),missing:z.array(z.string().max(80)).max(10),requiresConfirmation:z.boolean()
 ,actionType:z.enum(['create_task','revise_task','cancel_task']).nullable().optional(),instructions:z.string().max(2000).nullable().optional(),deadlineExpression:z.string().max(160).nullable().optional()
}).strict();
export type SemanticRequest=z.infer<typeof semanticRequestSchema>;
export function deterministicRequest(input:string):SemanticRequest|null{
 const t=operationalText(input).normalize('NFKC').toLowerCase();
 const concepts=financialConcepts(t);
 const mutation=concepts.mutation||/\b(?:assign|cancel|buy|send)\b|सौंप|বরাদ্দ|ஒதுக்கு/iu.test(t)||(!concepts.finance&&/\b(?:start|finish)\b/iu.test(t));
 if(mutation)return null;
 const scope=explicitReadScope(t)||'current';
 const today=/\btoday\b|\baaj\b|\bajke\b|\b(?:indru|innikki|innikku|inikki)\b|आज|আজ|இன்ற/iu.test(t),wage=/earn|wages?|salary|kamai|kamaaya|kamaya|sambalam|kooli|taka|कमाई|कमाया|मजदूरी|वेतन|উপার্জন|আয়|মজুরি|ஊதிய|சம்பளம்|சம்பாதி/iu.test(t);
 const rate=/\brates?\b|\bper\s+hour\b|दर|হার|விகித/iu.test(t),attendance=/attendance|हाजिरी|उपस्थिति|হাজিরা|வருகை/iu.test(t);
 const pending=attendance&&/verificat|needs?\s+(?:review|verif)|awaiting|pending|सत्यापन|जाँच|যাচাই|சரிபார்ப்ப/iu.test(t);
 const count=/head\s*count|\bcount\b|how\s+(?:many|big|large)|number\s+of|total\s+(?:staff|employees|workers|crew)|कितने|कितना|कुल|কতজন|মোট|எத்தனை|மொத்த|kitne|kotojon|ethanai/iu.test(t)&&/workers?|employees?|staff|people|crew|team|headcount|workforce|painters?|electricians?|masons?|carpenters?|कर्मचारी|मजदूर|श्रमिक|কর্মী|শ্রমিক|தொழிலாள|ஊழியர்|mazdoor|shramik/iu.test(t);
 const own=/\b(?:my|me|i|amar|amake|enaku|enakku|mujhe)\b|मुझे|मेरा|मेरे|আমাকে|আমার|நான்|எனக்கு|என்/iu.test(t);
 const work=/\b(?:tasks?|work|job|velai|kaj|kaam)\b|काम|कार्य|কাজ|வேலை|பணி/iu.test(t),question=/\b(?:what|where|which|show|list|enna|enga|ki|kothay|kothai|kya|kahan)\b|क्या|कहाँ|कौन|কী|কি|কোথা|என்ன|எங்கே/iu.test(t);
 const operation=concepts.dispute?null:concepts.rates?'wage_rates':concepts.finance?'earnings':pending?'attendance_pending':rate&&(wage||/hourly|pay|per\s+hour|घंट|ঘণ্ট|மணி/iu.test(t))?'wage_rates':wage&&today?'earnings':count&&!/present|available|working|scheduled|on\s+leave|उपस्थित|উপস্থিত|வருகை/iu.test(t)?'headcount':own&&work&&question&&!wage&&!attendance?'tasks':null;
 if(!operation)return null;
 return semanticRequestSchema.parse({operation,mode:'read',scope,workerReferences:[],siteReferences:[],dateExpression:today?'today':null,timeExpression:null,quantities:[],wageAmount:null,trade:/\b(painter|electrician|mason|carpenter)s?\b/i.exec(t)?.[1]||(/पेंटर|রংমিস্ত্রি|வண்ணக்காரர்/iu.test(t)?'painter':/मिस्त्री|রাজমিস্ত্রি|கொத்தனார்/iu.test(t)?'mason':/बढ़ई|কাঠমিস্ত্রি|தச்சர்/iu.test(t)?'carpenter':/इलेक्ट्रीशियन|ইলেকট্রিশিয়ান|மின்பணியாளர்/iu.test(t)?'electrician':null),conversationReference:'new',missing:[],requiresConfirmation:false});
}
/** Semantic output proposes fields only; existing business schemas resolve and preview. */
export function semanticPreparation(request:SemanticRequest,source:string){
 if(request.mode!=='mutation'||!request.actionType)return null;
 const instruction=request.instructions&&source.includes(request.instructions)?request.instructions:undefined;
 return {contextMode:request.conversationReference,...(request.workerReferences.length===1?{workerQuery:request.workerReferences[0]}:{}),...(request.siteReferences.length===1?{siteQuery:request.siteReferences[0]}:{}),...(instruction?{instructions:instruction,title:instruction.slice(0,100)}:{}),...(request.dateExpression?{startExpression:[request.dateExpression,request.timeExpression].filter(Boolean).join(' ')}:{}),...(request.deadlineExpression?{endExpression:request.deadlineExpression}:{})};
}
export function canonicalRead(request:SemanticRequest,original:string){
 if(request.mode!=='read')return null;
 const prefix={headcount:'How many workers are in my team?',attendance_pending:'Who needs attendance verification?',wage_rates:'Show wage rates.',earnings:'Recorded wage statements:',attendance_current:'Who is working today?',tasks:'Show tasks.',availability:'Which workers are available?',procurement:'',clarify:''}[request.operation];
 return prefix?[prefix,request.trade,original,...request.workerReferences,...request.siteReferences,request.dateExpression,request.timeExpression].filter(Boolean).join(' '):null;
}
/** Source scope wins over a model hint; authorization is still resolved by business services. */
export function normalizeSemanticRequest(value:unknown,source:string):SemanticRequest{
 const r=semanticRequestSchema.parse(value),explicit=explicitReadScope(source);
 if(explicit)r.scope=explicit;
 if(r.siteReferences.length)r.scope='current';
 const local=deterministicRequest(source);
 if(r.mode==='clarify'&&local?.mode==='read'&&local.operation===r.operation&&!r.missing.length&&!r.actionType&&!r.requiresConfirmation)r.mode='read';
 return r;
}
