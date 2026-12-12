// Intent hints never grant access. Financial services still enforce actor/RLS scope.
export const unsettledWorkers=(text:string)=>/\b(?:workers?|crew|team|staff)\b.*\b(?:not\b.*\bsettled|unsettled)\b/iu.test(text);
export const wageTerms = /wages?|salary|earn|\bpay\b|paid|\bowe[sd]?\b|\bowing\b|money|deduction|overtime|paisa|paise|taka|sambalam|kooli|mazdoori|mazduri|beton|kamai|bhugtan|bakaya|baki|baaki|मजदूरी|वेतन|कमाई|कमाया|भुगतान|बकाया|कटौती|ओवरटाइम|रकम|पैस|উপার্জন|মজুরি|বেতন|টাকা|পরিশোধ|বকেয়া|পাওনা|কাটতি|অতিরিক্ত|சம்பாதி|ஊதிய|சம்பளம்|பணம்|செலுத்த|நிலுவை|பிடித்தம்|கூடுதல்/iu;
export function financialConcepts(text:string){
 const finance=wageTerms.test(text)||/workforce\s+cost|hourly\s+rate|per\s+hour|प्रति.*घंट|প্রতি.*ঘণ্ট|மணி.*விகித/iu.test(text);
 const rates=finance&&/\brates?\b|per\s+hour|hourly|प्रति.*घंट|दर(?:ें)?(?![\p{L}\p{M}])|হার|ঘণ্টা.*মজুরি|விகித|மணி.*(?:ஊதிய|சம்பள)|ghant[ae]|ghont[ae]|mani.*kooli/iu.test(text);
 const outstanding=finance&&/outstanding|unpaid|\bowe\b|balance|remaining|unsettled|not.*settled|बकाया|बाकी|बची|বাকি|বকেয়া|পাওনা|நிலுவை|பாக்கி|baki|baaki|bakaya|varanum/iu.test(text);
 const paid=finance&&/\bpaid\b|\bpay\b|payments?|भुगतान|दिए|दिया|মিটিয়|পে[য়য়]ে|পরিশোধ|செலுத்த|bhugtan|paisa.*mila/iu.test(text);
 const earned=finance&&/earn|कमाई|कमाया|উপার্জন|আ[য়য়]|சம்பாதி|kamai|kamaya|kamaaya/iu.test(text);
 const reason=paid&&/\bwhy\b|\breason\b|क्यों|कारण|কেন|কারণ|ஏன்|காரண|kyun|keno/iu.test(text);
 const mutation=/\b(?:update|change|approve|reject|pay\s+now|set|edit|report|record|verify|mark|clock\s*(?:in|out)|start\s+today|finish\s+today)\b|बदल|बढ़ा|स्वीकृत|दर्ज\s*(?:करो|करें|करना)|अनुमोदित\s*कर|অনুমোদন\s*কর|নথিভুক্ত\s*কর|নথিভুক্ত\s*করুন|பதிவு\s*செய்|அங்கீகரி/iu.test(text);
 return {finance,rates,outstanding,paid,earned,reason,mutation,dispute:wageDisagreement(text)};
}
export const outstandingWorkersOnly=(text:string)=>unsettledWorkers(text)||/(?:\b(?:only|which|who|list|show)\b.*\b(?:owe|unpaid|outstanding)\b)|(?:किस|किन|कौन|केवल|सिर्फ).*(?:बकाया|भुगतान.*नहीं)|(?:কার|কাদের|শুধু).*(?:বাকি|পাওনা)|(?:யார்|யாருக்கு|மட்டும்).*(?:நிலுவை|பாக்கி)|\b(?:kisko|kise|kader|yaarukku)\b.*\b(?:baki|baaki|paaki)\b/iu.test(text);
export function wageDisagreement(text:string){
 return wageTerms.test(text)&&/disput|incorrect|wrong|disagree|विवाद|गलत|असहमत|ভুল|অসম্মত|আপত্তি|தவறு|புகா|உடன்படவில்லை|galat|asahmat/iu.test(text);
}
export function thirdPartyWages(text:string,ownName?:string){
 if(!wageTerms.test(text))return false;
 const self=/\b(?:my|mine|me|i|mera|meri|mere|amar|enakku|ennoda)\b|मेरी|मेरे|मेरा|मुझे|मैं|আমার|আমাকে|என்|எனக்கு/iu.test(text);
 const third=/\b(?:his|her|their|another|others?|colleagues?|coworkers?|co-workers?|teammates?|someone\s+else|usko|uski|uska|unka|unko|dusre|sathi|saathi|sahakarmi)\b|उसकी|उसका|उसने|उनकी|सहकर्मी|दूसरे|তার\s|ওর\s|সহকর্মী|অন্য|அவரது|அவரின்|சக\s*தொழிலாள|மற்றவர்|\p{L}['’]s\s+(?:wage|salary|pay)/iu.test(text);if(third)return true;
 const subject=/(?:wages?|salary|earnings?|payments?|pay)\s+(?:for|of|to)\s+(\p{Lu}\p{L}*(?:\s+\p{Lu}\p{L}*)*)/u.exec(text)?.[1];
 if(subject&&subject.toLocaleLowerCase()!==ownName?.toLocaleLowerCase())return true;
 if(self&&!/(?:[\p{L}]+\s+)(?:की|का|के|को)\s*(?:मजदूरी|वेतन|पैसे)/iu.test(text))return false;
 if(ownName&&text.toLocaleLowerCase().includes(ownName.toLocaleLowerCase()))return false;
 // An unresolved named/pronominal subject must never fall back to the caller.
 if(!self&&/(?:how\s+much\s+(?:was|did|does|has)\s+\p{L}|(?:paid|pay|earnings?\s+(?:of|for))\s+(?!today\b|yesterday\b|this\b|last\b|in\b|on\b)\p{Lu}\p{L}*|\p{L}['’]s\b)/iu.test(text))return true;
 if(!self&&/\b(?:ko|ka|ki|ke)\b.{0,80}\b(?:paisa|paise|mazdoori|salary|wages?|pay)\b/iu.test(text))return true;
 return /\b(?:his|her|their|another|other workers?)\b|\p{L}['’]s\s+(?:wage|salary|pay)|(?:[\p{L}]+\s+)(?:की|का|के|को)\s*(?:मजदूरी|वेतन|पैसे)|(?:[\p{L}]+)(?:ের|র)\s*(?:মজুরি|বেতন)|(?:[\p{L}]+)(?:வின்|உடைய)\s*(?:ஊதிய|சம்பள)/iu.test(text)&&!/आज की|कल की|आज का|today|yesterday/iu.test(text);
}
