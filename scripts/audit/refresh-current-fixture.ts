import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {resolvePrincipal} from '../../server/auth.ts';
import {transaction,closePool} from '../../server/db.ts';
import {draftAction,confirmAction,listTasks} from '../../server/domain.ts';
import {resolveSchedule} from '../../server/voice-schedule.ts';
if(!process.argv.includes('--isolated-current-day'))throw Error('Explicit isolated fixture refresh required.');
const fixture=JSON.parse(fs.readFileSync('artifacts/p0-audit/security-fixtures.json','utf8')),accounts=JSON.parse(fs.readFileSync('.secrets/p0-audit/security-accounts.json','utf8')).accounts;
try{
 const account=accounts.find((a:any)=>a.key==='contractor'),person=accounts.find((a:any)=>a.key==='rahul-painter'),p=(await resolvePrincipal(account.firebaseUid,Date.now()/1000,{organizationId:fixture.organizationId})).principal;
 const start=resolveSchedule('today morning',false,p.timezone)!,end=new Date(Date.parse(start)+1800000).toISOString();
 const tasks=await listTasks(p),existing=tasks.find(t=>t.title==='Review painting materials'&&!t.cancelled&&Date.parse(t.scheduled_start)===Date.parse(start));
 if(existing)console.log('Current-day isolated translation fixture already exists.');
 else{
  const act=async(type:any,payload:any)=>{const draft=await draftAction(p,type,payload,randomUUID());return (await confirmAction(p,draft.id,draft.version,draft.payload_hash,randomUUID(),randomUUID())).body.record;};
  const personId=(await transaction(p,async db=>(await db.query('SELECT id FROM vb.users WHERE firebase_uid=$1',[person.firebaseUid])).rows[0]))?.id||person.userId;
  const profile=(await transaction(p,async db=>(await db.query('SELECT user_id FROM vb.worker_profiles WHERE worker_code=$1 AND organization_id=$2',[person.workerCode||'not-a-code',p.organizationId])).rows[0]));
  const workerId=personId||profile?.user_id;if(!workerId)throw Error('Isolated worker ID is unavailable.');
  const shift=await transaction(p,async db=>(await db.query('SELECT id FROM vb.work_shifts WHERE organization_id=$1 AND site_id=$2 AND worker_user_id=$3 AND NOT cancelled AND starts_at<=$4 AND ends_at>=$5',[p.organizationId,p.siteId,workerId,start,end])).rows[0]);
  if(!shift)await act('create_shift',{workerUserId:workerId,startsAt:start,endsAt:end,label:'Current-day isolated translation fixture'});
  await act('create_task',{workerUserId:workerId,title:'Review painting materials',instructions:'Isolated translation fixture: review the recorded material list. No physical work is authorized.',location:'Isolated test room',scheduledStart:start,scheduledEnd:end,clearanceRequired:false});
  console.log('Refreshed only the isolated current-day translation fixture; permanent accounts were unchanged.');
 }
}finally{await closePool();}
