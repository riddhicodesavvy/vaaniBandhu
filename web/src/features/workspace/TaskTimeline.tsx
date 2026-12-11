import type {ReactNode} from 'react';
import type {Workspace} from '../../hooks/useWorkspace.ts';
import type {Task} from '../../types/index.ts';
import type {Copy} from '../../i18n-v2.ts';
import type {Activity} from './TaskActivity.tsx';
import {BusinessText} from './BusinessText.tsx';
import {OriginalRecording} from './OriginalRecording.tsx';
export function TaskTimeline({task,w,data,c}:{task:Task;w:Workspace;data:Activity;c:Copy}){
 const format=(v:string)=>new Intl.DateTimeFormat(w.locale,{timeZone:task.timezone||w.identity!.principal.timezone,dateStyle:'medium',timeStyle:'short'}).format(new Date(v));
 const actor=(id?:string)=>data.actors?.find(a=>a.user_id===id)?.display_name||(id===w.identity!.principal.id?w.identity!.principal.displayName:task.assignments.find(a=>a.worker_user_id===id)?.display_name)||(id===task.creator_id?c.contractor:id?.slice(0,8)||'—');
 const role=(id?:string)=>data.actors?.find(a=>a.user_id===id)?.role;
 const roleLabel=(value?:string)=>value==='worker'?c.worker:value==='contractor'?c.contractor:'—';
 const progress:Record<string,string>={acknowledge_task:c.acknowledge,start_task:c.start,pause_task:c.pause,report_blocker:c.block,submit_completion:c.submit,verify_completion:c.verify,request_rework:c.rework,approve_clearance:c.clearance,revoke_clearance:c.revoke};
 const entries:{id:string;at:string;actor?:string;name?:string;role?:string;channel?:string;unknownTime?:boolean;content:ReactNode}[]=[];
 for(const r of data.history)entries.push({id:'revision:'+r.id,at:r.created_at,actor:r.actor_id,content:<><h3>{c.revision} {r.version}</h3><p>{r.snapshot.title}</p><p><BusinessText api={w.api} kind="task" id={task.id} revision={r.version} field="instructions" source={r.snapshot.instructions||''} locale={w.locale} siteId={task.site_id}/></p><details><summary>{c.source}</summary><p>{r.snapshot.instructions}</p></details>{data.recordings?.filter(a=>!a.message_id&&a.task_revision_id===r.id).map(a=><OriginalRecording key={a.id} w={w} id={a.id} siteId={task.site_id}/>)}</>});
 for(const e of data.events)entries.push({id:'event:'+e.id,at:e.created_at,actor:e.actor_id,content:<><p>{progress[e.event_type]||e.event_type.replaceAll('_',' ')}</p>{e.payload.note&&<p>{e.payload.note}</p>}</>});
 for(const m of data.messages)entries.push({id:'message:'+m.id,at:m.created_at,actor:m.sender_id,name:m.sender_name,role:m.sender_role,channel:m.channel,content:<><p><BusinessText api={w.api} kind="message" id={m.id} revision={1} field="text" source={m.original_text||m.text||''} locale={w.locale} siteId={task.site_id}/></p><details><summary>{c.source}</summary><p>{m.original_text||m.text}</p></details>{data.recordings?.filter(a=>a.message_id===m.id).map(a=><OriginalRecording key={a.id} w={w} id={a.id} siteId={task.site_id}/>)}</>});
 for(const q of data.clarifications||[]){entries.push({id:'question:'+q.id,at:q.created_at,actor:q.requester_id,content:<><h3>{c.questions}</h3><p><BusinessText api={w.api} kind="question" id={q.id} revision={q.response?2:1} field="question" source={q.question} locale={w.locale} siteId={task.site_id}/></p></>});if(q.response)entries.push({id:'reply:'+q.id,at:q.responded_at||q.created_at,unknownTime:!q.responded_at,actor:q.responder_id,content:<><h3>{c.reply}</h3><p><BusinessText api={w.api} kind="question" id={q.id} revision={2} field="response" source={q.response} locale={w.locale} siteId={task.site_id}/></p></>});}
 entries.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id));
 return <ol className="task-shared-timeline">{entries.map(e=><li className="task-thread-message" key={e.id}><header>{e.name||actor(e.actor)} · {roleLabel(e.role||role(e.actor))}{e.channel&&e.channel!=='unknown'?' · '+e.channel:''}<time>{e.unknownTime?'—':format(e.at)}</time></header>{e.content}</li>)}</ol>;
}
