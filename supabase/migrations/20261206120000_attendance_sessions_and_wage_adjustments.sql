ALTER TABLE vb.attendance
 ADD COLUMN IF NOT EXISTS session_state text NOT NULL DEFAULT 'submitted_for_verification' CHECK (session_state IN ('working','submitted_for_verification','verified','needs_correction','rejected')),
 ADD COLUMN IF NOT EXISTS clock_in_at timestamptz,
 ADD COLUMN IF NOT EXISTS clock_out_at timestamptz,
 ADD COLUMN IF NOT EXISTS shift_id uuid REFERENCES vb.work_shifts(id),
 ADD COLUMN IF NOT EXISTS late_minutes integer NOT NULL DEFAULT 0 CHECK (late_minutes >= 0),
 ADD COLUMN IF NOT EXISTS break_minutes integer NOT NULL DEFAULT 0 CHECK (break_minutes >= 0),
 ADD COLUMN IF NOT EXISTS verified_minutes integer CHECK (verified_minutes IS NULL OR (verified_minutes >= 0 AND verified_minutes <= 1440)),
 ADD COLUMN IF NOT EXISTS review_reason text,
 ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
 ADD COLUMN IF NOT EXISTS is_manual_claim boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS attendance_one_active_session_idx ON vb.attendance (organization_id, worker_user_id) WHERE session_state = 'working';

DROP POLICY IF EXISTS p1_attendance_worker_clockout ON vb.attendance;
CREATE POLICY p1_attendance_worker_clockout ON vb.attendance FOR UPDATE
 USING (worker_user_id = vb.actor() AND vb.site_role(organization_id, site_id, 'worker') AND session_state = 'working' AND verification = 'self_reported')
 WITH CHECK (worker_user_id = vb.actor() AND vb.site_role(organization_id, site_id, 'worker') AND session_state = 'submitted_for_verification' AND verification = 'self_reported' AND verifier_id IS NULL);

ALTER TABLE vb.wage_allocations
 ADD COLUMN IF NOT EXISTS adjustment_reason text,
 ADD COLUMN IF NOT EXISTS adjusted_minutes integer CHECK (adjusted_minutes IS NULL OR (adjusted_minutes >= 0 AND adjusted_minutes <= 1440)),
 ADD COLUMN IF NOT EXISTS original_earned_paise bigint;
