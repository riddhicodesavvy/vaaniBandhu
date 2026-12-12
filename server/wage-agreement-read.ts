import {transaction,type Principal} from './db.ts';
import {requireCondition} from './errors.ts';
import {validCalendarDay} from './temporal-contract.ts';

/** Financial authorization and a narrow agreement-only SQL projection. */
export async function wageAgreementsTyped(p:Principal,query:{effectiveDate:string;workerUserIds?:string[]}){
 requireCondition(p.role!=='hospital',403,'WAGES_FORBIDDEN','Facility accounts cannot access financial records.');
 requireCondition(Date.now()/1000-p.authTime<600,403,'RECENT_AUTH_REQUIRED','Sign in again to view wage rates securely.');
 requireCondition(validCalendarDay(query.effectiveDate),422,'INVALID_DATE','Use a valid effective date.');
 if(p.role==='worker')requireCondition(!query.workerUserIds?.some(id=>id!==p.id),403,'WAGES_FORBIDDEN','Only your own wage rate is available.');
 const ids=p.role==='worker'?[p.id]:query.workerUserIds||null;
 return transaction(p,async db=>(await db.query(`SELECT a.*,a.effective_date::text AS effective_date,w.display_name,w.trade,s.name AS site_name
 FROM vb.worker_wage_agreements a
 JOIN vb.worker_profiles w ON w.organization_id=a.organization_id AND w.site_id=a.site_id AND w.user_id=a.worker_user_id
 JOIN vb.sites s ON s.organization_id=a.organization_id AND s.id=a.site_id
 WHERE a.organization_id=$1 AND a.site_id=$2 AND a.effective_date <= $3::date
 AND ($4::uuid[] IS NULL OR a.worker_user_id=ANY($4::uuid[]))
 ORDER BY a.effective_date DESC,a.version DESC`,[p.organizationId,p.siteId,query.effectiveDate,ids])).rows);
}
