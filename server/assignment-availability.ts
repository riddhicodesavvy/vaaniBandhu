import {availabilityExplanation,type WorkerAvailability} from './worker-availability.ts';
import type {Principal} from './db.ts';
const copy={
 en:{next:'Choose another worker or change the schedule.',none:'No eligible worker is recorded for this trade and schedule. Choose another worker or change the schedule.'},
 hi:{next:'दूसरा कर्मचारी चुनें या समय बदलें।',none:'इस हुनर और समय के लिए कोई पात्र कर्मचारी दर्ज नहीं है। दूसरा कर्मचारी चुनें या समय बदलें।'},
 bn:{next:'অন্য কর্মী বেছে নিন বা সময় বদলান।',none:'এই দক্ষতা ও সময়ের জন্য যোগ্য কর্মী নথিভুক্ত নেই। অন্য কর্মী বেছে নিন বা সময় বদলান।'},
 ta:{next:'வேறு தொழிலாளரைத் தேர்ந்தெடுங்கள் அல்லது நேரத்தை மாற்றுங்கள்.',none:'இந்தத் திறன் மற்றும் நேரத்திற்கு தகுதியான தொழிலாளர் பதிவு இல்லை. வேறு தொழிலாளரைத் தேர்ந்தெடுங்கள் அல்லது நேரத்தை மாற்றுங்கள்.'},
} as const;
const reasonLabels={
 hi:{WORKER_NOT_FOUND:'कर्मचारी का अधिकृत रिकॉर्ड नहीं मिला',SITE_MEMBERSHIP_REQUIRED:'इस साइट की सक्रिय सदस्यता नहीं है',SKILL_MISMATCH:'दर्ज हुनर इस काम से मेल नहीं खाता',EXISTING_TASK_CONFLICT:'इस समय दूसरा काम सौंपा गया है',CROSS_SITE_CONFLICT:'दूसरी साइट पर इसी समय काम सौंपा गया है',OUTSIDE_WORK_SHIFT:'यह समय दर्ज कार्य पाली के बाहर है',ON_LEAVE:'इस समय छुट्टी या अनुपस्थिति दर्ज है',EXPLICITLY_UNAVAILABLE:'अनुपलब्धता दर्ज है',AVAILABILITY_UNKNOWN:'इस समय के लिए कार्य पाली दर्ज नहीं है',SCHEDULE_INFORMATION_MISSING:'सही शुरुआत और समाप्ति का समय चाहिए',AVAILABLE:'दर्ज उपलब्धता की जाँच पूरी हुई'},
 bn:{WORKER_NOT_FOUND:'কর্মীর অনুমোদিত নথি পাওয়া যায়নি',SITE_MEMBERSHIP_REQUIRED:'এই নির্মাণস্থলে সক্রিয় সদস্যপদ নেই',SKILL_MISMATCH:'নথিভুক্ত দক্ষতা এই কাজের সঙ্গে মেলে না',EXISTING_TASK_CONFLICT:'এই সময়ে অন্য কাজ বরাদ্দ আছে',CROSS_SITE_CONFLICT:'একই সময়ে অন্য নির্মাণস্থলে কাজ বরাদ্দ আছে',OUTSIDE_WORK_SHIFT:'এই সময় নথিভুক্ত কাজের পালার বাইরে',ON_LEAVE:'এই সময়ে ছুটি বা অনুপস্থিতি নথিভুক্ত আছে',EXPLICITLY_UNAVAILABLE:'অনুপলব্ধতা নথিভুক্ত আছে',AVAILABILITY_UNKNOWN:'এই সময়ে কাজের পালা নথিভুক্ত নেই',SCHEDULE_INFORMATION_MISSING:'সঠিক শুরু ও শেষের সময় প্রয়োজন',AVAILABLE:'নথিভুক্ত উপলব্ধতার যাচাই সম্পূর্ণ'},
 ta:{WORKER_NOT_FOUND:'தொழிலாளரின் அனுமதிக்கப்பட்ட பதிவு கிடைக்கவில்லை',SITE_MEMBERSHIP_REQUIRED:'இந்தத் தளத்தில் செயலில் உள்ள உறுப்பினர் பதிவு இல்லை',SKILL_MISMATCH:'பதிவான திறன் இந்தப் பணியுடன் பொருந்தவில்லை',EXISTING_TASK_CONFLICT:'இந்த நேரத்தில் வேறு பணி ஒதுக்கப்பட்டுள்ளது',CROSS_SITE_CONFLICT:'அதே நேரத்தில் வேறு தளத்தில் பணி ஒதுக்கப்பட்டுள்ளது',OUTSIDE_WORK_SHIFT:'இந்த நேரம் பதிவான வேலை நேரத்திற்கு வெளியே உள்ளது',ON_LEAVE:'இந்த நேரத்தில் விடுப்பு அல்லது வராமை பதிவாகியுள்ளது',EXPLICITLY_UNAVAILABLE:'வேலைக்கு வர இயலாமை பதிவாகியுள்ளது',AVAILABILITY_UNKNOWN:'இந்த நேரத்திற்கு வேலை நேரம் பதிவு இல்லை',SCHEDULE_INFORMATION_MISSING:'சரியான தொடக்க மற்றும் முடிவு நேரம் தேவை',AVAILABLE:'பதிவான வேலை கிடைப்புச் சரிபார்ப்பு முடிந்தது'},
} as const;
export function assignmentAvailabilityText(p:Principal,result:WorkerAvailability){
 if(p.locale==='en')return availabilityExplanation(result,p.timezone);
 const labels=reasonLabels[p.locale];
 const time=(value?:string)=>value&&Number.isFinite(Date.parse(value))?new Intl.DateTimeFormat(p.locale,{timeZone:p.timezone||'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'';
 return result.name+' · '+result.trade+': '+result.evidence.map(item=>[labels[item.code],item.taskTitle,item.siteName,[time(item.startsAt),time(item.endsAt)].filter(Boolean).join(' — ')].filter(Boolean).join(' · ')).join('. ')+'.';
}
export function assignmentAvailabilityGuidance(p:Principal,none=false){return none?copy[p.locale].none:copy[p.locale].next;}
