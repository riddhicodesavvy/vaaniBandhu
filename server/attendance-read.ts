import {transaction,type Principal} from './db.ts';
import {demoListQuery} from './demo-state.ts';
import type {CalendarPeriod} from './temporal-contract.ts';

/** Attendance-only projection. This path never loads wages, rates or disputes. */
export async function attendanceRecordsTyped(p:Principal,query:{period:CalendarPeriod;workerUserIds?:string[];states?:string[];attendanceId?:string}){
 const rows=await transaction(p,async db=>(await demoListQuery(db,p,`SELECT a.id,a.version,a.organization_id,a.site_id,a.worker_user_id,a.work_date::text,
 a.status,a.verification,CASE WHEN a.verification='supervisor_verified' AND a.session_state='submitted_for_verification' THEN 'verified' ELSE a.session_state END AS session_state,
 a.reported_minutes,a.verified_minutes,a.clock_in_at,a.clock_out_at,a.break_minutes,
 w.display_name,w.trade,s.name AS site_name
 FROM vb.attendance a JOIN vb.worker_profiles w ON w.organization_id=a.organization_id AND w.site_id=a.site_id AND w.user_id=a.worker_user_id
 JOIN vb.sites s ON s.id=a.site_id AND s.organization_id=a.organization_id
 WHERE a.organization_id=$1 AND a.site_id=$2 AND a.work_date BETWEEN $3::date AND $4::date
 AND ($5::uuid[] IS NULL OR a.worker_user_id=ANY($5::uuid[]))
 AND ($6::text[] IS NULL OR (CASE WHEN a.verification='supervisor_verified' AND a.session_state='submitted_for_verification' THEN 'verified' ELSE a.session_state END)=ANY($6::text[]))
 AND ($7::uuid IS NULL OR a.id=$7::uuid)
 ORDER BY a.work_date DESC,a.created_at DESC`,[p.organizationId,p.siteId,query.period.from,query.period.to,query.workerUserIds||null,query.states?.length?query.states:null,query.attendanceId||null])).rows);
 return rows.map(row=>({...row,kind:'attendance_record'}));
}
