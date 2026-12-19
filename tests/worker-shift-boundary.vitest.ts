import {expect,it} from 'vitest';
import {shiftCoverage} from '../server/worker-availability.ts';
const start='2031-02-03T03:30:00.237Z',end='2031-02-03T07:30:00.237Z';
it.each(['ISO','Date'])('preserves millisecond shift boundaries for %s timestamps',kind=>{
 const input=(s:string)=>kind==='Date'?new Date(s):s;
 const shifts=[{starts_at:input(start),ends_at:input(end)}];
 expect(shiftCoverage(shifts as any,input(start) as any,input(end) as any,'Asia/Kolkata')).toBeNull();
 expect(shiftCoverage(shifts as any,input('2031-02-03T03:30:00.236Z') as any,input(end) as any,'Asia/Kolkata')).toBe('OUTSIDE_WORK_SHIFT');
 expect(shiftCoverage(shifts as any,input(start) as any,input('2031-02-03T07:30:00.238Z') as any,'Asia/Kolkata')).toBe('OUTSIDE_WORK_SHIFT');
});
it('an exclusive midnight endpoint uses the preceding work date for Date input',()=>{
 const starts_at=new Date('2031-02-03T09:00:00+05:30'),ends_at=new Date('2031-02-04T00:00:00+05:30');
 expect(shiftCoverage([{starts_at,ends_at}] as any,starts_at as any,ends_at as any,'Asia/Kolkata')).toBeNull();
});
it('invalid or reversed intervals cannot establish shift coverage',()=>{
 expect(shiftCoverage([], 'invalid',end,'Asia/Kolkata')).toBe('SCHEDULE_INFORMATION_MISSING');
 expect(shiftCoverage([],end,start,'Asia/Kolkata')).toBe('SCHEDULE_INFORMATION_MISSING');
});
