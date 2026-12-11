import {calendarDateReferences} from './calendar-dates.ts';
// Explicit workday interpretation policy. Natural-language periods are never hidden
// behind model-chosen timestamps; this policy is included in every preview.
export const schedulePolicy='Schedule policy: morning 09:00, afternoon 13:00, evening 17:00; a date-only start is 09:00 and a date-only deadline is 18:00, in the workspace timezone.';
export function resolveSchedule(expression:string,end:boolean,zone='Asia/Kolkata',now=new Date()):string|undefined{
 const t=expression.trim().toLowerCase().replace(/[०-९০-৯௦-௯]/g,n=>{const c=n.charCodeAt(0);return String(c-(c>=3046?3046:c>=2534?2534:2406));});
 if(/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?(?:\.\d+)?(?:Z|[+-]\d\d:?\d\d)$/i.test(expression.trim())&&Number.isFinite(Date.parse(expression)))return new Date(expression).toISOString();
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
 const date=new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day));
 const relMins=/\bin (\d+|one|two|three|four|five|ten|fifteen|thirty|forty-five)\s+minutes?\b/.exec(t);
 if(relMins){const n=({one:1,two:2,three:3,four:4,five:5,ten:10,fifteen:15,thirty:30,'forty-five':45} as Record<string,number>)[relMins[1]]||Number(relMins[1]);return new Date(now.getTime()+n*60000).toISOString();}
 const relative=/\bin (\d+|one|two|three|four|five|six|eight|twelve)\s+hours?\b/.exec(t);
 if(relative)return new Date(now.getTime()+Number(({one:1,two:2,three:3,four:4,five:5,six:6,eight:8,twelve:12} as Record<string,number>)[relative[1]]||relative[1])*3600000).toISOString();
 let known=false;
 const relDays=/\b(?:in\s+(\d+|one|two|three|four|five)\s+days?|(\d+|one|two|three|four|five)\s+days?\s+from\s+(?:now|today))\b/.exec(t);
 if(relDays){const raw=relDays[1]||relDays[2];const n=({one:1,two:2,three:3,four:4,five:5} as Record<string,number>)[raw]||Number(raw);date.setUTCDate(date.getUTCDate()+n);known=true;}
 else if(/day after tomorrow/.test(t)){date.setUTCDate(date.getUTCDate()+2);known=true;}
 else if(/tomorrow/.test(t)){date.setUTCDate(date.getUTCDate()+1);known=true;}
 else if(/today|this |end of (?:the )?day|\bnoon\b/.test(t))known=true;
 const days=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
 const weekday=days.findIndex(d=>t.includes(d));if(weekday>=0){let delta=(weekday-date.getUTCDay()+7)%7;if(delta===0&&/\bnext\b/.test(t))delta=7;else if(delta>0&&(/\bnot\s+this\b.*\bnext\b|\bweek\s+after\s+next\b/.test(t)))delta+=7;date.setUTCDate(date.getUTCDate()+delta);known=true;}
 const calendar=calendarDateReferences(t,+parts.year)[0];if(calendar){if(!calendar.day)return;date.setTime(Date.parse(calendar.day+'T00:00:00Z'));known=true;}
 if(!known)return;
 let hour=/morning/.test(t)?9:/afternoon/.test(t)?13:/evening/.test(t)?17:/\bnoon\b/.test(t)?12:end?18:9,minute=0;
 const isoTime=/T(\d{2}):(\d{2})/.exec(expression);if(isoTime){hour=Number(isoTime[1]);minute=Number(isoTime[2]);if(hour>23||minute>59)return;}
 const clock=/\b(\d{1,2})(?::(\d\d))?\s*(am|pm)\b/.exec(t);if(clock){if(Number(clock[1])<1||Number(clock[1])>12||Number(clock[2]||0)>59)return;hour=Number(clock[1])%12+(clock[3]==='pm'?12:0);minute=Number(clock[2]||0);}
 // Resolve the zone offset at the target date, including DST where applicable.
 const local=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate(),hour,minute);
 const offsetText=new Intl.DateTimeFormat('en',{timeZone:zone,timeZoneName:'longOffset'}).formatToParts(new Date(local)).find(p=>p.type==='timeZoneName')?.value||'GMT';
 const offset=/GMT([+-])(\d\d):(\d\d)/.exec(offsetText),minutes=offset?(Number(offset[2])*60+Number(offset[3]))*(offset[1]==='-'?-1:1):0;
 return new Date(local-minutes*60000).toISOString();
}
