import {it,expect} from 'vitest';
import {taskPermissions} from '../web/src/features/workspace/taskActions.ts';
import type {Task,Principal} from '../web/src/types/index.ts';
it('supervisor group controls follow the chosen recipient and workers retain their own assignment',()=>{
 const task={cancelled:false,clearance_required:false,assessments:[],clearances:[],assignments:[{id:'first',worker_user_id:'one',state:'in_progress'},{id:'second',worker_user_id:'two',state:'submitted'}]} as unknown as Task;
 const supervisor={role:'contractor',id:'supervisor'} as Principal;
 expect(taskPermissions(task,supervisor,'second')).toMatchObject({review:true,assignment:{id:'second'}});
 expect(taskPermissions(task,supervisor,'first').review).toBe(false);
 expect(taskPermissions(task,{role:'worker',id:'one'} as Principal,'second')).toMatchObject({progress:true,review:false,assignment:{id:'first'}});
});
