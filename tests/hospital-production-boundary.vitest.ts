import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const fixture=vi.hoisted(()=>({query:vi.fn()}));
vi.mock('../server/db.ts',()=>({transaction:async(_p:unknown,work:any)=>work({query:fixture.query})}));
vi.mock('../server/idempotency.ts',async original=>({...await original<any>(),idempotent:async(_db:unknown,_p:unknown,_operation:unknown,_key:unknown,_payload:unknown,work:any)=>({...await work(),replayed:false})}));
import {roleGate,reportIncident,listIncidents} from '../server/domain.ts';
import {p1Data,p1Summary,executeP1} from '../server/p1-operations.ts';
import {hospitalSimulationEnabled} from '../server/hospital-simulation.ts';
import {reminderTick} from '../server/automation.ts';
import type {Principal} from '../server/db.ts';
const contractor={id:'owner',firebaseUid:'ordinary-account',organizationId:'organization',siteId:'site',facilityId:null,role:'contractor',locale:'en',authTime:Date.now()/1000} as Principal;
beforeEach(()=>{
 vi.stubEnv('LOCAL_FICTIONAL_DEMO_ENABLED','true');vi.stubEnv('NODE_ENV','production');
 fixture.query.mockReset().mockImplementation(async(sql:string,params:any[])=>{
  if(sql.startsWith('SELECT * FROM vb.sites'))return {rows:[{id:'site',name:'Customer site',default_facility_id:'historical-simulation-facility'}]};
  if(sql.startsWith('INSERT INTO vb.incidents'))return {rows:[{id:'incident',simulated:params[7],location:params[6],patient_label:params[5],reported_facts:params[4],created_at:'2026-12-14T00:00:00Z'}]};
  if(sql.startsWith('INSERT INTO vb.hospital_handovers'))return {rows:[{id:'simulated-handover'}]};
  return {rows:[]};
 });
});
afterEach(()=>vi.unstubAllEnvs());
it.each(['production','hosted'])('%s refuses simulated handover actions even when the local demo flag is enabled',mode=>{
 if(mode==='hosted'){vi.stubEnv('NODE_ENV','development');vi.stubEnv('VERCEL','1');}
 expect(()=>roleGate(contractor,'transfer_handover')).toThrowError(expect.objectContaining({code:'HOSPITAL_SIMULATION_UNAVAILABLE'}));
 expect(()=>roleGate({...contractor,role:'hospital',facilityId:'facility',siteId:null},'handover_event')).toThrowError(expect.objectContaining({code:'HOSPITAL_SIMULATION_UNAVAILABLE'}));
 expect(()=>roleGate(contractor,'report_incident')).not.toThrow();
});
it('records a customer injury without creating or notifying a simulated hospital',async()=>{
 const result=await reportIncident(contractor,{kind:'injury',reportedFacts:'Worker reported a fall.',patientLabel:'Reported worker',location:'Reported north walkway',simulated:false},'test-request-key','request');
 expect(result.body.incident).toMatchObject({id:'incident',simulated:false,location:'Reported north walkway'});expect(result.body.simulation).toBe(false);expect(result.body.handover).toBeNull();
 expect(result.body.actionStatus).toBe('committed');expect(result.body.dispatchClaim).toBe('No real emergency service was contacted.');
 expect(fixture.query.mock.calls.some(([sql])=>/hospital_handovers|facility_recipients/.test(sql))).toBe(false);
 expect(fixture.query.mock.calls.some(([sql])=>sql.includes('INSERT INTO vb.audit_logs'))).toBe(true);
});
it('does not retrieve simulation handovers in a customer incident read',async()=>{
 const result=await listIncidents(contractor);
 expect(result.handovers).toEqual([]);
 expect(fixture.query.mock.calls.some(([sql])=>/hospital_handovers|handover_events|handover_transfers/.test(sql))).toBe(false);
});
it('excludes simulated facilities/transfers from the customer operations response',async()=>{
 const data=await p1Data(contractor);
 expect('facilities' in data&&data.facilities).toEqual([]);
 expect('transfers' in data&&data.transfers).toEqual([]);
 expect(fixture.query.mock.calls.some(([sql])=>/vb\.facilities|vb\.handover_transfers/.test(sql))).toBe(false);
});
it('rejects direct transfer preparation and execution before database work',async()=>{
 await expect(p1Summary(contractor,'transfer_handover',{})).rejects.toMatchObject({code:'HOSPITAL_SIMULATION_UNAVAILABLE'});
 await expect(executeP1({query:fixture.query} as any,contractor,'transfer_handover',{},'request',async()=>{})).rejects.toMatchObject({code:'HOSPITAL_SIMULATION_UNAVAILABLE'});
 expect(fixture.query).not.toHaveBeenCalled();
});
it('retains disclosed local simulation only under explicit opt-in',async()=>{
 vi.stubEnv('NODE_ENV','test');
 expect(()=>roleGate(contractor,'transfer_handover')).not.toThrow();
 const result=await reportIncident(contractor,{kind:'injury',reportedFacts:'Training scenario.',patientLabel:'Training person',simulated:true},'local-request-key','request');
 expect(result.body.handover?.id).toBe('simulated-handover');expect(result.body.simulation).toBe(true);
 expect(result.body.dispatchClaim).toBe('No real emergency service was contacted.');
});
it('fails closed for every known hosted runtime even with local simulation opt-in',()=>{
 const local={NODE_ENV:'development',LOCAL_FICTIONAL_DEMO_ENABLED:'true'};
 expect(hospitalSimulationEnabled(local)).toBe(true);
 expect(hospitalSimulationEnabled({NODE_ENV:'development'})).toBe(false);
 for(const key of ['VERCEL','NETLIFY','RENDER','RAILWAY_ENVIRONMENT','FLY_APP_NAME','K_SERVICE','WEBSITE_SITE_NAME','AWS_LAMBDA_FUNCTION_NAME'])expect(hospitalSimulationEnabled({...local,[key]:'1'})).toBe(false);
 expect(hospitalSimulationEnabled({...local,NODE_ENV:'production'})).toBe(false);
});
it('does not queue historical hospital reminders in production',async()=>{
 await expect(reminderTick('hospital')).rejects.toMatchObject({code:'HOSPITAL_SIMULATION_UNAVAILABLE'});
 expect(fixture.query).not.toHaveBeenCalled();
});
it('keeps explicitly enabled local hospital reminders available',async()=>{
 vi.stubEnv('NODE_ENV','test');vi.stubEnv('P1_AUTOMATION_ORGANIZATION_ID','00000000-0000-4000-8000-000000000001');
 expect((await reminderTick('hospital')).kind).toBe('hospital');
 expect(fixture.query).toHaveBeenCalledOnce();
 expect(fixture.query.mock.calls[0][1]).toEqual(['00000000-0000-4000-8000-000000000001','hospital']);
});
