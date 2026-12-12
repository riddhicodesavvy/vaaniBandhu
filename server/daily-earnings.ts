import type {Principal} from './db.ts';
import {formatPaise} from '../web/src/services/money.ts';
import {formatDuration} from '../web/src/services/duration.ts';
import {periodBounds} from '../web/src/services/wage-period.ts';
export function dailyEarnings(p:Principal,day:string,statements:any[],wages:any[],facets?:('earned'|'paid'|'outstanding'|'proposed')[]){
 const wanted=new Set(facets||['earned','paid','outstanding','proposed']);
 const own=statements.filter(s=>s.worker_user_id===p.id&&String(s.work_date).slice(0,10)===day);
 const approved=wages.filter(w=>{const period=periodBounds(w.period||'');return w.worker_user_id===p.id&&(period?.from===day&&period.to===day||typeof w.id==='string'&&own.some(s=>s.allocation?.state==='approved'&&s.allocation.wage_id===w.id));});
 const active=own.filter(s=>['working','on_break'].includes(s.session_state)),review=own.filter(s=>['submitted_for_verification','needs_correction'].includes(s.session_state)&&s.verification!=='supervisor_verified');
 const money=(v:bigint)=>formatPaise(v,p.locale),sum=(key:string)=>approved.reduce((n,w)=>n+BigInt(w[key]||0),0n);
 const provisional=active.every(s=>s.proposed_paise!=null)?active.reduce((n,s)=>n+BigInt(s.proposed_paise),0n):null;
 const labels={en:{none:'No attendance is recorded for this day. No new earnings are established.',active:'Currently working / on break; estimate only, subject to review',review:'Attendance submitted for supervisor review; proposed earnings are not approved',earned:'Approved earnings',paid:'Recorded payments',balance:'Outstanding',unknown:'Rate or evidence is incomplete',estimate:'Provisional estimate'},hi:{none:'इस दिन की उपस्थिति दर्ज नहीं है। नई कमाई स्थापित नहीं हुई है।',active:'काम चालू है या विराम पर है; केवल अनुमान, समीक्षा बाकी है',review:'उपस्थिति पर्यवेक्षक की समीक्षा में है; प्रस्तावित कमाई स्वीकृत नहीं है',earned:'स्वीकृत कमाई',paid:'दर्ज भुगतान',balance:'बकाया',unknown:'दर या प्रमाण अधूरा है',estimate:'अस्थायी अनुमान'},bn:{none:'এই দিনের হাজিরা নথিভুক্ত নেই। নতুন উপার্জন প্রতিষ্ঠিত হয়নি।',active:'কাজ চলছে বা বিরতিতে; কেবল অনুমান, যাচাই বাকি',review:'হাজিরা তত্ত্বাবধায়কের পর্যালোচনায়; প্রস্তাবিত উপার্জন অনুমোদিত নয়',earned:'অনুমোদিত উপার্জন',paid:'নথিভুক্ত পরিশোধ',balance:'বাকি',unknown:'হার বা প্রমাণ অসম্পূর্ণ',estimate:'সাময়িক অনুমান'},ta:{none:'இந்த நாளுக்கான வருகை பதிவு இல்லை. புதிய வருவாய் உறுதியாகவில்லை.',active:'வேலை அல்லது இடைவேளையில் உள்ளது; மதிப்பீடு மட்டுமே, சரிபார்ப்பு நிலுவை',review:'வருகை மேற்பார்வையாளர் மதிப்பாய்வில்; முன்மொழிந்த வருவாய் அங்கீகரிக்கப்படவில்லை',earned:'அங்கீகரிக்கப்பட்ட வருவாய்',paid:'பதிவான செலுத்தல்',balance:'நிலுவை',unknown:'விகிதம் அல்லது சான்று முழுமையில்லை',estimate:'தற்காலிக மதிப்பீடு'}}[p.locale];
 const parts=[day];if(!own.length)parts.push(labels.none);
 if(active.length&&(wanted.has('earned')||wanted.has('proposed')))parts.push(labels.active,formatDuration(active.reduce((n,s)=>n+Number(s.recorded_minutes||0),0),p.locale),labels.estimate+': '+(provisional===null?labels.unknown:money(provisional)));
 if(review.length&&(wanted.has('earned')||wanted.has('proposed')))parts.push(labels.review+' ('+review.length+')');
 if(wanted.has('earned'))parts.push(labels.earned+': '+money(sum('earned_paise')));
 if(wanted.has('paid'))parts.push(labels.paid+': '+money(sum('paid_recorded_paise')));
 if(wanted.has('outstanding'))parts.push(labels.balance+': '+money(sum('balance_paise')));
 return {outputLocale:p.locale,text:parts.join(' · '),records:facets?[...own.map(row=>({...row,kind:'attendance_record'})),...approved.map(row=>({...row,financialFacets:facets.filter(f=>f!=='proposed')}))]:[...own,...approved]};
}
