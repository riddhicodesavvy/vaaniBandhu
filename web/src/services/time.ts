export function localInput(value:string|number,timezone:string){return new Intl.DateTimeFormat('sv-SE',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value)).replace(' ','T');}
export function fromLocalInput(value:string,timezone:string){
 const match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);if(!match)throw Error('INVALID_SCHEDULE');const [,year,month,day,hour,minute]=match.map(Number);const target=Date.UTC(year,month-1,day,hour,minute);let guess=target;
 for(let n=0;n<4;n++){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(guess)).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));const seen=Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute);guess+=target-seen;}
 if(localInput(guess,timezone)!==value)throw Error('INVALID_SCHEDULE');return new Date(guess).toISOString();
}
