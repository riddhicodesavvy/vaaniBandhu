import type {Principal} from './db.ts';
export const financialRefusal=(locale:Principal['locale'])=>({en:'You can only view wage records authorized for your own account.',hi:'आप केवल अपने खाते के लिए अधिकृत मजदूरी रिकॉर्ड ही देख सकते हैं।',bn:'আপনি কেবল আপনার নিজের অ্যাকাউন্টের অনুমোদিত মজুরি দেখতে পারেন।',ta:'உங்கள் கணக்கிற்கு அனுமதிக்கப்பட்ட ஊதியப் பதிவுகளை மட்டுமே பார்க்க முடியும்.'}[locale]);
/** Group identical effective terms by actual worker ID, retaining distinct site terms. */
export function groupAgreements<T extends {worker_user_id:string;site_id:string;rate_paise:unknown;basis:string;effective_date:unknown}>(rows:T[],effective:string){
 const latest=new Map<string,T>();
 for(const r of rows){const key=r.worker_user_id+':'+r.site_id;const old=latest.get(key);if(String(r.effective_date).slice(0,10)<=effective&&(!old||String(r.effective_date)>String(old.effective_date)||String(r.effective_date)===String(old.effective_date)&&Number((r as any).version)>Number((old as any).version)))latest.set(key,r);}
 const grouped=new Map<string,T&{site_ids:string[];site_names:string[];agreements:T[]}>();
 for(const r of latest.values()){
  const a=r as any;const key=JSON.stringify([r.worker_user_id,String(r.rate_paise),r.basis,a.currency??'INR',a.standard_day_minutes??null,a.overtime_multiplier_bps??null,a.paid_breaks??null,a.agreed_task_id??null]);
  const cur=grouped.get(key);if(cur){cur.site_ids.push(r.site_id);if(a.site_name)cur.site_names.push(a.site_name);cur.agreements.push(r);}else grouped.set(key,{...r,site_ids:[r.site_id],site_names:a.site_name?[a.site_name]:[],agreements:[r]});
 }
 return [...grouped.values()];
}
export const financeLabels={
 en:{earned:'Earned',paid:'Recorded paid',balance:'Outstanding',reason:'Payment reason was not recorded.',approval:'Approval is not payment.',all:'All recorded periods',scope:'Authorized wage statements',deduction:'No separate deduction amount or reason is recorded in these wage statements.'},
 hi:{earned:'कमाई',paid:'दर्ज भुगतान',balance:'बकाया',reason:'भुगतान का कारण दर्ज नहीं है।',approval:'स्वीकृति का अर्थ भुगतान नहीं है।',all:'सभी दर्ज अवधियाँ',scope:'अधिकृत वेतन विवरण',deduction:'इन वेतन विवरणों में अलग कटौती की राशि या कारण दर्ज नहीं है।'},
 bn:{earned:'উপার্জন',paid:'নথিভুক্ত পরিশোধ',balance:'বাকি',reason:'পরিশোধের কারণ নথিভুক্ত নেই।',approval:'অনুমোদন মানে পরিশোধ নয়।',all:'সব নথিভুক্ত সময়কাল',scope:'অনুমোদিত মজুরির বিবরণ',deduction:'এই মজুরির বিবরণে আলাদা কাটতির পরিমাণ বা কারণ নথিভুক্ত নেই।'},
 ta:{earned:'வருவாய்',paid:'பதிவான செலுத்தல்',balance:'நிலுவை',reason:'பணம் செலுத்திய காரணம் பதிவு செய்யப்படவில்லை.',approval:'ஒப்புதல் என்பது பணம் செலுத்துதல் அல்ல.',all:'பதிவான அனைத்து காலங்களும்',scope:'அனுமதிக்கப்பட்ட ஊதிய விவரங்கள்',deduction:'இந்த ஊதிய விவரங்களில் தனிப் பிடித்தத் தொகையோ காரணமோ பதிவாகவில்லை.'}
};
