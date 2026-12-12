import {createHash} from 'node:crypto';
import {databasePriority} from './db-priority.ts';
import pg from 'pg';
import type {Request,Response} from 'express';
import {runtimeConnection,ssl} from './config.ts';
import {transaction,type Principal} from './db.ts';
import {authorizedSites} from './sites.ts';
import * as domain from './domain.ts';
import {activeTask,attentionTask,todayTask} from '../web/src/services/workspace-metrics.ts';
const tables=['worker_wage_agreements','attendance_events','attendance_adjustments','leave_requests','wage_allocations','tasks','task_assignments','task_requests','task_messages','clarification_requests','availability_periods','work_shifts','worker_profiles','outbox','incidents','hospital_handovers','completion_photos','attendance','wage_disputes','wages','materials','procurements','handover_transfers','incident_people'];
const orgScopedTables=['safety_clearances','safety_assessments'];
const subscribers=new Set<()=>void>();let listener:pg.Client|null=null,connecting=false;
async function listen(){
 if(listener||connecting||!subscribers.size)return;connecting=true;
 const client=new pg.Client({connectionString:runtimeConnection(),ssl,application_name:'vaanibandhu-change-hints'});
 client.on('error',()=>{if(listener===client)listener=null;void client.end().catch(()=>{});});
 try{await client.connect();if(!subscribers.size){await client.end();return;}await client.query('LISTEN vb_changed');if(!subscribers.size){await client.end();return;}listener=client;client.on('notification',()=>{for(const notify of subscribers)notify();});}catch{void client.end().catch(()=>{});}finally{connecting=false;}
}
export async function workspaceFingerprint(p:Principal,allSites:boolean):Promise<string>{
 return transaction(p,async db=>{
  const scopes=allSites&&p.role!=='hospital'?await authorizedSites(p,db):null;
  const targets=scopes?scopes.map(s=>({...p,siteId:s.id})):[p];
  if(!targets.length)return createHash('sha256').update('').digest('hex');
  const hashes:string[]=[];
  for(let i=0;i<targets.length;i++){
   const target=targets[i],shared=i===0;
   if(targets.length>1||target.siteId!==p.siteId)await db.query("SELECT set_config('app.site_id',$1,true)",[target.siteId||'']);
   const fragments=[
    ...(target.role==='contractor'?[`SELECT 'active_directory' kind,md5(COALESCE(string_agg(w.id::text||':'||w.display_name||':'||w.trade||':'||w.available::text,'' ORDER BY w.id),'')) value FROM vb.authorized_worker_directory() w WHERE w.organization_id=$1 AND ($2::uuid IS NULL OR w.site_id=$2)`]:[]),
    ...tables.map(table=>`SELECT '${table}' kind,md5(COALESCE(string_agg(t.id::text||':'||t.xmin::text,'' ORDER BY t.id),'')) value FROM vb.${table} t WHERE t.organization_id=$1 AND ($2::uuid IS NULL OR t.site_id=$2)`),
    ...(shared?orgScopedTables.map(table=>`SELECT '${table}' kind,md5(COALESCE(string_agg(t.id::text||':'||t.xmin::text,'' ORDER BY t.id),'')) value FROM vb.${table} t WHERE t.organization_id=$1`):[]),
    `SELECT 'memberships' kind,md5(COALESCE(string_agg(m.user_id::text||':'||m.site_id::text||':'||m.role||':'||m.xmin::text,'' ORDER BY m.user_id,m.site_id,m.role),'')) value FROM vb.site_memberships m WHERE m.organization_id=$1 AND ($2::uuid IS NULL OR m.site_id=$2)`,
    ...(shared?[`SELECT 'organization_memberships' kind,md5(COALESCE(string_agg(m.user_id::text||':'||m.role||':'||m.xmin::text,'' ORDER BY m.user_id,m.role),'')) value FROM vb.organization_memberships m WHERE m.organization_id=$1`,
    `SELECT 'users' kind,md5(COALESCE(string_agg(u.id::text||':'||u.xmin::text,'' ORDER BY u.id),'')) value FROM vb.users u WHERE EXISTS(SELECT 1 FROM vb.organization_memberships m WHERE m.organization_id=$1 AND m.user_id=u.id)`]:[]),
   ];
   hashes.push((await db.query(`SELECT md5(string_agg(kind||value,'' ORDER BY kind)) token FROM (${fragments.join(' UNION ALL ')}) changes`,[target.organizationId,target.role==='hospital'?null:target.siteId])).rows[0].token as string);
  }
  return targets.length===1&&!allSites?hashes[0]:createHash('sha256').update(hashes.join(':')).digest('hex');
 });
}
const dedupeById=<T extends {id:string}>(rows:T[])=>[...new Map(rows.map(r=>[r.id,r])).values()];
export function groupWorkers(rows:any[]){
 const groups=new Map<string,any>();
 for(const row of rows){
  const membership={...row};delete membership.memberships;
  const current=groups.get(row.user_id);
  if(current){current.memberships.push(membership);current.membership_active ||= row.membership_active;current.qualifications=[...new Set([...current.qualifications,...(row.qualifications||[])])];}
  else groups.set(row.user_id,{...row,qualifications:row.qualifications||[],memberships:[membership]});
 }
 return [...groups.values()];
}
export async function workspaceSnapshot(p:Principal,allSites:boolean){
 return transaction(p,async db=>{
  const sites=p.role==='hospital'?[]:await authorizedSites(p,db),selected=allSites?sites:sites.filter(s=>s.id===p.siteId);
  const scopedList=p.role==='hospital'?[p]:selected.map(s=>({...p,siteId:s.id,name:s.name,timezone:s.timezone}));
  const taskLists:any[][]=[],workers:any[]=[],questionLists:any[][]=[],reportLists:{incidents:any[];handovers:any[]}[]=[];
  for(const sp of scopedList){
   if(scopedList.length>1||sp.siteId!==p.siteId)await db.query("SELECT set_config('app.site_id',$1,true)",[sp.siteId||'']);
   if(p.role!=='hospital')taskLists.push((await domain.listTasks(sp,db)).map(t=>({...t,site_name:sp.name,timezone:sp.timezone})));
   if(p.role==='contractor')workers.push(...(await domain.listWorkers(sp,'',db)).map(w=>({...w,site_name:sp.name})));
   questionLists.push(await domain.listClarifications(sp,db));
   reportLists.push(await domain.listIncidents(sp,db));
  }
  const checklistLists=p.role==='hospital'||!scopedList.length?[]:await (async()=>{if(scopedList.length>1||scopedList[0].siteId!==p.siteId)await db.query("SELECT set_config('app.site_id',$1,true)",[scopedList[0].siteId||'']);return domain.listChecklists(scopedList[0],db);})();
  const tasks=dedupeById(taskLists.flat()).sort((a,b)=>+new Date(b.created_at)-+new Date(a.created_at));
  const questions=dedupeById(questionLists.flat()).sort((a:any,b:any)=>+new Date(b.created_at)-+new Date(a.created_at));
  const incidentsAll=dedupeById(reportLists.flatMap(r=>r.incidents)).sort((a:any,b:any)=>+new Date(b.created_at)-+new Date(a.created_at));
  const handoversAll=dedupeById(reportLists.flatMap(r=>r.handovers)).sort((a:any,b:any)=>+new Date(b.created_at)-+new Date(a.created_at));
  const checklists=dedupeById(checklistLists);
  const visible=(rows:any[])=>allSites||p.role==='hospital'?rows:rows.filter(r=>r.site_id===p.siteId);
  const q=visible(questions),incidents=visible(incidentsAll),handovers=visible(handoversAll);
  const directory=groupWorkers(workers),zone=p.timezone||'Asia/Kolkata';
  const summary={todayTasks:tasks.filter(t=>todayTask(t,zone)).length,activeTasks:tasks.filter(activeTask).length,workers:new Set(workers.filter(w=>w.membership_active).map(w=>w.user_id)).size,siteMemberships:workers.filter(w=>w.membership_active).length,authorizedSites:selected.length,availableWorkers:new Set(workers.filter(w=>w.membership_active&&w.availability_code==='AVAILABLE').map(w=>w.user_id)).size,questions:q.filter(q=>q.state==='open').length,attention:tasks.filter(attentionTask).length+q.filter(q=>q.state==='open').length+incidents.filter(i=>i.status==='reported').length,incomingHandovers:handovers.filter(h=>h.acknowledgement==='pending').length};
  return {data:{tasks,workers:directory,questions:q,incidents,handovers,checklists,notifications:[],deliveries:[],summary},changeToken:''};
 });
}
export async function streamWorkspace(req:Request,res:Response){
 const p=req.principal,allSites=req.query.allSites==='true';let closed=false,busy=false,again=false,last='';
 res.status(200).set({'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive','X-Accel-Buffering':'no'});res.flushHeaders();
 const write=(event:string,value:unknown)=>{if(!closed)res.write(`event: ${event}\ndata: ${JSON.stringify(value)}\n\n`);};
 const check=async()=>{if(closed)return;if(busy){again=true;return;}busy=true;try{const current=await workspaceFingerprint(p,allSites);if(!last){last=current;write('ready',{cursor:current});}else if(current!==last){last=current;write('invalidate',{cursor:current});}}catch{write('reconnect',{});res.end();}finally{busy=false;if(again){again=false;void check();}}};
 let lastCheck=Date.now();
 const runCheck=async()=>databasePriority('background',async()=>{lastCheck=Date.now();await check();});
 let poll:ReturnType<typeof setInterval>|undefined,heartbeat:ReturnType<typeof setInterval>|undefined,expiry:ReturnType<typeof setTimeout>|undefined;
 const close=()=>{if(closed)return;closed=true;if(poll)clearInterval(poll);if(heartbeat)clearInterval(heartbeat);if(expiry)clearTimeout(expiry);subscribers.delete(runCheck);if(!subscribers.size&&listener){const old=listener;listener=null;void old.end().catch(()=>{});}};
 // Register cleanup before the first asynchronous fingerprint. A tab can
 // change scope or close while that query is still running.
 res.on('close',close);if(res.destroyed){close();return;}
 subscribers.add(runCheck);void listen();await runCheck();if(closed)return;
 // Reconnect periodically through normal Firebase authentication. Every state
 // query also uses current membership-aware RLS, never a service-role client.
 // When LISTEN vb_changed is connected, fall back to a 10s safety sweep instead of polling every 1.5s.
 poll=setInterval(()=>{void listen();if(!listener||Date.now()-lastCheck>=10000)void runCheck();},1500);heartbeat=setInterval(()=>{if(!closed)res.write(': heartbeat\n\n');},15000);expiry=setTimeout(()=>{close();res.end();},45000);
}
