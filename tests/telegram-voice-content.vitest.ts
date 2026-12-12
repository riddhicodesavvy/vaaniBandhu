import {it,expect,vi,afterEach} from 'vitest';
vi.mock('../server/provider-budget.ts',()=>({reserveProvider:async()=>({remainingCalls:99}),reserveSupplierProvider:async()=>({remainingCalls:99})}));
import {taskMessagePlan,explicitTaskMessage} from '../server/task-message-intent.ts';
import {renderVoice,type VoiceSnapshot} from '../server/channel-content.ts';
import {translate} from '../server/voice.ts';
import {assignmentVoiceJob,enqueueTaskMessageVoice} from '../server/channel-jobs.ts';
import {notify} from '../server/domain.ts';
import type {Principal} from '../server/db.ts';
const id=(n:number)=>'00000000-0000-4000-a000-'+String(n).padStart(12,'0');
const c={id:id(1),role:'contractor',locale:'en',organizationId:id(10),siteId:id(11)} as Principal,w={...c,id:id(2),role:'worker',locale:'ta'} as Principal;
const tasks=[{id:id(20),title:'Formwork review',location:'Block C',creatorId:c.id,version:1,assignments:[{workerUserId:w.id,state:'in_progress'}]}];
const workers=[{user_id:w.id,display_name:'Kavya',worker_code:'SUN-CARPENTER',trade:'Carpenter'}];
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('ordinary AI questions do not become messages, while explicit worker relay requires the task creator and review',()=>{
 expect(explicitTaskMessage('What are my task instructions?','worker')).toBe(false);
 expect(taskMessagePlan(w,'What are my task instructions?',{tasks,workers})).toBeNull();
 const plan=taskMessagePlan(w,'Tell Ananya: Please confirm the measurements.',{tasks,workers});
 expect(plan).toMatchObject({kind:'draft',actionType:'send_task_message',slots:{taskId:tasks[0].id,recipientId:c.id,text:'Please confirm the measurements.',expectedVersion:1}});
});
it('multiple worker tasks clarify without losing the original Tamil message on a follow-up',()=>{
 const context={tasks:[...tasks,{...tasks[0],id:id(21),title:'Group inspection',location:'Common area'}],workers};
 const first=taskMessagePlan(w,'அனன்யாவிடம் சொல்லுங்கள்: அளவுகளை உறுதிப்படுத்தவும்.',context)!;expect(first.kind).toBe('clarify');
 const second=taskMessagePlan(w,'Block C',context,undefined,first);expect(second).toMatchObject({kind:'draft',slots:{text:'அளவுகளை உறுதிப்படுத்தவும்.',taskId:tasks[0].id,recipientId:c.id}});
});
it('contractor replies choose the named assigned participant and reject unknown or ambiguous recipients',()=>{
 expect(taskMessagePlan(c,'Reply to Kavya: Please use the reviewed drawing.',{tasks,workers})).toMatchObject({kind:'draft',slots:{recipientId:w.id}});
 expect(taskMessagePlan(c,'Reply to Rohan: Please use the drawing.',{tasks,workers})?.kind).toBe('clarify');
 expect(taskMessagePlan(c,'Tell Rohan: Please use the drawing.',{tasks,workers})?.kind).toBe('clarify');
 const pair=[{user_id:id(3),display_name:'Rahul Sharma',worker_code:'SUN-P',trade:'Painter'},{user_id:id(4),display_name:'Rahul Kumar',worker_code:'SUN-E',trade:'Electrician'}];
 expect(taskMessagePlan(c,'Reply to Rahul: Review this task.',{tasks,workers:pair})?.kind).toBe('clarify');
});
it('contractor clarification retains the selected task and recipient across separate follow-ups',()=>{
 const other={user_id:id(3),display_name:'Bijoy',worker_code:'SUN-M',trade:'Mason'};
 const context={tasks:[{...tasks[0],assignments:[...tasks[0].assignments,{workerUserId:other.user_id,state:'in_progress'}]},{...tasks[0],id:id(21),title:'Group inspection',location:'Common area'}],workers:[...workers,other]};
 const first=taskMessagePlan(c,'Reply: Please review the drawing.',context)!;expect(first.kind).toBe('clarify');
 const second=taskMessagePlan(c,'Block C',context,undefined,first)!;expect(second.kind).toBe('clarify');
 const third=taskMessagePlan(c,'Kavya',context,undefined,second);expect(third).toMatchObject({kind:'draft',slots:{taskId:tasks[0].id,recipientId:w.id,text:'Please review the drawing.'}});
 const named=taskMessagePlan(c,'Reply to Kavya: Check the measurements.',context)!;expect(named.kind).toBe('clarify');
 expect(taskMessagePlan(c,'Common area',context,undefined,named)).toMatchObject({kind:'draft',slots:{taskId:id(21),recipientId:w.id,text:'Check the measurements.'}});
});
it('individual/group notification jobs bind each actual assignment, recipient and exact revision without provider calls',async()=>{
 const query=vi.fn(async(sql:string,values:any[])=>({rows:sql.startsWith('SELECT t.current_revision_id')?[{current_revision_id:id(30),id:values[3]===id(2)?id(31):id(32)}]:[],rowCount:sql.startsWith('SELECT 1 FROM vb.operational_exclusions')?0:1})),db={query} as any;
 const provider=vi.fn();vi.stubGlobal('fetch',provider);
 for(const recipient of [id(2),id(3)])await notify(db,c,recipient,'task.assigned',id(20),'task:'+id(20)+':'+recipient);
 const inserts=query.mock.calls.filter(([sql])=>sql.startsWith('INSERT INTO vb.outbox'));
 expect(inserts).toHaveLength(2);expect(inserts.map(([,v])=>JSON.parse(v[5]).voiceJob.assignmentId)).toEqual([id(31),id(32)]);
 expect(inserts.every(([,v])=>JSON.parse(v[5]).voiceJob.revisionId===id(30))).toBe(true);expect(provider).not.toHaveBeenCalled();
});
it('task-message jobs use a separate stable Telegram key and never convert internal n8n events into external jobs',async()=>{
 const query=vi.fn(async()=>({rows:[],rowCount:1})),db={query} as any,message={id:id(40),task_id:id(20),recipient_id:c.id};
 await enqueueTaskMessageVoice(db,w,message,id(30));await enqueueTaskMessageVoice(db,w,message,id(30));
 const calls=query.mock.calls as unknown as [string,any[]][];expect(calls[0][1][3]).toBe(calls[1][1][3]);expect(calls[0][1][3]).toBe('telegram:task-message:'+message.id+':'+c.id);expect(calls[0][0]).toContain("INSERT INTO vb.outbox(organization_id,site_id,recipient_id,event_key,event_type,payload,transport)");expect(JSON.parse(calls[0][1][4])).toMatchObject({voiceJob:{messageId:id(40),actorId:w.id,revisionId:id(30)}});
});
it('Tamil-to-English translation does not use the old English no-op and preserves protected facts',async()=>{
 vi.stubEnv('GROQ_TRANSLATION_ENABLED','true');vi.stubEnv('GROQ_API_KEY','fictional-offline-key');let system='';
 const provider=vi.fn(async(_url:any,init:any)=>{const body=JSON.parse(init.body);system=body.messages[0].content;const placeholder=body.messages[1].content.match(/⟦FACT_\d+⟧/g)||[];return new Response(JSON.stringify({choices:[{message:{content:'Please confirm '+placeholder.join(' ')}}]}));});vi.stubGlobal('fetch',provider);
 expect(await translate('Kavya அளவுகளை உறுதிப்படுத்தவும்.','en',['Kavya'],'ta')).toContain('Kavya');expect(system).toContain('from ta into en');expect(provider).toHaveBeenCalledTimes(1);
});
it('rendering retains source/provenance, uses recipient speech scope, and falls back to full translated text',async()=>{
 const snapshot={job:{kind:'task_message',taskId:id(20),revisionId:id(30),actorId:c.id,messageId:id(40)},text:'Please confirm 20 bags.',sourceLocale:'en',targetLocale:'ta',senderName:'Ananya',taskTitle:'Formwork review',location:'Block C',sourceHash:'fixture-hash',protectedValues:['Ananya','20 bags']} as VoiceSnapshot;
 const translation=vi.fn(async()=> '20 bags உறுதிப்படுத்தவும்.'),speech=vi.fn(async()=>null);
 const result=await renderVoice(snapshot,w,{translate:translation as any,synthesize:speech as any});expect(result).toMatchObject({sourceText:snapshot.text,targetLocale:'ta',translationStatus:'machine_unreviewed',audioRef:null});expect(result.text).toContain('Ananya');expect(result.text).toContain('Block C');expect(speech).toHaveBeenCalledWith(w,result.text,'ta','opus',[{taskId:id(20),taskRevisionId:id(30)}]);
});
it('failed translation cannot silently send the original in the wrong language',async()=>{
 const snapshot={job:{kind:'task_message',taskId:id(20),revisionId:id(30),actorId:w.id},text:'கேள்வி',sourceLocale:'ta',targetLocale:'en',protectedValues:[]} as unknown as VoiceSnapshot,speech=vi.fn();
 await expect(renderVoice(snapshot,c,{translate:async(text:string)=>text,synthesize:speech} as any)).rejects.toMatchObject({code:'VOICE_TRANSLATION_UNAVAILABLE'});expect(speech).not.toHaveBeenCalled();
});
