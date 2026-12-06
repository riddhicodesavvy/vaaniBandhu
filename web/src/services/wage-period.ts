const valid=(day:string)=>{const d=new Date(day+'T12:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===day;};
export function periodBounds(period:string):{from:string;to:string}|null{
 const range=/^(\d{4}-\d{2}-\d{2})\s*(?:\.\.|to|—)\s*(\d{4}-\d{2}-\d{2})$/.exec(period);if(range&&valid(range[1])&&valid(range[2])&&range[1]<=range[2])return {from:range[1],to:range[2]};
 const day=/^(\d{4}-\d{2}-\d{2})(?: · fictional \d+-hour day)?$/.exec(period);if(day&&valid(day[1]))return {from:day[1],to:day[1]};
 const month=/^(\d{4})-(\d{2})$/.exec(period);if(month&&+month[2]>=1&&+month[2]<=12)return {from:month[1]+'-'+month[2]+'-01',to:new Date(Date.UTC(+month[1],+month[2],0)).toISOString().slice(0,10)};
 return null;
}
