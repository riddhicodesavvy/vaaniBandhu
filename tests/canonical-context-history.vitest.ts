import {expect,it} from 'vitest';
import {enterOperation} from '../server/conversation-context.ts';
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
