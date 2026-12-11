/** The same server decision drives list buttons, spoken discovery and recovery. */
export function draftCandidates(context:any,liveActions:ReadonlySet<string>,now=Date.now(),expiresAt?:string){
 if(!context||context.draftDisposition==='discard')return [];
 if(expiresAt&&!context.archivedAt&&Date.parse(expiresAt)<=now)return [];
 if(context.archivedAt&&(!Number.isFinite(Date.parse(context.archivedAt))||now-Date.parse(context.archivedAt)>86400000))return [];
 const actionable=(c:any)=>{
  if(!c||['completed','cancelled','discarded','expired'].includes(c.status))return false;
  const id=c.recoverableActionId||c.pendingActionId;
  if(id)return liveActions.has(id);
  const supplier=c.supplier;
  const fields=supplier?.requirements;
  if(supplier&&!supplier.researchId&&!['RESULTS','FAILED','COMPLETED','CANCELLED'].includes(supplier.phase)&&fields&&[fields.material,fields.quantity,fields.location,fields.siteId].some(v=>v!==undefined&&v!==null&&v!==''))return true;
  const values=Object.values(c.proposal?.slots||{});
  const proposal=c.proposal?.actionType&&values.some(v=>typeof v==='string'?v.trim().length>0:v!==null&&v!==undefined);
  const attendance=c.attendancePending;
  return !!(proposal||attendance&&['rate','review'].includes(attendance.kind)&&(attendance.workerId||attendance.attendanceId||Object.keys(attendance.slots||{}).length));
 };
 const candidates:{operation:string;fields:any}[]=[];
 if(context.draftDisposition==='preserve'&&actionable(context))candidates.push({operation:context.activeOperation||'request',fields:context});
 for(const [operation,fields] of Object.entries(context.operationContexts||{}))if(!(operation===context.activeOperation&&candidates.length)&&actionable(fields))candidates.push({operation,fields});
 return candidates;
}
