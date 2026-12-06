create or replace function vb.p1_workforce_guard() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if tg_table_name='attendance' then
  if new.verification='supervisor_verified' then
   if not vb.site_role(new.organization_id,new.site_id,'contractor') or new.verifier_id is distinct from vb.actor() then raise exception 'Supervisor verification required' using errcode='42501';end if;
  elsif new.verifier_id is not null then raise exception 'Self-report has no verifier' using errcode='42501';end if;
 elsif tg_table_name='wage_disputes' then
  if not exists(select 1 from vb.wages w where w.id=new.wage_id and w.organization_id=new.organization_id and w.worker_user_id=new.worker_user_id and w.site_id=new.site_id) then raise exception 'Wage owner mismatch' using errcode='42501';end if;
  if (new.response is not null or new.state<>'open') and not vb.site_role(new.organization_id,new.site_id,'contractor') then raise exception 'Contractor response required' using errcode='42501';end if;
  if tg_op='UPDATE' and new.wage_id<>old.wage_id then raise exception 'Wage reference immutable' using errcode='42501';end if;
 end if;
 if tg_op='UPDATE' and (new.organization_id<>old.organization_id or new.site_id<>old.site_id or new.worker_user_id<>old.worker_user_id) then raise exception 'Scope immutable' using errcode='42501';end if;
 return new;
end $$;
drop policy p1_workforce_insert on vb.attendance;
drop policy p1_workforce_update on vb.attendance;
create policy p1_attendance_report on vb.attendance for insert to vb_runtime with check(worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker'));
create policy p1_attendance_verify on vb.attendance for update to vb_runtime using(vb.site_role(organization_id,site_id,'contractor')) with check(vb.site_role(organization_id,site_id,'contractor'));
drop policy p1_workforce_insert on vb.wage_disputes;
drop policy p1_workforce_update on vb.wage_disputes;
create policy p1_dispute_open on vb.wage_disputes for insert to vb_runtime with check(worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker'));
create policy p1_dispute_reply on vb.wage_disputes for update to vb_runtime using(vb.site_role(organization_id,site_id,'contractor')) with check(vb.site_role(organization_id,site_id,'contractor'));
