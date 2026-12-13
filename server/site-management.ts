import {transaction,type Principal} from './db.ts';
import {requireCondition} from './errors.ts';
import {idempotent} from './idempotency.ts';
import {siteDetailsSchema} from './site-input.ts';
export async function createConstructionSite(p:Principal,raw:unknown,key:string|undefined,requestId:string){
 requireCondition(p.role==='contractor'&&p.siteId,403,'CONTRACTOR_REQUIRED','Choose an authorized construction site as a contractor before adding a site.');
 const input=siteDetailsSchema.parse(raw);
 return transaction(p,db=>idempotent(db,p,'site.create',key,input,async()=>{
  const site=(await db.query('SELECT vb.create_construction_site($1,$2) site',[JSON.stringify(input),requestId])).rows[0].site;
  return {status:201,body:site};
 }));
}
