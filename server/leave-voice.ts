import {calendarDateReferences} from './calendar-dates.ts';
import {resolveSchedule} from './voice-schedule.ts';
const absenceIntent=/\b(?:apply|request|need|want|take)\b.*\b(?:leave|day off|days off)\b|\bleave\b.*\b(?:tomorrow|today|days?|morning|afternoon)\b|\b(?:cannot|can['’]?t|unable to)\s+(?:come|attend)(?:\s+to\s+work)?\b|छुट्टी|अवकाश|काम\s*पर\s*नहीं\s*आ\s*सक|क[ाा]म\s*पे\s*नहीं|ছুটি|কাজে\s*আসতে\s*পারব\s*না|விடுப்பு|வேலைக்கு\s*வர\s*முடியாது/iu;
function cleanReason(raw:string){
 return raw
  .replace(/(?:[।.?!]\s*)?(?:please\s+)?(?:inform|tell|notify)\s+(?:my\s+|the\s+)?(?:contractor|supervisor)\b.*$/iu,'')
  .replace(/(?:[।.?!]\s*)?(?:कृपया\s+)?(?:यह|ये)\s*(?:सूचना|जानकारी|बात)\s*(?:मेरे\s*)?(?:कॉन्ट्रैक्टर|ठेकेदार|सुपरवाइजर)\s*(?:को\s*)?(?:दे\s*दें|बता\s*दें).*$/iu,'')
  .replace(/(?:[।.?!]\s*)?(?:দয়া করে\s+)?(?:এই\s*)?(?:খবর|তথ্য)\s*(?:আমার\s*)?(?:ঠিকাদার|কন্ট্রাক্টর)\s*(?:কে\s*)?(?:জানিয়ে\s*দিন|বলুন).*$/iu,'')
  .replace(/(?:[।.?!]\s*)?(?:தயவுசெய்து\s+)?(?:என்\s*)?(?:ஒப்பந்ததாரர்|மேற்பார்வையாளர்).*(?:தெரிவிக்கவும்|சொல்லவும்).*$/iu,'')
  .trim();
}
export function leaveVoicePlan(text:string,locale:string,zone='Asia/Kolkata',previous?:{actionType?:string;slots:Record<string,unknown>},now=new Date()){
 const continuing=previous?.actionType==='apply_leave';
 if(!continuing&&(!absenceIntent.test(text)||/(?:approv|reject|status|grant|मंजूर|स्वीकृत|स्थिति|हुई\?|অনুমোদন|অবস্থা|அங்கீகரி|நிலை)/iu.test(text)))return;
 const slots:Record<string,unknown>={...(continuing?previous?.slots:{}),locale,scope:previous?.slots.scope||'site',durationKind:previous?.slots.durationKind||'full_day'};
 if(/all sites|सभी.*साइट|সব.*সাইট|அனைத்து.*தள/iu.test(text))slots.scope='organization';
 slots.originalText=continuing?String(slots.originalText||text):text;
 const canonical=text.replace(/कल|আগামীকাল|நாளை/gu,'tomorrow').replace(/आज|আজ|இன்று/gu,'today').replace(/दो|দুই|இரண்டு/gu,'2').replace(/तीन|তিন|மூன்று/gu,'3').replace(/चार|চার|நான்கு/gu,'4').replace(/पाँच|पांच|পাঁচ|ஐந்து/gu,'5').replace(/एक|এক|ஒரு/gu,'1').replace(/[०-९]/g,n=>String(n.charCodeAt(0)-2406));
 const explicitDays=/(\d+)\s*(?:days?|दिन|দিন|நாள்)/iu.exec(canonical)?.[1];
 if(explicitDays){const n=Number(explicitDays);if(n>0&&n<=366)slots.durationDays=n;}
 const references=calendarDateReferences(canonical,Number(new Intl.DateTimeFormat('en',{timeZone:zone,year:'numeric'}).format(now)));
 if(references.some(r=>!r.day)||references.length===2&&references[1].day!<references[0].day!)return {kind:'draft' as const,actionType:'apply_leave' as const,slots,question:({en:'Those calendar dates are invalid or reversed. What dates should I use?',hi:'तारीखें अमान्य या उलटी हैं। कौन सी तारीखें रखें?',bn:'তারিখগুলি অবৈধ বা উল্টো। কোন তারিখ ব্যবহার করব?',ta:'தேதிகள் செல்லாதவை அல்லது தலைகீழாக உள்ளன. எந்தத் தேதிகளைப் பயன்படுத்த வேண்டும்?'} as any)[locale]};
 const date=resolveSchedule(canonical,false,zone,now)||(continuing&&slots.startsAt&&/half.?day|morning|afternoon|आधा|सुबह|दोपहर|অর্ধ|সকাল|দুপুর|அரை|காலை|மதியம்|\d+\s*(?:days?|दिन|দিন|நாள்)/iu.test(canonical)?String(slots.startsAt):undefined);
 if(date){
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(date));
  const dates=references.map(r=>r.day).filter((d):d is string=>!!d);
  const count=dates&&dates.length===2?Math.floor((Date.parse(dates[1])-Date.parse(dates[0]))/86400000)+1:Number(explicitDays||slots.durationDays||1);
  slots.durationDays=count;
  if(count>1&&/half.?day|morning|afternoon|आधा|सुबह|दोपहर|অর্ধ|সকাল|দুপুর|அரை|காலை|மதியம்/iu.test(canonical))return {kind:'draft' as const,actionType:'apply_leave' as const,slots,question:({en:'Do you need full days, or one partial-day interval? Please give the exact start and end.',hi:'पूरे दिन चाहिए या एक आंशिक अवधि? शुरुआत और अंत स्पष्ट बताएं।',bn:'পুরো দিন নাকি একটি আংশিক সময় চান? সঠিক শুরু ও শেষ বলুন।',ta:'முழு நாட்களா அல்லது ஒரு பகுதி நேரமா? சரியான தொடக்கமும் முடிவும் கூறவும்.'} as any)[locale]};
  if(/half.?day|morning|afternoon|आधा|सुबह|दोपहर|অর্ধ|সকাল|দুপুর|அரை|காலை|மதியம்/iu.test(canonical)){const afternoon=/afternoon|दोपहर|দুপুর|மதியம்/iu.test(canonical);slots.durationKind='partial_day';slots.startsAt=resolveSchedule(day+(afternoon?'T13:00':'T09:00'),false,zone,now);slots.endsAt=resolveSchedule(day+(afternoon?'T18:00':'T13:00'),false,zone,now);}
  else if(count>0&&count<=366){slots.durationKind='full_day';slots.startsAt=resolveSchedule(day+'T00:00',false,zone,now);const end=new Date(Date.parse(day+'T12:00:00Z')+count*86400000).toISOString().slice(0,10);slots.endsAt=resolveSchedule(end+'T00:00',true,zone,now);}
 }
 const reason=/(?:because|due to|reason\s*[:：]?|क्योंकि|कारण\s*[:：]?|কারণ\s*[:：]?|ஏனெனில்)\s*(.+)$/iu.exec(text)?.[1];
 if(reason)slots.reason=cleanReason(reason)||reason.trim();
 else if(continuing&&slots.startsAt&&slots.endsAt&&!slots.reason&&!/leave|छुट्टी|ছুটি|விடுப்பு|tomorrow|today|कल|आज|দিন|दिन|நாள்|\d{4}-\d{2}/iu.test(text))slots.reason=cleanReason(text)||text.trim();
 const d=Number(slots.durationDays||0);
 const missing=!slots.startsAt||!slots.endsAt
  ?(d>1
   ?({en:`From which date do you want your ${d}-day leave to start?`,hi:`आप ${d} दिन की छुट्टी किस तारीख से लेना चाहते हैं?`,bn:`আপনি ${d} দিনের ছুটি কোন তারিখ থেকে নিতে চান?`,ta:`உங்கள் ${d} நாள் விடுப்பு எந்தத் தேதியிலிருந்து தொடங்க வேண்டும்?`} as any)[locale]
   :({en:'Which dates and full day or partial day do you need?',hi:'किन तारीखों पर और पूरे दिन या आधे दिन की छुट्टी चाहिए?',bn:'কোন তারিখে, পুরো দিন নাকি অর্ধদিন ছুটি চান?',ta:'எந்தத் தேதிகளில் முழு நாள் அல்லது பகுதி நாள் விடுப்பு வேண்டும்?'} as any)[locale])
  :!slots.reason?({en:'What is the reason for your leave?',hi:'छुट्टी का कारण क्या है?',bn:'ছুটির কারণ কী?',ta:'விடுப்புக்கான காரணம் என்ன?'} as any)[locale]:undefined;
 if(!missing)delete slots.durationDays;
 return {kind:'draft' as const,actionType:'apply_leave' as const,slots,question:missing};
}
