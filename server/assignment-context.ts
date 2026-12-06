import {resolveSchedule} from './voice-schedule.ts';
export const delegatedSelection=(text:string)=>/whoever|any available|anyone available|someone who can|most suitable|least busy|lowest workload|another (?:worker|painter|electrician|mason|carpenter|person)|find another|give it to someone|someone (?:at|else|available|qualified)|choose someone|(?:pick|choose|select|assign|send)\s+(?:an?|any)\s+(?:available|qualified)\b|person.*available|जो.*उपलब्ध|सबसे कम व्यस्त|कोई.*(?:पेंटर|उपलब्ध)|दूसरे.*(?:पेंटर|इलेक्ट्रीशियन|मिस्त्री|बढ़ई)|किसी.*(?:और|दूसरे)|যে.*পাওয়া|যে.*উপলব্ধ|সবচেয়ে কম ব্যস্ত|যেকোনো|কোনও.*(?:খালি|ফাঁকা|উপলব্ধ).*(?:মিস্ত্রি|পেইন্টার|কর্মী)|উপযুক্ত.*কর্মী|অন্য.*(?:কাউকে|পেইন্টার|কর্মী)|யார்.*கிடை|கிடைக்கும்.*யார|குறைந்த வேலை|காலியாக உள்ள.*(?:பணியாள|வண்ண)|ஏதாவது.*வண்ண|பொருத்தமான.*பணியாள|வேறு.*(?:யாராவது|வண்ணக்காரர்|பணியாளர்)/iu.test(text);
export const contextualSchedule=(text:string)=>/day after it|following (?:day|morning|afternoon|evening)|extend.*(?:\d+|one|two|three|1|2|3) days?|same start.*deadline|उसके.*अगले दिन|अगले दिन.*(?:सुबह|दोपहर|शाम)?|একদিন.*পরে|পরের দিন.*(?:সকাল|দুপুর|সন্ধ্যা)?|அதற்கு.*அடுத்த நாள்|அடுத்த நாள்.*(?:காலை|மதியம்|மாலை)?|மறுநாள்/iu.test(text);
export function relativeSchedulePatch(text:string,slots:Record<string,unknown>,zone='Asia/Kolkata'):{scheduledStart?:string;scheduledEnd?:string;originalSchedule?:string;question?:string}|undefined{
 if(!contextualSchedule(text))return;
 const extend=/extend.*?(one|two|three|\d+)\s+days?/iu.exec(text);
 if(extend){
  if(!slots.scheduledEnd)return {question:'Which current deadline should I extend?'};
  const days=({one:1,two:2,three:3} as Record<string,number>)[extend[1].toLowerCase()]||Number(extend[1]);
  return {scheduledEnd:new Date(Date.parse(String(slots.scheduledEnd))+days*86400000).toISOString(),originalSchedule:text};
 }
 if(/same start.*deadline/iu.test(text)){
  const end=resolveSchedule(text,true,zone);return end?{scheduledEnd:end,originalSchedule:text}:{question:'Which new deadline should I use? The start stays unchanged.'};
 }
 if(!slots.scheduledStart)return {question:'Which start date does “the following day” refer to?'};
 const startDay=new Intl.DateTimeFormat('en-CA',{timeZone:zone}).format(new Date(String(slots.scheduledStart))),nextDay=new Date(Date.parse(startDay+'T12:00:00Z')+86400000).toISOString().slice(0,10);
 const period=/morning|सुबह|সকাল|காலை/iu.test(text)?' morning':/afternoon|दोपहर|দুপুর|மதியம்/iu.test(text)?' afternoon':/evening|शाम|সন্ধ্যা|மாலை/iu.test(text)?' evening':'';
 const isStart=/\bstart\b|शुरू|শুরু|தொடங்க/iu.test(text)&&!/\b(?:end|finish|deadline|complete|by)\b/iu.test(text);
 return {[isStart?'scheduledStart':'scheduledEnd']:resolveSchedule(nextDay+period,!isStart,zone),originalSchedule:text};
}
