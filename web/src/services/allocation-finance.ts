/** Proposals are evidence, not liabilities. Recorded payments never imply approval. */
export function allocationFinance(row:{state:string;earned_paise:string|null;paid_recorded_paise:string|null}){
 const proposal=row.earned_paise==null?null:BigInt(row.earned_paise);
 const paid=BigInt(row.paid_recorded_paise||0);
 const approved=row.state==='approved';
 return {proposal,paid,approved,payable:approved?proposal:null,balance:approved&&proposal!==null?proposal-paid:null,historical:['rejected','cancelled','superseded'].includes(row.state)};
}
