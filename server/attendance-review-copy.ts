import type {Principal} from './db.ts';
import {formatPaise} from '../web/src/services/money.ts';
import {formatDuration} from '../web/src/services/duration.ts';
import {wageLabels} from '../web/src/services/business-labels.ts';
const text={
 en:{effective:'Effective from',overtime:'Overtime begins after',paid:'Breaks are paid',unpaid:'Breaks are unpaid',history:'Earlier work is unchanged.',automatic:'The time is recorded automatically.'},
 hi:{effective:'प्रभावी तारीख',overtime:'इसके बाद ओवरटाइम शुरू होगा',paid:'विराम का भुगतान होगा',unpaid:'विराम का भुगतान नहीं होगा',history:'पहले किए गए काम में बदलाव नहीं होगा।',automatic:'समय अपने-आप दर्ज होगा।'},
 bn:{effective:'কার্যকর তারিখ',overtime:'এর পরে অতিরিক্ত সময়ের মজুরি শুরু হবে',paid:'বিরতির জন্য মজুরি দেওয়া হবে',unpaid:'বিরতির জন্য মজুরি দেওয়া হবে না',history:'আগের কাজের হিসাবে পরিবর্তন হবে না।',automatic:'সময় স্বয়ংক্রিয়ভাবে নথিভুক্ত হবে।'},
 ta:{effective:'நடைமுறைக்கு வரும் தேதி',overtime:'இதற்குப் பிறகு கூடுதல் நேர ஊதியம் தொடங்கும்',paid:'இடைவேளைக்கு ஊதியம் வழங்கப்படும்',unpaid:'இடைவேளைக்கு ஊதியம் வழங்கப்படாது',history:'முந்தைய பணியின் கணக்கு மாற்றப்படாது.',automatic:'நேரம் தானாகப் பதிவாகும்.'},
} as const;
export function agreementReviewText(p:Principal,name:string,value:{ratePaise:number;basis:'hourly'|'daily';effectiveDate:string;standardDayMinutes:number;overtimeMultiplierBps:number;paidBreaks:boolean}){
 const t=text[p.locale],date=new Intl.DateTimeFormat(p.locale,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value.effectiveDate+'T12:00:00Z'));
 const multiplier=new Intl.NumberFormat(p.locale,{maximumFractionDigits:4}).format(value.overtimeMultiplierBps/10000);
 return `${name}: ${formatPaise(value.ratePaise,p.locale)} · ${wageLabels[p.locale][value.basis]}. ${t.effective}: ${date}. ${t.overtime}: ${formatDuration(value.standardDayMinutes,p.locale)} · ${multiplier}×. ${value.paidBreaks?t.paid:t.unpaid}. ${t.history}`;
}
export function automaticAttendanceTime(locale:Principal['locale']){return text[locale].automatic;}
export function attendanceReviewSections(locale:Principal['locale']){
 return {en:{recorded:'Current record',proposed:'Proposed decision',rejected:'No wage approval or payment will be created.'},hi:{recorded:'मौजूदा रिकॉर्ड',proposed:'प्रस्तावित निर्णय',rejected:'वेतन की स्वीकृति या भुगतान दर्ज नहीं होगा।'},bn:{recorded:'বর্তমান নথি',proposed:'প্রস্তাবিত সিদ্ধান্ত',rejected:'মজুরি অনুমোদন বা পরিশোধ নথিভুক্ত হবে না।'},ta:{recorded:'தற்போதைய பதிவு',proposed:'முன்மொழியப்பட்ட முடிவு',rejected:'ஊதிய அங்கீகாரமோ பணம் செலுத்திய பதிவோ உருவாக்கப்படாது.'}}[locale];
}
export function attendanceDecisionText(locale:Principal['locale'],decision:'approve'|'adjust'|'reject'){
 return {en:{approve:'Approve attendance as recorded',adjust:'Adjust recorded working time',reject:'Reject attendance'},hi:{approve:'दर्ज उपस्थिति स्वीकृत करें',adjust:'दर्ज कार्य समय सुधारें',reject:'उपस्थिति अस्वीकार करें'},bn:{approve:'নথিভুক্ত হাজিরা অনুমোদন করুন',adjust:'নথিভুক্ত কাজের সময় সংশোধন করুন',reject:'হাজিরা প্রত্যাখ্যান করুন'},ta:{approve:'பதிவான வருகையை அங்கீகரியுங்கள்',adjust:'பதிவான வேலை நேரத்தைத் திருத்துங்கள்',reject:'வருகையை நிராகரியுங்கள்'}}[locale][decision];
}
export function shiftReviewText(p:Principal,name:string,trade:string){
 return {en:`Plan a work shift for ${name} · ${trade}. Attendance and wages do not change.`,hi:`${name} · ${trade} के लिए कार्य पाली तय करें। उपस्थिति और मजदूरी में बदलाव नहीं होगा।`,bn:`${name} · ${trade}-এর কাজের পালা নির্ধারণ করুন। হাজিরা ও মজুরির হিসাব বদলাবে না।`,ta:`${name} · ${trade} என்பவருக்கு வேலை நேரத்தைத் திட்டமிடுங்கள். வருகை மற்றும் ஊதியக் கணக்கு மாறாது.`}[p.locale];
}
