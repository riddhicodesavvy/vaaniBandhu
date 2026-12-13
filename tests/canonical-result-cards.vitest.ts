import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {beforeAll,expect,it} from 'vitest';
import {assignmentAvailabilityText} from '../server/assignment-availability.ts';
import type {Principal} from '../server/db.ts';
let Results:any;
beforeAll(async()=>{const modulePath='../web/src/features/voice/ConversationResults.tsx';Results=(await import(modulePath)).ConversationResults;});
function render(records:any,locale='en'){
 return renderToStaticMarkup(createElement(Results,{voice:{reply:{records}},w:{locale,identity:{principal:{role:'contractor'}}},c:{details:'Details',wagesTitle:'Wage statements',earned:'Earned',paid:'Recorded paid',balance:'Outstanding'},navigate:()=>{}}));
}
it('compound canonical records render their child result cards',()=>{const html=render([{intent:'financial_query',records:[{id:'wage',period:'2027-02-01',earned_paise:10000,paid_recorded_paise:2000,balance_paise:8000}]}]);expect(html).toContain('Wage statements');expect(html).toContain('Outstanding');});
it('requirements inside array records remain visible during clarification',()=>{const html=render([{requirements:{material:'cement',quantity:18,unit:'bags',location:'Guntur'}}]);expect(html).toContain('cement');expect(html).toContain('Guntur');expect(html).toContain('18');});
it('named attendance records cannot be mistaken for worker directory cards',()=>{const html=render([{id:'attendance',kind:'attendance_record',display_name:'Arin Das',trade:'Carpenter',work_date:'2027-02-01',session_state:'on_break',reported_minutes:60,break_minutes:10}]);expect(html).toContain('On break');expect(html).toContain('1 hour');expect(html).toContain('attendance-result');});
it('adjustment cards show reviewer, reason and before/after hours without invalid duration',()=>{const html=render([{id:'adjustment',kind:'attendance_adjustment',worker_name:'Mira Vale',site_name:'Juniper',work_date:'2027-02-01',original_minutes:90,revised_minutes:60,reviewer_name:'Supervisor',reason:'Recorded break'}]);expect(html).toContain('1 hour 30 minutes');expect(html).toContain('1 hour');expect(html).toContain('Supervisor');expect(html).toContain('Recorded break');expect(html).not.toContain('NaN');});
it('localized leave cards include the actual decision state',()=>{const html=render([{id:'leave',kind:'leave_status',display_name:'Mira Vale',starts_at:'2027-02-01T03:30:00Z',ends_at:'2027-02-02T03:30:00Z',state:'approved',reason:'Family event'}],'bn');expect(html).toContain('অনুমোদিত');expect(html).not.toContain('approved');});
it('financial cards retain requested facets and omit excluded amounts',()=>{const html=render([{id:'wage',period:'2027-02-01',earned_paise:10000,paid_recorded_paise:2000,balance_paise:8000,financialFacets:['outstanding']}]);expect(html).toContain('Outstanding');expect(html).not.toContain('Recorded paid');expect(html).not.toContain('Earned');});
it.each(['en','hi','bn','ta'] as const)('availability cards show actual %s restriction evidence as escaped text',locale=>{
 const result={userId:'worker',workerCode:'W-A',name:'Mira Vale',trade:'Carpenter',siteId:'site',siteName:'Juniper',eligible:false,reasons:['CROSS_SITE_CONFLICT' as const],evidence:[{code:'CROSS_SITE_CONFLICT' as const,taskTitle:'<img src=x onerror=alert(1)>',siteName:'Harbor',startsAt:'2027-01-05T03:30:00Z',endsAt:'2027-01-05T11:30:00Z'}],workloadMinutes:60};
 const text=assignmentAvailabilityText({locale,timezone:'Asia/Kolkata'} as Principal,result),html=render([{...result,availabilityText:text}],locale);
 expect(html).toContain('Mira Vale');expect(html).toContain('Harbor');expect(html).toContain('&lt;img');expect(html).not.toContain('<img');expect(html).not.toContain('NaN');
 if(locale!=='en')expect(html).toMatch(locale==='hi'?/[\u0900-\u097f]/:locale==='bn'?/[\u0980-\u09ff]/:/[\u0b80-\u0bff]/);
});
