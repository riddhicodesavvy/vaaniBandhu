const escape=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function calendarDateReferences(text:string,defaultYear:number){
 const found:{index:number;day:string|null}[]=[];
 const retain=(index:number,year:number,month:number,day:number)=>{const date=new Date(Date.UTC(year,month,day));found.push({index,day:date.getUTCFullYear()===year&&date.getUTCMonth()===month&&date.getUTCDate()===day?date.toISOString().slice(0,10):null});};
 for(const match of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})(?!\d)/g))retain(match.index!,+match[1],+match[2]-1,+match[3]);
 for(let month=0;month<12;month++)for(const locale of ['en','hi','bn','ta'])for(const style of ['long','short'] as const){
  const name=new Intl.DateTimeFormat(locale,{month:style,timeZone:'UTC'}).format(new Date(Date.UTC(2026,month,1))).toLocaleLowerCase();
  for(const reverse of [false,true]){const pattern=reverse?escape(name)+'\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:[ ,]+(\\d{4}))?':'(\\d{1,2})(?:st|nd|rd|th)?\\s*'+escape(name)+'(?:[ ,]+(\\d{4}))?';
   const regex=new RegExp('(?<![\\p{L}\\p{N}])'+pattern+'(?![\\p{L}\\p{N}])','giu');for(const match of text.matchAll(regex))retain(match.index!,+(match[2]||defaultYear),month,+match[1]);
  }
 }
 return [...new Map(found.sort((a,b)=>a.index-b.index).map(r=>[r.index+':'+r.day,r])).values()];
}
