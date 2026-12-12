import { transaction, type Principal } from './db.ts';
import { scopedRows } from './scoped-read.ts';
import { formatDuration } from '../web/src/services/duration.ts';
import { formatPaise } from '../web/src/services/money.ts';
import type { Locale } from './media.ts';
import type {CalendarPeriod} from './temporal-contract.ts';

export interface AttendanceAdjustmentRecord {
  id: string;
  site_id: string;
  site_name: string;
  worker_user_id: string;
  worker_name: string | null;
  reviewer_id: string;
  reviewer_name: string | null;
  work_date: string | null;
  original_minutes: number;
  revised_minutes: number;
  original_paise: number | null;
  final_paise: number | null;
  adjustment_paise: number | null;
  reason: string;
  review_status: string;
  created_at: string;
}

const noneMsg = {
  en: 'No working-hour reduction or attendance adjustment is recorded for your account.',
  hi: 'आपके खाते के लिए कार्य-घंटों में कोई कटौती या उपस्थिति संशोधन दर्ज नहीं है।',
  bn: 'আপনার অ্যাকাউন্টের জন্য কাজের সময় কমানো বা হাজিরা সংশোধনের কোনো তথ্য নথিভুক্ত নেই।',
  ta: 'உங்கள் கணக்கிற்கு வேலை நேரக் குறைப்பு அல்லது வருகை திருத்தம் எதுவும் பதிவு செய்யப்படவில்லை.',
} as const;

export async function listAttendanceAdjustments(
  p: Principal,
  allSites = true,
  workerUserId?: string,
  options: {workerUserIds?:string[];period?:CalendarPeriod} = {},
): Promise<AttendanceAdjustmentRecord[]> {
  return scopedRows(p, allSites, async (at) =>
    transaction(at, async (db) => {
      const targetWorker = at.role === 'worker' ? at.id : workerUserId || null;
      const sql = `
        SELECT a.id, a.site_id, s.name AS site_name, a.worker_user_id,
               wp.display_name AS worker_name, a.reviewer_id,
               cp.display_name AS reviewer_name,
               att.work_date::text AS work_date,
               a.original_minutes, a.revised_minutes,
               CASE WHEN $7::boolean THEN a.original_paise ELSE NULL END AS original_paise,
               CASE WHEN $7::boolean THEN a.final_paise ELSE NULL END AS final_paise,
               CASE WHEN $7::boolean THEN a.adjustment_paise ELSE NULL END AS adjustment_paise,
               a.reason, a.review_status, a.created_at::text AS created_at
        FROM vb.attendance_adjustments a
        JOIN vb.sites s ON s.id = a.site_id
        LEFT JOIN vb.attendance att ON att.id = a.attendance_id
        LEFT JOIN vb.worker_profiles wp ON wp.organization_id = a.organization_id AND wp.site_id = a.site_id AND wp.user_id = a.worker_user_id
        LEFT JOIN vb.contractor_profiles cp ON cp.organization_id = a.organization_id AND cp.site_id = a.site_id AND cp.user_id = a.reviewer_id
        WHERE a.organization_id = $1 AND a.site_id = $2
          AND ($3::uuid IS NULL OR a.worker_user_id = $3::uuid)
          AND ($4::uuid[] IS NULL OR a.worker_user_id=ANY($4::uuid[]))
          AND ($5::date IS NULL OR att.work_date >= $5::date)
          AND ($6::date IS NULL OR att.work_date <= $6::date)
        ORDER BY a.created_at DESC
        LIMIT 20
      `;
      return (await db.query(sql, [at.organizationId, at.siteId, targetWorker,options.workerUserIds||null,options.period?.from||null,options.period?.to||null,Date.now()/1000-at.authTime<600])).rows.map(row=>({...row,kind:'attendance_adjustment'}));
    }),
  );
}

export async function attendanceAdjustmentRead(
  p: Principal,
  options: { allSites?: boolean; workerUserId?: string;workerUserIds?:string[];period?:CalendarPeriod } = {},
) {
  const rows = await listAttendanceAdjustments(p, options.allSites ?? true, options.workerUserId,options);
  if (!rows.length) {
    return { outputLocale: p.locale, text: noneMsg[p.locale], records: [] };
  }
  const summary = rows
    .slice(0, 5)
    .map((r) => {
      const labels={en:{supervisor:'Supervisor',by:'Reviewed by',reason:'Reason'},hi:{supervisor:'पर्यवेक्षक',by:'समीक्षक',reason:'कारण'},bn:{supervisor:'তত্ত্বাবধায়ক',by:'পর্যালোচক',reason:'কারণ'},ta:{supervisor:'மேற்பார்வையாளர்',by:'மதிப்பாய்வாளர்',reason:'காரணம்'}}[p.locale];
      const by = r.reviewer_name || labels.supervisor;
      const orig = formatDuration(r.original_minutes, p.locale);
      const rev = formatDuration(r.revised_minutes, p.locale);
      const amt = r.final_paise != null ? ` (${formatPaise(r.final_paise, p.locale)})` : '';
      return `${r.work_date || r.created_at.slice(0, 10)} · ${r.site_name}: ${orig} → ${rev}${amt}. ${labels.by}: ${by}. ${labels.reason}: ${r.reason}`;
    })
    .join('; ');
  return { outputLocale: p.locale as Locale, text: summary, records: rows };
}
