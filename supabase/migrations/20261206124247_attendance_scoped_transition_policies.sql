drop policy p1_attendance_worker_clockout on vb.attendance;
create policy p1_attendance_worker_clockout on vb.attendance for update to vb_runtime
 using(worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker') and session_state in ('working','on_break') and verification='self_reported')
 with check(worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker') and session_state in ('working','on_break','submitted_for_verification') and verification='self_reported' and verifier_id is null and verified_minutes is null);
create policy attendance_statement_insert on vb.wages for insert to vb_runtime with check(
 vb.site_role(organization_id,site_id,'contractor') and paid_recorded_paise=0 and attendance_id is not null and exists(
 select 1 from vb.attendance a where a.id=attendance_id and a.organization_id=wages.organization_id and a.site_id=wages.site_id and a.worker_user_id=wages.worker_user_id
 and a.worker_user_id<>vb.actor() and a.session_state in ('submitted_for_verification','needs_correction')
 and wages.rate_paise=(a.agreement_snapshot->>'rate_paise')::integer and wages.basis=a.agreement_snapshot->>'basis'
 and wages.overtime_multiplier_bps=(a.agreement_snapshot->>'overtime_multiplier_bps')::integer
 and wages.regular_minutes+wages.overtime_minutes<=a.reported_minutes));
