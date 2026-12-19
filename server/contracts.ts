import {z} from 'zod';
const text=(max=500)=>z.string().trim().min(1).max(max);
const id=z.uuid();
const sourceRecordings={sourceRecordingIds:z.array(id).max(8).refine(ids=>new Set(ids).size===ids.length).optional()};
const revision={taskId:id,expectedVersion:z.number().int().positive()};
const incidentReport=z.object({kind:z.enum(['hazard','injury']),reportedFacts:text(2000),patientLabel:text(120).default('Unknown person'),location:text(240).optional(),simulated:z.boolean().default(false)}).strict();
export const taskInput=z.object({...sourceRecordings,selectionBasis:text(800).optional(),sourceUtterance:text(6000).optional(),originalSchedule:text(800).optional(),sourceLocale:z.enum(['en','hi','bn','ta']).optional(),workerUserId:id,title:text(160),instructions:text(2000),location:text(240),scheduledStart:z.iso.datetime({offset:true}),scheduledEnd:z.iso.datetime({offset:true}),requiredTrade:text(80).optional(),priority:z.enum(['normal','high']).default('normal'),clearanceRequired:z.boolean().default(false),checklistVersionId:id.nullable().optional()}).strict();
export const actionSchemas={
 reply_leave_clarification:z.object({leaveId:id,expectedVersion:z.number().int().positive(),response:text(1000),summary:text(6000).optional()}).strict(),
 correct_worker_language:z.object({workerUserId:id,expectedLocale:z.enum(['en','hi','bn','ta']),locale:z.enum(['en','hi','bn','ta']),reason:text(1000),summary:text(6000).optional()}).strict(),
 apply_leave:z.object({startsAt:z.iso.datetime({offset:true}),endsAt:z.iso.datetime({offset:true}),scope:z.enum(['site','organization']).default('site'),durationKind:z.enum(['full_day','partial_day']),reason:text(1000),originalText:text(2000),locale:z.enum(['en','hi','bn','ta'])}).strict(),
 cancel_leave:z.object({leaveId:id,expectedVersion:z.number().int().positive(),summary:text(6000).optional()}).strict(),
 review_leave:z.object({leaveId:id,expectedVersion:z.number().int().positive(),decision:z.enum(['approved','rejected','clarification_requested']),response:text(1000),summary:text(6000).optional()}).strict(),
 review_wage_allocation:z.object({allocationId:id,expectedVersion:z.number().int().positive(),decision:z.enum(['approve','reject','refresh']),reason:text(1000),summary:text(6000).optional()}).strict(),
 create_shift:z.object({workerUserId:id,startsAt:z.iso.datetime({offset:true}),endsAt:z.iso.datetime({offset:true}),label:text(120),summary:text(6000).optional()}).strict(),
 cancel_shift:z.object({shiftId:id,expectedVersion:z.number().int().positive(),reason:text(500),summary:text(6000).optional()}).strict(),
 update_wage:z.object({wageId:id,expectedVersion:z.number().int().positive(),ratePaise:z.number().int().min(0).max(2147483647),regularMinutes:z.number().int().min(0).max(44640),overtimeMinutes:z.number().int().min(0).max(44640),overtimeMultiplierBps:z.number().int().min(10000).max(30000),paidRecordedPaise:z.number().int().min(0).max(2147483647),reason:text(1000),summary:text(6000).optional()}).strict(),
 resolve_wage_dispute:z.object({disputeId:id,expectedVersion:z.number().int().positive(),response:text(2000),summary:text(6000).optional()}).strict(),
 create_material:z.object({item:text(120),unit:text(40),quantityMilli:z.number().int().min(0).max(1000000000000),reorderPointMilli:z.number().int().min(0).max(1000000000000),reason:text(500),summary:text(6000).optional()}).strict(),
 adjust_material:z.object({materialId:id,expectedVersion:z.number().int().positive(),deltaMilli:z.number().int().min(-1000000000000).max(1000000000000).refine(v=>v!==0),reason:text(500),summary:text(6000).optional()}).strict(),
 request_task_change:z.object({...revision,kind:z.enum(['deadline_extension','wrong_assignment']),requestedEnd:z.iso.datetime({offset:true}).nullable(),reason:text(1000),summary:text(6000).optional()}).strict().refine(v=>(v.kind==='deadline_extension')===(v.requestedEnd!==null)),
 review_task_request:z.object({requestId:id,expectedVersion:z.number().int().positive(),decision:z.enum(['approve','reject']),response:text(1000),summary:text(6000).optional()}).strict(),
 send_task_message:z.object({...sourceRecordings,sourceChannel:z.enum(['pwa','telegram']).default('pwa'),taskId:id,expectedVersion:z.number().int().positive().optional(),taskRevisionId:id.optional(),recipientId:id,text:text(2000),locale:z.enum(['en','hi','bn','ta']),summary:text(6000).optional()}).strict(),
 add_incident_person:z.object({incidentId:id,workerUserId:id.nullable(),provisionalLabel:text(120),reportedObservation:text(1000),summary:text(6000).optional()}).strict(),
 review_duplicate_incident:z.object({incidentId:id,otherIncidentId:id,decision:z.enum(['possible_duplicate','distinct']),reason:text(1000),summary:text(6000).optional()}).strict(),
 transfer_handover:z.object({handoverId:id,expectedVersion:z.number().int().positive(),destinationFacilityId:id,reason:text(1000),summary:text(6000).optional()}).strict(),
 create_group_task:taskInput.omit({workerUserId:true}).extend({workerUserIds:z.array(id).min(2).max(20).refine(ids=>new Set(ids).size===ids.length,'Choose distinct workers.')}),
 set_unavailability:z.object({workerUserId:id.optional(),startsAt:z.iso.datetime({offset:true}),endsAt:z.iso.datetime({offset:true}),reason:text(500)}).strict(),
 cancel_unavailability:z.object({availabilityId:id,expectedVersion:z.number().int().positive(),summary:text(6000).optional()}).strict(),
 report_attendance:z.object({workDate:z.iso.date(),status:z.enum(['present','absent']),reportedMinutes:z.number().int().min(0).max(1440),isManualClaim:z.boolean().optional(),reason:text(500).optional()}).strict().refine(v=>v.status!=='absent'||v.reportedMinutes===0,'Absent minutes must be zero.'),
 clock_in_attendance:z.object({summary:text(6000).optional()}).strict(),
 pause_attendance:z.object({attendanceId:id,expectedVersion:z.number().int().positive(),summary:text(6000).optional()}).strict(),
 resume_attendance:z.object({attendanceId:id,expectedVersion:z.number().int().positive(),summary:text(6000).optional()}).strict(),
 set_worker_wage_agreement:z.object({workerUserId:id,expectedVersion:z.number().int().min(0),basis:z.enum(['hourly','daily','task']),ratePaise:z.number().int().min(0).max(2147483647),standardDayMinutes:z.number().int().min(1).max(1440),overtimeMultiplierBps:z.number().int().min(10000).max(30000),paidBreaks:z.boolean(),effectiveDate:z.iso.date(),agreedTaskId:id.optional(),originalText:text(6000),summary:text(6000).optional()}).strict().refine(v=>(v.basis==='task')===!!v.agreedTaskId),
 open_attendance_dispute:z.object({attendanceId:id,statement:text(2000),summary:text(6000).optional()}).strict(),
 clock_out_attendance:z.object({attendanceId:id,expectedVersion:z.number().int().positive(),summary:text(6000).optional()}).strict(),
 verify_attendance:z.object({attendanceId:id,expectedVersion:z.number().int().positive(),decision:z.enum(['approve','adjust','needs_correction','reject']).default('approve'),verifiedMinutes:z.number().int().min(0).max(525600).optional(),adjustmentCategory:z.literal('unrecorded_non_working_time').optional(),originalText:text(6000).optional(),reason:text(1000).optional(),summary:text(6000).optional()}).strict(),
 open_wage_dispute:z.object({wageId:id,statement:text(2000),summary:text(6000).optional()}).strict(),
 reply_wage_dispute:z.object({disputeId:id,expectedVersion:z.number().int().positive(),response:text(2000),summary:text(6000).optional()}).strict(),
 approve_procurement:z.object({procurementId:id,expectedVersion:z.number().int().positive(),uncertaintiesAcknowledged:z.literal(true),summary:text(6000).optional()}).strict(),
 reject_procurement:z.object({procurementId:id,expectedVersion:z.number().int().positive(),note:text(1000),summary:text(6000).optional()}).strict(),
 cancel_procurement:z.object({procurementId:id,expectedVersion:z.number().int().positive(),note:text(1000),summary:text(6000).optional()}).strict(),
 report_incident:incidentReport,
 review_incident:z.object({incidentId:id,expectedVersion:z.number().int().positive(),status:z.enum(['under_review','escalated','resolved']),reason:text(2000),summary:text(6000).optional()}).strict(),
 create_task:taskInput,
 revise_task:z.object({...sourceRecordings,...revision,instructionEdits:z.array(z.object({oldText:z.string().min(1).max(2000),newText:z.string().max(2000)}).strict()).min(1).max(8).optional(),sourceUtterance:text(6000).optional(),originalSchedule:text(800).optional(),sourceLocale:z.enum(['en','hi','bn','ta']).optional(),title:text(160).optional(),instructions:text(2000).optional(),location:text(240).optional(),scheduledStart:z.iso.datetime({offset:true}).optional(),scheduledEnd:z.iso.datetime({offset:true}).optional(),checklistVersionId:id.optional()}).strict(),
 cancel_task:z.object({...revision,reason:text(500)}).strict(),
 acknowledge_task:z.object({...revision,assignmentId:id}).strict(),
 start_task:z.object({...revision,assignmentId:id}).strict(),
 pause_task:z.object({...revision,assignmentId:id,reason:text(500)}).strict(),
 report_blocker:z.object({...revision,assignmentId:id,reason:text(500)}).strict(),
 submit_completion:z.object({...revision,assignmentId:id,note:text(1000).default('Submitted for supervisor review')}).strict(),
 verify_completion:z.object({...revision,assignmentId:id}).strict(),
 request_rework:z.object({...revision,assignmentId:id,reason:text(1000)}).strict(),
 assess_safety:z.object({...revision,assignmentId:id,concepts:z.array(text(120)).max(20),statement:text(2000)}).strict(),
 approve_clearance:z.object({...revision,assignmentId:id,taskRevisionId:id,checklistVersionId:id}).strict(),
 revoke_clearance:z.object({...revision,assignmentId:id,reason:text(500)}).strict(),
 request_clarification:z.object({taskId:id.optional(),incidentId:id.optional(),question:text(2000)}).strict().refine(v=>Boolean(v.taskId)!==Boolean(v.incidentId),'Choose one task or incident.'),
 reply_clarification:z.object({clarificationId:id,response:text(2000)}).strict(),
 send_site_alert:z.object({message:text(1000)}).strict(),
 handover_event:z.object({handoverId:id,expectedVersion:z.number().int().positive(),event:z.enum(['acknowledge','request_information','accept','decline','record_transport','record_arrival']),note:text(1000).optional()}).strict(),
} as const;
export type ActionType=keyof typeof actionSchemas;
export const draftInput=z.object({actionType:z.enum(Object.keys(actionSchemas) as [ActionType,...ActionType[]]),payload:z.unknown()}).strict();
export const confirmationInput=z.object({version:z.number().int().positive(),payloadHash:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
export const incidentInput=incidentReport.superRefine((value,ctx)=>{if(!value.simulated&&!value.location)ctx.addIssue({code:'custom',path:['location'],message:'Give the observed location within the site.'});});
