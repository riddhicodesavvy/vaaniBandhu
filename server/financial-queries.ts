import {financialRefusal,groupAgreements,financeLabels} from './financial-response.ts';
import {calendarLanguage} from './calendar-language.ts';
import {moneyReferences} from './money-reference.ts';
import {wageLabels} from '../web/src/services/business-labels.ts';
import {AppError,requireCondition} from './errors.ts';
import {wageAgreementsTyped} from './wage-agreement-read.ts';
import {validCalendarDay} from './temporal-contract.ts';
import {approvalCopy} from '../web/src/features/workspace/approval-copy.ts';
import {resolveWorkerCandidates} from './worker-resolution.ts';
import {resolveFinancialWorkers} from './financial-worker-resolution.ts';
import {dailyEarnings} from './daily-earnings.ts';
import {financialConcepts,thirdPartyWages,wageDisagreement,outstandingWorkersOnly,unsettledWorkers} from './financial-intent.ts';
import { attendanceData } from './attendance-wages.ts';
import { formatDuration } from '../web/src/services/duration.ts';
import { periodBounds as wagePeriodBounds } from '../web/src/services/wage-period.ts';
import {transaction,type Principal} from './db.ts';
import { listWages } from './domain.ts';
import { organizationWorkers } from './sites.ts';
import { listAllocations } from './leave-wages.ts';
import { scopedRows,scopedData } from './scoped-read.ts';
import { formatPaise } from '../web/src/services/money.ts';

export const financialQuestion = (text:string) => {const c=financialConcepts(text);return !c.dispute&&!c.mutation&&(c.finance||unsettledWorkers(text)||/attendance|उपस्थिति|हाजिरी|হাজিরা|வருகை/iu.test(text))&&!/(?:overview|summary|summarize|summarise|what\s+is\s+happening|snapshot)\b/iu.test(text);};

const MONTHS: Record<string, string> = { jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03', apr: '04', april: '04', may: '05', jun: '06', june: '06', jul: '07', july: '07', aug: '08', august: '08', sep: '09', september: '09', oct: '10', october: '10', nov: '11', november: '11', dec: '12', december: '12' };

export function financialPeriod(text: string, zone = 'Asia/Kolkata', now = new Date()) {
    text=calendarLanguage(text);
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now), month = day.slice(0, 7), year = day.slice(0, 4);
    const dates = text.match(/\b\d{4}-\d{2}-\d{2}\b/g); if(dates?.length){if(dates.some(d=>!Number.isFinite(Date.parse(d+'T12:00:00Z'))||new Date(d+'T12:00:00Z').toISOString().slice(0,10)!==d))throw new AppError(422,'INVALID_DATE','Use a valid calendar date.');if(dates[1]&&dates[1]<dates[0])throw new AppError(422,'INVALID_DATE_RANGE','The end date must not precede the start date.');return {from:dates[0],to:dates[1]||dates[0]};}
    const reverse=/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:,?\s+(\d{4}))?\b/i.exec(text);
    const md = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i.exec(text)||(reverse?[reverse[0],reverse[2],reverse[1],reverse[3]]:null);
    if (md) { const d = `${md[3]||year}-${MONTHS[md[1].toLowerCase()]}-${md[2].padStart(2, '0')}`; if(!Number.isFinite(Date.parse(d+'T12:00:00Z'))||new Date(d+'T12:00:00Z').toISOString().slice(0,10)!==d)throw new AppError(422,'INVALID_DATE','Use a valid calendar date.');return { from: d, to: d }; }
    if (/last week|this week|पिछले सप्ताह|इस सप्ताह|গত সপ্তাহ|এই সপ্তাহ|கடந்த வார|இந்த வார/iu.test(text)) { const today = new Date(day + 'T12:00:00Z'), monday = new Date(+today - ((today.getUTCDay() + 6) % 7) * 86400000); const previous = /last|पिछले|গত|கடந்த/iu.test(text); if (previous) monday.setUTCDate(monday.getUTCDate() - 7); return { from: monday.toISOString().slice(0, 10), to: previous ? new Date(+monday + 6 * 86400000).toISOString().slice(0, 10) : day }; }
    if (/last month|पिछले महीने|গত মাস|கடந்த மாத/iu.test(text)) { const previous = new Date(month + '-01T12:00:00Z'); previous.setUTCMonth(previous.getUTCMonth() - 1); const from = previous.toISOString().slice(0, 7) + '-01'; return { from, to: new Date(Date.parse(month + '-01T12:00:00Z') - 86400000).toISOString().slice(0, 10) }; }
    if (/this month|इस महीने|इस माह|এই মাস|இந்த மாத/iu.test(text)) return { from: month + '-01', to: day };
    if (/yesterday|कल की|গতকাল|நேற்ற/iu.test(text)) { const previous = new Date(Date.parse(day + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10); return { from: previous, to: previous }; }
    if (/today|आज|আজ|இன்ற/iu.test(text)) return { from: day, to: day };
    const selected = /\b\d{4}-\d{2}\b/.exec(text)?.[0]; if (selected) { const [y, m] = selected.split('-').map(Number); return { from: selected + '-01', to: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) }; }
    return { from: '0000-01-01', to: '9999-12-31' };
}
export { periodBounds as wagePeriodBounds } from '../web/src/services/wage-period.ts';
async function financialSnapshot(p:Principal,allSites:boolean,includeAttendance:boolean){
 return scopedData(p,allSites,at=>transaction(at,async db=>{
  // Keep the original readers' role, recent-auth, exclusion and RLS checks.
  // One site's related financial facts share its existing scoped transaction.
  const wages=await listWages(at,db),allocations=await listAllocations(at,db);
  const attendance=includeAttendance?await attendanceData(at,db):{statements:[],overview:[],agreements:[]};
  return {wages,allocations,...attendance};
 }));
}

export async function financialRead(p: Principal, text: string, allSites = false) {
    if(p.role==='hospital')throw new AppError(403,'WAGES_FORBIDDEN','Facility accounts cannot access workforce or financial records.');
    if(p.role==='worker'&&thirdPartyWages(text,p.displayName))return {outputLocale:p.locale,text:financialRefusal(p.locale),records:[]};
    text=moneyReferences(text);const concepts=financialConcepts(text);
    const labels=financeLabels[p.locale];
    const zone = p.timezone || 'Asia/Kolkata', today = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const period = financialPeriod(text, zone), attendance = /attendance|उपस्थिति|हाजिरी|হাজিরা|வருகை/iu.test(text) && !/\b(?:cost|owe|paid|earn|wage|salary|payment)\b/i.test(text), scope = allSites ? 'authorized sites' : p.name, range = period.from === '0000-01-01' ? 'all recorded periods' : period.from + ' to ' + period.to;
    const isTodayQuery = period.from === today && period.to === today;
    if(p.role==='worker'&&isTodayQuery&&!attendance){const data=await financialSnapshot(p,allSites,true);return dailyEarnings(p,today,data.statements,data.wages.filter(w=>{const b=wagePeriodBounds(w.period);return b&&b.from<=today&&b.to>=today;}));}
    if (attendance) {
        const rows = await scopedRows(p, allSites, async at => (await attendanceData(at)).statements), filtered = rows.filter(r => String(r.work_date).slice(0, 10) >= period.from && String(r.work_date).slice(0, 10) <= period.to);
        if(/verificat|pending|awaiting.*review|सत्यापन|जाँच|যাচাই|சரிபார்ப்ப/iu.test(text)){const pending=filtered.filter(r=>['submitted_for_verification','needs_correction'].includes(r.session_state)&&r.verification!=='supervisor_verified');return {outputLocale:p.locale,text:({en:'Attendance awaiting review',hi:'समीक्षा की प्रतीक्षा में उपस्थिति',bn:'পর্যালোচনার অপেক্ষায় হাজিরা',ta:'மதிப்பாய்வுக்காக காத்திருக்கும் வருகை'}[p.locale])+': '+pending.length+(pending.length?' — '+pending.map(r=>[r.display_name||r.worker_user_id,r.site_name,String(r.work_date).slice(0,10),formatDuration(Number(r.reported_minutes||0),p.locale),r.review_reason||({en:'Awaiting supervisor verification',hi:'पर्यवेक्षक सत्यापन बाकी है',bn:'তত্ত্বাবধায়কের যাচাই বাকি',ta:'மேற்பார்வையாளர் சரிபார்ப்பு நிலுவை'}[p.locale])].join(' · ')).join('; '):''),records:pending};}
        const verified = filtered.filter(r => r.verification === 'supervisor_verified'), self = filtered.filter(r => r.verification === 'self_reported');
        const active = filtered.find(r => r.session_state === 'working');
        const mins = (r: any) => r.session_state === 'working' && r.clock_in_at ? Math.max(0, Math.round((Date.now() - Date.parse(r.clock_in_at)) / 60000) - (r.break_minutes || 0)) : Number(r.verified_minutes ?? r.reported_minutes ?? 0);
        const totalMins = verified.filter(r => r.status === 'present').reduce((n, r) => n + mins(r), 0);
        return { text: `Attendance at ${scope}, ${range}: ${verified.length} verified records (${formatDuration(totalMins, p.locale)} verified), ${self.length} submitted/unverified records.${active ? ' Active working session started at ' + new Intl.DateTimeFormat('en-IN', { timeZone: zone, timeStyle: 'short' }).format(new Date(active.clock_in_at)) + '.' : ''} Self-reported or active time requires supervisor verification.`, records: filtered };
    }

    if(p.role==='contractor'&&concepts.rates){
        const effective=period.to==='9999-12-31'?today:period.to;
        const agreements=await scopedRows(p,allSites,async at=>(await attendanceData(at)).agreements.map(a=>({...a,site_name:at.name})));
        const overview=groupAgreements(agreements,effective).map(a=>({...a,agreement:a}));
        return {outputLocale:p.locale,text:({en:'Saved wage rates',hi:'दर्ज मजदूरी दरें',bn:'নথিভুক্ত মজুরির হার',ta:'பதிவான ஊதிய விகிதங்கள்'}[p.locale])+': '+(overview.length?overview.map(w=>`${w.display_name}: ${formatPaise(w.agreement.rate_paise,p.locale)} / ${wageLabels[p.locale][w.agreement.basis as 'hourly'|'daily'|'task']} · ${[...new Set(w.agreements.map((a:any)=>String(a.effective_date).slice(0,10)))].join(', ')}${w.site_ids.length===1?' · '+(w.site_names[0]||w.site_id):''}`).join('; '):'—'),records:overview};
    }
    const workersList=p.role==='contractor'?(await organizationWorkers(p)).filter(w=>allSites||w.site_id===p.siteId):[];
    const catalog=[...new Map(workersList.map(w=>[w.user_id,w])).values()];const matches=p.role==='contractor'?resolveFinancialWorkers(text,catalog):[];
    if(matches.length>1)return {text:'Which worker? '+matches.map(w=>w.display_name+' · '+w.trade).join('; '),records:[]};
    const namedWorker=matches[0];
    const snapshot=await financialSnapshot(p,allSites,isTodayQuery),wages=snapshot.wages;
    const workerWages = namedWorker ? wages.filter(r => r.worker_user_id === namedWorker.user_id) : wages;
    let rows = workerWages.filter(r => { const bounds = wagePeriodBounds(r.period); return bounds && bounds.to >= period.from && bounds.from <= period.to; }).filter(r=>!outstandingWorkersOnly(text)||BigInt(r.balance_paise)>0n);
    const allAllocs = snapshot.allocations;
    const workerAllocs = namedWorker ? allAllocs.filter(r => r.worker_user_id === namedWorker.user_id) : allAllocs;
    const allocations = workerAllocs.filter(r => { const bounds = wagePeriodBounds(r.period); return bounds && bounds.to >= period.from && bounds.from <= period.to; });

    // Explain proposed/pending wage allocations dynamically for any worker and amount
    const amountMatch = /₹\s*(\d+(?:\.\d{1,2})?)|\b(\d+(?:\.\d{1,2})?)\s*(?:rupees?|rs\.?|inr)\b|(?:pay|paid|wage|allocation|amount|of)\s+₹?\s*(\d+(?:\.\d{1,2})?)/i.exec(text);
    const mentionedPaise = amountMatch ? ((value:string)=>{const [whole,fraction='']=value.split('.');return (BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'))).toString();})(amountMatch[1]||amountMatch[2]||amountMatch[3]) : null;
    if(concepts.reason&&mentionedPaise)rows=rows.filter(w=>String(w.paid_recorded_paise)===mentionedPaise);
    if (/proposed\s+(?:wage|allocation|amount)/i.test(text) && namedWorker) {
        const candidates=allocations.filter(a=>mentionedPaise?String(a.earned_paise)===mentionedPaise:['pending','needs_review','rejected'].includes(a.state));
        if(candidates.length>1)return {text:'More than one allocation matches. Specify its date or statement reference; no amount has changed.',records:candidates};
        const legacy=candidates[0];
        const latestStmt = rows.length===1?rows[0]:undefined;
        const legNote = legacy ? `Statement #${String(legacy.id).slice(0, 8).toUpperCase()} (${legacy.state}): ${legacy.adjustment_reason || `Calculated ${legacy.earned_paise==null?'not yet determined':formatPaise(legacy.earned_paise, 'en-IN')} for ${formatDuration(legacy.payable_minutes || 0, 'en')}.`}` : `No pending proposed wage allocation remains for ${namedWorker.display_name}.`;
        const stmtNote = latestStmt ? ` ${namedWorker.display_name}'s statement (${latestStmt.period.replace(/\s*·\s*fictional\s+/i, ' · ')}): earned ${formatPaise(latestStmt.earned_paise, 'en-IN')}, recorded paid ${formatPaise(latestStmt.paid_recorded_paise, 'en-IN')}, outstanding ${formatPaise(latestStmt.balance_paise, 'en-IN')}.` : '';
        return { text: legNote + stmtNote, records: [...(legacy ? [legacy] : []), ...(latestStmt ? [latestStmt] : [])] };
    }

    // Specific worker + date or specific recorded payment/earned amount explanation
    if (!concepts.reason && namedWorker && (period.from !== '0000-01-01' || (mentionedPaise && /paid|pay|payment|earn|owe|balance/i.test(text)))) {
        const matched = mentionedPaise ? rows.filter(w => (String(w.paid_recorded_paise) === mentionedPaise || String(w.earned_paise) === mentionedPaise || String(w.balance_paise) === mentionedPaise)) : rows;
        if (matched.length) {
            const durationLabels={en:['regular','overtime'],hi:['सामान्य','अतिरिक्त'],bn:['নিয়মিত','অতিরিক্ত'],ta:['வழக்கமான','கூடுதல்']}[p.locale];
            const summary = matched.map(w => namedWorker.display_name+' · '+w.period.replace(/\s*·\s*fictional\s+/i,' · ')+': '+formatDuration(w.regular_minutes,p.locale)+' '+durationLabels[0]+' + '+formatDuration(w.overtime_minutes,p.locale)+' '+durationLabels[1]+' × '+w.overtime_multiplier_bps/10000+' ('+formatPaise(w.rate_paise,p.locale)+' / '+wageLabels[p.locale][w.basis as 'hourly'|'daily'|'task']+'); '+labels.earned+': '+formatPaise(w.earned_paise,p.locale)+'; '+labels.paid+': '+formatPaise(w.paid_recorded_paise,p.locale)+'; '+labels.balance+': '+formatPaise(w.balance_paise,p.locale)).join('; ');
            return {outputLocale:p.locale,text:summary+'. '+labels.approval,records:matched};
        }
    }

    if (isTodayQuery && !rows.length) {
        const attData = snapshot;
        const attRows = attData.statements.filter(r=>String(r.work_date).slice(0,10)===today&&(!namedWorker||r.worker_user_id===namedWorker.user_id));
        const provisional=attRows.filter(r=>['working','on_break','submitted_for_verification'].includes(r.session_state));
        let estimateNote = '';
        if (provisional.length) {
            const known=provisional.filter(r=>r.agreement_snapshot&&r.proposed_paise!=null);
            const total=known.reduce((n,r)=>n+BigInt(r.proposed_paise!),0n);
            estimateNote=` Provisional estimates from today's attendance: ${formatPaise(total,'en-IN')} across ${known.length} record(s) with saved rate evidence — not yet verified or approved.${known.length<provisional.length?' Other attendance needs rate/evidence review; no amount is assumed.':''}`;
        }
        const ratesNote = /cost|खर्च|খরচ|செலவு/iu.test(text)?' '+({en:'A reliable total needs recorded payable duration and the applicable saved rate for each worker. No planned hours are assumed.',hi:'विश्वसनीय कुल के लिए हर कर्मचारी की दर्ज देय अवधि और लागू दर चाहिए। नियोजित घंटे मानकर नहीं जोड़े गए हैं।',bn:'নির্ভরযোগ্য মোটের জন্য প্রত্যেক কর্মীর নথিভুক্ত প্রদেয় সময় ও প্রযোজ্য হার দরকার। নির্ধারিত ঘণ্টা ধরে নেওয়া হয়নি।',ta:'நம்பகமான மொத்தத்திற்கு ஒவ்வொரு தொழிலாளரின் பதிவான செலுத்தத்தக்க நேரமும் பொருந்தும் விகிதமும் தேவை. திட்டமிட்ட நேரம் ஊகிக்கப்படவில்லை.'}[p.locale]):'';
        const pendingAlloc = allocations.filter(a => a.state === 'pending').length, approvedAlloc = allocations.filter(a => a.state === 'approved').length;
        return { text: `No wage statement has been approved for today (${today}) at ${scope} yet.${estimateNote}${ratesNote} Pending allocations today: ${pendingAlloc}; approved allocations today: ${approvedAlloc}. Historical statements are not substituted for today's earnings.`, records: [...allocations] };
    }


    const fields:('earned_paise'|'paid_recorded_paise'|'balance_paise')[]=[];
    if(concepts.earned)fields.push('earned_paise');if(concepts.paid)fields.push('paid_recorded_paise');if(concepts.outstanding)fields.push('balance_paise');
    if(!fields.length)fields.push('earned_paise','paid_recorded_paise','balance_paise');
    const label={earned_paise:labels.earned,paid_recorded_paise:labels.paid,balance_paise:labels.balance};
    const values=(data:typeof rows)=>fields.map(key=>label[key]+': '+formatPaise(data.reduce((n,r)=>n+BigInt(r[key]),0n),p.locale)).join('; ');
    const byWorker=new Map<string,typeof rows>();
    for(const row of rows){const list=byWorker.get(row.worker_user_id)||[];list.push(row);byWorker.set(row.worker_user_id,list);}
    const breakdown=[...byWorker].map(([id,data])=>(workersList.find(w=>w.user_id===id)?.display_name||p.displayName)+': '+values(data)).join('; ');
    const rangeLabel=period.from==='0000-01-01'?labels.all:period.from+(period.from===period.to?'':' — '+period.to);
    const deduction=/deduct|कटौती|কাটতি|பிடித்தம்/iu.test(text)?' '+labels.deduction:'';
    const reason=concepts.reason?' '+labels.reason:'';
    return {outputLocale:p.locale,text:labels.scope+' · '+rangeLabel+': '+values(rows)+(breakdown?' — '+breakdown:'')+'. '+labels.approval+reason+deduction,records:rows};

}

export interface FinancialQueryInput {
    allSites?: boolean;
    workerRefs?: string[];
    thirdPartyScope?: 'self' | 'named_other' | 'colleagues' | 'all_authorized';
    period?: { from: string; to: string };
    isTodayQuery?: boolean;
    facets?: ('earned' | 'paid' | 'outstanding' | 'rates' | 'proposed')[];
    excludedFacets?: ('earned' | 'paid' | 'outstanding' | 'rates' | 'proposed')[];
    positiveBalanceOnly?: boolean;
    paymentAmountPaise?: string | null;
    reasonRequested?: boolean;
}

export async function financialReadTyped(p:Principal,query:FinancialQueryInput):Promise<{outputLocale:Principal['locale'];text:string;records:any[];authOutcome?:'refuse_privacy'|'needs_clarification'}>{
 if(p.role==='hospital')throw new AppError(403,'WAGES_FORBIDDEN','Facility accounts cannot access financial records.');
 const self=(ref:string)=>[(p.displayName||'').trim().toLocaleLowerCase(),'me','my','self','i'].includes(ref.trim().toLocaleLowerCase());
 if(p.role==='worker'&&(query.thirdPartyScope&&query.thirdPartyScope!=='self'||query.workerRefs?.some(ref=>!self(ref))))return {outputLocale:p.locale,text:financialRefusal(p.locale),records:[],authOutcome:'refuse_privacy'};
 const clarify=()=>({outputLocale:p.locale,text:({en:'Please specify the authorized worker and financial information you want to view.',hi:'अधिकृत कर्मचारी और आवश्यक वित्तीय जानकारी स्पष्ट करें।',bn:'অনুমোদিত কর্মী এবং প্রয়োজনীয় আর্থিক তথ্য স্পষ্ট করুন।',ta:'அனுமதிக்கப்பட்ட தொழிலாளர் மற்றும் தேவையான நிதித் தகவலைத் தெளிவாக்குங்கள்.'}[p.locale]),records:[],authOutcome:'needs_clarification' as const});
 const excluded=new Set(query.excludedFacets||[]);
 const facets=[...new Set((query.facets?.length?query.facets:['earned','paid','outstanding'] as const).filter(facet=>!excluded.has(facet)))];
 if(!facets.length)return clarify();
 const period=query.period||{from:'0001-01-01',to:'9999-12-31'};
 if(!validCalendarDay(period.from)||!validCalendarDay(period.to)||period.to<period.from)return clarify();
 requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again to view financial records securely.');
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:p.timezone||'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const isToday=query.isTodayQuery??(period.from===today&&period.to===today),allSites=!!query.allSites;
 let workers:Awaited<ReturnType<typeof organizationWorkers>>=[];
 const selected=new Set<string>(p.role==='worker'?[p.id]:[]);
 if(p.role==='contractor'){
  workers=(await organizationWorkers(p)).filter(worker=>allSites||worker.site_id===p.siteId);
  const catalog=[...new Map(workers.map(worker=>[worker.user_id,worker])).values()];
  for(const ref of query.workerRefs||[]){const matches=resolveFinancialWorkers(ref,catalog);if(matches.length!==1)return clarify();selected.add(matches[0].user_id);}
 }
 const chosen=(id:string)=>!selected.size||selected.has(id);
 const monetary=facets.filter((facet):facet is 'earned'|'paid'|'outstanding'=>['earned','paid','outstanding'].includes(facet));
 const snapshot=monetary.length||facets.includes('proposed')||query.positiveBalanceOnly&&facets.includes('rates')?await financialSnapshot(p,allSites,isToday&&p.role==='worker'):{wages:[],allocations:[],statements:[]};
 const overlaps=(row:any)=>{const bounds=wagePeriodBounds(row.period);return bounds&&bounds.from<=period.to&&bounds.to>=period.from;};
 const rows=snapshot.wages.filter(row=>chosen(row.worker_user_id)&&overlaps(row)&&(!query.positiveBalanceOnly||BigInt(row.balance_paise)>0n)&&(!query.paymentAmountPaise||['earned_paise','paid_recorded_paise','balance_paise'].some(field=>String(row[field])===query.paymentAmountPaise)));
 const labels=financeLabels[p.locale],ac=approvalCopy[p.locale],texts:string[]=[],records:any[]=[];
 if(monetary.length){
  if(p.role==='worker'&&isToday){const daily=dailyEarnings(p,today,snapshot.statements,snapshot.wages.filter(row=>chosen(row.worker_user_id)&&overlaps(row)),monetary);texts.push(daily.text);records.push(...daily.records);}
  else{
   const fields={earned:'earned_paise',paid:'paid_recorded_paise',outstanding:'balance_paise'} as const;
   const names={earned:labels.earned,paid:labels.paid,outstanding:labels.balance};
   const values=(items:any[])=>monetary.map(facet=>names[facet]+': '+formatPaise(items.reduce((sum,row)=>sum+BigInt(row[fields[facet]]),0n),p.locale)).join('; ');
   const groups=new Map<string,any[]>();for(const row of rows)groups.set(row.worker_user_id,[...(groups.get(row.worker_user_id)||[]),row]);
   const breakdown=[...groups].map(([id,items])=>(workers.find(worker=>worker.user_id===id)?.display_name||p.displayName||id)+': '+values(items)).join('; ');
   const range=period.from<='0001-01-01'&&period.to==='9999-12-31'?labels.all:period.from+(period.from===period.to?'':' — '+period.to);
   texts.push(labels.scope+' · '+range+': '+values(rows)+(breakdown?' — '+breakdown:'')+'. '+labels.approval+(query.reasonRequested?' '+labels.reason:''));
   records.push(...rows.map(row=>({...row,financialFacets:monetary})));
  }
 }
 if(facets.includes('proposed')){
  const proposals=snapshot.allocations.filter(row=>chosen(row.worker_user_id)&&overlaps(row)&&(!query.paymentAmountPaise||String(row.earned_paise)===query.paymentAmountPaise));
  texts.push(ac.wages+': '+(proposals.length?proposals.map(row=>row.period+' · '+(ac[row.state as keyof typeof ac]||ac.needs_review)+' · '+(row.earned_paise==null?ac.unknown:formatPaise(BigInt(row.earned_paise),p.locale))).join('; '):ac.empty)+'. '+ac.noPayment);
  records.push(...proposals.map(row=>({...row,kind:'wage_allocation',financialFacets:['proposed']})));
 }
 if(facets.includes('rates')){
  const effectiveDate=period.to==='9999-12-31'?today:period.to;
  const agreements=await scopedRows(p,allSites,at=>wageAgreementsTyped(at,{effectiveDate,workerUserIds:selected.size?[...selected]:undefined}));
  const owing=new Set(rows.map(row=>row.worker_user_id));
  const overview=groupAgreements(agreements.filter(row=>chosen(row.worker_user_id)&&(!query.positiveBalanceOnly||owing.has(row.worker_user_id))),effectiveDate).map(agreement=>({...agreement,agreement}));
  texts.push(({en:'Saved wage rates',hi:'दर्ज मजदूरी दरें',bn:'নথিভুক্ত মজুরির হার',ta:'பதிவான ஊதிய விகிதங்கள்'}[p.locale])+': '+(overview.length?overview.map(row=>row.display_name+': '+formatPaise(BigInt(row.rate_paise),p.locale)+' / '+wageLabels[p.locale][row.basis as 'hourly'|'daily'|'task']+' · '+row.site_names.join(', ')).join('; '):ac.empty));
  records.push(...overview);
 }
 return {outputLocale:p.locale,text:texts.join('\n'),records};
}
