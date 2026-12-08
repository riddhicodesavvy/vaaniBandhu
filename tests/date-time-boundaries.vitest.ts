import {describe,expect,it} from 'vitest';
import {deliveryTiming,researchConsent} from '../server/procurement-state.ts';

describe('Date/time timezone boundaries and multilingual research consent',()=>{
 it('resolves tomorrow across IST midnight, month-end, and year-end boundaries',()=>{
  // 2026-11-30 23:30 IST = 2026-11-30 18:00 UTC -> tomorrow in IST is 2026-12-01
  expect(deliveryTiming('tomorrow morning','Asia/Kolkata',new Date('2026-11-30T18:00:00Z'))).toMatchObject({requiredDate:'2026-12-01',deliveryWindow:'morning'});
  // 2026-12-31 23:30 IST = 2026-12-31 18:00 UTC -> tomorrow in IST is 2027-01-01
  expect(deliveryTiming('tomorrow at 12 in the afternoon','Asia/Kolkata',new Date('2026-12-31T18:00:00Z'))).toMatchObject({requiredDate:'2027-01-01',requiredTime:'12:00',deliveryWindow:'afternoon'});
  // 2026-12-08 00:30 IST = 2026-12-07 19:00 UTC -> today in IST is 2026-12-08
  expect(deliveryTiming('today','Asia/Kolkata',new Date('2026-12-07T19:00:00Z'))).toMatchObject({requiredDate:'2026-12-08'});
 });

 it('recognizes natural procurement confirmations in EN, HI, BN, and TA',()=>{
  for(const phrase of ['Yes, go for it','हाँ','हाँ खोजें','হ্যাঁ','ঠিক আছে','ஆம்','சரி']){
   expect(researchConsent(phrase)).toBe(true);
  }
 });
});
