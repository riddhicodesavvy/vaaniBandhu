export const labels={
 en:{adjustment:'Time-based adjustment',paid:'Recorded paid',balance:'Outstanding',enrollment:'Hours and minutes',recorded:'Recorded time',breaks:'Recorded breaks',rate:'Saved rate',original:'Original estimate',payable:'Payable time',approved:'Approved wages',pending:'Pending review',noAgreement:'No configured wage agreement',noAttendanceYet:'Not clocked in yet',noEarningsYet:'No attendance recorded today',effective:'Effective',reason:'Reason',status:'Status',unpaid:'Approval is not payment.',start:'Start work',pause:'Take a break',resume:'Resume work',finish:'Finish work'},
 hi:{adjustment:'समय आधारित समायोजन',paid:'दर्ज भुगतान',balance:'बकाया',enrollment:'घंटे और मिनट',recorded:'दर्ज समय',breaks:'दर्ज विराम',rate:'सहेजी गई दर',original:'प्रारंभिक अनुमान',payable:'देय समय',approved:'स्वीकृत मजदूरी',pending:'समीक्षा बाकी',noAgreement:'मजदूरी समझौता तय नहीं है',noAttendanceYet:'अभी काम शुरू नहीं किया',noEarningsYet:'आज कोई उपस्थिति दर्ज नहीं',effective:'प्रभावी',reason:'कारण',status:'स्थिति',unpaid:'स्वीकृति भुगतान नहीं है।',start:'काम शुरू करें',pause:'विराम लें',resume:'फिर काम शुरू करें',finish:'आज का काम समाप्त करें'},
 bn:{adjustment:'সময়ভিত্তিক মজুরি সমন্বয়',paid:'নথিভুক্ত পরিশোধ',balance:'বাকি',enrollment:'ঘণ্টা ও মিনিট',recorded:'নথিভুক্ত কাজের সময়',breaks:'নথিভুক্ত বিরতি',rate:'সঞ্চিত মজুরির হার',original:'প্রাথমিক হিসাব',payable:'অনুমোদিত কাজের সময়',approved:'অনুমোদিত মজুরি',pending:'পর্যালোচনা বাকি',noAgreement:'কোনো মজুরি চুক্তি নির্ধারিত নেই',noAttendanceYet:'এখনও কাজ শুরু করেননি',noEarningsYet:'আজ কোনো হাজিরা নথিভুক্ত নেই',effective:'কার্যকর',reason:'কারণ',status:'অবস্থা',unpaid:'অনুমোদন মানে পরিশোধ নয়।',start:'কাজ শুরু করুন',pause:'বিরতি নিন',resume:'আবার কাজ শুরু করুন',finish:'আজকের কাজ শেষ করুন'},
 ta:{adjustment:'நேர அடிப்படையிலான மாற்றம்',paid:'பதிவான செலுத்திய தொகை',balance:'நிலுவை',enrollment:'மணி மற்றும் நிமிடங்கள்',recorded:'பதிவுசெய்த வேலை நேரம்',breaks:'பதிவுசெய்த இடைவேளை',rate:'சேமித்த ஊதிய விகிதம்',original:'ஆரம்ப மதிப்பீடு',payable:'செலுத்தத்தக்க நேரம்',approved:'அங்கீகரித்த ஊதியம்',pending:'மதிப்பாய்வு நிலுவை',noAgreement:'ஊதிய ஒப்பந்தம் அமைக்கப்படவில்லை',noAttendanceYet:'இன்னும் வேலை தொடங்கவில்லை',noEarningsYet:'இன்று வருகை பதிவாகவில்லை',effective:'நடைமுறை',reason:'காரணம்',status:'நிலை',unpaid:'ஒப்புதல் என்பது பணம் செலுத்துதல் அல்ல.',start:'வேலையைத் தொடங்குங்கள்',pause:'இடைவேளை எடுங்கள்',resume:'மீண்டும் வேலையைத் தொடங்குங்கள்',finish:'இன்றைய வேலையை முடிக்கவும்'}
};

export function attendanceState(state:string,locale:'en'|'hi'|'bn'|'ta'){
 const map:Record<string,Record<typeof locale,string>>={working:{en:'Working',hi:'काम जारी',bn:'কাজ চলছে',ta:'வேலை நடைபெறுகிறது'},on_break:{en:'On break',hi:'विराम पर',bn:'বিরতিতে',ta:'இடைவேளையில்'},submitted_for_verification:{en:'Awaiting verification',hi:'सत्यापन की प्रतीक्षा',bn:'যাচাইয়ের অপেক্ষায়',ta:'சரிபார்ப்புக்குக் காத்திருக்கிறது'},verified:{en:'Completed & verified',hi:'सत्यापित पूर्ण',bn:'যাচাইকৃত সম্পন্ন',ta:'சரிபார்க்கப்பட்டது'},needs_correction:{en:'Incomplete attendance evidence',hi:'अधूरा उपस्थिति प्रमाण',bn:'অসম্পূর্ণ হাজিরার প্রমাণ',ta:'முழுமையற்ற வருகை ஆதாரம்'},rejected:{en:'Rejected',hi:'अस्वीकृत',bn:'প্রত্যাখ্যাত',ta:'நிராகரிக்கப்பட்டது'}};return map[state]?.[locale]||state;
}

export function overviewStatusLabel(kind:string,locale:'en'|'hi'|'bn'|'ta'){
 const map:Record<string,Record<typeof locale,string>>={
  not_clocked_in:{en:'Not clocked in yet',hi:'अभी काम शुरू नहीं किया',bn:'এখনও কাজ শুরু করেননি',ta:'இன்னும் வேலை தொடங்கவில்லை'},
  working:{en:'Currently working',hi:'अभी काम कर रहे हैं',bn:'বর্তমানে কাজ করছেন',ta:'தற்போது வேலை செய்கிறார்'},
  on_break:{en:'On break',hi:'विराम पर हैं',bn:'বিরতিতে আছেন',ta:'இடைவேளையில் உள்ளார்'},
  completed:{en:'Completed attendance',hi:'उपस्थिति पूर्ण व सत्यापित',bn:'হাজিরা সম্পন্ন ও যাচাইকৃত',ta:'வருகை முடிந்து சரிபார்க்கப்பட்டது'},
  awaiting_verification:{en:'Awaiting verification',hi:'सत्यापन की प्रतीक्षा',bn:'যাচাইয়ের অপেক্ষায়',ta:'சரிபார்ப்புக்குக் காத்திருக்கிறது'},
  no_agreement:{en:'No configured wage agreement',hi:'मजदूरी समझौता तय नहीं है',bn:'কোনো মজুরি চুক্তি নির্ধারিত নেই',ta:'ஊதிய ஒப்பந்தம் அமைக்கப்படவில்லை'},
  on_leave:{en:'On approved leave',hi:'स्वीकृत छुट्टी पर',bn:'অনুমোদিত ছুটিতে আছেন',ta:'அங்கீகரிக்கப்பட்ட விடுப்பில் உள்ளார்'},
  incomplete_evidence:{en:'Incomplete attendance evidence',hi:'अधूरा उपस्थिति प्रमाण',bn:'অসম্পূর্ণ হাজিরার প্রমাণ',ta:'முழுமையற்ற வருகை ஆதாரம்'}
 };
 return map[kind]?.[locale]||kind;
}
