-- Return only conflict evidence the caller may read. Hidden allocations still
-- prevent double booking, without disclosing their IDs, names or schedules.
create function vb.worker_allocation_conflicts(org uuid, target_site uuid, person uuid, starts timestamptz, ends timestamptz, excluded uuid default null)
returns table(task_id uuid,site_id uuid,site_name text,title text,starts_at timestamptz,ends_at timestamptz,cross_site boolean)
language plpgsql stable security definer set search_path=pg_catalog as $$begin
 if org is distinct from vb.scope_org() or not (vb.site_role(org,target_site,'contractor') or (person=vb.actor() and vb.site_role(org,target_site,'worker'))) then raise exception 'Scope unavailable' using errcode='42501';end if;
 return query select case when vb.can_task(org,t.id) then t.id end,case when vb.can_task(org,t.id) then t.site_id end,
 case when vb.can_task(org,t.id) then s.name end,case when vb.can_task(org,t.id) then t.title end,
 case when vb.can_task(org,t.id) then t.scheduled_start end,case when vb.can_task(org,t.id) then t.scheduled_end end,t.site_id<>target_site
 from vb.task_assignments a join vb.tasks t on t.id=a.task_id join vb.sites s on s.id=t.site_id
 where a.organization_id=org and a.worker_user_id=person and not t.cancelled and a.state not in ('completed','cancelled') and (excluded is null or t.id<>excluded) and t.scheduled_start<ends and t.scheduled_end>starts;
end$$;
revoke all on function vb.worker_allocation_conflicts(uuid,uuid,uuid,timestamptz,timestamptz,uuid) from public;
grant execute on function vb.worker_allocation_conflicts(uuid,uuid,uuid,timestamptz,timestamptz,uuid) to vb_runtime;

-- Defense in depth: serialize allocation even when another authorized path
-- bypasses the application recommendation. Schedule updates lock all workers
-- in UUID order. No existing row is rewritten by this migration.
create function vb.guard_worker_allocation() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare t vb.tasks; w uuid; begin
 if TG_TABLE_NAME='task_assignments' then
  if new.state in ('cancelled','completed') then return new;end if;
  select * into t from vb.tasks where id=new.task_id;
  if t.cancelled then return new;end if;
  perform pg_advisory_xact_lock(hashtextextended(new.organization_id::text||':'||new.worker_user_id::text,0));
  if exists(select 1 from vb.task_assignments a join vb.tasks x on x.id=a.task_id where a.organization_id=new.organization_id and a.worker_user_id=new.worker_user_id and a.id<>new.id and a.task_id<>new.task_id and a.state not in ('completed','cancelled') and not x.cancelled and x.scheduled_start<t.scheduled_end and x.scheduled_end>t.scheduled_start) then raise exception 'WORKER_ALLOCATION_CONFLICT' using errcode='23514';end if;
 else
  if new.cancelled or (new.scheduled_start,new.scheduled_end) is not distinct from (old.scheduled_start,old.scheduled_end) then return new;end if;
  for w in select a.worker_user_id from vb.task_assignments a where a.task_id=new.id and a.state not in ('completed','cancelled') order by a.worker_user_id loop
   perform pg_advisory_xact_lock(hashtextextended(new.organization_id::text||':'||w::text,0));
   if exists(select 1 from vb.task_assignments a join vb.tasks x on x.id=a.task_id where a.organization_id=new.organization_id and a.worker_user_id=w and a.task_id<>new.id and a.state not in ('completed','cancelled') and not x.cancelled and x.scheduled_start<new.scheduled_end and x.scheduled_end>new.scheduled_start) then raise exception 'WORKER_ALLOCATION_CONFLICT' using errcode='23514';end if;
  end loop;
 end if;return new;
end$$;
revoke all on function vb.guard_worker_allocation() from public;
create trigger allocation_insert_guard before insert on vb.task_assignments for each row execute function vb.guard_worker_allocation();
create trigger allocation_schedule_guard before update of scheduled_start,scheduled_end on vb.tasks for each row execute function vb.guard_worker_allocation();

-- A commit hint contains no row IDs or private data. The backend independently
-- rechecks each subscriber's RLS-visible state before sending invalidations.
create function vb.notify_committed_change() returns trigger language plpgsql set search_path=pg_catalog as $$begin perform pg_notify('vb_changed','');return null;end$$;
do $$declare relation text;begin foreach relation in array array['tasks','task_assignments','task_versions','task_requests','task_messages','clarification_requests','availability_periods','work_shifts','worker_profiles','outbox','incidents','hospital_handovers'] loop
 execute format('create trigger live_change_hint after insert or update or delete on vb.%I for each statement execute function vb.notify_committed_change()',relation);
end loop;end$$;
