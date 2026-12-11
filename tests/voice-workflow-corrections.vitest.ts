import {expect,it} from 'vitest';
import {voiceRequest,providerFailureSummary} from '../server/voice-request.ts';
import {referencedReschedule} from '../server/reschedule-reference.ts';
import {todayTask,overdueTask,upcomingTask,awaitingVerification} from '../web/src/services/workspace-metrics.ts';
const task={id:'actual-task',title:'Paint walls',version:3,cancelled:false,scheduled_start:'2026-12-07T03:30:00Z',scheduled_end:'2026-12-07T12:30:00Z',assignments:[{display_name:'Rahul Sharma',state:'assigned'}]};
const instruction='The work I gave Rahul on 7th should be shifted to 9th and it should be completed the day after.';
it('resolves the reported reference against authorized assignments and preserves local working times',()=>{
 const result=referencedReschedule(instruction,[task]);expect(result?.patch).toEqual({taskId:task.id,expectedVersion:3,scheduledStart:'2026-12-09T03:30:00.000Z',scheduledEnd:'2026-12-10T12:30:00.000Z',originalSchedule:instruction});
 expect(result?.patch).not.toHaveProperty('instructions');
 expect(referencedReschedule(instruction,[task,{...task,id:'second',title:'Other work'}])?.question).toContain('Which assignment');
 expect(referencedReschedule(instruction,[{...task,cancelled:true}])?.question).toContain('No unfinished');
});
it('preserves duration when no replacement deadline was requested, rejects invalid dates and ambiguous month rollover',()=>{
 expect(referencedReschedule('The task I assigned Rahul on 7th should be moved to 9th',[task])?.patch?.scheduledEnd).toBe('2026-12-09T12:30:00.000Z');
 expect(referencedReschedule('The task I assigned Rahul on 7th should be moved to 3rd',[task])?.question).toContain('month');
 expect(referencedReschedule(instruction.replace('9th','32nd'),[task])?.question).toContain('full new start');
});
it('limits inference requests without truncating the original utterance and logs only safe provider metadata',()=>{
 const original='Do not change 5 bags to 5 kg. कल 9 बजे।';const request=voiceRequest('openai/gpt-oss-20b',[{role:'user',content:original}]);expect(JSON.parse(request.body).messages[0].content).toBe(original);expect(request.diagnostics.bytes).toBe(Buffer.byteLength(request.body));
 expect(()=>voiceRequest('model',[{role:'user',content:'x'.repeat(25000)}])).toThrow(/narrower task reference/);
 const summary=providerFailureSummary({error:{code:'rate_limit_exceeded',message:'private Rahul prompt; tokens per minute TPM Limit 8000, Requested 11234'}});expect(summary).toEqual({code:'rate_limit_exceeded',limitKind:'tokens_per_minute',reportedLimit:8000,reportedRequested:11234});expect(JSON.stringify(summary)).not.toContain('Rahul');
});
it('keeps unfinished multi-day and overdue obligations visible while separating completed, upcoming and review work',()=>{
 const now=new Date('2026-12-06T10:00:00Z');const spanning={...task,scheduled_start:'2026-12-05T03:30:00Z',scheduled_end:'2026-12-07T12:30:00Z'};
 expect(todayTask(spanning,'Asia/Kolkata',now)).toBe(true);expect(upcomingTask(task,'Asia/Kolkata',now)).toBe(true);
 const old={...task,scheduled_start:'2026-12-04T03:30:00Z',scheduled_end:'2026-12-04T12:30:00Z'};expect(overdueTask(old,now)).toBe(true);expect(todayTask(old,'Asia/Kolkata',now)).toBe(false);expect(todayTask({...spanning,assignments:[{state:'completed'}]},'Asia/Kolkata',now)).toBe(false);
 expect(overdueTask({...old,assignments:[{state:'submitted'}]},now)).toBe(false);expect(awaitingVerification({...old,assignments:[{state:'submitted'}]})).toBe(true);
});

it('routes worker-directory reads away from task-status disambiguation',async()=>{const {operationalQuestion}=await import('../server/voice-queries.ts');expect(operationalQuestion('List the worker directory.')).toBe(false);expect(operationalQuestion('Show the workers')).toBe(false);expect(operationalQuestion('Which work is pending today?')).toBe(true);});
