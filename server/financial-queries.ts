import {periodBounds as wagePeriodBounds} from '../web/src/services/wage-period.ts';
import type {Principal} from './db.ts';
import {listWages} from './domain.ts';
import {workforceData} from './workforce-p1.ts';
import {listAllocations} from './leave-wages.ts';
import {scopedRows} from './scoped-read.ts';
import {formatPaise} from '../web/src/services/money.ts';
export const financialQuestion=(text:string)=>/wages?|earnings?|salary|attendance|\bowe\b|কত.*টাকা|পাওনা|वेतन|मजदूरी|कमाई|उपस्थिति|হাজিরা|মজুরি|উপার্জন|ஊதிய|வருகை/iu.test(text)&&!/\b(?:update|change|approve|pay|set|edit|report|record|verify|mark)\b|बदल|बढ़ा|दर्ज|स्वीकृत|অনুমোদন|নথিভুক্ত|பதிவு|அங்கீகரி|dispute|incorrect|विवाद|गलत|ভুল|புகா/iu.test(text);
export function financialPeriod(text:string,zone='Asia/Kolkata',now=new Date()){
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now),month=day.slice(0,7);
 const dates=text.match(/\b\d{4}-\d{2}-\d{2}\b/g);if(dates?.length)return {from:dates[0],to:dates[1]||dates[0]};
 if(/last week|this week|पिछले सप्ताह|इस सप्ताह|গত সপ্তাহ|এই সপ্তাহ|கடந்த வார|இந்த வார/iu.test(text)){const today=new Date(day+'T12:00:00Z'),monday=new Date(+today-((today.getUTCDay()+6)%7)*86400000);const previous=/last|पिछले|গত|கடந்த/iu.test(text);if(previous)monday.setUTCDate(monday.getUTCDate()-7);return {from:monday.toISOString().slice(0,10),to:previous?new Date(+monday+6*86400000).toISOString().slice(0,10):day};}
 if(/last month|पिछले महीने|গত মাস|கடந்த மாத/iu.test(text)){const previous=new Date(month+'-01T12:00:00Z');previous.setUTCMonth(previous.getUTCMonth()-1);const from=previous.toISOString().slice(0,7)+'-01';return {from,to:new Date(Date.parse(month+'-01T12:00:00Z')-86400000).toISOString().slice(0,10)};}
 if(/this month|इस महीने|इस माह|এই মাস|இந்த மாத/iu.test(text))return {from:month+'-01',to:day};
 if(/yesterday|कल की|গতকাল|நேற்ற/iu.test(text)){const previous=new Date(Date.parse(day+'T12:00:00Z')-86400000).toISOString().slice(0,10);return {from:previous,to:previous};}
 if(/today|आज|আজ|இன்ற/iu.test(text))return {from:day,to:day};
 const selected=/\b\d{4}-\d{2}\b/.exec(text)?.[0];if(selected){const [y,m]=selected.split('-').map(Number);return {from:selected+'-01',to:new Date(Date.UTC(y,m,0)).toISOString().slice(0,10)};}
 return {from:'0000-01-01',to:'9999-12-31'};
}
export {periodBounds as wagePeriodBounds} from '../web/src/services/wage-period.ts';
export async function financialRead(p:Principal,text:string,allSites=false){
 const period=financialPeriod(text,p.timezone),attendance=/attendance|उपस्थिति|हाजिरी|হাজিরা|வருகை/iu.test(text),scope=allSites?'authorized sites':p.name,range=period.from==='0000-01-01'?'all recorded periods':period.from+' to '+period.to;
 if(attendance){const rows=await scopedRows(p,allSites,async at=>(await workforceData(at)).attendance),filtered=rows.filter(r=>String(r.work_date).slice(0,10)>=period.from&&String(r.work_date).slice(0,10)<=period.to);
  const verified=filtered.filter(r=>r.verification==='supervisor_verified'),self=filtered.filter(r=>r.verification==='self_reported');return {text:`Attendance at ${scope}, ${range}: ${verified.length} verified records, ${self.length} self-reported records. Verified present time: ${verified.filter(r=>r.status==='present').reduce((n,r)=>n+r.reported_minutes,0)} minutes. Self-reported time is not approved payroll.`,records:filtered};}
 const wages=await scopedRows(p,allSites,listWages),rows=wages.filter(r=>{const bounds=wagePeriodBounds(r.period);return bounds&&bounds.to>=period.from&&bounds.from<=period.to;}),allocations=(await scopedRows(p,allSites,listAllocations)).filter(r=>{const bounds=wagePeriodBounds(r.period);return bounds&&bounds.to>=period.from&&bounds.from<=period.to;});
 const sum=(key:'earned_paise'|'paid_recorded_paise'|'balance_paise')=>formatPaise(rows.reduce((n,r)=>n+BigInt(r[key]),0n),'en-IN');
 return {text:`Recorded wage statements at ${scope}, ${range}: earned ${sum('earned_paise')}; recorded paid ${sum('paid_recorded_paise')}; outstanding ${sum('balance_paise')}. Related allocation requests: ${allocations.filter(r=>r.state==='pending').length} pending approval; ${allocations.filter(r=>r.state==='needs_review').length} need evidence; ${allocations.filter(r=>r.state==='approved').length} approved. These are states of related statements, not additional earnings. Approval is not payment.${wages.some(r=>!wagePeriodBounds(r.period))?' Statements without a verifiable calendar period are excluded from these date totals.':''}`,records:rows};
}
