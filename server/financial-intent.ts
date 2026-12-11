// Intent hints never grant access. Financial services still enforce actor/RLS scope.
export const unsettledWorkers=(text:string)=>/\b(?:workers?|crew|team|staff)\b.*\b(?:not\b.*\bsettled|unsettled)\b/iu.test(text);
export const wageTerms = /wages?|salary|earn|pay|paisa|paise|taka|sambalam|kooli|mazdoori|beton|kamai|मजदूरी|वेतन|कमाई|कमाया|উপার্জন|মজুরি|বেতন|சம்பாதி|ஊதிய|சம்பளம்/iu;
export const outstandingWorkersOnly=(text:string)=>unsettledWorkers(text)||/(?:\b(?:only|which|who|list|show)\b.*\b(?:owe|unpaid|outstanding)\b)|(?:किस|किन|कौन|केवल|सिर्फ).*(?:बकाया|भुगतान.*नहीं)|(?:কার|কাদের|শুধু).*(?:বাকি|পাওনা)|(?:யார்|யாருக்கு|மட்டும்).*(?:நிலுவை|பாக்கி)|\b(?:kisko|kise|kader|yaarukku)\b.*\b(?:baki|baaki|paaki)\b/iu.test(text);
export function wageDisagreement(text:string){
 return wageTerms.test(text)&&/disput|incorrect|wrong|disagree|विवाद|गलत|असहमत|ভুল|অসম্মত|আপত্তি|தவறு|புகா|உடன்படவில்லை|galat|asahmat/iu.test(text);
}
export function thirdPartyWages(text:string,ownName?:string){
 if(!wageTerms.test(text))return false;
 const self=/\b(?:my|mine|me|i|mera|meri|mere|amar|enakku|ennoda)\b|मेरी|मेरे|मेरा|मुझे|मैं|আমার|আমাকে|என்|எனக்கு/iu.test(text);
 const third=/\b(?:his|her|their|another|other workers?|usko|uski|uska|unka|unko|dusre)\b|उसकी|उसका|उसने|उनकी|তার\s|ওর\s|அவரது|அவரின்|\p{L}['’]s\s+(?:wage|salary|pay)/iu.test(text);if(third)return true;
 if(self&&!/(?:[\p{L}]+\s+)(?:की|का|के|को)\s*(?:मजदूरी|वेतन|पैसे)/iu.test(text))return false;
 if(ownName&&text.toLocaleLowerCase().includes(ownName.toLocaleLowerCase()))return false;
 if(!self&&/\b(?:ko|ka|ki|ke)\b.{0,80}\b(?:paisa|paise|mazdoori|salary|wages?|pay)\b/iu.test(text))return true;
 return /\b(?:his|her|their|another|other workers?)\b|\p{L}['’]s\s+(?:wage|salary|pay)|(?:[\p{L}]+\s+)(?:की|का|के|को)\s*(?:मजदूरी|वेतन|पैसे)|(?:[\p{L}]+)(?:ের|র)\s*(?:মজুরি|বেতন)|(?:[\p{L}]+)(?:வின்|உடைய)\s*(?:ஊதிய|சம்பள)/iu.test(text)&&!/आज की|कल की|आज का|today|yesterday/iu.test(text);
}
