import { taskReadAnswer } from './task-read-answer.ts';
import { scopedData, scopedRows } from './scoped-read.ts';
import { authorizedSites, principalAtSite, matchSites, organizationWorkers } from './sites.ts';
import type { Principal } from './db.ts';
import * as domain from './domain.ts';
import { listLeave } from './leave-wages.ts';
import { p1Data, recommendWorkers } from './p1-operations.ts';
import { workforceData } from './workforce-p1.ts';
import { attendanceData } from './attendance-wages.ts';
import { resolveWorkerCandidates } from './worker-resolution.ts';
import { resolveSchedule } from './voice-schedule.ts';
import { resolvePluralWorkers } from './correction-reducer.ts';
import { attendanceAdjustmentRead } from './attendance-adjustments.ts';
import {attendanceRecordsTyped} from './attendance-read.ts';
import {calendarPeriod,localCalendarDay,localWallClock,type CalendarPeriod} from './temporal-contract.ts';

// High-confidence reads run against authorized services, never conversation
// history. Unrecognized paraphrases still use the constrained read tools.
export function operationalQuestion(text: string) {
  if (/\b(?:worker\s+directory|list\s+(?:the\s+)?workers|show\s+(?:the\s+)?workers)\b/iu.test(text) && !/active|shift|today|present|working|break|leave|available/iu.test(text)) return false;
  return /^(?:what|which|who|when|has|have|show|list|how\s+(?:many|big)|tell|give|count|summarize|summarise|did\s+anyone|is\s+anyone)\b|क्या|कौन|कितने|कब|दिखाओ|दिखाएँ|बताओ|मुझे\s+कहाँ|কী|কি |কোন|কতজন|কখন|দেখাও|দেখান|என்ன|எந்த|எத்தனை|எப்போது|காட்டு|காண்பி/iu.test(text)
    && /free|available|present|working|arrived|showed\s+up|clocked|shift|on\s+(?:a\s+)?break|on\s+leave|leave\s+this\s+week|at\s+work|on\s+site|work|workers?|crew|team|headcount|payroll|staff|people|guys|workforce|painters?|electricians?|masons?|carpenters?|questions?|clarifications?|happening|overview|summary|snapshot|all\s+(?:my\s+)?sites|task|assign|completed|finished|finish|left|remaining|pending|outstanding|acknowledg|deadline|attendance|wage|contractor|material|extension|shifts?|उपलब्ध|उपस्थित|हाजिरी|काम|कहाँ|कार्य|सौंप|काज|কাজ|উপস্থিত|হাজিরা|পনি|பணி|வேலை|வருகை|வந்திருக்க|ஊதிய/iu.test(text);
}

export function taskQueryFilter(tasks: any[], text: string, zone: string, now = new Date()) {
  const deadlineQuestion = /deadline|when.*(?:due|finish|complete)|कब.*(?:पूरा|खत्म)|কখন.*শেষ|শেষ.*(?:হবে|করতে)|எப்போது.*முடி/iu.test(text); const includeCancelled = /cancelled|canceled|रद्द|বাতিল|ரத்து/iu.test(text); let rows = tasks.filter(r => includeCancelled ? r.cancelled : !r.cancelled); const t = text.toLowerCase(), active = (a: any) => !['completed', 'cancelled'].includes(a.state);
  if (/remaining|pending|outstanding|\bleft(?:\s+to\s+(?:do|finish|complete))?\b|बाकी|लंबित|বাকি|মুলতুবি|மீத|நிலுவை/iu.test(t)) rows = rows.filter(r => !r.cancelled && r.assignments.some(active));
  else if (!deadlineQuestion && /completed|finished|पूरा|সম্পন্ন|শেষ|முடித்த|முடிந்த/iu.test(t)) rows = rows.filter(r => r.assignments.some((a: any) => a.state === 'completed') && r.assignments.every((a: any) => ['completed', 'cancelled'].includes(a.state)));
  if (/not acknowledged|unacknowledged|स्वीकार.*नहीं|গ্রহণ.*করেনি|ஏற்காத/iu.test(t)) rows = rows.filter(r => !r.cancelled && r.assignments.some((a: any) => active(a) && (a.state === 'assigned' || a.acknowledged_version !== r.version)));
  if (/overdue|देरी|বিলম্ব|தாமத/iu.test(t)) rows = rows.filter(r => !r.cancelled && Date.parse(r.scheduled_end) < +now && r.assignments.some(active));
  if (/today|आज|আজ|இன்ற/iu.test(t)) { if (deadlineQuestion || !/completed|finished|पूरा|সম্পন্ন|শেষ|முடித்த|முடிந்த/iu.test(t)) rows = rows.filter(r => r.assignments.some(active)); const day = (v: string | Date) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date(v)); rows = rows.filter(r => !r.cancelled && day(r.scheduled_start) <= day(now) && day(r.scheduled_end) >= day(now)); }
  return rows;
}

const reasonLabel = (r: string) => ({ SITE_MEMBERSHIP_REQUIRED: 'not assigned to this site', EXPLICITLY_UNAVAILABLE: 'on leave or marked unavailable', OUTSIDE_WORK_SHIFT: 'no planned shift', LEAVE_APPROVED: 'on approved leave', CONFLICTING_TASK: 'assigned to conflicting work' }[r] || r.toLowerCase().replaceAll('_', ' '));

export async function operationalRead(p: Principal, text: string, selectedTaskId?: string, allSites = false) {
  const sites = p.role !== 'hospital' ? await authorizedSites(p) : []; const explicit = matchSites(text, sites); if (explicit.length === 1) p = await principalAtSite(p, explicit[0].id);
  const useAll = allSites && explicit.length !== 1;
  if(p.role==='contractor'&&/\b(?:profile|about|details)\b/iu.test(text)&&!/\b(?:tasks?|assignments?|wages?|earnings?|salary)\b/iu.test(text)){
    const catalog=(await organizationWorkers(p)).filter(w=>useAll||w.site_id===p.siteId);
    const matches=[...new Map(resolveWorkerCandidates('',catalog,text,text).map(w=>[w.user_id,w])).values()];
    if(matches.length!==1)return {clarification:true,records:[],text:'Which worker? '+matches.map(w=>w.display_name+' · '+w.trade+' · '+w.site_name).join('; ')};
    const worker=matches[0],records=[{user_id:worker.user_id,display_name:worker.display_name,trade:worker.trade,site_name:worker.site_name}];
    return {records,text:worker.display_name+' · '+worker.trade+' · '+worker.site_name};
  }

  // T08: Worker questions inbox
  if (p.role === 'contractor' && /(?:what|which|show|list).*\bquestions?\b|\bworkers?\s+asked\b/iu.test(text)) {
    const qs = await scopedRows(p, useAll, domain.listClarifications);
    const open = qs.filter((q: any) => q.state === 'open');
    if (!qs.length) return { records: [], text: 'No unanswered worker questions for this site.' };
    return { records: qs, text: `${open.length} unanswered and ${qs.length - open.length} answered worker question(s): ` + qs.slice(0, 5).map((q: any) => `${q.requester_name || 'Worker'}${q.site_name ? ' (' + q.site_name + ')' : ''}: "${q.question}" (${q.state})`).join(' | ') };
  }

  // C05: Who is on leave this week?
  if (p.role === 'contractor' && /\bon\s+leave\b|\bleave\s+this\s+week\b/iu.test(text)) {
    const zone = p.timezone || 'Asia/Kolkata';
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const d = new Date(today + 'T12:00:00Z'), mon = new Date(+d - ((d.getUTCDay() + 6) % 7) * 86400000), sun = new Date(+mon + 6 * 86400000);
    const leaves = (await scopedRows(p, useAll, listLeave)).filter((l: any) => l.state === 'approved' && Date.parse(l.ends_at) >= +mon && Date.parse(l.starts_at) <= +sun + 86400000);
    if (!leaves.length) return { records: [], text: 'No workers have approved leave this week.' };
    return { records: leaves, text: `${leaves.length} approved leave(s) this week: ` + leaves.map((l: any) => `${l.display_name || 'Worker'} (${new Date(l.starts_at).toLocaleDateString('en-IN', { timeZone: zone })} to ${new Date(l.ends_at).toLocaleDateString('en-IN', { timeZone: zone })})`).join('; ') };
  }

  // C01 & C07: Unique worker count & trade filtering
  if (p.role === 'contractor' && /(?:how\s+(?:many|big)|count|headcount|who\s+works\s+for\s+me)\b.*\b(workers?|crew|team|staff|people|painters?|electricians?|masons?|carpenters?)\b|\b(?:who\s+works\s+for\s+me|headcount\s+of\s+my\s+workforce|people\s+work\s+for\s+me|construction\s+team|crew\s+members\s+are\s+on\s+my\s+payroll)\b/iu.test(text) && !/available|free|leave|break|working\s+today|arrived/iu.test(text)) {
    const catalog = useAll?await organizationWorkers(p):await domain.listWorkers(p);
    const unique = new Map<string, { user_id:string; display_name: string; trade: string; sites: string[] }>();
    for (const w of catalog) {
      const cur: { user_id:string; display_name: string; trade: string; sites: string[] } = unique.get(w.user_id) || { user_id:w.user_id, display_name: w.display_name, trade: w.trade, sites: [] };
      if (w.site_name && !cur.sites.includes(w.site_name)) cur.sites.push(w.site_name);
      unique.set(w.user_id, cur);
    }
    const tradeMatch = /\b(painter|electrician|mason|carpenter)s?\b/i.exec(text)?.[1]?.toLowerCase();
    const list = [...unique.values()].filter(w => !tradeMatch || w.trade.toLowerCase().includes(tradeMatch));
    const label = tradeMatch ? `${tradeMatch}(s)` : 'unique worker(s)';
    return {outputLocale:p.locale,records:list,text:({en:`You have ${list.length} ${label}`,hi:`आपके पास ${list.length} कर्मचारी हैं`,bn:`আপনার ${list.length} জন কর্মী আছেন`,ta:`உங்களிடம் ${list.length} தொழிலாளர்கள் உள்ளனர்`}[p.locale])+': '+list.map(w=>`${w.display_name} (${w.trade} · ${w.sites.join(', ')})`).join('; ')};
  }

  // A requested site overview includes attendance without becoming a single
  // attendance read. The authorized overview below owns that combined request.
  const siteOverview=/\b(?:overview|summary|summarize|summarise|snapshot)\b/iu.test(text)&&(explicit.length>0||/\bsites?\b/iu.test(text));
  // C02, C03, C04: Today's attendance, who hasn't arrived, who is on break
  if (!siteOverview && /(?:attendance|present|working\s+(?:today|(?:right\s+)?now)|who\s+(?:is|are)\s+working|hasn['’]?t\s+arrived|not\s+arrived|clocked\s+in|showed\s+up|active\s+on\s+shift|on\s+(?:a\s+)?break|who\s+(?:is|are)\s+(?:at\s+work|on\s+site)|उपस्थिति|हाजिरी|उपस्थित|काम\s*कर\s*रहे|আছেন|উপস্থিত|হাজিরা|কাজ\s*করছে|வருகை|வந்திருக்க|வேலை\s*செய்க)/iu.test(text) && !/tomorrow|कल|আগামীকাল|நாளை/iu.test(text)) {
    const data = await scopedData(p, useAll, attendanceData);
    const zone = p.timezone || 'Asia/Kolkata';
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const todayRows = data.statements.filter((a: any) => String(a.work_date).slice(0, 10) === today);
    const working = todayRows.filter((a: any) => a.session_state === 'working');
    const onBreak = todayRows.filter((a: any) => a.session_state === 'on_break');
    const submitted = todayRows.filter((a: any) => a.session_state === 'submitted_for_verification');
    const verified = todayRows.filter((a: any) => a.session_state === 'verified');
    const rejected = todayRows.filter((a: any) => ['rejected', 'needs_correction'].includes(a.session_state));

    if (/hasn['’]?t\s+arrived|not\s+arrived/iu.test(text) && p.role === 'contractor') {
      const catalog = await organizationWorkers(p);
      const scopedCatalog = explicit.length === 1 ? catalog.filter(w => w.site_id === explicit[0].id) : catalog;
      const unique = new Map<string, string>();
      for (const w of scopedCatalog) unique.set(w.user_id, `${w.display_name} (${w.trade})`);
      const clockedIds = new Set(todayRows.map((a: any) => a.worker_user_id));
      const notArrived = [...unique.entries()].filter(([id]) => !clockedIds.has(id)).map(([, label]) => label);
      return { records: todayRows, text: `${notArrived.length} worker(s) have not recorded a clock-in today: ${notArrived.join('; ') || 'none'}. Recorded clock-ins reflect app timestamps, not physical presence verification.` };
    }
    if (/on\s+(?:a\s+)?break/iu.test(text)) {
      return { records: onBreak, text: onBreak.length ? `${onBreak.length} worker(s) currently on a break: ${onBreak.map((a: any) => a.display_name || 'Worker').join(', ')}.` : 'No workers are currently on a break.' };
    }

    const summaryParts: string[] = [];
    if (!todayRows.length) { summaryParts.push('No workers have recorded attendance today yet.'); }
    else {
      summaryParts.push(`${todayRows.length} worker${todayRows.length === 1 ? ' has' : 's have'} recorded attendance today.`);
      if (working.length) summaryParts.push(`${working.length} currently working (${working.map((a: any) => a.display_name || 'Worker').join(', ')}).`);
      if (onBreak.length) summaryParts.push(`${onBreak.length} on a break (${onBreak.map((a: any) => a.display_name || 'Worker').join(', ')}).`);
      if (submitted.length) summaryParts.push(`${submitted.length} finished work and awaiting verification (${submitted.map((a: any) => a.display_name || 'Worker').join(', ')}).`);
      if (verified.length) summaryParts.push(`${verified.length} verified (${verified.map((a: any) => a.display_name || 'Worker').join(', ')}).`);
      if (rejected.length) summaryParts.push(`${rejected.length} needing correction (${rejected.map((a: any) => a.display_name || 'Worker').join(', ')}).`);
    }
    summaryParts.push('Recorded clock-ins reflect app timestamps, not physical presence verification.');
    return { records: todayRows, text: summaryParts.join(' ') };
  }

  // Site / All-sites summary resolved dynamically against authorized sites
  if (p.role === 'contractor' && ((/(?:what\s+is\s+happening|what\s+is\s+going\s+on|overview|summary|summarize|snapshot)\b/iu.test(text) && (explicit.length > 0 || /\b(?:site|sites|all\s+sites)\b/iu.test(text))) || /\bsummary\s+of\s+all\s+(?:my\s+)?sites\b/iu.test(text))) {
    const targetSites = explicit.length === 1 ? [explicit[0]] : sites;
    const catalog = await organizationWorkers(p);
    const allTasks = useAll ? (await Promise.all(targetSites.map(s => domain.listTasks({ ...p, siteId: s.id, name: s.name, timezone: s.timezone })))).flat() : await domain.listTasks(p);
    const allQs = await scopedRows(p, useAll, domain.listClarifications);
    const openTasks = allTasks.filter(t => !t.cancelled && t.assignments.some((a: any) => !['completed', 'cancelled'].includes(a.state)));
    const overdue = openTasks.filter(t => Date.parse(t.scheduled_end) < Date.now());
    const openQs = allQs.filter((q: any) => q.state === 'open');
    const uniqueWorkers = new Set(catalog.filter(w => targetSites.some(s => s.id === w.site_id)).map(w => w.user_id));
    const scopeLabel = explicit.length === 1 ? explicit[0].name : `all ${targetSites.length} authorized sites (${targetSites.map(s => s.name).join(', ')})`;
    return { records: openTasks.slice(0, 6), text: `Summary for ${scopeLabel}: ${uniqueWorkers.size} unique worker(s), ${openTasks.length} active task(s) (${overdue.length} overdue), and ${openQs.length} unanswered worker question(s).` };
  }

  if (/extension|समय.*बढ़|মেয়াদ|கால.*நீட்ட/iu.test(text)) { const data = await scopedData(p, useAll, p1Data), rows = ('requests' in data ? data.requests : []).filter((r: any) => r.kind === 'deadline_extension' && r.state === 'open'); return { records: rows, text: rows.map((r: any) => `${r.reason}: awaiting review`).join('\n') || 'No deadline extensions awaiting approval.' }; }
  if (/material.*short|shortage|सामग्री.*कमी|সামগ্রী.*অভাব|பொருள்.*பற்றா/iu.test(text)) { const tasks = await scopedRows(p, useAll, domain.listTasks), data = await scopedData(p, useAll, p1Data), rows = ('materials' in data ? data.materials || [] : []).filter((r: any) => r.low_stock); const blocked = tasks.filter(t => t.assignments.some((a: any) => a.state === 'blocked')); return { records: { materials: rows, tasks: blocked }, text: [...rows.map((r: any) => `${r.item}: low stock (${Number(r.quantity_milli) / 1000} ${r.unit})`), ...blocked.map(t => `${t.title}: blocked; review task reports for the reported cause.`)].join('\n') || 'No recorded shortages or blocked tasks.' }; }
  if (/\b(?:work\s+)?shifts?\b/iu.test(text) && p.role !== 'hospital') { const data = await scopedData(p, useAll, p1Data), rows = ('shifts' in data ? data.shifts || [] : []).filter((s: any) => !s.cancelled); return { records: rows, text: rows.slice(0, 8).map((s: any) => `${s.display_name || s.worker_user_id}: ${s.label || 'Shift'} ${new Date(s.starts_at).toLocaleString('en-IN', { timeZone: p.timezone || 'Asia/Kolkata' })} to ${new Date(s.ends_at).toLocaleString('en-IN', { timeZone: p.timezone || 'Asia/Kolkata' })}`).join('\n') || 'No planned work shifts recorded in Operations -> Work shifts.' }; }
  if (p.role === 'contractor' && /available|free|उपलब्ध|উপলব্ধ|கிடைக்கும்/iu.test(text)) {
    const tomorrow = /tomorrow|कल|আগামীকাল|நாளை/iu.test(text), start = resolveSchedule(tomorrow ? 'tomorrow morning' : 'today morning', false, p.timezone)!, end = resolveSchedule(tomorrow ? 'tomorrow' : 'today', true, p.timezone)!;
    const trade = /\bpaint(?:er|ing)?\b/i.test(text) ? 'Painter' : /\belectric/i.test(text) ? 'Electrician' : /\bmason/i.test(text) ? 'Mason' : /\bcarpent/i.test(text) ? 'Carpenter' : undefined;
    const scopes = useAll ? sites : [{ id: p.siteId!, name: p.name || '', timezone: p.timezone || 'Asia/Kolkata' }], results = await Promise.all(scopes.map(s => recommendWorkers({ ...p, siteId: s.id, name: s.name, timezone: s.timezone }, { startsAt: start, endsAt: end, ...(trade ? { trade } : {}) })));
    const allWorkers = results.flatMap(r => r.workers);
    const filtered = trade ? allWorkers.filter(w => w.trade.toLowerCase() === trade.toLowerCase()) : allWorkers;
    return { records: filtered, text: filtered.map(w => `${w.name}, ${w.trade}, ${w.siteName}: ${w.eligible ? 'available' : 'unavailable (' + w.reasons.map(reasonLabel).join(', ') + ')'}`).join('\n') + '. Availability is for the disclosed 09:00–18:00 workday.' };
  }
  if (p.role === 'worker' && /contractor.*say|contractor.*message|ठेकेदार.*संदेश|ঠিকাদার.*বার্তা|ஒப்பந்ததாரர்.*செய்தி/iu.test(text)) { const data = await scopedData(p, useAll, p1Data), rows = ('messages' in data ? data.messages : []).filter((r: any) => r.recipient_id === p.id); return { records: rows, text: rows.slice(0, 6).map((r: any) => r.original_text || r.text).join('\n') || 'No contractor messages recorded.' }; }
  let tasks = selectedTaskId && /this task|selected task|my deadline|its deadline|इस काम|এই কাজ|কাজটা|இந்தப் பணி/iu.test(text) ? [await domain.getTask(p, selectedTaskId)] : allSites && p.role !== 'hospital' ? (await Promise.all(sites.map(s => domain.listTasks({ ...p, siteId: s.id, name: s.name, timezone: s.timezone })))).flat() : await domain.listTasks(p); if (p.role === 'contractor' && /\bi\b.*assign|मैंने.*सौंप|আমার.*দেওয়া|நான்.*ஒதுக்/iu.test(text)) tasks = tasks.filter(t => t.creator_id === p.id);
  if (p.role === 'worker' && /where.*(?:work|supposed)|कहाँ.*काम|কোথায়.*কাজ|எங்கே.*வேலை/iu.test(text)) {
    const active = tasks.filter(t => !t.cancelled && t.assignments.some((a: any) => !['completed', 'cancelled'].includes(a.state)));
    const noneText = { en: 'You have no active assigned work locations right now.', hi: 'अभी आपका कोई सक्रिय काम या कार्यस्थल निर्धारित नहीं है।', bn: 'এই মুহূর্তে আপনার কোনো সক্রিয় কাজের স্থান নির্ধারিত নেই।', ta: 'தற்போது உங்களுக்கு செயலில் உள்ள பணி இடம் எதுவும் இல்லை.' }[p.locale];
    return { records: active, outputLocale: p.locale, text: active.length ? active.map(t => `${t.title}: ${t.site_name} — ${t.location}`).join('\n') : noneText };
  }
  if (p.role === 'contractor') {
    const workers = await domain.listWorkers(p), matches = resolveWorkerCandidates('', workers, text, text);
    if (matches.length) { if (matches.length !== 1) return { clarification: true, records: matches, text: 'Which worker? ' + matches.map(w => `${w.display_name}, ${w.trade}`).join('; ') }; tasks = tasks.filter(t => t.assignments.some((a: any) => a.worker_user_id === matches[0].user_id)); }
  }
  const rows = taskQueryFilter(tasks, text, p.timezone || 'Asia/Kolkata');
  const today = /today|आज|আজ|இன்ற/iu.test(text), overdue = today ? tasks.filter(t => !t.cancelled && Date.parse(t.scheduled_end) < Date.now() && t.assignments.some((a: any) => !['completed', 'cancelled', 'submitted'].includes(a.state))) : [];
  return taskReadAnswer(p, rows, overdue, today);
}

export interface OperationalQueryInput {
 operation:'workforce_count'|'attendance_current'|'attendance_adjustments'|'task_query'|'availability'|'site_overview'|'clarifications_inbox'|'leave_status';
 allSites?:boolean;workerRefs?:string[];pluralGroupRef?:string|null;siteRefs?:string[];trade?:string|null;
 temporalKind?:'today'|'yesterday'|'historical'|'range'|'future'|'relative'|'conditional_if_empty'|'all';
 period?:CalendarPeriod;interval?:{startsAt:string;endsAt:string};
 attendanceStates?:string[];taskStates?:string[];leaveStates?:string[];
 includeOverdueWhenTodayEmpty?:boolean;unfinishedOnly?:boolean;taskId?:string;
}
const operationalLabels={
 en:{clarify:'Please clarify the worker, site, operation or date period. Manual controls are available.',refuse:'This account cannot access another worker’s records or the workforce directory.',count:'Unique workers',attendance:'Recorded attendance',none:'No matching records are recorded.',working:'Working',break:'On a break',absent:'No clock-in recorded in this period',recorded:'Recorded',notice:'App timestamps do not verify physical presence.',available:'Available',unavailable:'Unavailable',leave:'Leave applications',overview:'Site summary',tasks:'Active tasks',overdue:'Overdue tasks',questions:'Unanswered questions'},
 hi:{clarify:'कर्मचारी, साइट, कार्य या तारीख की अवधि स्पष्ट करें। मैनुअल विकल्प उपलब्ध हैं।',refuse:'यह खाता दूसरे कर्मचारी के रिकॉर्ड या कर्मचारी सूची नहीं देख सकता।',count:'अलग-अलग कर्मचारी',attendance:'दर्ज उपस्थिति',none:'कोई संबंधित रिकॉर्ड दर्ज नहीं है।',working:'काम जारी',break:'विराम पर',absent:'इस अवधि में काम शुरू करने का रिकॉर्ड नहीं',recorded:'दर्ज स्थिति',notice:'ऐप का समय वास्तविक उपस्थिति का प्रमाण नहीं है।',available:'उपलब्ध',unavailable:'अनुपलब्ध',leave:'छुट्टी के आवेदन',overview:'साइट का सारांश',tasks:'सक्रिय काम',overdue:'समय सीमा पार काम',questions:'अनुत्तरित प्रश्न'},
 bn:{clarify:'কর্মী, কর্মস্থল, কাজ বা তারিখের সময়সীমা স্পষ্ট করুন। ম্যানুয়াল বিকল্প আছে।',refuse:'এই অ্যাকাউন্ট অন্য কর্মীর নথি বা কর্মীদের তালিকা দেখতে পারে না।',count:'পৃথক কর্মী',attendance:'নথিভুক্ত হাজিরা',none:'কোনও সম্পর্কিত নথি নেই।',working:'কাজ চলছে',break:'বিরতিতে',absent:'এই সময়কালে কাজ শুরুর নথি নেই',recorded:'নথিভুক্ত অবস্থা',notice:'অ্যাপের সময় প্রকৃত উপস্থিতির প্রমাণ নয়।',available:'উপলব্ধ',unavailable:'অনুপলব্ধ',leave:'ছুটির আবেদন',overview:'কর্মস্থলের সারাংশ',tasks:'সক্রিয় কাজ',overdue:'সময়সীমা পার হওয়া কাজ',questions:'উত্তরহীন প্রশ্ন'},
 ta:{clarify:'தொழிலாளர், தளம், செயல் அல்லது தேதிக் காலத்தைத் தெளிவாக்குங்கள். கைமுறை வசதிகள் உள்ளன.',refuse:'இந்தக் கணக்கு மற்றொரு தொழிலாளரின் பதிவுகளையோ தொழிலாளர் பட்டியலையோ அணுக முடியாது.',count:'தனித்த தொழிலாளர்கள்',attendance:'பதிவான வருகை',none:'பொருந்தும் பதிவுகள் இல்லை.',working:'வேலை நடைபெறுகிறது',break:'இடைவேளையில்',absent:'இந்தக் காலத்தில் வேலை தொடங்கிய பதிவு இல்லை',recorded:'பதிவான நிலை',notice:'செயலியின் நேரப்பதிவு நேரடி வருகையை உறுதிப்படுத்தாது.',available:'கிடைக்கிறார்',unavailable:'கிடைக்கவில்லை',leave:'விடுப்பு விண்ணப்பங்கள்',overview:'தளச் சுருக்கம்',tasks:'செயலில் உள்ள பணிகள்',overdue:'காலக்கெடு கடந்த பணிகள்',questions:'பதிலளிக்காத கேள்விகள்'},
};
const stateLabels:Record<Principal['locale'],Record<string,string>>={
 en:{working:'working',on_break:'on break',submitted_for_verification:'awaiting verification',verified:'verified',rejected:'rejected',needs_correction:'needs correction',approved:'approved',pending:'pending',clarification_requested:'clarification requested',cancelled:'cancelled'},
 hi:{working:'काम जारी',on_break:'विराम पर',submitted_for_verification:'सत्यापन बाकी',verified:'सत्यापित',rejected:'अस्वीकृत',needs_correction:'सुधार चाहिए',approved:'स्वीकृत',pending:'लंबित',clarification_requested:'स्पष्टीकरण चाहिए',cancelled:'रद्द'},
 bn:{working:'কাজ চলছে',on_break:'বিরতিতে',submitted_for_verification:'যাচাইয়ের অপেক্ষায়',verified:'যাচাইকৃত',rejected:'প্রত্যাখ্যাত',needs_correction:'সংশোধন দরকার',approved:'অনুমোদিত',pending:'অপেক্ষমাণ',clarification_requested:'ব্যাখ্যা চাওয়া হয়েছে',cancelled:'বাতিল'},
 ta:{working:'வேலை நடைபெறுகிறது',on_break:'இடைவேளையில்',submitted_for_verification:'சரிபார்ப்பு நிலுவை',verified:'சரிபார்க்கப்பட்டது',rejected:'நிராகரிக்கப்பட்டது',needs_correction:'திருத்தம் தேவை',approved:'அங்கீகரிக்கப்பட்டது',pending:'நிலுவையில்',clarification_requested:'விளக்கம் கோரப்பட்டது',cancelled:'ரத்து செய்யப்பட்டது'},
};

export async function operationalReadTyped(p:Principal,query:OperationalQueryInput){
 const c=operationalLabels[p.locale];
 const clarify=()=>({clarification:true,outputLocale:p.locale,records:[],text:c.clarify});
 const refuse=()=>({clarification:false,outputLocale:p.locale,records:[],text:c.refuse,authOutcome:'refuse_privacy' as const});
 if(p.role==='hospital')return refuse();
 const own=(ref:string)=>[p.displayName?.trim().toLocaleLowerCase(),'self','me','my','i'].includes(ref.trim().toLocaleLowerCase());
 if(p.role==='worker'&&(query.pluralGroupRef||query.workerRefs?.some(ref=>!own(ref))||['workforce_count','availability','site_overview','clarifications_inbox'].includes(query.operation)))return refuse();
 const zone=p.timezone||'Asia/Kolkata';
 const kind=query.temporalKind||(['attendance_current'].includes(query.operation)?'today':'all');
 const period=query.period?calendarPeriod({kind:'range',...query.period},zone):calendarPeriod({kind},zone);
 if(!period&&query.operation!=='availability')return clarify();
 if(query.operation==='availability'&&!query.interval&&!query.period)return clarify();
 const sites=await authorizedSites(p);
 const matches=(query.siteRefs||[]).map(ref=>matchSites(ref,sites));
 if(matches.some(rows=>rows.length!==1)||new Set(matches.map(rows=>rows[0].id)).size>1)return clarify();
 if(matches.length)p=await principalAtSite(p,matches[0][0].id);
 const useAll=!!query.allSites&&!matches.length;
 let catalog:Awaited<ReturnType<typeof organizationWorkers>>|undefined;
 let selected:Set<string>|undefined;
 if(p.role==='contractor'&&(query.workerRefs?.length||query.pluralGroupRef)){
  catalog=(await organizationWorkers(p)).filter(w=>useAll||w.site_id===p.siteId);
  const unique=[...new Map(catalog.map(w=>[w.user_id,w])).values()];selected=new Set();
  for(const ref of query.workerRefs||[]){const candidates=resolveWorkerCandidates(ref,unique,ref,ref);if(candidates.length!==1)return {...clarify(),records:candidates.map(worker=>({user_id:worker.user_id,display_name:worker.display_name,trade:worker.trade}))};selected.add(candidates[0].user_id);}
  if(query.pluralGroupRef){const candidates=resolvePluralWorkers(query.pluralGroupRef,unique);if(!candidates.length)return clarify();for(const worker of candidates)selected.add(worker.user_id);}
 }
 const chosen=(id:string)=>!selected||selected.has(id);
 const state=(value:string)=>stateLabels[p.locale][value]||c.recorded;
 if(query.operation==='attendance_adjustments')return attendanceAdjustmentRead(p,{allSites:useAll,workerUserIds:selected?[...selected]:undefined,period:query.period||kind!=='all'?period:undefined});
 if(query.operation==='workforce_count'){
  const rows=catalog||(await organizationWorkers(p)).filter(w=>useAll||w.site_id===p.siteId);
  const unique=new Map<string,{user_id:string;display_name:string;trade:string;sites:string[]}>();
  for(const worker of rows){if(!chosen(worker.user_id)||query.trade&&!worker.trade.toLocaleLowerCase().includes(query.trade.toLocaleLowerCase()))continue;const row=unique.get(worker.user_id)||{user_id:worker.user_id,display_name:worker.display_name,trade:worker.trade,sites:[] as string[]};if(worker.site_name&&!row.sites.includes(worker.site_name))row.sites.push(worker.site_name);unique.set(worker.user_id,row);}
  const records=[...unique.values()];return {outputLocale:p.locale,records,text:c.count+': '+records.length+' — '+records.map(row=>row.display_name+' ('+row.trade+' · '+row.sites.join(', ')+')').join('; ')};
 }
 if(query.operation==='attendance_current'){
  // A current-presence question defaults to today, not all historical attendance.
  const bounds=kind==='all'&&!query.period?calendarPeriod({kind:'today'},zone)!:period!;
  const records=await scopedRows(p,useAll,at=>attendanceRecordsTyped(at,{period:bounds,workerUserIds:selected?[...selected]:undefined,states:query.attendanceStates}));
  const latest=new Map<string,any>();for(const row of records){const prior=latest.get(row.worker_user_id);if(!prior||String(row.work_date)>String(prior.work_date)||String(row.work_date)===String(prior.work_date)&&Date.parse(row.clock_in_at||'')>Date.parse(prior.clock_in_at||''))latest.set(row.worker_user_id,row);}
  const selectedWorkers=selected?[...new Map((catalog||[]).filter(w=>chosen(w.user_id)).map(w=>[w.user_id,w])).values()]:[];
  const details=selectedWorkers.length?selectedWorkers.map(worker=>{const row=latest.get(worker.user_id);return worker.display_name+': '+(row?state(row.session_state):c.absent);}):records.map(row=>(row.display_name||p.displayName)+': '+state(row.session_state));
  return {outputLocale:p.locale,records,text:c.attendance+': '+records.length+(details.length?' — '+details.join('; '):'. '+c.none)+'. '+c.notice};
 }
 if(query.operation==='availability'){
  let interval=query.interval;
  if(!interval&&period&&query.period){const startsAt=localWallClock(period.from,'09:00',zone),endsAt=localWallClock(period.to,'18:00',zone);if(startsAt&&endsAt)interval={startsAt,endsAt};}
  if(!interval||!interval.startsAt.includes('T')||!interval.endsAt.includes('T')||!Number.isFinite(Date.parse(interval.startsAt))||Date.parse(interval.endsAt)<=Date.parse(interval.startsAt))return clarify();
  const targets=useAll?sites:sites.filter(site=>site.id===p.siteId);
  const results=await Promise.all(targets.map(site=>recommendWorkers({...p,siteId:site.id,name:site.name,timezone:site.timezone},{...interval,...(query.trade?{trade:query.trade}:{})})));
  const records=results.flatMap(result=>result.workers).filter(worker=>chosen(worker.userId));
  return {outputLocale:p.locale,records,text:interval.startsAt+' — '+interval.endsAt+': '+(records.length?records.map(worker=>worker.name+' · '+worker.siteName+': '+(worker.eligible?c.available:c.unavailable)).join('; '):c.none)};
 }
 if(query.operation==='leave_status'){
  const records=(await scopedRows(p,useAll,listLeave)).filter(row=>chosen(row.worker_user_id)&&(!query.leaveStates?.length||query.leaveStates.includes(row.state))&&localCalendarDay(zone,new Date(row.starts_at))<=period!.to&&localCalendarDay(zone,new Date(Date.parse(row.ends_at)-1))>=period!.from).map(row=>({...row,kind:'leave_status'}));
  const details=records.map(row=>(row.display_name||p.displayName||'')+' · '+localCalendarDay(zone,new Date(row.starts_at))+' — '+localCalendarDay(zone,new Date(Date.parse(row.ends_at)-1))+': '+state(row.state)).join('; ');
  return {outputLocale:p.locale,records,text:c.leave+': '+(records.length?details:c.none)};
 }
 if(query.operation==='site_overview'){
  const targets=useAll?sites:sites.filter(site=>site.id===p.siteId);if(!targets.length)return clarify();
  const workers=await organizationWorkers(p),tasks=await scopedRows(p,useAll,domain.listTasks),questions=await scopedRows(p,useAll,domain.listClarifications);
  const active=tasks.filter(task=>!task.cancelled&&task.assignments.some((a:any)=>!['completed','cancelled'].includes(a.state)));
  const count=new Set(workers.filter(worker=>targets.some(site=>site.id===worker.site_id)).map(worker=>worker.user_id)).size;
  return {outputLocale:p.locale,records:active.slice(0,6),text:c.overview+' · '+targets.map(site=>site.name).join(', ')+': '+(p.locale==='en'?count+' unique worker(s)':c.count+': '+count)+'; '+c.tasks+': '+active.length+'; '+c.overdue+': '+active.filter(task=>Date.parse(task.scheduled_end)<Date.now()).length+'; '+c.questions+': '+questions.filter(row=>row.state==='open').length};
 }
 if(query.operation==='clarifications_inbox'){
  const records=await scopedRows(p,useAll,domain.listClarifications);return {outputLocale:p.locale,records,text:c.questions+': '+records.filter(row=>row.state==='open').length};
 }
 if(query.operation!=='task_query')return clarify();
 let tasks=query.taskId?[await domain.getTask(p,query.taskId)]:await scopedRows(p,useAll,domain.listTasks);
 const active=(task:any)=>task.assignments.some((a:any)=>!['completed','cancelled'].includes(a.state)&&chosen(a.worker_user_id));
 tasks=tasks.filter(task=>!task.cancelled&&(!selected||task.assignments.some((a:any)=>chosen(a.worker_user_id))));
 if(query.unfinishedOnly)tasks=tasks.filter(active);
 if(query.taskStates?.length)tasks=tasks.filter(task=>task.assignments.some((a:any)=>chosen(a.worker_user_id)&&query.taskStates!.includes(a.state)));
 const dayOf=(value:string)=>localCalendarDay(zone,new Date(value));
 const rows=tasks.filter(task=>dayOf(task.scheduled_start)<=period!.to&&dayOf(task.scheduled_end)>=period!.from);
 const conditional=query.temporalKind==='conditional_if_empty'||query.includeOverdueWhenTodayEmpty;
 const overdue=conditional&&!rows.length?tasks.filter(task=>active(task)&&Date.parse(task.scheduled_end)<Date.now()&&task.assignments.some((a:any)=>chosen(a.worker_user_id)&&!['completed','cancelled','submitted'].includes(a.state))):[];
 return taskReadAnswer(p,rows,overdue,kind==='today'||kind==='conditional_if_empty');
}
