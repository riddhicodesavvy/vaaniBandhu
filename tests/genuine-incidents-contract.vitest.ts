import {expect,it} from 'vitest';
import {actionSchemas,incidentInput} from '../server/contracts.ts';
const observed={kind:'hazard',reportedFacts:'An unsecured board is resting above the marked walkway.',patientLabel:'Unknown person',location:'North walkway'};
it('the ordinary incident contract accepts an explicitly genuine observed report',()=>{
 expect(incidentInput.parse({...observed,simulated:false})).toMatchObject({...observed,simulated:false});
});
it('an ordinary report defaults to genuine rather than silently becoming a simulation',()=>{
 expect(incidentInput.parse(observed)).toMatchObject({...observed,simulated:false});
});
it('genuine reporting requires an observed location rather than inventing one',()=>{
 const {location,...missing}=observed;
 expect(()=>incidentInput.parse({...missing,simulated:false})).toThrow();
});
it('the preview contract retains the supplied observation and genuine/simulated distinction',()=>{
 expect(actionSchemas.report_incident.parse({...observed,simulated:false})).toMatchObject({...observed,simulated:false});
 expect(actionSchemas.report_incident.parse({...observed,simulated:true})).toMatchObject({...observed,simulated:true});
});
it('string flags and unsupported dispatch instructions cannot become incident fields',()=>{
 expect(()=>incidentInput.parse({...observed,simulated:'false'})).toThrow();
 expect(()=>incidentInput.parse({...observed,simulated:false,dispatchAmbulance:true})).toThrow();
});
