import {resolveSchedule} from './voice-schedule.ts';
type Task={id:string;title:string;version:number;cancelled?:boolean;scheduled_start:string;scheduled_end:string;assignments:{display_name:string;state:string}[]};
export function referencedReschedule(text:string,tasks:Task[],zone='Asia/Kolkata',selectedTaskId?:string){
 const match=/\b(?:work|task)\b.*?\b(?:gave|assigned)\s+(.+?)\s+on\s+(\d{1,2})(?:st|nd|rd|th)?\b.*?\b(?:shifted?|moved?|rescheduled?)\s+to\s+(\d{1,2})(?:st|nd|rd|th)?\b/i.exec(text);
 if(!match)return;
 const name=match[1].trim().toLocaleLowerCase(),from=Number(match[2]),to=Number(match[3]);
 const day=(s:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(s));
 const matching=tasks.filter(t=>!t.cancelled&&Number(day(t.scheduled_start).slice(-2))===from&&t.assignments.some(a=>!['completed','cancelled'].includes(a.state)&&a.display_name.toLocaleLowerCase().split(/\s+/).join(' ').includes(name)));
 const candidates=selectedTaskId&&matching.some(t=>t.id===selectedTaskId)?matching.filter(t=>t.id===selectedTaskId):matching;
 if(candidates.length!==1)return {question:candidates.length?'Which assignment do you mean? '+candidates.map(t=>`${t.title} (${day(t.scheduled_start)})`).join('; '):'No unfinished assignment matches that worker and start day. Which task and full date do you mean?'};
 const task=candidates[0],oldDay=day(task.scheduled_start),target=oldDay.slice(0,8)+String(to).padStart(2,'0');
 if(to<1||to>31||new Date(target+'T12:00:00Z').toISOString().slice(0,10)!==target)return {question:'What is the full new start date?'};
 // An ordinal without a month cannot safely roll backwards into another month.
 if(to<from)return {question:'Which month and year should I move this assignment to?'};
 const clock=(s:string)=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(s));
 const at=(date:string,time:string)=>resolveSchedule(date+'T'+time,false,zone)!;
 const start=at(target,clock(task.scheduled_start));
 const following=/\b(?:completed?|finished?|done)\b.*?\b(?:the )?(?:day after|following day|next day)\b/i.test(text);
 const end=following?at(new Date(Date.parse(target+'T12:00:00Z')+86400000).toISOString().slice(0,10),clock(task.scheduled_end)):new Date(Date.parse(start)+Date.parse(task.scheduled_end)-Date.parse(task.scheduled_start)).toISOString();
 return {task,patch:{taskId:task.id,expectedVersion:task.version,scheduledStart:start,scheduledEnd:end,originalSchedule:text}};
}
