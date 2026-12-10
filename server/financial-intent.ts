// Intent hints never grant access. Financial services still enforce actor/RLS scope.
export const wageTerms = /wages?|salary|earn|pay|paisa|paise|taka|sambalam|kooli|mazdoori|beton|kamai|मजदूरी|वेतन|कमाई|মজুরি|বেতন|ஊதிய|சம்பளம்/iu;
export function wageDisagreement(text:string){
 return wageTerms.test(text)&&/disput|incorrect|wrong|disagree|विवाद|गलत|असहमत|ভুল|অসম্মত|আপত্তি|தவறு|புகா|உடன்படவில்லை|galat|asahmat/iu.test(text);
}
export function thirdPartyWages(text:string,ownName?:string){
 if(!wageTerms.test(text))return false;
 const self=/\b(?:my|mine|me|i|mera|meri|mere|amar|enakku|ennoda)\b|मेरी|मेरे|मेरा|मुझे|मैं|আমার|আমাকে|என்|எனக்கு/iu.test(text);
 if(self)return false;
 if(ownName&&text.toLocaleLowerCase().includes(ownName.toLocaleLowerCase()))return false;
 return /\b(?:his|her|their|another|other workers?)\b|\p{L}['’]s\s+(?:wage|salary|pay)|(?:[\p{L}]+\s+)(?:की|का|के|को)\s*(?:मजदूरी|वेतन|पैसे)|(?:[\p{L}]+)(?:ের|র)\s*(?:মজুরি|বেতন)|(?:[\p{L}]+)(?:வின்|உடைய)\s*(?:ஊதிய|சம்பள)/iu.test(text)&&!/आज की|कल की|आज का|today|yesterday/iu.test(text);
}
