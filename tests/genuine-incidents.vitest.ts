import {randomUUID} from 'node:crypto';
import {afterAll,expect,it,vi} from 'vitest';
import {demoPrincipal} from './helpers/demo.ts';
import {transaction,closePool} from '../server/db.ts';
import {reportIncident,listIncidents,draftAction,confirmAction} from '../server/domain.ts';
import {draftSummaryText} from '../server/draft-preview.ts';
import {workspaceFingerprint} from '../server/live-workspace.ts';
afterAll(closePool);
const observation={kind:'hazard',reportedFacts:'Synthetic observation: an unsecured board above the marked walkway.',patientLabel:'Synthetic observer A',location:'North walkway',simulated:false};
const confirm=(p:any,draft:any,key=randomUUID())=>confirmAction(p,draft.id,draft.version,draft.payload_hash,key,randomUUID());

it('genuine report, internal escalation and confirmed review retain private immutable history',async()=>{
 const worker=(await demoPrincipal('bijoy')).principal,owner=(await demoPrincipal('contractor')).principal;
 const colleague=(await demoPrincipal('rahul-painter')).principal,outsider=(await demoPrincipal('other-contractor')).principal;
 const key=randomUUID(),first=await reportIncident(worker,observation,key,randomUUID()),incident=first.body.incident;
 expect(incident).toMatchObject({simulated:false,location:observation.location,reported_facts:observation.reportedFacts,patient_label:observation.patientLabel,status:'reported',version:1});
 expect(incident.timezone).toBe(worker.timezone);
 expect(incident.report_ref).toMatch(/^IR-[0-9A-F]{12}$/);expect(incident.events).toHaveLength(1);expect(first.body.handover).toBeNull();expect(first.body.simulation).toBe(false);
 expect((await reportIncident(worker,observation,key,randomUUID())).body.incident.id).toBe(incident.id);
 const messages=await transaction(owner,async db=>(await db.query("SELECT recipient_id,transport,payload FROM vb.outbox WHERE organization_id=$1 AND payload->>'recordId'=$2",[owner.organizationId,incident.id])).rows);
 expect(messages).toHaveLength(1);expect(messages[0]).toMatchObject({recipient_id:owner.id,transport:'internal',payload:{simulated:false,internalOnly:true}});
 const listed=async(p:any)=>(await listIncidents(p)).incidents.find(row=>row.id===incident.id);
 expect((await listed(worker))?.timezone).toBe(worker.timezone);expect((await listed(worker))?.version).toBe(1);expect(await listed(colleague)).toBeUndefined();expect(await listed(outsider)).toBeUndefined();
 await expect(draftAction(worker,'review_incident',{incidentId:incident.id,expectedVersion:1,status:'under_review',reason:'Review the observed obstruction.'},randomUUID())).rejects.toMatchObject({code:'CONTRACTOR_REQUIRED'});
 const draft=await draftAction(owner,'review_incident',{incidentId:incident.id,expectedVersion:1,status:'under_review',reason:'Review the observed obstruction.',summary:'UNTRUSTED DISPATCH SUCCESS'},randomUUID());
 expect(draft.payload.summary).toContain(incident.report_ref);expect(draft.payload.summary).toContain(observation.patientLabel);expect(draft.payload.summary).not.toContain('UNTRUSTED DISPATCH SUCCESS');
 const preview=await draftSummaryText(owner,draft,owner.locale);expect(preview.text).toContain(incident.report_ref);expect(preview.text).toContain(observation.patientLabel);expect(preview.text).not.toContain(incident.id);
 expect((await listed(worker))?.status).toBe('reported');
 await expect(confirmAction(owner,draft.id,draft.version,'f'.repeat(64),randomUUID(),randomUUID())).rejects.toMatchObject({code:'DRAFT_CHANGED'});
 await expect(confirm(colleague,draft)).rejects.toMatchObject({code:'DRAFT_NOT_FOUND'});
 const confirmationKey=randomUUID(),review=await confirm(owner,draft,confirmationKey);expect(review.body.record).toMatchObject({id:incident.id,status:'under_review',version:2});
 expect((await confirm(owner,draft,confirmationKey)).body.record.version).toBe(2);expect((await listed(worker))?.events).toHaveLength(2);
 const options=await Promise.all(['escalated','resolved'].map(status=>draftAction(owner,'review_incident',{incidentId:incident.id,expectedVersion:2,status,reason:'Synthetic supervisor decision '+status},randomUUID())));
 const outcomes=await Promise.allSettled(options.map(option=>confirm(owner,option)));
 expect(outcomes.filter(outcome=>outcome.status==='fulfilled')).toHaveLength(1);expect(outcomes.filter(outcome=>outcome.status==='rejected')).toHaveLength(1);
 expect((outcomes.find(outcome=>outcome.status==='rejected') as PromiseRejectedResult).reason).toMatchObject({code:'VERSION_CONFLICT'});
 let current=await listed(worker);expect(current?.version).toBe(3);expect(current?.events.map((event:any)=>event.incident_version)).toEqual([1,2,3]);
 if(current?.status!=='resolved')await confirm(owner,await draftAction(owner,'review_incident',{incidentId:incident.id,expectedVersion:current!.version,status:'resolved',reason:'Synthetic obstruction review completed.'},randomUUID()));
 current=await listed(worker);expect(current?.status).toBe('resolved');
 const invalidVersion=current!.version+1;
 expect(await transaction(colleague,async db=>(await db.query('SELECT id FROM vb.incident_events WHERE incident_id=$1',[incident.id])).rows)).toEqual([]);
 await expect(transaction(owner,db=>db.query("INSERT INTO vb.incident_events(organization_id,site_id,incident_id,actor_id,incident_version,status,reason) VALUES($1,$2,$3,$4,$5,'resolved','Forged reviewer identity')",[owner.organizationId,owner.siteId,incident.id,worker.id,invalidVersion]))).rejects.toMatchObject({code:'42501'});
 await expect(transaction(worker,db=>db.query("INSERT INTO vb.incident_events(organization_id,site_id,incident_id,actor_id,incident_version,status,reason) VALUES($1,$2,$3,$4,$5,'resolved','Unauthorized worker review')",[worker.organizationId,worker.siteId,incident.id,worker.id,invalidVersion]))).rejects.toMatchObject({code:'42501'});
 for(const principal of [worker,owner]){
  const changed=await Promise.allSettled([transaction(principal,db=>db.query("UPDATE vb.incidents SET reported_facts='rewritten',simulated=true WHERE id=$1",[incident.id]))]);
  if(changed[0].status==='fulfilled')expect(changed[0].value.rowCount).toBe(0);else expect(changed[0].reason).toMatchObject({code:'42501'});
 }
 expect((await listed(worker))?.reported_facts).toBe(observation.reportedFacts);expect((await listed(worker))?.simulated).toBe(false);
 await expect(transaction(owner,db=>db.query("UPDATE vb.incident_events SET reason='rewrite' WHERE incident_id=$1",[incident.id]))).rejects.toMatchObject({code:'42501'});
 await expect(transaction(owner,db=>db.query('DELETE FROM vb.incident_events WHERE incident_id=$1',[incident.id]))).rejects.toMatchObject({code:'42501'});
 const site=await transaction(worker,async db=>(await db.query('SELECT default_facility_id FROM vb.sites WHERE id=$1',[worker.siteId])).rows[0]);expect(site.default_facility_id).toBeTruthy();
 await expect(transaction(worker,db=>db.query("INSERT INTO vb.hospital_handovers(organization_id,site_id,incident_id,facility_id,summary) VALUES($1,$2,$3,$4,'{}')",[worker.organizationId,worker.siteId,incident.id,site.default_facility_id]))).rejects.toMatchObject({code:'23514'});
 const evidence=await transaction(owner,async db=>({handovers:(await db.query('SELECT id FROM vb.hospital_handovers WHERE incident_id=$1',[incident.id])).rows,notifications:(await db.query("SELECT transport,payload FROM vb.outbox WHERE payload->>'recordId'=$1",[incident.id])).rows,audit:(await db.query('SELECT action FROM vb.audit_logs WHERE record_id=$1 ORDER BY created_at',[incident.id])).rows}));
 expect(evidence.handovers).toEqual([]);expect(evidence.notifications.every(row=>row.transport==='internal'&&row.payload.simulated===false)).toBe(true);expect(evidence.audit.some(row=>row.action==='incident.reported')).toBe(true);expect(evidence.audit.some(row=>row.action==='incident.reviewed')).toBe(true);
},90000);

it('otherwise identical reports have distinct human references and person-specific confirmation previews',async()=>{
 const worker=(await demoPrincipal('bijoy')).principal,owner=(await demoPrincipal('contractor')).principal;
 const reports=await Promise.all(['Synthetic person L','Synthetic person R'].map(patientLabel=>reportIncident(worker,{...observation,patientLabel},randomUUID(),randomUUID())));
 const previews=[];
 for(const result of reports){const incident=result.body.incident;const draft=await draftAction(owner,'review_incident',{incidentId:incident.id,expectedVersion:1,status:'under_review',reason:'Review this exact observed report.'},randomUUID());previews.push(draft.payload.summary);expect(draft.payload.summary).toContain(incident.patient_label);expect(draft.payload.summary).toContain(incident.report_ref);}
 expect(reports[0].body.incident.report_ref).not.toBe(reports[1].body.incident.report_ref);expect(previews[0]).not.toBe(previews[1]);
},90000);

it('a hosted flag blocks explicit simulation before saving any report',async()=>{
 const worker=(await demoPrincipal('bijoy')).principal;vi.stubEnv('VERCEL','1');
 try{await expect(reportIncident(worker,{...observation,simulated:true},randomUUID(),randomUUID())).rejects.toMatchObject({code:'HOSPITAL_SIMULATION_UNAVAILABLE'});}finally{vi.unstubAllEnvs();}
});
it('incident history changes the authorized worker cursor without depending on outbox activity',async()=>{
 const worker=(await demoPrincipal('bijoy')).principal,owner=(await demoPrincipal('contractor')).principal,outsider=(await demoPrincipal('other-contractor')).principal;
 const incident=(await reportIncident(worker,observation,randomUUID(),randomUUID())).body.incident;
 const before=await workspaceFingerprint(worker,true),foreignBefore=await workspaceFingerprint(outsider,true);
 const updates=()=>transaction(owner,async db=>(await db.query("SELECT count(*)::int n FROM vb.outbox WHERE payload->>'recordId'=$1",[incident.id])).rows[0].n);
 const count=await updates();
 // Authorized direct DB primitive isolates the cursor/trigger component. This
 // is not application confirmation or natural-language acceptance evidence.
 await transaction(owner,db=>db.query("INSERT INTO vb.incident_events(organization_id,site_id,incident_id,actor_id,incident_version,status,reason) VALUES($1,$2,$3,$4,2,'under_review','Isolated live cursor component proof')",[owner.organizationId,owner.siteId,incident.id,owner.id]));
 expect((await listIncidents(worker)).incidents.find(row=>row.id===incident.id)?.status).toBe('under_review');
 expect(await updates()).toBe(count);expect(await workspaceFingerprint(worker,true)).not.toBe(before);expect(await workspaceFingerprint(outsider,true)).toBe(foreignBefore);
});
