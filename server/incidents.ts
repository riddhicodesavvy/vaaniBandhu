import type {Db,Principal} from './db.ts';
import {transaction} from './db.ts';
import {incidentInput,actionSchemas} from './contracts.ts';
import {requireCondition} from './errors.ts';
import {hospitalSimulationEnabled,assertHospitalSimulation} from './hospital-simulation.ts';
import {audit,notify} from './domain.ts';
import {demoArchive} from './demo-state.ts';
import {incidentCopy,incidentStatusLabel} from '../web/src/services/incident-copy.ts';

export async function projectIncidentHistory(db:Db,p:Principal,incidents:any[]){
 if(!incidents.length)return incidents;
 const events=(await db.query(`SELECT e.*,COALESCE(c.display_name,w.display_name) AS actor_name
  FROM vb.incident_events e
  LEFT JOIN vb.contractor_profiles c ON c.organization_id=e.organization_id AND c.site_id=e.site_id AND c.user_id=e.actor_id
  LEFT JOIN vb.worker_profiles w ON w.organization_id=e.organization_id AND w.site_id=e.site_id AND w.user_id=e.actor_id
  WHERE e.organization_id=$1 AND e.incident_id=ANY($2::uuid[]) ORDER BY e.incident_id,e.incident_version`,[p.organizationId,incidents.map(row=>row.id)])).rows;
 const grouped=new Map<string,any[]>();for(const event of events){const list=grouped.get(event.incident_id)||[];list.push(event);grouped.set(event.incident_id,list);}
 return incidents.map(incident=>{const history=grouped.get(incident.id)||[],latest=history.at(-1);return {...incident,events:history,status:latest?.status||incident.status,version:latest?.incident_version||1};});
}
async function scopedIncident(db:Db,p:Principal,id:string){
 const row=(await db.query('SELECT i.*,s.name AS site_name,s.timezone AS timezone FROM vb.incidents i JOIN vb.sites s ON s.id=i.site_id AND s.organization_id=i.organization_id WHERE i.id=$1 AND i.organization_id=$2 AND i.site_id=$3',[id,p.organizationId,p.siteId])).rows[0];
 requireCondition(row,404,'INCIDENT_NOT_FOUND','This incident is unavailable in the selected site.');
 return (await projectIncidentHistory(db,p,[row]))[0];
}
async function supervisorIds(db:Db,p:Principal){return (await db.query('SELECT user_id FROM vb.contractor_profiles WHERE organization_id=$1 AND site_id=$2 AND vb.supervisor_active(organization_id,site_id,user_id)',[p.organizationId,p.siteId])).rows.map(row=>row.user_id as string);}

export async function reportIncidentRecord(db:Db,p:Principal,raw:unknown,requestId:string){
 requireCondition(p.role!=='hospital'&&p.siteId,403,'SITE_REPORTER_REQUIRED','Only an authorized site member may report a site incident.');
 const input=incidentInput.parse(raw);if(input.simulated)assertHospitalSimulation();
 const site=(await db.query('SELECT * FROM vb.sites WHERE id=$1 AND organization_id=$2',[p.siteId,p.organizationId])).rows[0];requireCondition(site,403,'SITE_FORBIDDEN','Site unavailable.');
 const incident=(await db.query('INSERT INTO vb.incidents(organization_id,site_id,reporter_id,kind,reported_facts,patient_label,location,simulated) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',[p.organizationId,p.siteId,p.id,input.kind,input.reportedFacts,input.patientLabel,input.location||null,input.simulated])).rows[0];
 await db.query("INSERT INTO vb.incident_events(organization_id,site_id,incident_id,actor_id,incident_version,status,reason) VALUES($1,$2,$3,$4,1,'reported',$5)",[p.organizationId,p.siteId,incident.id,p.id,input.reportedFacts]);
 let handover=null;
 if(input.simulated&&hospitalSimulationEnabled()&&input.kind==='injury'&&site.default_facility_id){
  const summary={simulation:'SIMULATED COORDINATION ONLY — no real dispatch',situation:input.reportedFacts,background:'Unknown unless reported',assessment:'No clinical assessment; vitals and diagnosis unknown',recommendation:'Authorized coordinator and simulated facility review',patient:input.patientLabel,site:site.name,reportedAt:incident.created_at};
  handover=(await db.query('INSERT INTO vb.hospital_handovers(organization_id,site_id,incident_id,facility_id,summary) VALUES($1,$2,$3,$4,$5) RETURNING *',[p.organizationId,p.siteId,incident.id,site.default_facility_id,JSON.stringify(summary)])).rows[0];
  const recipients=(await db.query('SELECT vb.facility_recipients($1,$2,$3) AS user_id',[p.organizationId,p.siteId,site.default_facility_id])).rows;
  for(const row of recipients)await notify(db,p,row.user_id,'handover.incoming',handover.id,'handover:'+handover.id+':'+row.user_id,null,site.default_facility_id);
 }
 const supervisors=await supervisorIds(db,p);
 for(const id of supervisors)await notify(db,p,id,'incident.reported',incident.id,'incident:'+incident.id+':'+id,null,null,{internalOnly:!input.simulated,simulated:input.simulated});
 await audit(db,p,'incident.reported',incident.id,requestId,{kind:input.kind,simulated:input.simulated,version:1,internalSupervisorUpdates:supervisors.length});
 const record=(await projectIncidentHistory(db,p,[{...incident,site_name:site.name,timezone:site.timezone}]))[0];
 return {incident:record,record,recordType:'incident',handover,actionStatus:'committed',simulation:input.simulated,supervisorUpdatesQueued:supervisors.length,dispatchClaim:'No real emergency service was contacted.'};
}
export async function incidentReviewSummary(p:Principal,input:unknown){
 const value=actionSchemas.review_incident.parse(input);
 return transaction(p,async db=>{
  requireCondition(p.role==='contractor'&&p.siteId,403,'CONTRACTOR_REQUIRED','Only an authorized site supervisor may review an incident.');
  const incident=await scopedIncident(db,p,value.incidentId);requireCondition(incident.version===value.expectedVersion,409,'VERSION_CONFLICT','Review the current incident version.');
  if(incident.simulated)assertHospitalSimulation();
  const c=incidentCopy(p.locale);
  const reportedAt=new Intl.DateTimeFormat(p.locale,{timeZone:p.timezone||'Asia/Kolkata',dateStyle:'medium',timeStyle:'medium'}).format(new Date(incident.created_at));
  return [...(incident.simulated?[c.simulation]:[]),c.reference+': '+incident.report_ref,c.site+': '+(p.name||''),c.person+': '+incident.patient_label,c.kind+': '+(incident.kind==='injury'?c.injury:c.hazard),c.reportedAt+': '+reportedAt,c.location+': '+(incident.location||p.name||''),c.facts+': '+incident.reported_facts,c.status+': '+incidentStatusLabel(p.locale,incident.status),c.proposed+': '+incidentStatusLabel(p.locale,value.status),c.reason+': '+value.reason,c.internal].join('\n');
 });
}
export async function reviewIncidentRecord(db:Db,p:Principal,raw:unknown,requestId:string){
 requireCondition(p.role==='contractor'&&p.siteId,403,'CONTRACTOR_REQUIRED','Only an authorized site supervisor may review an incident.');
 const value=actionSchemas.review_incident.parse(raw);
 await scopedIncident(db,p,value.incidentId);
 requireCondition(!demoArchive(p).has(value.incidentId)&&!(await db.query('SELECT 1 FROM vb.operational_exclusions WHERE organization_id=$1 AND record_id=$2',[p.organizationId,value.incidentId])).rowCount,409,'INCIDENT_ARCHIVED','An archived incident is read only.');
 await db.query('SELECT pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended($1,0))',[p.organizationId+':incident:'+value.incidentId]);
 const incident=await scopedIncident(db,p,value.incidentId);requireCondition(incident.version===value.expectedVersion,409,'VERSION_CONFLICT','Review the current incident version.');
 if(incident.simulated)assertHospitalSimulation();
 const version=incident.version+1;
 await db.query('INSERT INTO vb.incident_events(organization_id,site_id,incident_id,actor_id,incident_version,status,reason) VALUES($1,$2,$3,$4,$5,$6,$7)',[p.organizationId,p.siteId,incident.id,p.id,version,value.status,value.reason]);
 const recipients=new Set([incident.reporter_id,...await supervisorIds(db,p)]);
 for(const id of recipients)await notify(db,p,id,'incident.reviewed',incident.id,'incident:'+incident.id+':v'+version+':'+id,null,null,{internalOnly:true,simulated:incident.simulated});
 await audit(db,p,'incident.reviewed',incident.id,requestId,{previousStatus:incident.status,status:value.status,version,simulated:incident.simulated,internalUpdates:recipients.size});
 const record=await scopedIncident(db,p,incident.id);
 return {record,recordType:'incident',actionStatus:'committed',notificationStatus:'queued',dispatchClaim:'No real emergency service was contacted.'};
}
