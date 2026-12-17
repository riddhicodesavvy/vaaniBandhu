import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {afterAll,expect,it} from 'vitest';
import {demoPrincipal} from './helpers/demo.ts';
import {listWorkers,listClarifications,listWages,reportIncident,draftAction,confirmAction} from '../server/domain.ts';
import {transaction,closePool,type Principal} from '../server/db.ts';
import type {ActionType} from '../server/contracts.ts';
afterAll(closePool);
const save=(name:string,evidence:unknown)=>{fs.mkdirSync('artifacts/release-performance',{recursive:true});fs.writeFileSync('artifacts/release-performance/'+name+'.json',JSON.stringify(evidence,null,2));};
it('records the actual restricted worker-directory plan without changing authorized records',async()=>{
 const p=(await demoPrincipal('contractor')).principal;
 const evidence=await transaction(p,async db=>{
  let sql='',values:any[]=[];
  const workers=await listWorkers(p,'',{query:async(text:string,params:any[])=>{if(text.startsWith('SELECT w.id')){sql=text;values=params;}return db.query(text,params);}} as any);
  expect(workers.length).toBeGreaterThan(0);expect(sql).not.toBe('');
  const plan=(await db.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+sql,values)).rows[0]['QUERY PLAN'];
  const again=(await db.query(sql,values)).rows;
  expect(again.map(row=>row.id)).toEqual(workers.map(row=>row.id));
  return {scope:'Owned synthetic tenant;restricted runtime RLS;no authorization bypass',rows:workers.length,plan};
 });
 save('worker-directory-plan',evidence);
});
it('tenant/site/facility predicates retain incident and handover RLS visibility for each role',async()=>{
 const owner=(await demoPrincipal('contractor')).principal,worker=(await demoPrincipal('rahul-painter')).principal,other=(await demoPrincipal('other-contractor')).principal;
 const act=async(p:Principal,type:ActionType,payload:any)=>{const draft=await draftAction(p,type,payload,randomUUID());return (await confirmAction(p,draft.id,draft.version,draft.payload_hash,randomUUID(),randomUUID())).body.record;};
 const main=await reportIncident(worker,{kind:'injury',reportedFacts:'Isolated training observation;no real emergency.',patientLabel:'Synthetic affected person',simulated:true},randomUUID(),randomUUID());expect(main.body.handover).toBeTruthy();
 await reportIncident(other,{kind:'hazard',reportedFacts:'Separate tenant training observation.',patientLabel:'Synthetic location',simulated:true},randomUUID(),randomUUID());
 await act(worker,'request_clarification',{incidentId:main.body.incident.id,question:'Synthetic incident question for review.'});
 const wage=(await listWages(worker))[0];expect(wage).toBeTruthy();await act(worker,'open_wage_dispute',{wageId:wage.id,statement:'Synthetic wage record question;no amount change.'});
 const startsAt=new Date(Date.now()+3*86400000).toISOString(),endsAt=new Date(Date.parse(startsAt)+3600000).toISOString();
 await act(owner,'create_shift',{workerUserId:worker.id,startsAt,endsAt,label:'Query visibility fixture shift'});
 const task=await act(owner,'create_task',{workerUserId:worker.id,title:'Query visibility fixture',instructions:'Synthetic records only;no physical work.',location:'Isolated fixture',scheduledStart:startsAt,scheduledEnd:endsAt});
 await act(worker,'send_task_message',{taskId:task.id,recipientId:owner.id,text:'यह केवल परीक्षण का संदेश है।',locale:worker.locale});
 const evidence=[];
 for(const key of ['contractor','rahul-painter','hospital','other-contractor']){
  const p=(await demoPrincipal(key)).principal;
  evidence.push(await transaction(p,async db=>{
   const scope=p.role==='hospital'?'organization_id=$1':'organization_id=$1 AND site_id=$2',values=p.role==='hospital'?[p.organizationId]:[p.organizationId,p.siteId];
   const oldIncidents='SELECT * FROM vb.incidents ORDER BY created_at DESC',incidents='SELECT * FROM vb.incidents WHERE '+scope+' ORDER BY created_at DESC';
   const oldHandovers='SELECT * FROM vb.hospital_handovers ORDER BY created_at DESC',handovers='SELECT * FROM vb.hospital_handovers WHERE organization_id=$1 AND '+(p.role==='hospital'?'facility_id':'site_id')+'=$2 ORDER BY created_at DESC',handoverValues=[p.organizationId,p.role==='hospital'?p.facilityId:p.siteId];
   const beforeIncidents=(await db.query(oldIncidents)).rows,afterIncidents=(await db.query(incidents,values)).rows,beforeHandovers=(await db.query(oldHandovers)).rows,afterHandovers=(await db.query(handovers,handoverValues)).rows;
   expect(afterIncidents).toEqual(beforeIncidents);expect(afterHandovers).toEqual(beforeHandovers);expect(afterIncidents.length).toBeGreaterThan(0);
   if(key!=='other-contractor')expect(afterHandovers.length).toBeGreaterThan(0);
   const before=(await db.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+oldHandovers)).rows[0]['QUERY PLAN'],after=(await db.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+handovers,handoverValues)).rows[0]['QUERY PLAN'];
   // An explicit predicate cannot authorize a caller into a different tenant.
   expect((await db.query(handovers,['00000000-0000-4000-8000-000000000099',handoverValues[1]])).rows).toEqual([]);
   const captured:{sql:string;values:any[]}[]=[];
   const questions=await listClarifications(p,{query:async(sql:string,values:any[])=>{if(/^(?:SELECT c\.\*|SELECT tm\.id|SELECT wd\.id)/.test(sql))captured.push({sql,values});return db.query(sql,values);}} as any);
   if(['contractor','rahul-painter'].includes(key))expect(new Set(questions.map(row=>row.source_kind))).toEqual(new Set(['clarification','task_message','wage_dispute']));
   const questionPlans=[];
   for(const query of captured){
    // Compare the same projected/limited query against its original RLS-only
    // form; the helper must not widen scope or hide authorized question rows.
    const baseline=query.sql.replace(/ WHERE c\.organization_id=\$1(?: AND c\.site_id=\$2)?(?= ORDER BY)/,'').replace('WHERE tm.organization_id=$1 AND tm.site_id=$2 AND ','WHERE ').replace(' WHERE wd.organization_id=$1 AND wd.site_id=$2','');
    const original=(await db.query(baseline)).rows,bounded=(await db.query(query.sql,query.values)).rows;expect(bounded).toEqual(original);
    const before=(await db.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+baseline)).rows[0]['QUERY PLAN'],after=(await db.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+query.sql,query.values)).rows[0]['QUERY PLAN'];questionPlans.push({kind:bounded[0]?.source_kind||'empty',rows:bounded.length,before,after});
   }
   return {role:p.role,incidents:afterIncidents.length,handovers:afterHandovers.length,before,after,questionPlans};
  }));
 }
 save('incident-scope-plans',evidence);
});
