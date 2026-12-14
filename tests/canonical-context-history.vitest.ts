import {expect,it} from 'vitest';
import {enterOperation} from '../server/conversation-context.ts';
it('incoming UI task focus does not overwrite the suspended wage subject',()=>{
 const previous={workerUserId:'previous-wage-subject'},incoming={taskId:'current-ui-task'};
 const memory:any={activeOperation:'wages',focus:previous,incomingFocus:incoming,focusBoundToCurrentTurn:true};
 enterOperation(memory,{mode:'operation',operation:'tasks'});
 expect(memory.operationContexts.wages.focus).toEqual(previous);expect(memory.operationContexts.wages).not.toHaveProperty('incomingFocus');expect(memory.incomingFocus).toEqual(incoming);expect(memory.focus).toBeUndefined();
});
it('suspending an operation preserves the conversation transcript without its confirmation authority',()=>{
 const messages=[{role:'user',content:'Earlier material request'},{role:'assistant',content:'Review delivery details'},{role:'user',content:'Read the active attendance records'}];
 const memory:any={messages,activeOperation:'procurement',supplier:{requirements:{quantity:12}},pendingActionId:'old',pendingBinding:{id:'old'},eligibleActionIds:['old']};
 enterOperation(memory,{mode:'read'});
 expect(memory.messages).toEqual(messages);expect(memory.pendingBinding).toBeUndefined();expect(memory.eligibleActionIds).toBeUndefined();expect(memory.supplier).toBeUndefined();expect(memory.operationContexts.procurement.supplier.requirements.quantity).toBe(12);
});
it('resuming restores only operation data and retains the new current transcript',()=>{
 const messages=[{role:'user',content:'Resume the material request'}];
 const memory:any={messages,operationContexts:{procurement:{supplier:{requirements:{quantity:12}},pendingActionId:'old',pendingBinding:{id:'old'},eligibleActionIds:['old']}}};
 enterOperation(memory,{mode:'resume',operation:'procurement'});
 expect(memory.messages).toEqual(messages);expect(memory.supplier.requirements.quantity).toBe(12);expect(memory.pendingBinding).toBeUndefined();expect(memory.pendingActionId).toBeUndefined();
});

it('topic switches retain incoming source metadata and resumption never restores stale utterances or recordings',()=>{
 const memory:any={activeOperation:'tasks',currentUtterance:'New leave request',incomingSourceRecordingIds:['new-recording'],sourceChannel:'pwa',focusBoundToCurrentTurn:false,proposal:{actionType:'create_task',slots:{title:'Old task'}},operationContexts:{leave:{currentUtterance:'Old source',incomingSourceRecordingIds:['old-recording'],sourceChannel:'telegram',pendingBinding:{id:'old'},proposal:{actionType:'apply_leave',slots:{reason:'Saved request'}}}}};
 enterOperation(memory,{mode:'resume',operation:'leave'});
 expect(memory.currentUtterance).toBe('New leave request');expect(memory.incomingSourceRecordingIds).toEqual(['new-recording']);expect(memory.sourceChannel).toBe('pwa');expect(memory.pendingBinding).toBeUndefined();expect(memory.proposal.actionType).toBe('apply_leave');
 expect(memory.operationContexts.tasks).not.toHaveProperty('currentUtterance');expect(memory.operationContexts.tasks).not.toHaveProperty('incomingSourceRecordingIds');
});
