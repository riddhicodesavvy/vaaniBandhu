import {useState,type FormEvent} from 'react';
import type {Workspace} from '../../hooks/useWorkspace.ts';
import {copy} from '../../i18n-v2.ts';
import {onboardingGuidance} from '../authentication/onboarding-copy.ts';
export const siteSetupCopy={
 en:{add:'Add a construction site',hint:'The new site starts empty. You will be its contractor; invite workers separately.',name:'Construction site name',address:'Site address (optional)',city:'City',state:'State / region',country:'Country',timezone:'Site timezone',save:'Create site',success:'Site created. You are now working in this site.'},
 hi:{add:'निर्माण साइट जोड़ें',hint:'नई साइट खाली होगी। आप इसके ठेकेदार होंगे; कर्मचारियों को अलग से आमंत्रित करें।',name:'निर्माण साइट का नाम',address:'साइट का पता (वैकल्पिक)',city:'शहर',state:'राज्य / क्षेत्र',country:'देश',timezone:'साइट का समय क्षेत्र',save:'साइट बनाएँ',success:'साइट बन गई। अब आप इस साइट में काम कर रहे हैं।'},
 bn:{add:'নির্মাণস্থল যোগ করুন',hint:'নতুন নির্মাণস্থল খালি থাকবে। আপনি এর ঠিকাদার হবেন; কর্মীদের আলাদা করে আমন্ত্রণ জানান।',name:'নির্মাণস্থলের নাম',address:'নির্মাণস্থলের ঠিকানা (ঐচ্ছিক)',city:'শহর',state:'রাজ্য / অঞ্চল',country:'দেশ',timezone:'নির্মাণস্থলের সময় অঞ্চল',save:'নির্মাণস্থল তৈরি করুন',success:'নির্মাণস্থল তৈরি হয়েছে। এখন আপনি এই নির্মাণস্থলে কাজ করছেন।'},
 ta:{add:'கட்டுமானத் தளத்தைச் சேருங்கள்',hint:'புதிய தளம் காலியாக இருக்கும். நீங்கள் அதன் ஒப்பந்ததாரர்; தொழிலாளர்களைத் தனியாக அழையுங்கள்.',name:'கட்டுமானத் தளத்தின் பெயர்',address:'தள முகவரி (விருப்பமானது)',city:'நகரம்',state:'மாநிலம் / பகுதி',country:'நாடு',timezone:'தள நேர மண்டலம்',save:'தளத்தை உருவாக்குங்கள்',success:'தளம் உருவாக்கப்பட்டது. இப்போது இந்தத் தளத்தில் பணிபுரிகிறீர்கள்.'},
} as const;
export default function CreateSite({w,onCreated}:{w:Workspace;onCreated:()=>void}){
 const p=w.identity!.principal,c=copy(w.locale),t=siteSetupCopy[w.locale];
 const [key,setKey]=useState(()=>crypto.randomUUID());
 const submit=(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();const form=event.currentTarget,fields=new FormData(form);
  void w.run(async()=>{
   const input=Object.fromEntries(['name','address','city','state','country','timezone'].map(name=>[name,String(fields.get(name)||'').trim()]));
   const site=await w.api<{id:string;organizationId:string;name:string;timezone:string}>('/sites',{method:'POST',headers:{'Idempotency-Key':key},body:JSON.stringify(input)});
   w.setScope({...p,organizationId:site.organizationId,siteId:site.id,facilityId:null,name:site.name,timezone:site.timezone});
   setKey(crypto.randomUUID());form.reset();w.setNotice(t.success);onCreated();
  });
 };
 return <form className="create-site-form" onSubmit={submit}><h2>{t.add}</h2><p>{t.hint}</p><p className="muted">{onboardingGuidance[w.locale].site}</p><fieldset disabled={w.busy}>{(['name','address','city','state','country','timezone'] as const).map(name=><label key={name}>{t[name]}<input name={name} required={name!=='address'} maxLength={name==='address'?500:name==='name'?160:name==='timezone'?80:100} defaultValue={name==='timezone'?p.timezone:name==='country'?'India':''}/></label>)}<button className="primary">{w.busy?c.processing:t.save}</button></fieldset></form>;
}
