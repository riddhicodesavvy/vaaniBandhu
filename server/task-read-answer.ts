import type {Principal} from './db.ts';
import {businessTranslation} from './business-translation.ts';
const labels={
 en:{none:'You have no scheduled work today.',count:(n:string)=>`You have ${n} task(s) today.`,found:(n:string)=>`${n} matching task(s).`,overdue:(n:string)=>`${n} unfinished task(s) are overdue.`,end:'Due',source:'Translation is unavailable; the original details remain visible.'},
 hi:{none:'आज आपका कोई निर्धारित काम नहीं है।',count:(n:string)=>`आज आपके ${n} काम हैं।`,found:(n:string)=>`${n} संबंधित काम मिले।`,overdue:(n:string)=>`पहले के ${n} अधूरे काम की समय सीमा निकल चुकी है।`,end:'समय सीमा',source:'अनुवाद उपलब्ध नहीं है। मूल विवरण नीचे देखें।'},
 bn:{none:'আজ আপনার কোনো নির্ধারিত কাজ নেই।',count:(n:string)=>`আজ আপনার ${n}টি কাজ আছে।`,found:(n:string)=>`${n}টি সম্পর্কিত কাজ পাওয়া গেছে।`,overdue:(n:string)=>`আগের ${n}টি অসম্পূর্ণ কাজের সময়সীমা পেরিয়ে গেছে।`,end:'শেষ করার সময়',source:'অনুবাদ পাওয়া যায়নি। মূল বিবরণ নিচে দেখুন।'},
 ta:{none:'இன்று உங்களுக்கு திட்டமிடப்பட்ட வேலை இல்லை.',count:(n:string)=>`இன்று உங்களுக்கு ${n} வேலைகள் உள்ளன.`,found:(n:string)=>`${n} தொடர்புடைய வேலைகள் உள்ளன.`,overdue:(n:string)=>`முந்தைய ${n} முடிக்கப்படாத வேலைகளின் காலக்கெடு கடந்துவிட்டது.`,end:'காலக்கெடு',source:'மொழிபெயர்ப்பு கிடைக்கவில்லை. அசல் விவரங்களை கீழே பார்க்கவும்.'}
};
export async function taskReadAnswer(p:Principal,rows:any[],overdue:any[],today:boolean){
 const c=labels[p.locale],number=(n:number)=>new Intl.NumberFormat(p.locale).format(n),records=[...rows.map(t=>({...t,result_section:'matching'})),...overdue.filter(t=>!rows.some(r=>r.id===t.id)).map(t=>({...t,result_section:'overdue'}))];
 const lines=[today?(rows.length?c.count(number(rows.length)):c.none):c.found(number(rows.length)),...(overdue.length?[c.overdue(number(overdue.length))]:[])];
 for(const row of records.slice(0,3)){
  const translated=await businessTranslation({...p,siteId:row.site_id||p.siteId},'task',row.id,p.locale,row.version);
  row.localized_fields=translated.fields;row.translation_status=translated.translationStatus;
  if(translated.translationStatus==='unavailable_source_fallback'){lines.push(c.source);continue;}
  const due=new Intl.DateTimeFormat(p.locale,{timeZone:row.timezone||p.timezone||'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(row.scheduled_end));
  lines.push(`${translated.fields.title}. ${translated.fields.site||''}. ${c.end}: ${due}.`);
 }
 return {clarification:false,records,text:lines.join('\n'),outputLocale:p.locale};
}
