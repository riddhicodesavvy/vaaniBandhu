import {requireCondition} from './errors.ts';
export function recordedDuration(clockIn:Date|string,clockOut:Date|string,events:{kind:string;occurred_at:Date|string}[],paidBreaks:boolean){
 const start=+new Date(clockIn),end=+new Date(clockOut);let pause:number|null=null,breakMs=0;
 requireCondition(end>=start,422,'INVALID_ATTENDANCE_TIME','Clock-out cannot precede clock-in.');
 for(const e of events){const t=+new Date(e.occurred_at);requireCondition(t>=start&&t<=end,422,'INVALID_BREAK_TIME','Break timestamps must be inside the attendance session.');if(e.kind==='pause'){requireCondition(pause===null,409,'INVALID_BREAK_SEQUENCE','Already on break.');pause=t;}else if(e.kind==='resume'){requireCondition(pause!==null,409,'INVALID_BREAK_SEQUENCE','No break is active.');breakMs+=t-pause!;pause=null;}}
 if(pause!==null)breakMs+=end-pause;
 const elapsed=Math.floor((end-start)/60000),breakMinutes=Math.floor(breakMs/60000);
 return {elapsedMinutes:elapsed,breakMinutes,workingMinutes:Math.floor((end-start-(paidBreaks?0:breakMs))/60000)};
}
export function attendanceAmount(agreement:any,minutes:number){
 requireCondition(Number.isSafeInteger(minutes)&&minutes>=0,422,'INVALID_DURATION','Payable time must be a nonnegative integer.');
 if(!agreement||agreement.basis==='task')return null;
 const rate=BigInt(agreement.rate_paise),standard=agreement.standard_day_minutes;
 const regular=Math.min(minutes,standard),ot=Math.max(0,minutes-standard),divisor=BigInt(agreement.basis==='daily'?standard:60)*10000n;
 const amount=(rate*(BigInt(regular)*10000n+BigInt(ot)*BigInt(agreement.overtime_multiplier_bps))+divisor/2n)/divisor;
 requireCondition(amount<=BigInt(Number.MAX_SAFE_INTEGER),422,'WAGE_RANGE','Wage amount exceeds the exact supported range.');
 return {earnedPaise:Number(amount),regularMinutes:regular,overtimeMinutes:ot};
}
