import {formatDuration} from '../web/src/services/duration.ts';
import type {Principal} from './db.ts';
export function committedConfirmation(p:Principal,result:any){
 const task=result?.record;
 if(result?.recordType==='task'&&task?.title){
  const workers=(task.assignments||[]).map((a:any)=>a.display_name).filter(Boolean).join(', ');
  const format=(date:string)=>new Intl.DateTimeFormat('en-IN',{timeZone:p.timezone||'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(date));
  const verbs:Record<string,string>={create_task:'assigned',create_group_task:'assigned',revise_task:'revised',cancel_task:'cancelled',acknowledge_task:'acknowledged',start_task:'started',pause_task:'paused',report_blocker:'reported blocked',submit_completion:'submitted for supervisor verification',verify_completion:'supervisor-verified as complete',request_rework:'returned for rework',approve_clearance:'given supervisor clearance',revoke_clearance:'had supervisor clearance revoked'};
  return `${task.title} ${verbs[result.actionType]||'saved'} as revision ${task.version}${workers?' for '+workers:''} at ${task.site_name||p.name}. ${task.cancelled?'This assignment is cancelled.':`Schedule: ${format(task.scheduled_start)} to ${format(task.scheduled_end)}.`} The worker can view the committed task in their account. ${result.wageAllocation?'Wage allocation '+result.wageAllocation.id+' is '+result.wageAllocation.state.replaceAll('_',' ')+'. Approval is separate from payment. ':''}Notification delivery is tracked separately${result.notificationStatus==='queued'?'; notifications are queued':''}.`;
 }
 if(result?.recordType==='leave')return `Leave application ${task.id} is ${task.state.replaceAll('_',' ')}. Existing assignments remain recorded. ${task.state==='approved'?'New overlapping work is blocked.':'Pending or rejected leave does not block availability.'} Notification delivery is tracked separately.`;
 if(result?.recordType==='attendance'&&task){
  const format=(date:string)=>new Intl.DateTimeFormat('en-IN',{timeZone:p.timezone||'Asia/Kolkata',timeStyle:'short',dateStyle:'medium'}).format(new Date(date));
  if(result.actionType==='clock_in_attendance')return `Clocked in at ${task.site_name||p.name}${task.clock_in_at?' at '+format(task.clock_in_at):''}.${task.late_minutes>0?` Recorded ${formatDuration(task.late_minutes,p.locale)} after shift start.`:''}`;
  if(result.actionType==='clock_out_attendance')return `Submitted attendance for verification at ${task.site_name||p.name} (${formatDuration(task.reported_minutes,p.locale)} worked).${result.wageAllocation?` Provisional wage calculation ${result.wageAllocation.id} is pending verification.`:''}`;
  if(result.actionType==='verify_attendance')return `Attendance for ${task.work_date} is ${task.verification} (${formatDuration(task.verified_minutes??task.reported_minutes,p.locale)}).${task.review_reason?' Reason: '+task.review_reason+'.':''}`;
 }
 if(result?.recordType==='wage_allocation')return `Wage statement ${task.id} for ${task.period} is ${task.state.replaceAll('_',' ')}. This action did not record a payment.`;
 return 'Your confirmed action is recorded. Notification delivery is tracked separately.';
}
