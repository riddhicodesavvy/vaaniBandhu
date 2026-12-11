export type DurationLocale='en'|'hi'|'bn'|'ta';
export function formatDuration(minutes:number,locale:DurationLocale='en'){
 const value=Math.max(0,Math.floor(minutes)),h=Math.floor(value/60),m=value%60;
 const units={en:[h===1?'hour':'hours',m===1?'minute':'minutes'],hi:['घंटे','मिनट'],bn:['ঘণ্টা','মিনিট'],ta:['மணி','நிமிடங்கள்']}[locale];
 return [h?`${h} ${units[0]}`:'',m||!h?`${m} ${units[1]}`:''].filter(Boolean).join(' ');
}

// Presentation only: retained source transcripts and database values are unchanged.
export const formatDurationText=(text:string,locale:DurationLocale)=>text.replace(/\b(\d+)\s*(?:minutes?|mins?)\b/giu,(_match,n)=>formatDuration(Number(n),locale));
