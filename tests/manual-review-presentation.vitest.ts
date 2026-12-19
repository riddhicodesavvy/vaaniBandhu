import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it,vi} from 'vitest';
import {InactiveWorkspace} from '../web/src/features/voice/InactiveWorkspace.tsx';
import {copy} from '../web/src/i18n-v2.ts';
import {agreementReviewText,automaticAttendanceTime} from '../server/attendance-review-copy.ts';
import {formatPaise} from '../web/src/services/money.ts';
import {formatDuration} from '../web/src/services/duration.ts';
import {wageLabels} from '../web/src/services/business-labels.ts';
import {TaskCard} from '../web/src/components/TaskCard.tsx';
import WagesScreen from '../web/src/features/workspace/WagesScreen.tsx';
import {notificationCopy} from '../web/src/features/workspace/notification-copy.ts';
import type {Principal} from '../server/db.ts';
it('an empty wage refresh shows loading rather than a false zero total or empty result',()=>{
 const w:any={locale:'en',identity:{principal:{role:'worker',id:'worker'}},wageState:'refreshing',wages:[],data:{workers:[]},api:vi.fn()};
 const html=renderToStaticMarkup(createElement(WagesScreen,{w,c:copy('en'),voice:{} as any}));
 expect(html).toContain(copy('en').loading);expect(html).not.toContain('data-wage-summary');expect(html).not.toContain('₹0.00');
});
it.each(['en','hi','bn','ta'] as const)('notification status in %s preserves non-delivery and read-versus-heard distinctions without raw errors',locale=>{
 const unlinked=notificationCopy(locale,'task.assigned','recipient_unavailable');
 expect(unlinked.status).toContain('Telegram');expect(unlinked.event).not.toContain('task.assigned');
 expect(notificationCopy(locale,'task.revised','read').status).not.toEqual(notificationCopy(locale,'task.revised','delivered').status);
 expect(notificationCopy(locale,'private.event','private_state').status).not.toContain('private');
 if(locale!=='en')expect(unlinked.status).not.toMatch(/recipient|must link|saved in/);
});
it('an AI-inactive workspace still exposes exact manual review and confirm/cancel controls without speech controls',()=>{
 const draft={id:'private-draft-id',version:7,payload_hash:'private-binding-hash',action_type:'create_task',payload:{title:'Inspect fixture brackets',instructions:'Inspect the recorded fixture brackets.',location:'Fixture landing',workerUserId:'worker',scheduledStart:'2027-01-05T03:30:00Z',scheduledEnd:'2027-01-05T11:30:00Z'}};
 const w:any={locale:'en',identity:{principal:{role:'contractor',displayName:'Supervisor',timezone:'Asia/Kolkata',customerService:{providerAccessEnabled:false}}},draft,busy:false,data:{tasks:[],workers:[{user_id:'worker',display_name:'Mira Vale',trade:'Carpenter'}]},confirm:vi.fn(),cancel:vi.fn()};
 const html=renderToStaticMarkup(createElement(InactiveWorkspace,{w,voice:{close:vi.fn()} as any,c:copy('en'),navigate:vi.fn(),shortcuts:[]}));
 expect(html).toContain('manual-action-review');expect(html).toContain('Inspect fixture brackets');expect(html).toContain('Inspect the recorded fixture brackets.');expect(html).toContain('Mira Vale');expect(html).toContain('Confirm');expect(html).toContain('Cancel');expect(html).not.toContain('Tap to speak');expect(html).not.toContain('Say yes');expect(html).not.toContain('private-binding-hash');expect(html).not.toContain('private-draft-id');
});
it('written task details remain available beside acknowledgment when provider speech is inactive',()=>{
 const task:any={id:'task',version:1,title:'Inspect fixture brackets',location:'Landing',site_name:'Juniper',cancelled:false,scheduled_start:'2027-01-05T03:30:00Z',assignments:[{state:'assigned',display_name:'Mira Vale',trade:'Carpenter'}]};const c=copy('en');
 const html=renderToStaticMarkup(createElement(TaskCard,{task,c,locale:'en',timezone:'Asia/Kolkata',open:vi.fn(),listen:vi.fn(),nextAction:vi.fn(),nextLabel:c.acknowledge,speechAvailable:false}));expect(html).toContain(c.details);expect(html).toContain(c.acknowledge);expect(html).not.toContain(c.listen);
});
it('manual review preserves labeled summary lines as text and escapes embedded markup',()=>{
 const w:any={locale:'en',identity:{principal:{role:'contractor',displayName:'Supervisor',timezone:'Asia/Kolkata'}},draft:{action_type:'verify_attendance',payload:{summary:'Current record\nRate: ₹100.00\n\nProposed decision\n<script>private</script>'}},busy:false,data:{tasks:[],workers:[]}};
 const html=renderToStaticMarkup(createElement(InactiveWorkspace,{w,voice:{close:vi.fn()} as any,c:copy('en'),navigate:vi.fn(),shortcuts:[]}));
 expect(html).toContain('white-space:pre-line');expect(html).toContain('Current record\nRate: ₹100.00');expect(html).toContain('&lt;script&gt;');expect(html).not.toContain('<script>');
});
it.each(['en','hi','bn','ta'] as const)('agreement review preserves actual terms in %s without English-only policy/version prose',locale=>{
 const input={ratePaise:13725,basis:'hourly' as const,effectiveDate:'2027-01-05',standardDayMinutes:480,overtimeMultiplierBps:15000,paidBreaks:false};
 const p={locale,timezone:'America/Los_Angeles'} as Principal,text=agreementReviewText(p,'Mira Vale',input);
 expect(text).toContain('Mira Vale');expect(text).toContain(formatPaise(13725,locale));expect(text).toContain(wageLabels[locale].hourly);expect(text).toContain(formatDuration(480,locale));expect(text).toContain(new Intl.NumberFormat(locale).format(1.5)+'×');expect(text).toContain(new Intl.DateTimeFormat(locale,{timeZone:'UTC',dateStyle:'medium'}).format(new Date('2027-01-05T12:00:00Z')));expect(text).not.toContain('version');
 expect(agreementReviewText(p,'Mira Vale',{...input,paidBreaks:true})).not.toBe(text);
 if(locale!=='en'){expect(text).not.toMatch(/effective|overtime|paid breaks|Earlier work/);expect(automaticAttendanceTime(locale)).not.toMatch(/Server|automatically/);}
});
