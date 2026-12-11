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
  operation: 'workforce_count' | 'attendance_current' | 'attendance_adjustments' | 'task_query' | 'availability' | 'site_overview' | 'clarifications_inbox';
  allSites?: boolean;
  workerRefs?: string[];
  pluralGroupRef?: string | null;
  siteRefs?: string[];
  trade?: string | null;
  temporalKind?: 'today' | 'yesterday' | 'historical' | 'range' | 'future' | 'relative' | 'conditional_if_empty' | 'all';
  includeOverdueWhenTodayEmpty?: boolean;
  unfinishedOnly?: boolean;
  taskId?: string;
}

export async function operationalReadTyped(p: Principal, query: OperationalQueryInput) {
  const clarify = () => ({ clarification: true, outputLocale:p.locale, records:[], text:({en:'Please clarify the site, operation or date period. You can also use the manual controls.',hi:'साइट, कार्य या तारीख की अवधि स्पष्ट करें। आप मैनुअल विकल्प भी उपयोग कर सकते हैं।',bn:'কর্মস্থল, কাজ বা তারিখের সময়সীমা স্পষ্ট করুন। ম্যানুয়াল বিকল্পও ব্যবহার করতে পারেন।',ta:'தளம், செயல் அல்லது தேதிக் காலத்தைத் தெளிவாக்குங்கள். கைமுறை வசதிகளையும் பயன்படுத்தலாம்.'}[p.locale]) });
  // Unsupported typed requests must never fall through to an unrelated task read.
  if (query.operation === 'availability') return clarify();
  if (query.operation === 'task_query' && query.temporalKind && !['all','today','conditional_if_empty'].includes(query.temporalKind)) return clarify();
  const sites = p.role !== 'hospital' ? await authorizedSites(p) : [];
  const matches = (query.siteRefs || []).map(ref => matchSites(ref, sites));
  if (matches.some(rows => rows.length !== 1) || new Set(matches.map(rows => rows[0].id)).size > 1) return clarify();
  const explicit = matches.length ? matches[0] : [];
  if (explicit.length === 1) p = await principalAtSite(p, explicit[0].id);
  const useAll = (query.allSites ?? false) && explicit.length !== 1;
  const zone = p.timezone || 'Asia/Kolkata';

  if (query.operation === 'attendance_adjustments') {
    return attendanceAdjustmentRead(p, { allSites: useAll });
  }

  if (query.operation === 'workforce_count' && p.role === 'contractor') {
    const catalog = (await organizationWorkers(p)).filter(w=>useAll||w.site_id===p.siteId);
    const unique = new Map<string, { user_id:string; display_name: string; trade: string; sites: string[] }>();
    for (const w of catalog) {
      const cur = unique.get(w.user_id) || { user_id:w.user_id,display_name: w.display_name, trade: w.trade, sites: [] as string[] };
      if (w.site_name && !cur.sites.includes(w.site_name)) cur.sites.push(w.site_name);
      unique.set(w.user_id, cur);
    }
    const trade = query.trade?.toLowerCase();
    const list = [...unique.values()].filter(w => !trade || w.trade.toLowerCase().includes(trade));
    const label = trade ? `${trade}(s)` : 'unique worker(s)';
    return { records: list, text: `You have ${list.length} ${label}: ${list.map(w => `${w.display_name} (${w.trade} · ${w.sites.join(', ')})`).join('; ')}.` };
  }

  if (query.operation === 'attendance_current') {
    const data = await scopedData(p, useAll, workforceData) as any;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const todayRows = (data.statements || data.attendance || []).filter((a: any) => String(a.work_date).slice(0, 10) === today);

    if (p.role === 'contractor' && (query.pluralGroupRef || (query.workerRefs && query.workerRefs.length > 0))) {
      const catalog = await organizationWorkers(p);
      const uniqueCatalog = [...new Map(catalog.map(w => [w.user_id, w])).values()];
      const candidates = query.pluralGroupRef
        ? resolvePluralWorkers(query.pluralGroupRef, uniqueCatalog)
        : resolvePluralWorkers(query.workerRefs!.join(' '), uniqueCatalog);
      if (candidates.length > 0) {
        const lines = candidates.map(c => {
          const row = todayRows.find((a: any) => a.worker_user_id === c.user_id);
          const status = row
            ? row.session_state === 'working'
              ? 'currently working (app clock-in recorded)'
              : row.session_state === 'on_break'
                ? 'currently on a break'
                : `recorded (${row.session_state.replaceAll('_', ' ')})`
            : 'no active clock-in recorded today';
          return `${c.display_name} (${c.trade}): ${status}`;
        });
        return {
          records: todayRows.filter((a: any) => candidates.some(c => c.user_id === a.worker_user_id)),
          text: `${candidates.length} matching worker(s): ${lines.join('; ')}. Recorded clock-ins reflect app timestamps, not physical presence verification.`,
        };
      }
    }

    const working = todayRows.filter((a: any) => a.session_state === 'working');
    const onBreak = todayRows.filter((a: any) => a.session_state === 'on_break');
    if (!todayRows.length) return { records: [], text: 'No workers have recorded attendance today yet. Recorded clock-ins reflect app timestamps, not physical presence verification.' };
    return {
      records: todayRows,
      text: `${todayRows.length} worker(s) recorded today: ${working.length} working, ${onBreak.length} on break. Recorded clock-ins reflect app timestamps, not physical presence verification.`,
    };
  }

  if (query.operation === 'site_overview' && p.role === 'contractor') {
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

  if (query.operation === 'clarifications_inbox' && p.role === 'contractor') {
    const qs = await scopedRows(p, useAll, domain.listClarifications);
    const open = qs.filter((q: any) => q.state === 'open');
    if (!qs.length) return { records: [], text: 'No unanswered worker questions for this site.' };
    return { records: qs, text: `${open.length} unanswered and ${qs.length - open.length} answered worker question(s): ` + qs.slice(0, 5).map((q: any) => `${q.requester_name || 'Worker'}: "${q.question}" (${q.state})`).join(' | ') };
  }

  // task_query (supports IND-07 conditional today + unfinished historical overdue tasks)
  let tasks = query.taskId
    ? [await domain.getTask(p, query.taskId)]
    : useAll && p.role !== 'hospital'
      ? (await Promise.all(sites.map(s => domain.listTasks({ ...p, siteId: s.id, name: s.name, timezone: s.timezone })))).flat()
      : await domain.listTasks(p);
  tasks = tasks.filter(t => !t.cancelled);
  const active = (a: any) => !['completed', 'cancelled'].includes(a.state);
  const todayDay = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date());
  const dayOf = (v: string | Date) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date(v));

  if (query.unfinishedOnly || query.temporalKind === 'conditional_if_empty' || query.includeOverdueWhenTodayEmpty) {
    const todayRows = tasks.filter(t => t.assignments.some(active) && dayOf(t.scheduled_start) <= todayDay && dayOf(t.scheduled_end) >= todayDay);
    const overdue = tasks.filter(t => Date.parse(t.scheduled_end) < Date.now() && t.assignments.some((a: any) => !['completed', 'cancelled', 'submitted'].includes(a.state)));
    if (todayRows.length === 0 && overdue.length > 0) {
      return taskReadAnswer(p, [], overdue, true);
    }
    return taskReadAnswer(p, todayRows, overdue, query.temporalKind === 'today' || query.temporalKind === 'conditional_if_empty');
  }

  if (query.temporalKind === 'today') {
    const todayRows = tasks.filter(t => t.assignments.some(active) && dayOf(t.scheduled_start) <= todayDay && dayOf(t.scheduled_end) >= todayDay);
    const overdue = tasks.filter(t => Date.parse(t.scheduled_end) < Date.now() && t.assignments.some((a: any) => !['completed', 'cancelled', 'submitted'].includes(a.state)));
    return taskReadAnswer(p, todayRows, overdue, true);
  }

  return taskReadAnswer(p, tasks, [], false);
}
