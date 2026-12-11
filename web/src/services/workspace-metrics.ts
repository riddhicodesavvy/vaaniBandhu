// Shared definitions keep dashboard cards and their destination lists aligned.
type Assignment={state:string};
type Task={timezone?:string;cancelled:boolean;scheduled_start:string;scheduled_end?:string;assignments:Assignment[];clearance_required?:boolean;current_revision_id?:string;clearances?:{status:string;task_revision_id:string;assignment_id?:string;supervisor_active?:boolean}[]};
export const activeTask=(task:Task)=>!task.cancelled&&task.assignments.some(a=>!['completed','cancelled'].includes(a.state));
export const attentionTask=(task:Task)=>!task.cancelled&&task.assignments.some(a=>['blocked','submitted'].includes(a.state)||task.clearance_required&&!['completed','cancelled'].includes(a.state)&&!task.clearances?.some(c=>c.status==='approved'&&c.task_revision_id===task.current_revision_id&&c.supervisor_active!==false&&c.assignment_id===(a as Assignment&{id:string}).id));
export function todayTask(task:Task,zone:string,now=new Date()){
 const day=(value:string|Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:task.timezone||zone}).format(new Date(value));
 return activeTask(task)&&day(task.scheduled_start)<=day(now)&&day(task.scheduled_end||task.scheduled_start)>=day(now);
}
export const overdueTask=(task:Task,now=new Date())=>activeTask(task)&&Date.parse(task.scheduled_end||task.scheduled_start)<now.getTime()&&!task.assignments.every(a=>['submitted','completed','cancelled'].includes(a.state));
export function upcomingTask(task:Task,zone:string,now=new Date()){
 const day=(value:string|Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:task.timezone||zone}).format(new Date(value));
 return activeTask(task)&&day(task.scheduled_start)>day(now);
}
export const awaitingVerification=(task:Task)=>!task.cancelled&&task.assignments.some(a=>a.state==='submitted');
