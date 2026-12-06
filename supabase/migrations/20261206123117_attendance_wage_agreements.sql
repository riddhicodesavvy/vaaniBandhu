-- Append-only reusable worker agreements. Existing wages/wage_versions remain statements.
create table vb.worker_wage_agreements (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null,site_id uuid not null,worker_user_id uuid not null,
 version integer not null check(version>0),basis text not null check(basis in ('hourly','daily','task')),
 rate_paise integer not null check(rate_paise>=0),currency text not null check(currency='INR'),
 standard_day_minutes integer not null check(standard_day_minutes between 1 and 1440),overtime_multiplier_bps integer not null check(overtime_multiplier_bps between 10000 and 30000),
 paid_breaks boolean not null, effective_date date not null,status text not null default 'active' check(status='active'),
 agreed_task_id uuid,actor_id uuid not null references vb.users(id),original_text text not null,created_at timestamptz not null default now(),
 unique(organization_id,site_id,worker_user_id,version),unique(organization_id,site_id,id),
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id),
 foreign key(organization_id,site_id,agreed_task_id) references vb.tasks(organization_id,site_id,id),check((basis='task')=(agreed_task_id is not null))
);
create index worker_agreement_effective on vb.worker_wage_agreements(organization_id,site_id,worker_user_id,effective_date desc,version desc);
alter table vb.attendance drop constraint attendance_session_state_check;
alter table vb.attendance add constraint attendance_session_state_check check(session_state in ('working','on_break','submitted_for_verification','verified','needs_correction','rejected'));
alter table vb.attendance add column agreement_id uuid references vb.worker_wage_agreements(id),add column agreement_snapshot jsonb,add column original_calculated_paise bigint;
drop index vb.attendance_one_active_session_idx;
create unique index attendance_one_active_session_idx on vb.attendance(worker_user_id) where session_state in ('working','on_break');
create table vb.attendance_events (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,worker_user_id uuid not null,
 attendance_id uuid not null references vb.attendance(id),actor_id uuid not null references vb.users(id),
 kind text not null check(kind in ('start','pause','resume','finish','review')),occurred_at timestamptz not null default now(),snapshot jsonb not null
);
create index attendance_events_session on vb.attendance_events(attendance_id,occurred_at,id);
create table vb.attendance_adjustments (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,worker_user_id uuid not null,
 attendance_id uuid not null references vb.attendance(id),reviewer_id uuid not null references vb.users(id),
 original_minutes integer not null,revised_minutes integer not null check(revised_minutes>=0 and revised_minutes<=original_minutes),
 original_paise bigint,final_paise bigint,adjustment_paise bigint,category text not null check(category='unrecorded_non_working_time'),
 reason text not null check(length(trim(reason))>=5),original_text text not null,agreement_snapshot jsonb,review_status text not null,created_at timestamptz not null default now()
);
create index attendance_adjustments_session on vb.attendance_adjustments(attendance_id,created_at);
alter table vb.wage_allocations add column attendance_id uuid references vb.attendance(id);
create unique index attendance_allocation_once on vb.wage_allocations(attendance_id) where attendance_id is not null;
alter table vb.wages add column attendance_id uuid references vb.attendance(id);
create unique index attendance_wage_once on vb.wages(attendance_id) where attendance_id is not null;
-- Existing dispute workflow can refer to an attendance allocation even before a wage is approved.
alter table vb.wage_disputes alter column wage_id drop not null;
alter table vb.wage_disputes add column attendance_id uuid references vb.attendance(id);
alter table vb.wage_disputes add constraint dispute_subject check(wage_id is not null or attendance_id is not null);
do $$declare t text;begin foreach t in array array['worker_wage_agreements','attendance_events','attendance_adjustments'] loop
 execute format('alter table vb.%I enable row level security',t);
 execute format('alter table vb.%I force row level security',t);
 execute format('revoke all on vb.%I from public,anon,authenticated,vb_runtime',t);
 execute format('grant select,insert on vb.%I to vb_runtime',t);
 execute format('create policy scoped_read on vb.%I for select to vb_runtime using (vb.site_role(organization_id,site_id,''contractor'') or (worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,''worker'')))',t);
 execute format('create trigger committed_change after insert on vb.%I for each statement execute function vb.notify_committed_change()',t);
 end loop;end$$;
create policy agreement_insert on vb.worker_wage_agreements for insert to vb_runtime with check(actor_id=vb.actor() and vb.site_role(organization_id,site_id,'contractor'));
create policy adjustment_insert on vb.attendance_adjustments for insert to vb_runtime with check(reviewer_id=vb.actor() and worker_user_id<>vb.actor() and vb.site_role(organization_id,site_id,'contractor') and exists(select 1 from vb.attendance a where a.id=attendance_id and a.worker_user_id=attendance_adjustments.worker_user_id and a.organization_id=attendance_adjustments.organization_id and a.site_id=attendance_adjustments.site_id));
create policy attendance_event_insert on vb.attendance_events for insert to vb_runtime with check(actor_id=vb.actor() and exists(select 1 from vb.attendance a where a.id=attendance_id and a.worker_user_id=attendance_events.worker_user_id and a.organization_id=attendance_events.organization_id and a.site_id=attendance_events.site_id) and (vb.site_role(organization_id,site_id,'contractor') or worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker')));
-- Guard direct runtime SQL as well as typed actions; historical clock and payable evidence is immutable.
create or replace function vb.p1_workforce_guard() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if tg_table_name='attendance' then
  if new.verification='supervisor_verified' and (not vb.site_role(new.organization_id,new.site_id,'contractor') or new.verifier_id is distinct from vb.actor() or new.worker_user_id=vb.actor()) then raise exception 'Supervisor verification required' using errcode='42501';end if;
  if tg_op='UPDATE' then
   if old.session_state in ('verified','rejected') then raise exception 'Verified attendance is immutable; authorized correction required' using errcode='42501';end if;
   if new.clock_in_at is distinct from old.clock_in_at or old.clock_out_at is not null and (new.clock_out_at,new.reported_minutes,new.break_minutes,new.agreement_snapshot,new.original_calculated_paise) is distinct from (old.clock_out_at,old.reported_minutes,old.break_minutes,old.agreement_snapshot,old.original_calculated_paise) then raise exception 'Original attendance evidence is immutable' using errcode='42501';end if;
   if not vb.site_role(new.organization_id,new.site_id,'contractor') then
    if not ((old.session_state='working' and new.session_state in ('on_break','submitted_for_verification')) or (old.session_state='on_break' and new.session_state in ('working','submitted_for_verification'))) or new.verification<>'self_reported' or new.verifier_id is not null or new.verified_minutes is not null then raise exception 'Invalid worker attendance transition' using errcode='42501';end if;
   end if;
  end if;
 end if;
 if tg_table_name='wage_disputes' then
  if new.wage_id is not null and not exists(select 1 from vb.wages w where w.id=new.wage_id and w.organization_id=new.organization_id and w.worker_user_id=new.worker_user_id and w.site_id=new.site_id) then raise exception 'Wage owner mismatch' using errcode='42501';end if;
  if new.attendance_id is not null and not exists(select 1 from vb.attendance a where a.id=new.attendance_id and a.organization_id=new.organization_id and a.site_id=new.site_id and a.worker_user_id=new.worker_user_id) then raise exception 'Attendance owner mismatch' using errcode='42501';end if;
  if (new.response is not null or new.state<>'open') and not vb.site_role(new.organization_id,new.site_id,'contractor') then raise exception 'Contractor response required' using errcode='42501';end if;
 end if;
 if tg_op='UPDATE' and (new.organization_id,new.site_id,new.worker_user_id) is distinct from (old.organization_id,old.site_id,old.worker_user_id) then raise exception 'Scope immutable' using errcode='42501';end if;
 return new;
end $$;
-- Enforce immutable finalized amounts through existing statement correction workflow.
create function vb.attendance_wage_guard() returns trigger language plpgsql set search_path=pg_catalog as $$begin
 if old.attendance_id is not null and (new.rate_paise,new.regular_minutes,new.overtime_minutes,new.overtime_multiplier_bps,new.basis,new.attendance_id) is distinct from (old.rate_paise,old.regular_minutes,old.overtime_minutes,old.overtime_multiplier_bps,old.basis,old.attendance_id) then raise exception 'Attendance statement correction requires attendance review' using errcode='42501';end if;return new;end$$;
revoke all on function vb.attendance_wage_guard() from public,anon,authenticated;
create trigger attendance_statement_guard before update on vb.wages for each row execute function vb.attendance_wage_guard();
