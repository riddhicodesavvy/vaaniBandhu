create table vb.leave_requests (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,worker_user_id uuid not null,
 scope text not null default 'site' check(scope in ('site','organization')),
 starts_at timestamptz not null,ends_at timestamptz not null check(ends_at>starts_at),
 duration_kind text not null check(duration_kind in ('full_day','partial_day')),
 reason text not null,original_text text not null,locale text not null check(locale in ('en','hi','bn','ta')),
 state text not null default 'pending' check(state in ('pending','clarification_requested','approved','rejected','cancelled')),
 version integer not null default 1,reviewer_id uuid references vb.users(id),reviewed_at timestamptz,response text,
 created_at timestamptz not null default now(),
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id)
);
create index leave_worker_overlap on vb.leave_requests(organization_id,worker_user_id,starts_at,ends_at) where state in ('pending','approved','clarification_requested');
create table vb.leave_events (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,
 leave_id uuid not null references vb.leave_requests(id),actor_id uuid not null references vb.users(id),
 state text not null,snapshot jsonb not null,created_at timestamptz not null default now()
);
create table vb.wage_allocations (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,worker_user_id uuid not null,
 period text not null,wage_id uuid references vb.wages(id),wage_version integer,
 task_ids jsonb not null default '[]',state text not null default 'needs_review' check(state in ('needs_review','pending','approved','rejected')),
 evidence jsonb not null default '{}',earned_paise bigint,paid_recorded_paise bigint,version integer not null default 1,
 reviewer_id uuid references vb.users(id),reviewed_at timestamptz,created_at timestamptz not null default now(),
 unique(organization_id,site_id,worker_user_id,period),
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id)
);
create table vb.wage_allocation_events (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,
 allocation_id uuid not null references vb.wage_allocations(id),actor_id uuid not null references vb.users(id),
 state text not null,snapshot jsonb not null,created_at timestamptz not null default now()
);
do $$declare t text;begin foreach t in array array['leave_requests','leave_events','wage_allocations','wage_allocation_events'] loop
 execute format('alter table vb.%I enable row level security',t);
 execute format('alter table vb.%I force row level security',t);
 execute format('revoke all on vb.%I from public,anon,authenticated,vb_runtime',t);
 execute format('grant select,insert on vb.%I to vb_runtime',t);
 execute format('create trigger committed_change after insert or update on vb.%I for each statement execute function vb.notify_committed_change()',t);
 end loop;end$$;
grant update on vb.leave_requests,vb.wage_allocations to vb_runtime;
create policy leave_read on vb.leave_requests for select to vb_runtime using(vb.can_site(organization_id,site_id) and (worker_user_id=vb.actor() or vb.site_role(organization_id,site_id,'contractor')));
create policy leave_insert on vb.leave_requests for insert to vb_runtime with check(worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker') and state='pending' and version=1 and reviewer_id is null);
create policy leave_update on vb.leave_requests for update to vb_runtime using(vb.can_site(organization_id,site_id) and (worker_user_id=vb.actor() or vb.site_role(organization_id,site_id,'contractor'))) with check(vb.can_site(organization_id,site_id) and (worker_user_id=vb.actor() or vb.site_role(organization_id,site_id,'contractor')));
create policy leave_events_read on vb.leave_events for select to vb_runtime using(exists(select 1 from vb.leave_requests r where r.id=leave_id));
create policy leave_events_insert on vb.leave_events for insert to vb_runtime with check(actor_id=vb.actor() and exists(select 1 from vb.leave_requests r where r.id=leave_id and r.organization_id=leave_events.organization_id and r.site_id=leave_events.site_id));
create policy allocations_read on vb.wage_allocations for select to vb_runtime using(vb.can_site(organization_id,site_id) and (worker_user_id=vb.actor() or vb.site_role(organization_id,site_id,'contractor')));
create policy allocations_insert on vb.wage_allocations for insert to vb_runtime with check(vb.can_site(organization_id,site_id) and (worker_user_id=vb.actor() or vb.site_role(organization_id,site_id,'contractor')));
create policy allocations_update on vb.wage_allocations for update to vb_runtime using(vb.can_site(organization_id,site_id) and (worker_user_id=vb.actor() or vb.site_role(organization_id,site_id,'contractor'))) with check(vb.can_site(organization_id,site_id) and (worker_user_id=vb.actor() or vb.site_role(organization_id,site_id,'contractor')));
create policy allocation_events_read on vb.wage_allocation_events for select to vb_runtime using(exists(select 1 from vb.wage_allocations a where a.id=allocation_id));
create policy allocation_events_append on vb.wage_allocation_events for insert to vb_runtime with check(actor_id=vb.actor() and exists(select 1 from vb.wage_allocations a where a.id=allocation_id and a.organization_id=wage_allocation_events.organization_id and a.site_id=wage_allocation_events.site_id));

-- Boolean cross-site blocker. The helper discloses no private leave reason or site.
create function vb.worker_on_approved_leave(org uuid,target_site uuid,person uuid,starts timestamptz,ends timestamptz)
returns boolean language plpgsql stable security definer set search_path=pg_catalog as $$begin
 if org is distinct from vb.scope_org() or not (vb.site_role(org,target_site,'contractor') or (person=vb.actor() and vb.site_role(org,target_site,'worker'))) then raise exception 'Scope unavailable' using errcode='42501';end if;
 return exists(select 1 from vb.leave_requests r where r.organization_id=org and r.worker_user_id=person and r.state='approved' and (r.scope='organization' or r.site_id=target_site) and r.starts_at<ends and r.ends_at>starts);
end$$;
revoke all on function vb.worker_on_approved_leave(uuid,uuid,uuid,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function vb.worker_on_approved_leave(uuid,uuid,uuid,timestamptz,timestamptz) to vb_runtime;
create function vb.guard_leave_allocation() returns trigger language plpgsql security definer set search_path=pg_catalog as $$declare t vb.tasks;person uuid;begin
 if TG_TABLE_NAME='task_assignments' then
 if new.state in ('completed','cancelled') then return new;end if;select * into t from vb.tasks where id=new.task_id;
 for person in select new.worker_user_id loop
 perform pg_advisory_xact_lock(hashtextextended(t.organization_id::text||':'||person::text,0));
 if not t.cancelled and exists(select 1 from vb.leave_requests r where r.organization_id=t.organization_id and r.worker_user_id=person and r.state='approved' and (r.scope='organization' or r.site_id=t.site_id) and r.starts_at<t.scheduled_end and r.ends_at>t.scheduled_start) then raise exception 'WORKER_ON_APPROVED_LEAVE' using errcode='23514';end if;end loop;
 else
 if new.cancelled or (new.scheduled_start,new.scheduled_end) is not distinct from (old.scheduled_start,old.scheduled_end) then return new;end if;
 for person in select a.worker_user_id from vb.task_assignments a where a.task_id=new.id and a.state not in ('completed','cancelled') order by a.worker_user_id loop
 perform pg_advisory_xact_lock(hashtextextended(new.organization_id::text||':'||person::text,0));
 if exists(select 1 from vb.leave_requests r where r.organization_id=new.organization_id and r.worker_user_id=person and r.state='approved' and (r.scope='organization' or r.site_id=new.site_id) and r.starts_at<new.scheduled_end and r.ends_at>new.scheduled_start) then raise exception 'WORKER_ON_APPROVED_LEAVE' using errcode='23514';end if;end loop;end if;return new;
end$$;
revoke all on function vb.guard_leave_allocation() from public,anon,authenticated;
create trigger leave_insert_guard before insert on vb.task_assignments for each row execute function vb.guard_leave_allocation();
create trigger leave_schedule_guard before update of scheduled_start,scheduled_end on vb.tasks for each row execute function vb.guard_leave_allocation();

create function vb.guard_leave_review() returns trigger language plpgsql security definer set search_path=pg_catalog as $$begin
 perform pg_advisory_xact_lock(hashtextextended(new.organization_id::text||':'||new.worker_user_id::text,0));
 if TG_OP='UPDATE' then
 if (new.organization_id,new.site_id,new.worker_user_id,new.scope,new.starts_at,new.ends_at,new.reason,new.original_text,new.locale,new.created_at) is distinct from (old.organization_id,old.site_id,old.worker_user_id,old.scope,old.starts_at,old.ends_at,old.reason,old.original_text,old.locale,old.created_at) then raise exception 'LEAVE_APPLICATION_IMMUTABLE' using errcode='42501';end if;
 if not vb.site_role(new.organization_id,new.site_id,'contractor') and not (new.worker_user_id=vb.actor() and old.state in ('pending','clarification_requested') and new.state='cancelled') then raise exception 'LEAVE_REVIEW_FORBIDDEN' using errcode='42501';end if;
 end if;
 if new.state in ('pending','approved','clarification_requested') and exists(select 1 from vb.leave_requests r where r.organization_id=new.organization_id and r.worker_user_id=new.worker_user_id and r.id<>new.id and r.state in ('pending','approved','clarification_requested') and (r.scope='organization' or new.scope='organization' or r.site_id=new.site_id) and r.starts_at<new.ends_at and r.ends_at>new.starts_at) then raise exception 'LEAVE_ALREADY_REQUESTED' using errcode='23514';end if;
 return new;end$$;
revoke all on function vb.guard_leave_review() from public,anon,authenticated;
create trigger leave_review_guard before insert or update on vb.leave_requests for each row execute function vb.guard_leave_review();
create function vb.guard_wage_approval() returns trigger language plpgsql set search_path=pg_catalog as $$begin
 if not vb.site_role(new.organization_id,new.site_id,'contractor') and (
 (TG_OP='INSERT' and new.state in ('approved','rejected')) or
 (TG_OP='UPDATE' and (new.state in ('approved','rejected') and new.state is distinct from old.state or old.state='approved' and (new.state,new.earned_paise,new.paid_recorded_paise,new.wage_id,new.wage_version,new.evidence) is distinct from (old.state,old.earned_paise,old.paid_recorded_paise,old.wage_id,old.wage_version,old.evidence)))) then raise exception 'WAGE_APPROVAL_FORBIDDEN' using errcode='42501';end if;
 return new;end$$;
revoke all on function vb.guard_wage_approval() from public,anon,authenticated;
create trigger wage_approval_guard before insert or update on vb.wage_allocations for each row execute function vb.guard_wage_approval();
