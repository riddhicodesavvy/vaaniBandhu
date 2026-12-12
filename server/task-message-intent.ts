import type {Principal} from './db.ts';
import {resolveWorkerCandidates} from './worker-resolution.ts';
type Task={id:string;title:string;location:string;creatorId:string;version:number;assignments:{workerUserId:string;state:string}[]};
type Worker={user_id:string;display_name:string;worker_code:string;trade:string};
export function explicitTaskMessage(text:string,role:Principal['role']){
 if(role==='hospital')return false;
 if(role==='worker')return /^(?:please\s+)?(?:tell|ask|message|send (?:a )?(?:message|reply) to)\s+(?:the\s+)?(?:contractor|supervisor|manager|ananya)\b/iu.test(text)||/^[A-Z\p{L}]{2,40}விடம்\s+சொல்லுங்கள்[:：]|(?:மேற்பார்வையாள|ஒப்பந்ததார|அனன்யா).*?(?:சொல்ல|கேள|அனுப்ப)|(?:ठेकेदार|पर्यवेक्षक).*?(?:बताओ|पूछो|संदेश)|(?:ঠিকাদার|তত্ত্বাবধায়ক).*?(?:বল|জিজ্ঞাসা|বার্তা)/iu.test(text);
 if(/^(?:please\s+)?tell\s+me\b/iu.test(text))return false;
 return /^(?:please\s+)?(?:reply|respond|tell|message|send (?:a )?(?:message|reply))\b/iu.test(text)||/^(?:please\s+)?ask\s+(?:him|her|them|\p{L}+)\s+(?:whether|if|when|to|about|why|how)\b/iu.test(text);
}
export function taskMessagePlan(p:Principal,text:string,context:{tasks:Task[];workers:Worker[]},focus?:{taskId?:string;mode?:string},previous?:{actionType?:string;slots?:Record<string,any>}){
 const continuation=previous?.actionType==='send_task_message';
 if(!continuation&&focus?.mode!=='message'&&!explicitTaskMessage(text,p.role))return null;
 const slots:Record<string,any>={...(continuation?previous.slots:{}),locale:p.locale};
 const explicit=explicitTaskMessage(text,p.role)||focus?.mode==='message';
 if(explicit){const colon=text.match(/:\s+([\s\S]+)$/u);let body=colon?.[1];
  if(!body){body=p.role==='worker'?text.replace(/^(?:please\s+)?(?:tell|ask|message|send (?:a )?(?:message|reply) to)\s+(?:the\s+)?(?:contractor|supervisor|ananya)\b\s*(?:that\s+)?/iu,''):text.replace(/^(?:please\s+)?(?:reply|respond|tell|ask|message|send (?:a )?(?:message|reply))(?:\s+to)?\s*(?:(?:him|her|them)\s+(?:to\s+)?)?/iu,'');
   if(p.role==='contractor')for(const w of context.workers){const names=[w.display_name,w.display_name.split(' ')[0]].sort((a,b)=>b.length-a.length);for(const name of names)if(body.toLowerCase().startsWith(name.toLowerCase())){body=body.slice(name.length).replace(/^\s*(?:that\s+)?/iu,'');break;}}
  }
  slots.text=body.trim();delete slots.taskId;delete slots.recipientId;
 }
 const clarify=(question:string)=>({kind:'clarify' as const,actionType:'send_task_message' as const,slots,question});
 if(continuation&&!explicit&&!slots.text)slots.text=text.trim();
 if(!slots.text)return clarify('What exact task message should I send? Nothing has been sent.');
 let recipients=p.role==='contractor'?resolveWorkerCandidates(text,context.workers,text,text):[];
 if(p.role==='contractor'&&recipients.length>1)return clarify('Which worker? '+recipients.map(w=>w.display_name+' · '+w.trade).join('; '));
 const pronoun=/^(?:please\s+)?(?:tell|ask|message)\s+(?:him|her|them)\b/iu.test(text);
 if(p.role==='contractor'&&!recipients.length&&!pronoun&&(/^\s*(?:please\s+)?(?:reply|respond|send (?:a )?(?:message|reply))\s+to\b/iu.test(text)||/^\s*(?:please\s+)?(?:tell|ask|message)\s+[^:]/iu.test(text)))return clarify('Choose one exact worker from this task. No recipient was inferred.');
 if(p.role==='contractor'&&!recipients.length&&pronoun&&!focus?.taskId&&!(continuation&&slots.taskId))return clarify('Which worker and task should I message? No recipient was inferred.');
 if(p.role==='contractor'&&recipients.length===1)slots.recipientId=recipients[0].user_id;
 else if(p.role==='contractor'&&slots.recipientId)recipients=context.workers.filter(w=>w.user_id===slots.recipientId);
 let tasks=context.tasks.filter(t=>t.assignments.some(a=>a.state!=='cancelled'));
 if(recipients.length===1)tasks=tasks.filter(t=>t.assignments.some(a=>a.workerUserId===recipients[0].user_id&&a.state!=='cancelled'));
 const named=tasks.filter(t=>text.toLowerCase().includes(t.title.toLowerCase())||text.toLowerCase().includes(t.location.toLowerCase()));
 if(named.length)tasks=named;else if(continuation&&slots.taskId&&tasks.some(t=>t.id===slots.taskId))tasks=tasks.filter(t=>t.id===slots.taskId);else if(focus?.taskId&&tasks.some(t=>t.id===focus.taskId))tasks=tasks.filter(t=>t.id===focus.taskId);
 if(tasks.length!==1)return clarify('Which task is this message about? '+tasks.map(t=>t.title+' · '+t.location).join('; '));
 const task=tasks[0];slots.taskId=task.id;slots.expectedVersion=task.version;
 if(p.role==='worker')slots.recipientId=task.creatorId;
 else{if(!recipients.length){const ids=task.assignments.filter(a=>a.state!=='cancelled').map(a=>a.workerUserId);recipients=context.workers.filter(w=>ids.includes(w.user_id));}
  if(recipients.length!==1)return clarify('Choose one exact task recipient: '+recipients.map(w=>w.display_name+' · '+w.trade).join('; '));slots.recipientId=recipients[0].user_id;}
 return {kind:'draft' as const,actionType:'send_task_message' as const,slots};
}
