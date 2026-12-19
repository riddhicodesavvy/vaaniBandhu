import {expect,it} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {SafetyIncident} from '../web/src/features/workspace/SafetyIncident.tsx';
import {copy} from '../web/src/i18n-v2.ts';
it('all-site incident cards use each record timezone and separate history timestamps',()=>{
 const stamp='2026-12-17T02:30:00.000Z';
 const html=renderToStaticMarkup(createElement(SafetyIncident,{incident:{id:'synthetic',kind:'hazard',patient_label:'Observer',reported_facts:'Recorded facts',created_at:stamp,simulated:false,timezone:'America/New_York',events:[{id:'event',incident_version:1,status:'reported',reason:'Recorded facts',created_at:stamp}]},handovers:[],locale:'en',timezone:'Asia/Kolkata',c:copy('en')}));
 const expected=new Intl.DateTimeFormat('en',{timeZone:'America/New_York',dateStyle:'medium',timeStyle:'short'}).format(new Date(stamp));
 const initialSite=new Intl.DateTimeFormat('en',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(stamp));
 expect(html).toContain(expected);expect(html).not.toContain(initialSite);expect(html).toContain('<strong>Reported</strong><div><time dateTime="'+stamp+'">');
});
