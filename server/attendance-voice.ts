import {attendanceAmount} from './attendance-calculation.ts';
import {businessTranslation} from './business-translation.ts';
import {resolveWorkerCandidates} from './worker-resolution.ts';
import type {Principal} from './db.ts';
import {transaction} from './db.ts';
import {listWorkers} from './domain.ts';
import {attendanceData,attendanceDay,statementText} from './attendance-wages.ts';
import {formatPaise} from '../web/src/services/money.ts';
import {moneyReferences} from './money-reference.ts';
type Pending={kind:'rate'|'review';workerId?:string;attendanceId?:string;decision?:string;slots:any;originalText:string};
export type AttendanceMemory={attendancePending?:Pending};
const say=(p:Principal,en:string,hi:string,bn:string,ta:string)=>({en,hi,bn,ta}[p.locale]);
const units:Record<string,number>={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,thirty:30,sixty:60,एक:1,दो:2,तीस:30,এক:1,দুই:2,ত্রিশ:30,'ஒரு':1,'இரண்டு':2,'முப்பது':30};
export function durationFromSpeech(text:string){const normalized=text.replace(/[০-৯]/g,n=>String(n.charCodeAt(0)-2534)).replace(/[०-९]/g,n=>String(n.charCodeAt(0)-2406));let total=0,found=false;const rx=/(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|thirty|sixty|एक|दो|तीस|এক|দুই|ত্রিশ|ஒரு|இரண்டு|முப்பது)\s*[- ]?\s*(hours?|hrs?|minutes?|mins?|घंटे?|घंटों|मिनट|ঘণ্টা|ঘন্টা|মিনিট|மணி|நிமிடங்கள்|நிமிடம்)/giu;for(const m of normalized.matchAll(rx)){found=true;total+=(units[m[1].toLowerCase()]??Number(m[1]))*(/hour|hr|घंट|ঘণ্ট|ঘন্ট|மணி/i.test(m[2])?60:1);}return found&&Number.isInteger(total)?total:undefined;}
export async function attendanceVoice(p:Principal,text:string,memory:AttendanceMemory,focusAttendanceId?:string){
 if(p.role==='hospital')return null;
 text=moneyReferences(text);
 const t=text.trim().replace(/[০-৯]/g,n=>String(n.charCodeAt(0)-2534)).replace(/[०-९]/g,n=>String(n.charCodeAt(0)-2406)),pending=memory.attendancePending;
 const start=/^(?:(?:i have |i've )?start(?:ed)? (?:my |today'?s )?work(?:ing)?|clock in|काम शुरू करें[।]?|आज का काम शुरू करें[।]?|मैंने काम शुरू कर दिया(?: है)?|কাজ শুরু করুন[।]?|আজকের কাজ শুরু করুন[।]?|আমি কাজ শুরু করেছি|வேலையைத் தொடங்குங்கள்|இன்றைய வேலையைத் தொடங்குங்கள்|நான் வேலையைத் தொடங்கியுள்ளேன்)[.!।\s]*$/iu.test(t);
 const pause=/^(?:(?:i am |i'm )?tak(?:e|ing) (?:a |my )?break|start my break|pause (?:my )?work|विराम लें|ब्रेक लें|मैं ब्रेक ले रहा(?: हूँ)?|मैं ब्रेक ले रही(?: हूँ)?|বিরতি নিন|আমার বিরতি শুরু করুন|আমি বিরতি নিচ্ছি|இடைவேளை எடுங்கள்|நான் இடைவேளை எடுக்கிறேன்)[.!।\s]*$/iu.test(t);
 const resume=/^(?:(?:i am |i'm )?back from (?:my )?break|resume (?:my )?work|फिर काम शुरू करें|आবার काम शुरू करें|मैं ब्रेक से वापस आ गया(?: हूँ)?|मैं ब्रेक से वापस आ गई(?: हूँ)?|আবার কাজ শুরু করুন|আমি বিরতি থেকে ফিরে এসেছি|மீண்டும் வேலையைத் தொடங்குங்கள்|நான் இடைவேளையில் இருந்து திரும்பிவிட்டேன்)[.!।\s]*$/iu.test(t);
 const finish=/^(?:(?:i have |i've )?finish(?:ed)? (?:my |today'?s )?work(?:ing)?(?: today)?|clock out|end today'?s work|आज का काम समाप्त करें|मैंने आज का काम पूरा कर लिया(?: है)?|আজকের কাজ শেষ করুন|আমি আজকের কাজ শেষ করেছি|இன்றைய வேலையை முடிக்கவும்|நான் இன்றைய வேலையை முடித்துவிட்டேன்)[.!।\s]*$/iu.test(t);
 const rate=p.role==='contractor'&&/(?:set|change|from tomorrow|दर|मजदूरी.*कर|মজুরি.*কর|ஊதிய.*மாற்ற).*(?:hourly|wage|rate|rupees|दर|रुपये|মজুরি|টাকা|ஊதிய|ரூபாய்)/iu.test(t);
 const review=p.role==='contractor'&&/(?:approve|verify|adjust|deduct|reject|away|extra.*break|worked.*instead|अनुमोद|कटौती|অনুমোদন|কাটুন|அங்கீகரி|கழி)/iu.test(t);
 const overview=p.role==='contractor'&&/workforce.*wage|worker.*wage overview|hourly rate|मजदूरी.*दर|মজুরি.*হার|ஊதிய.*விகித/iu.test(t);
 const read=(overview||/how long.*work|how much.*earn|why.*(?:wage|reduced|hours)|how much time.*deduct|attendance.*verified|attendance been verified|வருகை.*சரிபார்க்க|hourly rate|today.*attendance|not finished.*attendance|pending wage approvals|कितन.*(?:समय|कमाई)|घंटे.*कम.*क्यों|उपस्थिति.*सत्यापित|কত.*(?:কাজ|মজুরি|সময়)|ঘণ্টা.*কেন.*কমানো|হাজিরা.*যাচাই|எவ்வளவு.*(?:நேரம்|ஊதியம்)|மணி.*ஏன்.*குறைக்கப்பட்டது/iu.test(t));
 if(!start&&!pause&&!resume&&!finish&&!rate&&!review&&!read&&!pending)return null;
 const data=await attendanceData(p);
 if(p.role==='worker'&&(start||pause||resume||finish)){
  memory.attendancePending=undefined;const active=data.statements.find(r=>['working','on_break'].includes(r.session_state));
  if(start)return {actionType:'clock_in_attendance',slots:{}};
  if(!active)return {text:say(p,'No active attendance session. Start work first.','कोई सक्रिय उपस्थिति नहीं है। पहले काम शुरू करें।','কোনো সক্রিয় হাজিরা নেই। আগে কাজ শুরু করুন।','செயலில் வருகை இல்லை. முதலில் வேலையைத் தொடங்குங்கள்.')};
  return {actionType:pause?'pause_attendance':resume?'resume_attendance':'clock_out_attendance',slots:{attendanceId:active.id,expectedVersion:active.version}};
 }
 const workers=p.role==='contractor'?await listWorkers(p):[];
 let matches=workers.filter(w=>t.toLocaleLowerCase().includes(w.display_name.toLocaleLowerCase())||t.toLocaleLowerCase().includes(w.display_name.split(' ')[0].toLocaleLowerCase())||t.includes(w.worker_code));
 if(!matches.length)matches=resolveWorkerCandidates('',workers,t,t);
 if(matches.length>1){const full=matches.filter(w=>t.toLowerCase().includes(w.display_name.toLowerCase()));if(full.length===1)matches=full;}
 if(rate||pending?.kind==='rate'){
  const q:Pending=pending?.kind==='rate'?pending:rate?{kind:'rate',slots:{},originalText:t}:pending!;memory.attendancePending=q;if(pending)q.originalText+='\n'+text;
  if(matches.length>1){const exact=matches.filter(w=>t.toLowerCase().includes(w.display_name.toLowerCase()));if(exact.length===1)matches.splice(0,matches.length,...exact);}
  // A policy answer must not retarget a pending agreement through a coincidental
  // first-name match (for example, a worker named "Unpaid" and "unpaid breaks").
  if(matches.length===1&&(!q.workerId||t.toLocaleLowerCase().includes(matches[0].display_name.toLocaleLowerCase())||t.includes(matches[0].worker_code)))q.workerId=matches[0].user_id;
  if(!q.workerId)return {text:say(p,'Which worker? Use their full name or worker code.','कौन सा कर्मचारी? पूरा नाम या कर्मचारी कोड बताएं।','কোন কর্মী? পুরো নাম বা কর্মী কোড বলুন।','எந்த பணியாளர்? முழுப் பெயர் அல்லது குறியீட்டைக் கூறுங்கள்.'),records:matches};
  const agreements=data.agreements.filter(a=>a.worker_user_id===q.workerId),current=agreements.filter(a=>String(a.effective_date)<=attendanceDay(p))[0],latest=Math.max(0,...agreements.map(a=>a.version));
  const amount=/(\d+(?:\.\d{1,2})?)\s*(?:rupees|rs\b|INR|रुपये|টাকা|ரூபாய்)|(?:₹|rupees?\s*|rate(?:\s+to)?\s+)(\d+(?:\.\d{1,2})?)/iu.exec(t);
  if(amount){const [r,frac='']=String(amount[1]||amount[2]).split('.');q.slots.ratePaise=Number(r)*100+Number(frac.padEnd(2,'0'));}
  const today=attendanceDay(p);q.slots.effectiveDate=q.slots.effectiveDate||(/tomorrow|कल से|আগামীকাল|நாளை/iu.test(t)?new Date(Date.parse(today+'T12:00:00Z')+86400000).toISOString().slice(0,10):today);
  q.slots.effectiveDate=/\d{4}-\d{2}-\d{2}/.exec(t)?.[0]||q.slots.effectiveDate;
  const threshold=durationFromSpeech(t);if(threshold!==undefined)q.slots.standardDayMinutes=threshold;
  const multiplier=/(\d(?:\.\d+)?)\s*(?:x|×|times)/i.exec(t);if(multiplier)q.slots.overtimeMultiplierBps=Math.round(Number(multiplier[1])*10000);
  if(/unpaid breaks|अवैतनिक विराम|অবৈতনিক বিরতি|ஊதியமில்லா இடைவேளை/iu.test(t))q.slots.paidBreaks=false;else if(/paid breaks|सवैतनिक विराम|বেতনসহ বিরতি|ஊதியத்துடன் இடைவேளை/iu.test(t))q.slots.paidBreaks=true;
  const slots={...(current?{standardDayMinutes:current.standard_day_minutes,overtimeMultiplierBps:current.overtime_multiplier_bps,paidBreaks:current.paid_breaks}:{}),...q.slots};
  if(slots.ratePaise===undefined)return {text:say(p,'What hourly rate in rupees?','प्रति घंटे कितने रुपये?','প্রতি ঘণ্টায় কত টাকা?','மணிநேர ஊதியம் எத்தனை ரூபாய்?')};
  if(slots.standardDayMinutes===undefined)return {text:say(p,'After how many working hours does overtime begin?','कितने काम के घंटों के बाद ओवरटाइम शुरू होगा?','কত ঘণ্টা কাজের পর অতিরিক্ত সময় শুরু হবে?','எத்தனை வேலை மணி நேரத்திற்குப் பிறகு கூடுதல் நேரம் தொடங்கும்?')};
  if(slots.overtimeMultiplierBps===undefined)return {text:say(p,'What is the agreed overtime multiplier, for example 1.5x?','सहमत ओवरटाइम गुणक क्या है, जैसे 1.5x?','সম্মত অতিরিক্ত সময়ের গুণক কত, যেমন 1.5x?','ஒப்புக்கொண்ட கூடுதல் நேரக் காரணி என்ன, உதாரணம் 1.5x?')};
  if(slots.paidBreaks===undefined)return {text:say(p,'Are the recorded breaks paid or unpaid?','दर्ज विराम सवैतनिक हैं या अवैतनिक?','নথিভুক্ত বিরতি বেতনসহ নাকি অবৈতনিক?','பதிவான இடைவேளைக்கு ஊதியம் உண்டா இல்லையா?')};
  memory.attendancePending=undefined;return {actionType:'set_worker_wage_agreement',slots:{...slots,workerUserId:q.workerId,expectedVersion:latest,basis:'hourly',originalText:q.originalText+'\n'+t}};
 }
 if(review||pending?.kind==='review'){
  const q:Pending=pending?.kind==='review'?pending:review?{kind:'review',slots:{},originalText:t,attendanceId:focusAttendanceId,workerId:data.statements.find(s=>s.id===focusAttendanceId)?.worker_user_id}:pending!;memory.attendancePending=q;if(matches.length===1)q.workerId=matches[0].user_id;
  if(!q.workerId)return {text:say(p,'Which worker should I review?','किस कर्मचारी की समीक्षा करनी है?','কোন কর্মীর পর্যালোচনা করব?','எந்த பணியாளரை மதிப்பாய்வு செய்ய வேண்டும்?'),records:matches};
  const candidates=data.statements.filter(s=>s.worker_user_id===q.workerId&&['submitted_for_verification','needs_correction'].includes(s.session_state));
  const date=/\d{4}-\d{2}-\d{2}/.exec(t)?.[0],selected=q.attendanceId?candidates.find(s=>s.id===q.attendanceId):date?candidates.find(s=>String(s.work_date).slice(0,10)===date):candidates.length===1?candidates[0]:candidates.find(s=>String(s.work_date).slice(0,10)===attendanceDay(p));
  if(!selected)return {text:say(p,'Choose a submitted attendance date to review.','समीक्षा के लिए जमा उपस्थिति की तारीख चुनें।','পর্যালোচনার জন্য জমা হাজিরার তারিখ বাছুন।','மதிப்பாய்வுக்கு சமர்ப்பித்த வருகைத் தேதியைத் தேர்ந்தெடுக்கவும்.'),records:candidates};q.attendanceId=selected.id;
  if(/approve|verify|अनुमोद|অনুমোদন|அங்கீகரி/iu.test(t))q.decision='approve';
  if(/reject|अस्वीकार|প্রত্যাখ্যান|நிராகரி/iu.test(t))q.decision='reject';
  if(/deduct|adjust|away|extra.*break|instead|कटौती|কাটুন|கழி/iu.test(t))q.decision='adjust';
  const duration=durationFromSpeech(t.split(/instead|बजाय|পরিবর্তে|பதிலாக/iu)[0]);if(duration!==undefined)q.slots.verifiedMinutes=/worked|काम किया|কাজ করেছে|வேலை செய்த/iu.test(t)&&/instead|बजाय|পরিবর্তে|பதிலாக/iu.test(t)?duration:selected.reported_minutes-duration;
  const reason=/(?:because|reason\s*:|क्योंकि|কারণ|ஏனெனில்)\s+(.+)/iu.exec(t)?.[1]||(/forgot.*(?:pause|break)|unpaid break|arrived late|requested.*correction|विराम.*भूल|বিরতি.*ভুল|இடைவேளை.*மற/iu.test(t)?t:undefined);
  if(reason)q.slots.reason=reason;else if(pending?.kind==='review'&&!duration&&!/approve|reject|adjust|deduct/iu.test(t))q.slots.reason=t;
  if(q.decision!=='approve'&&!q.slots.reason)return {text:say(p,'What is the reason for adjusting or rejecting these wages?','इन मजदूरी को बदलने या अस्वीकार करने का कारण क्या है?','এই মজুরি সংশোধন বা প্রত্যাখ্যান করার কারণ কী?','இந்த ஊதியத்தை மாற்றுவதற்கு அல்லது நிராகரிப்பதற்கு என்ன காரணம்?')};
  if(q.decision==='adjust'&&q.slots.verifiedMinutes===undefined)return {text:say(p,'How much unrecorded non-working time should be corrected? Monetary deductions need a supported time basis.','कितना बिना दर्ज गैर-कार्य समय ठीक करना है?','কতটা নথিভুক্ত না হওয়া অকার্য সময় সংশোধন করতে হবে?','பதிவாகாத வேலை செய்யாத நேரம் எவ்வளவு திருத்தப்பட வேண்டும்?')};
  if(!q.decision)return {text:'Approve, adjust or reject?'};
  const calc=attendanceAmount(selected.agreement_snapshot,q.slots.verifiedMinutes??selected.reported_minutes);const reviewRecord=q.decision==='adjust'?{...selected,kind:'attendance_adjustment_preview',proposed_verified_minutes:q.slots.verifiedMinutes,proposed_final_paise:calc?.earnedPaise??null,proposed_adjustment_paise:calc&&selected.original_calculated_paise!=null?Number(selected.original_calculated_paise)-calc.earnedPaise:null,proposed_reason:q.slots.reason}:selected;
  memory.attendancePending=undefined;return {actionType:'verify_attendance',slots:{attendanceId:selected.id,expectedVersion:selected.version,decision:q.decision,...q.slots,...(q.decision==='adjust'?{adjustmentCategory:'unrecorded_non_working_time'}:{}),originalText:q.originalText+'\n'+t},records:[reviewRecord]};
 }
 if(overview){const rows=data.overview.filter(r=>!matches.length||matches.some(w=>w.user_id===r.user_id));return {text:rows.map(r=>`${r.display_name} · ${r.trade}; ${r.agreement?formatPaise(r.agreement.rate_paise,p.locale)+' / '+r.agreement.basis:'No applicable agreement'}`).join('\n'),records:rows};}
 if(read){
  memory.attendancePending=undefined;
  let rows=data.statements;if(matches.length===1)rows=rows.filter(r=>r.worker_user_id===matches[0].user_id);
  if(/today|आज|আজ|இன்ற/iu.test(t))rows=rows.filter(r=>String(r.work_date).slice(0,10)===attendanceDay(p));
  if(/not finished/iu.test(t))rows=rows.filter(r=>['working','on_break'].includes(r.session_state));
  if(/pending wage/iu.test(t))rows=rows.filter(r=>r.session_state==='submitted_for_verification');
  if(/hourly rate/iu.test(t)){const agreements=data.agreements.filter(a=>!matches.length||a.worker_user_id===matches[0].user_id).filter(a=>String(a.effective_date)<=attendanceDay(p));const seen=new Set();const current=agreements.filter(a=>!seen.has(a.worker_user_id)&&seen.add(a.worker_user_id));return {text:current.map(a=>`${a.display_name}: ${formatPaise(a.rate_paise,p.locale)} / ${a.basis}; v${a.version}; ${a.effective_date}`).join('\n')||say(p,'No applicable saved agreement.','कोई लागू समझौता नहीं है।','প্রযোজ্য সংরক্ষিত চুক্তি নেই।','பொருந்தும் சேமித்த ஒப்பந்தம் இல்லை.'),records:current};}
  for(const row of rows){if(p.locale!=='en'&&row.review_reason){const translated=await businessTranslation(p,'attendance',row.id,p.locale,row.version);row.review_reason=translated.fields.reason;row.reason_translation_status=translated.translationStatus;}}
  return {text:rows.map(r=>statementText(r,p)).join('\n')||say(p,'No attendance records match this request.','इस अनुरोध के लिए उपस्थिति रिकॉर्ड नहीं हैं।','এই অনুরোধের জন্য কোনো হাজিরা রেকর্ড নেই।','இந்த கோரிக்கைக்கு வருகைப் பதிவுகள் இல்லை.'),records:rows};
 }
 return null;
}
