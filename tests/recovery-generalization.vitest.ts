import {describe,it,expect} from 'vitest';
import {thirdPartyWages,wageDisagreement} from '../server/financial-intent.ts';
import {procurementWords} from '../server/procurement-voice.ts';
import {relatedReadParts} from '../server/compound-read.ts';
describe('systemic recovery contracts',()=>{
 it('does not need a privileged directory to reject third party money reads',()=>{
  expect(thirdPartyWages("Show Marina’s wages",'Omar')).toBe(true);
  expect(thirdPartyWages('अर्जुन की मजदूरी दिखाओ','Omar')).toBe(true);
  expect(thirdPartyWages('आज की मजदूरी दिखाओ','Omar')).toBe(false);
  expect(thirdPartyWages('Show my unpaid wages','Omar')).toBe(false);
 });
 it('recognizes disagreements across supported languages',()=>{
  for(const text of ['My salary calculation is wrong','मजदूरी से असहमत हूँ','মজুরি ভুল','ஊதியம் தவறு'])expect(wageDisagreement(text)).toBe(true);
 });
 it('preserves dimensions and packaging instead of relabeling quantities',()=>{
  expect(procurementWords('57 cubic feet sand').quantity).toBeCloseTo(1.61406,5);
  expect(procurementWords('17 boxes electrical cables')).toMatchObject({quantity:17,unit:'boxes',material:'electrical cables'});
  expect(procurementWords('34 metres scaffolding')).toMatchObject({quantity:34,unit:'metres',material:'scaffolding'});
 });
 it('splits complete related reads without splitting a task instruction',()=>{
  expect(relatedReadParts('How many workers work for me, who is working today, and who is on leave this week?')).toHaveLength(3);
  expect(relatedReadParts('Paint the hall and staircase')).toEqual([]);
 });
});
