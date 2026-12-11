-- Configure standard INR 100/hour (10000 paise) effective-dated wage agreements
-- for active workers lacking an agreement, without altering historical wages.
INSERT INTO vb.worker_wage_agreements (
  organization_id, site_id, worker_user_id, version, basis, rate_paise, currency,
  standard_day_minutes, overtime_multiplier_bps, paid_breaks, effective_date,
  actor_id, original_text
)
SELECT
  wp.organization_id,
  wp.site_id,
  wp.user_id,
  1,
  'hourly',
  10000,
  'INR',
  480,
  20000,
  false,
  DATE '2026-12-01',
  COALESCE(
    (SELECT sm.user_id FROM vb.site_memberships sm
     WHERE sm.organization_id = wp.organization_id AND sm.site_id = wp.site_id AND sm.role = 'contractor' AND sm.status = 'active'
     ORDER BY sm.user_id LIMIT 1),
    wp.user_id
  ),
  'Standard hourly wage agreement (INR 100/hour)'
FROM vb.worker_profiles wp
JOIN vb.site_memberships m
  ON m.organization_id = wp.organization_id AND m.site_id = wp.site_id AND m.user_id = wp.user_id AND m.status = 'active'
WHERE NOT EXISTS (
  SELECT 1 FROM vb.worker_wage_agreements a
  WHERE a.organization_id = wp.organization_id AND a.site_id = wp.site_id AND a.worker_user_id = wp.user_id
)
ON CONFLICT DO NOTHING;

-- Targeted composite/partial indexes for hot attendance and assignment reads
CREATE INDEX IF NOT EXISTS attendance_org_site_date_idx
  ON vb.attendance (organization_id, site_id, work_date DESC);

CREATE INDEX IF NOT EXISTS task_assignments_task_worker_idx
  ON vb.task_assignments (task_id, worker_user_id);
