import {AppError,requireCondition} from './errors.ts';
export const supportedSpeechLanguages=['en','hi','bn','ta'] as const;
export type SpokenLanguage=typeof supportedSpeechLanguages[number];
const aliases:Record<string,string>={english:'en',hindi:'hi',bengali:'bn',bangla:'bn',tamil:'ta',malayalam:'ml',kannada:'kn'};
export function validateRecognizedSpeech(result:{text?:string;language?:string;segments?:{no_speech_prob?:number;avg_logprob?:number}[]}){
 const text=result.text?.trim()||'',raw=result.language?.trim().toLowerCase(),detectedLanguage=raw?(aliases[raw]||raw):null;
 requireCondition(text,422,'EMPTY_TRANSCRIPT','No speech was recognized. Try again or type.');
 requireCondition(detectedLanguage,422,'SPOKEN_LANGUAGE_UNCERTAIN','The incoming language could not be reliably identified. Repeat or type your request.');
 // Script evidence can reject a contradictory transcript; it must never invent
 // a replacement language or force speech into the account's reply preference.
 // Latin remains permissible for Romanized and code-mixed supported speech.
 const letters=text.match(/\p{L}/gu)||[];
 const unsupported=letters.filter(letter=>!/[\p{Script=Latin}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Tamil}]/u.test(letter)).length;
 const native=[['hi',(text.match(/\p{Script=Devanagari}/gu)||[]).length],['bn',(text.match(/\p{Script=Bengali}/gu)||[]).length],['ta',(text.match(/\p{Script=Tamil}/gu)||[]).length]] as const;
 requireCondition(!(unsupported>=4&&unsupported>letters.length/2)&&!native.some(([language,count])=>count>=4&&count>letters.length/2&&language!==detectedLanguage),422,'TRANSCRIPT_LANGUAGE_MISMATCH','The transcript and language evidence are incompatible. Record again or type your request. Nothing was changed.');
 requireCondition(supportedSpeechLanguages.includes(detectedLanguage as SpokenLanguage),422,'UNSUPPORTED_SPOKEN_LANGUAGE','Please speak English, Hindi, Bengali or Tamil. Nothing was changed.');
 if(result.segments?.length&&result.segments.every(s=>(s.no_speech_prob??0)>.8))throw new AppError(422,'SPOKEN_LANGUAGE_UNCERTAIN','Speech could not be reliably recognized. Repeat or type your request.');
 requireCondition(text.length<=2000,422,'TRANSCRIPT_TOO_LONG','Record a shorter complete request. No words were discarded and nothing changed.');
 return {text,detectedLanguage:detectedLanguage as SpokenLanguage,languageEvidence:'provider_metadata' as const};
}
export function validateIncomingText(text:string){
 const letters=text.match(/\p{L}/gu)||[],unsupported=text.match(/[\p{Script=Malayalam}\p{Script=Kannada}]/gu)||[];
 requireCondition(unsupported.length<4||unsupported.length<letters.length/2,422,'UNSUPPORTED_SPOKEN_LANGUAGE','Please use English, Hindi, Bengali or Tamil. Nothing was changed.');
}
// Describes the stored written business content, not incoming speech detection
// or a user's account preference. Extracted English instructions must not be
// mislabeled Bengali merely because the account's reply language is Bengali.
export function writtenContentLocale(text:string):SpokenLanguage{
 const counts=[['hi',(text.match(/\p{Script=Devanagari}/gu)||[]).length],['bn',(text.match(/\p{Script=Bengali}/gu)||[]).length],['ta',(text.match(/\p{Script=Tamil}/gu)||[]).length],['en',(text.match(/\p{Script=Latin}/gu)||[]).length]] as [SpokenLanguage,number][];
 return counts.sort((a,b)=>b[1]-a[1])[0][1]?counts[0][0]:'en';
}
// High-confidence paraphrases only. Preserve the original utterance separately;
// this normalization is a routing hint, never a replacement transcription.
export function operationalText(text:string){
 const t=text.normalize('NFKC').toLowerCase().replace(/[?.!,।]/g,' ').replace(/\s+/g,' ').trim();
 if(/^(?:aajke|ajke)\s+amar\s+(?:ki\s+){1,2}kaa?j\s+(?:ache|achhe)$/.test(t))return 'What work do I have today?';
 if(/^(?:aaj|aj)\s+(?:mujhe|mera|mere)\b.*\b(?:kaam|kam|tasks?)\b.*(?:hai|hain|karne)/.test(t))return 'What work do I have today?';
 if(/^indru\b.*\b(?:velai|velaiy|work|tasks?)\b/.test(t))return 'What work do I have today?';
 if(/\bamar\b.*\b(?:koto|kata)\b.*\b(?:taka|pao?a?na|powna|wages?)\b/.test(t))return 'What are my outstanding wages?';
 return text;
}
