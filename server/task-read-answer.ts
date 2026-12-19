import type {Principal} from './db.ts';
import {businessTranslation} from './business-translation.ts';
const labels={
 en:{none:'You have no scheduled work today.',count:(n:string)=>`You have ${n} task(s) today.`,found:(n:string)=>`${n} matching task(s).`,overdue:(n:string)=>`${n} unfinished task(s) are overdue.`,start:'Start',end:'End',source:'Translation is unavailable; the original details remain visible.'},
 hi:{none:'आज आपका कोई निर्धारित काम नहीं है।',count:(n:string)=>`आज आपके ${n} काम हैं।`,found:(n:string)=>`${n} संबंधित काम मिले।`,overdue:(n:string)=>`पहले के ${n} अधूरे काम की समय सीमा निकल चुकी है।`,start:'शुरू',end:'समाप्त',source:'अनुवाद उपलब्ध नहीं है। मूल विवरण नीचे देखें।'},
 bn:{none:'আজ আপনার কোনো নির্ধারিত কাজ নেই।',count:(n:string)=>`আজ আপনার ${n}টি কাজ আছে।`,found:(n:string)=>`${n}টি সম্পর্কিত কাজ পাওয়া গেছে।`,overdue:(n:string)=>`আগের ${n}টি অসম্পূর্ণ কাজের সময়সীমা পেরিয়ে গেছে।`,start:'শুরু',end:'শেষ',source:'অনুবাদ পাওয়া যায়নি। মূল বিবরণ নিচে দেখুন।'},
 ta:{none:'இன்று உங்களுக்கு திட்டமிடப்பட்ட வேலை இல்லை.',count:(n:string)=>`இன்று உங்களுக்கு ${n} வேலைகள் உள்ளன.`,found:(n:string)=>`${n} தொடர்புடைய வேலைகள் உள்ளன.`,overdue:(n:string)=>`முந்தைய ${n} முடிக்கப்படாத வேலைகளின் காலக்கெடு கடந்துவிட்டது.`,start:'தொடக்கம்',end:'முடிவு',source:'மொழிபெயர்ப்பு கிடைக்கவில்லை. அசல் விவரங்களை கீழே பார்க்கவும்.'}
};
export async function taskReadAnswer(p:Principal,rows:any[],overdue:any[],today:boolean){
 const targetLocale=p.locale||'en';
 const c=labels[targetLocale]||labels.en,number=(n:number)=>new Intl.NumberFormat(targetLocale).format(n),records=[...rows.map(t=>({...t,result_section:'matching'})),...overdue.filter(t=>!rows.some(r=>r.id===t.id)).map(t=>({...t,result_section:'overdue'}))];
 const lines=[today?(rows.length?c.count(number(rows.length)):c.none):c.found(number(rows.length)),...(overdue.length?[c.overdue(number(overdue.length))]:[])];
 const sourceLines:string[]=[];let hasUnavailableFallback=false;
 for(const row of records.slice(0,3)){
  const translated=await businessTranslation({...p,siteId:row.site_id||p.siteId},'task',row.id,targetLocale,row.version);
  row.localized_fields=translated.fields;row.translation_status=translated.translationStatus;
  if(translated.translationStatus==='unavailable_source_fallback'){hasUnavailableFallback=true;sourceLines.push(`${translated.sourceFields?.title||row.title||''}${translated.sourceFields?.site?' · '+translated.sourceFields.site:''}`.trim());lines.push(c.source);continue;}
  const zone=row.timezone||p.timezone||'Asia/Kolkata',fmt=(v:string)=>new Intl.DateTimeFormat(targetLocale,{timeZone:zone,dateStyle:'medium',timeStyle:'short'}).format(new Date(v));
  lines.push(`${translated.fields.title}${translated.fields.site?' · '+translated.fields.site:''}. ${c.start}: ${fmt(row.scheduled_start)} — ${c.end}: ${fmt(row.scheduled_end)}.`);
 }
 return {clarification:false,records,text:lines.join('\n'),outputLocale:targetLocale,...(hasUnavailableFallback?{translationStatus:'unavailable_source_fallback' as const,sourceText:sourceLines.filter(Boolean).join('\n')}:{})};
}
