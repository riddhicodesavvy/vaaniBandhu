import type {CanonicalOperationPlan} from './canonical-plan.ts';

export type CalendarPeriod={from:string;to:string};
export const localCalendarDay=(zone:string,now=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export function addCalendarDays(day:string,days:number){return new Date(Date.parse(day+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);}
export function validCalendarDay(day:string){const value=new Date(day+'T12:00:00Z');return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(+value)&&value.toISOString().slice(0,10)===day;}
/** Resolve typed calendar bounds only. Raw speech is exclusively the interpreter's responsibility. */
export function calendarPeriod(temporal:Pick<CanonicalOperationPlan['temporal'],'kind'|'from'|'to'>,zone:string,now=new Date()):CalendarPeriod|undefined{
 if(temporal.from||temporal.to)return temporal.from&&temporal.to&&validCalendarDay(temporal.from)&&validCalendarDay(temporal.to)&&temporal.from<=temporal.to?{from:temporal.from,to:temporal.to}:undefined;
 const today=localCalendarDay(zone,now);
 if(temporal.kind==='today'||temporal.kind==='conditional_if_empty')return {from:today,to:today};
 if(temporal.kind==='yesterday'){const day=addCalendarDays(today,-1);return {from:day,to:day};}
 if(temporal.kind==='historical')return {from:'0001-01-01',to:addCalendarDays(today,-1)};
 if(temporal.kind==='all')return {from:'0001-01-01',to:'9999-12-31'};
 return undefined;
}
/** Convert an explicit local wall-clock time without parsing language or defaulting dates. */
export function localWallClock(day:string,time:string,zone:string):string|undefined{
 if(!validCalendarDay(day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return;
 const [year,month,date]=day.split('-').map(Number),[hour,minute]=time.split(':').map(Number);
 const target=Date.UTC(year,month-1,date,hour,minute);let instant=target;
 for(let i=0;i<4;i++){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(instant).map(p=>[p.type,p.value]));
  const observed=Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour,+parts.minute);
  if(observed===target)return new Date(instant).toISOString();
  instant+=target-observed;
 }
 // Nonexistent DST wall times must be clarified rather than shifted silently.
 return;
}
