import {transaction,type Db,type Principal} from './db.ts';
import {requireCondition} from './errors.ts';
export type AvailabilityCode='WORKER_NOT_FOUND'|'SITE_MEMBERSHIP_REQUIRED'|'SKILL_MISMATCH'|'EXISTING_TASK_CONFLICT'|'CROSS_SITE_CONFLICT'|'OUTSIDE_WORK_SHIFT'|'ON_LEAVE'|'EXPLICITLY_UNAVAILABLE'|'AVAILABILITY_UNKNOWN'|'SCHEDULE_INFORMATION_MISSING'|'AVAILABLE';
export type Evidence={code:AvailabilityCode;siteName?:string;taskTitle?:string;startsAt?:string;endsAt?:string;detail?:string};
export type WorkerAvailability={userId:string;workerCode:string;name:string;trade:string;siteId:string;siteName:string;eligible:boolean;reasons:AvailabilityCode[];evidence:Evidence[];workloadMinutes:number;nextAvailableAt?:string};
const day=(d:Date|string,zone:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:zone}).format(new Date(d));
export function shiftCoverage(shifts:{starts_at:string|Date;ends_at:string|Date}[],start:string|Date,end:string|Date,zone:string):AvailabilityCode|null{
 const starts=+new Date(start),ends=+new Date(end);
 if(!Number.isFinite(starts)||!Number.isFinite(ends)||ends<=starts)return 'SCHEDULE_INFORMATION_MISSING';
 const first=day(start,zone),last=day(new Date(ends-1),zone);let date=first;
 // Multi-day reservations use recorded working shifts on each calendar day;
 // overnight gaps are not interpreted as authorization for physical night work.
 for(let count=0;date<=last&&count<367;count++){
  const matching=shifts.filter(s=>day(s.starts_at,zone)<=date&&day(new Date(+new Date(s.ends_at)-1),zone)>=date);
  if(!matching.length)return 'AVAILABILITY_UNKNOWN';
  if(first===last&&!matching.some(s=>+new Date(s.starts_at)<=starts&&+new Date(s.ends_at)>=ends))return 'OUTSIDE_WORK_SHIFT';
  if(date===first&&!matching.some(s=>+new Date(s.starts_at)<=starts&&+new Date(s.ends_at)>starts))return 'OUTSIDE_WORK_SHIFT';
  if(date===last&&!matching.some(s=>+new Date(s.starts_at)<ends&&+new Date(s.ends_at)>=ends))return 'OUTSIDE_WORK_SHIFT';
  date=new Date(Date.parse(date+'T12:00:00Z')+86400000).toISOString().slice(0,10);
 }
 return date<=last?'SCHEDULE_INFORMATION_MISSING':null;
}
export const canonicalTrade=(v:string)=>({painting:'painter',paint:'painter',electrical:'electrician',masonry:'mason',carpentry:'carpenter'}[v.toLowerCase()]||v.toLowerCase());
export async function inspectWorker(db:Db,p:Principal,person:string,start?:string,end?:string,trade='',excludeTask?:string):Promise<WorkerAvailability>{
 requireCondition(p.siteId,400,'SITE_REQUIRED','Choose an authorized construction site first.');
 const profiles=(await db.query('SELECT w.*,s.name site_name,true active FROM vb.authorized_worker_directory() w JOIN vb.authorized_workspace_directory() s ON s.organization_id=w.organization_id AND s.site_id=w.site_id AND s.role=$3 WHERE w.organization_id=$1 AND w.user_id=$2',[p.organizationId,person,'contractor'])).rows;
 let local=profiles.find(w=>w.site_id===p.siteId);
 // Pending invitations are visible to their site contractor but deliberately
 // absent from the active directory. Identify that state without granting it
 // eligibility or revealing an unknown/cross-tenant worker.
 if(!local&&p.role==='contractor')local=(await db.query("SELECT w.*,false active FROM vb.worker_profiles w JOIN vb.site_memberships m ON m.organization_id=w.organization_id AND m.site_id=w.site_id AND m.user_id=w.user_id AND m.role='worker' WHERE w.organization_id=$1 AND w.site_id=$2 AND w.user_id=$3 AND m.status='pending'",[p.organizationId,p.siteId,person])).rows[0];
 const known=local||profiles[0],evidence:Evidence[]=[];
 const add=(code:AvailabilityCode,other:Omit<Evidence,'code'>={})=>evidence.push({code,...other});
 if(!known)add('WORKER_NOT_FOUND');else if(!local?.active)add('SITE_MEMBERSHIP_REQUIRED',{siteName:p.name});
 if(local&&trade&&canonicalTrade(local.trade)!==canonicalTrade(trade)&&!(local.qualifications||[]).some((q:any)=>typeof q==='string'&&canonicalTrade(q)===canonicalTrade(trade)))add('SKILL_MISMATCH',{detail:`Recorded skill: ${local.trade}; required: ${trade}.`});
 if(local&&!local.available)add('EXPLICITLY_UNAVAILABLE');
 if(!start||!end||!Number.isFinite(Date.parse(start))||!Number.isFinite(Date.parse(end))||Date.parse(end)<=Date.parse(start))add('SCHEDULE_INFORMATION_MISSING');
 let workloadMinutes=0;
 if(local&&start&&end&&Date.parse(end)>Date.parse(start)){
  const conflicts=(await db.query('SELECT * FROM vb.worker_allocation_conflicts($1,$2,$3,$4,$5,$6)',[p.organizationId,p.siteId,person,start,end,excludeTask||null])).rows;
  for(const c of conflicts)add(c.cross_site?'CROSS_SITE_CONFLICT':'EXISTING_TASK_CONFLICT',{...(c.site_name?{siteName:c.site_name,taskTitle:c.title,startsAt:c.starts_at,endsAt:c.ends_at}:{detail:'A conflicting allocation exists; its details are outside your authorized scope.'})});
  const leave=(await db.query('SELECT vb.worker_on_approved_leave($1,$2,$3,$4,$5) blocked',[p.organizationId,p.siteId,person,start,end])).rows[0];if(leave?.blocked)add('ON_LEAVE',{detail:'Approved leave overlaps this interval.'});
  const absences=(await db.query('SELECT starts_at,ends_at,reason FROM vb.availability_periods WHERE id NOT IN (SELECT record_id FROM vb.operational_exclusions) AND organization_id=$1 AND worker_user_id=$2 AND NOT cancelled AND starts_at<$4 AND ends_at>$3',[p.organizationId,person,start,end])).rows;
  for(const a of absences)add(/leave|vacation|holiday|छुट्टी|ছুটি|விடுப்பு/i.test(a.reason)?'ON_LEAVE':'EXPLICITLY_UNAVAILABLE',{startsAt:a.starts_at,endsAt:a.ends_at,detail:a.reason});
  const shifts=(await db.query('SELECT starts_at,ends_at FROM vb.work_shifts WHERE id NOT IN (SELECT record_id FROM vb.operational_exclusions) AND organization_id=$1 AND site_id=$2 AND worker_user_id=$3 AND NOT cancelled AND (starts_at AT TIME ZONE $6)::date<=($5::timestamptz AT TIME ZONE $6)::date AND (ends_at AT TIME ZONE $6)::date>=($4::timestamptz AT TIME ZONE $6)::date ORDER BY starts_at',[p.organizationId,p.siteId,person,start,end,p.timezone||'Asia/Kolkata'])).rows;
  const shift=shiftCoverage(shifts,start,end,p.timezone||'Asia/Kolkata');if(shift)add(shift,{detail:shift==='AVAILABILITY_UNKNOWN'?'No compatible working availability has been recorded for every requested day.':'The requested interval is outside the recorded work shifts.'});
  const load=(await db.query("SELECT COALESCE(sum(extract(epoch FROM(t.scheduled_end-t.scheduled_start))/60),0)::float8 minutes FROM vb.task_assignments a JOIN vb.tasks t ON t.id=a.task_id WHERE a.organization_id=$1 AND a.worker_user_id=$2 AND NOT t.cancelled AND t.operational AND a.state NOT IN ('completed','cancelled') AND t.scheduled_end>$3",[p.organizationId,person,new Date().toISOString()])).rows[0];workloadMinutes=Number(load?.minutes||0);
 }
 const reasons=[...new Set(evidence.map(e=>e.code))];return {userId:person,workerCode:known?.worker_code||'',name:known?.display_name||'Worker',trade:known?.trade||'',siteId:p.siteId,siteName:p.name||'',eligible:!reasons.length,reasons:reasons.length?reasons:['AVAILABLE'],evidence:evidence.length?evidence:[{code:'AVAILABLE',detail:'Active membership, recorded skill, working shifts and absence/conflict checks passed.'}],workloadMinutes};
}
export async function workerAvailability(p:Principal,person:string,start?:string,end?:string,trade='',excludeTask?:string){return transaction(p,db=>inspectWorker(db,p,person,start,end,trade,excludeTask));}
export async function rankWorkers(p:Principal,start?:string,end?:string,trade=''){
 requireCondition(p.role==='contractor'&&p.siteId,403,'CONTRACTOR_REQUIRED','Select an authorized contractor site.');
 return transaction(p,async db=>{
  const ids=(await db.query('SELECT DISTINCT user_id FROM vb.authorized_worker_directory() WHERE organization_id=$1 ORDER BY user_id',[p.organizationId])).rows;
  const results:WorkerAvailability[]=[];for(const {user_id}of ids)results.push(await inspectWorker(db,p,user_id,start,end,trade));
  return results.sort((a,b)=>Number(b.eligible)-Number(a.eligible)||a.workloadMinutes-b.workloadMinutes||a.workerCode.localeCompare(b.workerCode)||a.userId.localeCompare(b.userId));
 });
}
export function availabilityExplanation(result:WorkerAvailability,zone='Asia/Kolkata'){
 const time=(v:string)=>new Intl.DateTimeFormat('en-IN',{timeZone:zone,dateStyle:'medium',timeStyle:'short'}).format(new Date(v));
 const details=result.evidence.map(e=>e.code==='AVAILABLE'?'Recorded availability checks passed.':e.code==='SITE_MEMBERSHIP_REQUIRED'?`Not an active worker at ${result.siteName}.`:e.code==='SKILL_MISMATCH'?e.detail:e.code==='CROSS_SITE_CONFLICT'||e.code==='EXISTING_TASK_CONFLICT'?e.siteName?`Already allocated to ${e.taskTitle} at ${e.siteName}, ${time(e.startsAt!)} to ${time(e.endsAt!)}.`:e.detail:e.code==='SCHEDULE_INFORMATION_MISSING'?'A valid start and deadline are needed.':e.code==='AVAILABILITY_UNKNOWN'?'No planned work shift covers the requested schedule. Record a shift in Operations -> Work shifts or choose a covered schedule.':e.code==='OUTSIDE_WORK_SHIFT'?'The schedule is outside the recorded work shift. Adjust the time or update shifts in Operations -> Work shifts.':e.detail||'Recorded as unavailable.').join(' ');
 return `${result.name}, ${result.trade}: ${details}`;
}
