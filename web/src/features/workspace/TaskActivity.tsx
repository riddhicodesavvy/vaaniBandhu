import {TaskTimeline} from './TaskTimeline.tsx';
import {notificationCopy} from './notification-copy.ts';
import {tradeLabel} from '../../services/business-labels.ts';
import {OriginalRecording,recordingCopy} from './OriginalRecording.tsx';
import {BusinessText} from './BusinessText.tsx';
import type {Voice} from '../voice/useVoice.ts';
import {Mic} from 'lucide-react';
import {copy} from '../../i18n-v2.ts';
import {operationsCopy} from './operations-copy.ts';
import {StatusIndicator} from '../../components/StatusIndicator.tsx';
import {useEffect,useState} from 'react';
import type {Workspace} from '../../hooks/useWorkspace.ts';
import type {Task} from '../../types/index.ts';
export type Activity={actors?:{user_id:string;display_name:string;role:string}[];clarifications?:{id:string;question:string;response?:string;created_at:string;responded_at?:string;requester_id:string;responder_id?:string}[];recordings:{id:string;task_revision_id:string;message_id?:string;locale:string;created_at:string}[];requests:{id:string;kind:string;state:string;reason:string;response?:string}[];history:{id:string;version:number;snapshot:{title?:string;instructions:string};actor_id?:string;created_at:string}[];events:{id:string;actor_id?:string;event_type:string;payload:{note?:string};created_at:string}[];messages:{id:string;sender_id?:string;sender_name?:string;sender_role?:string;channel?:string;task_revision_id?:string;original_text?:string;text?:string;created_at:string;telegramDelivery?:{prepared?:{text:string;targetLocale:string}}}[];photos:{id:string;caption:string}[];notifications:{id:string;eventType:string;recipientId:string;state:string;reason:string}[]};
export function TaskActivity({task,w,voice}:{task:Task;w:Workspace;voice:Voice}){
 const c=copy(w.locale),oc=operationsCopy(w.locale);
 const [data,setData]=useState<Activity|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{let active=true;setFailed(false);void w.api<Activity>('/tasks/'+task.id+'/activity').then(v=>{if(active)setData(v);}).catch(()=>{if(active)setFailed(true);});return()=>{active=false;};},[w.api,task.id,task.version,w.liveRevision]);
 const format=(value:string)=>new Intl.DateTimeFormat(w.locale,{timeZone:task.timezone||w.identity!.principal.timezone,dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
 return <>
 <section aria-label={c.assignedWorkers}><h2>{c.assignedWorkers}</h2>{task.assignments.map(a=><div key={a.id}><p>{a.display_name} · {tradeLabel(a.trade,w.locale)} · <StatusIndicator state={a.state} c={c}/></p><p>{a.acknowledged_version===task.version?c.acknowledgedInstructions:c.pendingInstructions}</p></div>)}<p role="status">{c.saved}</p></section>
 {failed?<section role="alert">{c.genericError} · {c.refresh}</section>:!data?<section role="status">{c.loading}</section>:<>
 <section><h2>{c.notificationStatus}</h2>{data.notifications.length?data.notifications.map(n=>{const label=notificationCopy(w.locale,n.eventType,n.state);return <p key={n.id}>{label.event} · {task.assignments.find(a=>a.worker_user_id===n.recipientId)?.display_name||c.worker}: {label.status}</p>;}):<p>{c.empty}</p>}</section>
 <section><h2>{c.taskConversation}</h2>{!task.cancelled&&w.identity?.principal.customerService?.providerAccessEnabled!==false&&<button className="primary task-thread-mic" onClick={()=>void voice.launch({taskId:task.id,taskRevisionId:task.current_revision_id,mode:'message'})}><Mic aria-hidden="true"/>{c.tap}</button>}{!task.cancelled&&<details><summary>{c.type}</summary><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void w.stage('send_task_message',{taskId:task.id,expectedVersion:task.version,taskRevisionId:task.current_revision_id,recipientId:f.get('recipient'),text:f.get('message'),locale:w.locale});}}><label>{oc.recipient}<select name="recipient" required>{w.identity!.principal.role==='contractor'?task.assignments.filter(a=>a.state!=='cancelled').map(a=><option key={a.id} value={a.worker_user_id}>{a.display_name} · {tradeLabel(a.trade,w.locale)}</option>):task.creator_id&&<option value={task.creator_id}>{c.contractor}</option>}</select></label><label>{oc.message}<textarea name="message" required maxLength={2000}/></label><button className="secondary" disabled={w.busy||w.identity!.principal.role==='worker'&&!task.creator_id}>{oc.send}</button></form></details>}{!data.recordings?.some(r=>!r.message_id&&r.task_revision_id===task.current_revision_id)&&<p className="muted">{recordingCopy[w.locale].missing}</p>}<TaskTimeline task={task} w={w} data={data} c={c}/></section>
 
 <section><h2>{oc.requests}</h2>{data.requests?.length?data.requests.map(r=><article key={r.id} data-request-id={r.id}><p>{r.kind.replaceAll('_',' ')} · {r.state}</p><p>{r.reason}</p>{r.response&&<p>{r.response}</p>}</article>):<p>{c.noRequests}</p>}</section>
 </>}
 </>;
}
