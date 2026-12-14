type Worker={user_id:string;display_name:string;worker_code:string;trade:string};
const normalized=(value:string)=>value.normalize('NFKC').toLocaleLowerCase()
 .replace(/पेंटर|পেইন্টার|வண்ணக்காரர்/gu,'painter').replace(/राजमिस्त्री|রাজমিস্ত্রি|கொத்தனார்/gu,'mason')
 .replace(/बढ़ई|কাঠমিস্ত্রি|தச்சர்/gu,'carpenter').replace(/इलेक्ट्रीशियन|ইলেকট্রিশিয়ান|மின்பணியாளர்/gu,'electrician')
 .replace(/painter(?:কে|র)|electrician(?:কে|র)/gu,m=>m.startsWith('painter')?'painter':'electrician').replace(/வண்ணக்காரருக்கு|வண்ணக்காரரை|வண்ணக்காரரிடம்/gu,'painter')
 .replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
const words=(value:string)=>normalized(value).split(/\s+/).filter(Boolean);
export function resolveWorkerCandidates<T extends Worker>(query:string,workers:T[],evidence='',latest=evidence,selectedId?:string,options:{referenceOnly?:boolean}={}):T[]{
 const tokensFor=/[\u0900-\u09ff\u0b80-\u0bff]/u.test(latest)?(v:string)=>words(v).map(word=>phonetic(word,/[\u0b80-\u0bff]/u.test(latest))).filter(Boolean):words;
 const heard=new Set(tokensFor(evidence)),current=new Set(tokensFor(latest));
 if(options.referenceOnly){const tokens=tokensFor(query).filter(word=>heard.has(word)||heard.has(word+'s'));if(!tokens.length)return [];return workers.filter(w=>{const identity=new Set(tokensFor(w.display_name+' '+w.worker_code+' '+w.trade));return tokens.every(word=>identity.has(word));});}
 const named=[...new Set(workers.flatMap(w=>tokensFor(w.display_name)).filter(word=>current.has(word)||current.has(word+'s')))];
 const trades=[...new Set(workers.filter(w=>tokensFor(w.trade).every(word=>current.has(word))).flatMap(w=>tokensFor(w.trade)))];
 // Previously resolved identity is server state, never a model-provided ID.
 // It survives missing-field turns, but explicit identity words are resolved
 // again from the actual utterance rather than an invented model surname.
 if(!named.length&&!trades.length&&selectedId){const selected=workers.find(w=>w.user_id===selectedId);if(selected)return [selected];}
 let tokens=tokensFor(query).filter(word=>heard.has(word)||heard.has(word+'s'));
 if(named.length)tokens=[...named,...trades];
 else if(trades.length){const allTrades=new Set(workers.flatMap(w=>tokensFor(w.trade)));tokens=[...tokens.filter(word=>!allTrades.has(word)),...trades];}
 if(!tokens.length)return [];
 return workers.filter(w=>{const identity=new Set(tokensFor(w.display_name+' '+w.worker_code+' '+w.trade));return tokens.every(word=>identity.has(word));});
}
// Script phonetics are language constants, never a roster of demonstration
// names. Lossy phonetic collisions return every candidate for clarification.
const consonants=[['कকக','k'],['खখ','kh'],['गগ','g'],['घঘ','gh'],['ङঙங','ng'],['चচச','c'],['छছ','ch'],['जজஜ','j'],['झঝ','jh'],['ञঞஞ','ny'],['टটடतতத','t'],['ठঠथথ','th'],['डডदদ','d'],['ढঢधধ','dh'],['णনनণநனண','n'],['पপப','p'],['फফ','ph'],['बব','b'],['भভ','bh'],['मমம','m'],['यযয়ய','y'],['रরறர','r'],['लলளழல','l'],['ववৱவ','v'],['शশஷ','sh'],['षষஸ','s'],['सস','s'],['हহஹ','h']] as const;
function phonetic(value:string,tamil:boolean){
 let result=value.replace(/(?:க்கு|க்குப்|வுக்கு|விடம்|இடம்|க்கு|கிட்ட|ஐ|ை|কে|ের)$/u,'');
 for(const [letters,sound] of consonants)for(const letter of letters)result=result.replaceAll(letter,sound);
 result=result.replace(/[\u0900-\u097f\u0980-\u09ff\u0b80-\u0bff]/gu,'').replace(/[aeiou]/g,'');
 if(tamil)result=result.replace(/bh|b/g,'p').replace(/dh|d/g,'t').replace(/gh|g|h/g,'k');
 return result.replace(/(.)\1+/g,'$1');
}
