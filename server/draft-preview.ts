import type { Principal } from './db.ts';
import { requireCondition } from './errors.ts';
import * as domain from './domain.ts';
import { formatDuration } from '../web/src/services/duration.ts';
import { schedulePolicy } from './voice-schedule.ts';
import {incidentCopy} from '../web/src/services/incident-copy.ts';

const actionLabels: Record<string, string> = {
  clock_in_attendance: "Start today's work and record clock-in time",
  clock_out_attendance: "Finish today's work and submit attendance for verification",
  open_wage_dispute: 'Ask the contractor to review recorded wages; no wage change',
  apply_leave: 'Submit a leave application for contractor review; availability is not yet blocked',
  cancel_leave: 'Cancel an unapproved leave application',
  review_leave: 'Review the leave application',
  review_wage_allocation: 'Review the wage allocation; approval is not payment',
  reply_wage_dispute: 'Reply to a wage question; no wage change',
  report_attendance: 'Record self-reported attendance; not verified payroll',
  verify_attendance: 'Verify the exact attendance report',
  set_unavailability: 'Report an unavailable period',
  cancel_unavailability: 'Cancel an unavailable period',
  create_group_task: 'Assign one shared task to this group',
  approve_procurement: 'Approve an internal procurement decision',
  reject_procurement: 'Reject internal procurement',
  cancel_procurement: 'Cancel internal procurement',
  create_task: 'Assign work',
  revise_task: 'Revise work',
  cancel_task: 'Cancel work',
  acknowledge_task: 'Acknowledge this assignment',
  start_task: 'Start work',
  pause_task: 'Pause work',
  report_blocker: 'Report a problem',
  submit_completion: 'Submit work for supervisor review',
  verify_completion: 'Verify completed work',
  request_rework: 'Request rework',
  assess_safety: 'Record safety understanding',
  approve_clearance: 'Record independent supervisor clearance',
  revoke_clearance: 'Revoke supervisor clearance',
  request_clarification: 'Ask a question',
  reply_clarification: 'Reply to the question',
  report_incident: 'Save a simulated incident',
  handover_event: 'Record a simulated hospital response',
  send_site_alert: 'Send a site safety announcement',
  update_wage: 'Update recorded wages',
  set_worker_wage_agreement: 'Set worker wage agreement',
  adjust_attendance: 'Adjust recorded attendance',
  create_shift: 'Schedule a work shift',
  cancel_shift: 'Cancel a work shift',
  create_material: 'Add material stock',
  adjust_material: 'Adjust material stock',
  send_task_message: 'Send a task message',
};

const previewFields: Record<string, string> = {
  workDate: 'Reported work date',
  status: 'Reported attendance',
  reportedMinutes: 'Self-reported minutes',
  startsAt: 'From',
  endsAt: 'Until',
  selectionBasis: 'Recommendation basis',
  originalSchedule: 'Requested schedule',
  title: 'Work',
  instructions: 'Instructions',
  location: 'Place',
  reason: 'Reason',
  statement: 'Your explanation',
  question: 'Question',
  response: 'Reply',
  note: 'Source or note',
  message: 'Announcement',
  reportedFacts: 'Reported facts',
  patientLabel: 'Person',
  text: 'Message',
};

/** Builds an English summary of a staged draft action plus audio task bindings. */
export async function draftSummaryText(
  p: Principal,
  draft: { action_type: string; payload: Record<string, unknown> },
  locale: Principal['locale'],
): Promise<{ text: string; locale: Principal['locale']; audioBindings: { taskId: string; taskRevisionId: string }[] }> {
  const v = draft.payload;
  const audioBindings: { taskId: string; taskRevisionId: string }[] = [];
  if(draft.action_type==='report_incident'||draft.action_type==='review_incident'){
    const c=incidentCopy(locale);
    const parts=draft.action_type==='review_incident'
      ?[c.review,String(v.summary||'')]
      :[v.simulated?c.simulation:c.report,...(p.name?[c.site+': '+p.name]:[]),...(v.location?[c.location+': '+String(v.location)]:[]),c.facts+': '+String(v.reportedFacts||''),...(v.patientLabel?[c.person+': '+String(v.patientLabel)]:[])];
    return {text:[...parts,c.noDispatch,c.confirm].filter(Boolean).join('. '),locale,audioBindings};
  }
  if(draft.action_type==='apply_leave'){
    const copy={
      en:{title:'Submit a leave application for contractor review',site:'Site',from:'From',until:'Until (exclusive)',reason:'Reason',scope:'Coverage',organization:'All authorized sites',current:'This site',notice:'This is a request for review; leave is not yet approved. Nothing has been submitted. Confirm this exact application or cancel.'},
      hi:{title:'ठेकेदार की समीक्षा के लिए छुट्टी का आवेदन',site:'साइट',from:'शुरुआत',until:'अंत (इस समय को छोड़कर)',reason:'कारण',scope:'लागू क्षेत्र',organization:'सभी अधिकृत साइटें',current:'यह साइट',notice:'यह समीक्षा के लिए आवेदन है; छुट्टी अभी स्वीकृत नहीं है। अभी कुछ जमा नहीं हुआ है। इसी आवेदन की पुष्टि करें या रद्द करें।'},
      bn:{title:'ঠিকাদারের পর্যালোচনার জন্য ছুটির আবেদন',site:'কর্মস্থল',from:'শুরু',until:'শেষ (এই সময়টি বাদ দিয়ে)',reason:'কারণ',scope:'প্রযোজ্য কর্মস্থল',organization:'সব অনুমোদিত কর্মস্থল',current:'এই কর্মস্থল',notice:'এটি পর্যালোচনার আবেদন; ছুটি এখনও অনুমোদিত নয়। এখনও আবেদন জমা হয়নি। এই আবেদন নিশ্চিত করুন অথবা বাতিল করুন।'},
      ta:{title:'ஒப்பந்ததாரரின் மதிப்பாய்வுக்கான விடுப்பு விண்ணப்பம்',site:'தளம்',from:'தொடக்கம்',until:'முடிவு (இந்த நேரம் சேராது)',reason:'காரணம்',scope:'பொருந்தும் தளங்கள்',organization:'அனுமதிக்கப்பட்ட எல்லா தளங்களும்',current:'இந்தத் தளம்',notice:'இது மதிப்பாய்வுக்கான விண்ணப்பம்; விடுப்பு இன்னும் அங்கீகரிக்கப்படவில்லை. இன்னும் சமர்ப்பிக்கப்படவில்லை. இந்த விண்ணப்பத்தை உறுதிப்படுத்தவும் அல்லது ரத்து செய்யவும்.'},
    }[locale];
    const tag={en:'en-IN',hi:'hi-IN',bn:'bn-IN',ta:'ta-IN'}[locale];
    const date=(value:unknown)=>new Intl.DateTimeFormat(tag,{timeZone:p.timezone||'Asia/Kolkata',dateStyle:'full',timeStyle:'short'}).format(new Date(String(value)));
    const parts=[copy.title,...(p.name?[copy.site+': '+p.name]:[]),copy.from+': '+date(v.startsAt),copy.until+': '+date(v.endsAt),copy.reason+': '+String(v.reason),copy.scope+': '+(v.scope==='organization'?copy.organization:copy.current),copy.notice];
    return {text:parts.join('. '),locale,audioBindings};
  }
  const parts = [actionLabels[draft.action_type] || 'Review this action'];
  if (p.name) parts.push('Site: ' + p.name);
  if (v.summary) parts.push(String(v.summary));
  if (Array.isArray(v.workerUserIds)) {
    const workers = await domain.listWorkers(p);
    parts.push(
      'Group recipients: ' +
        v.workerUserIds
          .map((id) => {
            const worker = workers.find((w) => w.user_id === id);
            requireCondition(worker, 404, 'WORKER_UNAVAILABLE', 'Review active group recipients.');
            return worker.display_name + ', ' + worker.trade;
          })
          .join('; '),
    );
  }
  if (v.workerUserId) {
    const worker =
      p.role === 'worker' && v.workerUserId === p.id
        ? { display_name: p.displayName, trade: 'your account' }
        : (await domain.listWorkers(p)).find((w) => w.user_id === v.workerUserId);
    requireCondition(worker, 404, 'WORKER_UNAVAILABLE', 'Choose a worker at this site.');
    parts.push('For ' + worker.display_name + ', ' + worker.trade);
  }
  if (v.taskId) {
    const task = await domain.getTask(p, String(v.taskId));
    audioBindings.push({ taskId: task.id, taskRevisionId: task.current_revision_id });
    parts.push('Task ' + task.title + ' at ' + task.location);
  }
  for (const [key, label] of Object.entries(previewFields)) {
    if (v[key]) {
      parts.push(label + ': ' + (key === 'reportedMinutes' ? formatDuration(Number(v[key]), locale) : String(v[key])));
    }
  }
  for (const [key, label] of [
    ['scheduledStart', 'Starts'],
    ['scheduledEnd', 'Ends'],
  ] as const) {
    if (v[key]) {
      parts.push(
        label +
          ' ' +
          new Intl.DateTimeFormat('en-IN', {
            timeZone: p.timezone || 'Asia/Kolkata',
            dateStyle: 'full',
            timeStyle: 'short',
          }).format(new Date(String(v[key]))),
      );
    }
  }
  if (v.event) parts.push('Response: ' + String(v.event).replaceAll('_', ' '));
  if (v.clearanceRequired) parts.push('Independent supervisor clearance is required');
  if (['create_task', 'create_group_task', 'revise_task'].includes(draft.action_type)) parts.push(schedulePolicy);
  parts.push('Nothing has changed yet. Say yes to confirm this exact action, or cancel.');
  return { text: parts.join('. '), locale:'en', audioBindings };
}
