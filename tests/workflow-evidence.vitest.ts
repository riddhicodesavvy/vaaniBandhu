import {resolveSchedule} from '../server/voice-schedule.ts';
import {leaveVoicePlan} from '../server/leave-voice.ts';
import {procurementIdentity} from '../server/procurement-identity.ts';
import {it,expect} from 'vitest';
import {classifySupplier} from '../server/sponsors/relevance.ts';
import {publicBusinessContact} from '../server/sponsors/public-contact.ts';
import {procurementWords} from '../server/procurement-voice.ts';
import {wageCalculation} from '../server/domain.ts';
import {financialPeriod} from '../server/financial-queries.ts';
import {reviewDecision} from '../server/review-voice.ts';
const requirements={material:'cement' as const,quantity:5,unit:'bags' as const,location:'Madurai',country:'India' as const};
const supplier={id:'synthetic',name:'Synthetic business',website:'https://example.com',location:'Chennai',material:'cement',description:'Construction business',productInformation:'We supply cement bags.',publishedPrice:null,contact:null,evidence:[{sourceUrl:'https://example.com/cement',provider:'olostep' as const,kind:'website_claim' as const,retrievedAt:new Date().toISOString(),excerpt:'We supply cement bags and deliver to Madurai.'}],warnings:[],completeness:'website_researched' as const,locationMatch:true,cached:false};
it('supplier relevance requires product and geographic evidence without relabelling the published supplier location',()=>{
 expect(classifySupplier(supplier,requirements)).toMatchObject({relevance:'confirmed',location:'Chennai'});
 expect(classifySupplier({...supplier,evidence:[],productInformation:null},requirements).relevance).toBe('insufficient');
 expect(classifySupplier({...supplier,productInformation:'Cement tiles',evidence:[{...supplier.evidence[0],excerpt:'We manufacture cement tiles in Madurai.'}]},requirements).relevance).toBe('irrelevant');
 expect(classifySupplier({...supplier,evidence:[{...supplier.evidence[0],excerpt:'We supply cement bags in Chennai.'}]},requirements).relevance).toBe('potential');
 expect(classifySupplier({...supplier,evidence:[{...supplier.evidence[0],excerpt:'We do not supply cement in Madurai.'}]},requirements).relevance).toBe('irrelevant');
});
it('public business contacts retain published digits and reject personal biographies',()=>{
 expect(publicBusinessContact(['Sales phone: +91 98765 43210'])).toBe('+919876543210');expect(publicBusinessContact(['Founder personal phone: +91 98765 43210'])).toBeNull();expect(publicBusinessContact(['Contact phone: 98765'])).toBeNull();
});
it('natural quantities preserve bags without inventing a bag-to-weight conversion in all four languages',()=>{
 for(const text of ['I need five bags of cement','मुझे पाँच बोरी सीमेंट चाहिए','পাঁচ বস্তা সিমেন্ট চাই','ஐந்து மூட்டை சிமெண்ட் வேண்டும்'])expect(procurementWords(text)).toMatchObject({material:'cement',quantity:5,unit:'bags'});
});
it('saved hourly, daily and explicitly task-linked wage agreements use exact paise with no inferred task rate',()=>{
 const base={rate_paise:80000,regular_minutes:480,overtime_minutes:60,overtime_multiplier_bps:15000,paid_recorded_paise:10000};expect(wageCalculation({...base,basis:'daily',standard_day_minutes:480})).toMatchObject({earned_paise:95000,balance_paise:85000});
 expect(()=>wageCalculation({...base,basis:'daily'})).toThrow(/daily working-time/);expect(()=>wageCalculation({...base,basis:'task'})).toThrow(/explicit linked agreement/);
 expect(wageCalculation({...base,basis:'task',regular_minutes:0,overtime_minutes:0,agreed_task_id:'agreed-task'}).earned_paise).toBe(80000);
});
it('financial date ranges use the site calendar, and rejecting a request asks for a reason',()=>{
 const now=new Date('2026-12-06T03:00:00Z');expect(financialPeriod('इस महीने वेतन','Asia/Kolkata',now)).toEqual({from:'2026-12-01',to:'2026-12-06'});expect(financialPeriod('last week attendance','Asia/Kolkata',now)).toEqual({from:'2026-11-23',to:'2026-11-29'});
 expect(reviewDecision('Reject','leave')).toEqual({decision:'rejected',reason:undefined});expect(reviewDecision('Reject because the dates need correction','leave')).toMatchObject({decision:'rejected',reason:'the dates need correction'});
});

it('named leave dates and corrected half-days preserve explicit calendar intent',()=>{const now=new Date('2026-12-06T07:00:00Z');expect(resolveSchedule('9 December 2026',false,'Asia/Kolkata',now)).toBe('2026-12-09T03:30:00.000Z');expect(resolveSchedule('31 February 2026',false,'Asia/Kolkata',now)).toBeUndefined();const range=leaveVoicePlan('I need leave from 9 December to 10 December because of an appointment','en','Asia/Kolkata',undefined,now)!;expect(range.slots.startsAt).toBe('2026-12-08T18:30:00.000Z');expect(range.slots.endsAt).toBe('2026-12-10T18:30:00.000Z');const half=leaveVoicePlan('I need leave tomorrow morning because of an appointment','en','Asia/Kolkata',undefined,now)!;const corrected=leaveVoicePlan('Actually make it afternoon','en','Asia/Kolkata',half,now)!;expect(corrected.slots.startsAt).toBe('2026-12-07T07:30:00.000Z');expect(corrected.slots.endsAt).toBe('2026-12-07T12:30:00.000Z');});
it('procurement equivalence ignores discovery hints and web-result positions while retaining meaningful delivery differences',()=>{const a=procurementIdentity(requirements,{...supplier,id:'web:0:example.com'}),b=procurementIdentity({...requirements,location:' madurai ',companyName:'different discovery query'},{...supplier,id:'web:2:example.com'});expect(a).toBe(b);expect(procurementIdentity({...requirements,quantity:6},supplier)).not.toBe(a);});
