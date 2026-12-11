create table vb.availability_periods (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,worker_user_id uuid not null,
 starts_at timestamptz not null,ends_at timestamptz not null check(ends_at>starts_at),reason text not null,
 cancelled boolean not null default false,version integer not null default 1,created_at timestamptz not null default now(),
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id)
);
create index availability_worker_period on vb.availability_periods(organization_id,site_id,worker_user_id,starts_at,ends_at) where not cancelled;
create table vb.attendance (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,worker_user_id uuid not null,
 work_date date not null,status text not null check(status in ('present','absent')),reported_minutes integer not null check(reported_minutes between 0 and 1440),
 verification text not null default 'self_reported' check(verification in ('self_reported','supervisor_verified')),
 version integer not null default 1,verifier_id uuid references vb.users(id),created_at timestamptz not null default now(),
 unique(organization_id,site_id,worker_user_id,work_date),
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id)
);
create index attendance_site_date on vb.attendance(organization_id,site_id,work_date);
alter table vb.wages add constraint wages_org_site_id_unique unique(organization_id,site_id,id);
create table vb.wage_disputes (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,worker_user_id uuid not null,wage_id uuid not null,
 statement text not null,response text,state text not null default 'open' check(state in ('open','responded')),
 version integer not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(organization_id,site_id,id),foreign key(organization_id,site_id,wage_id) references vb.wages(organization_id,site_id,id),
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id)
);
create index wage_disputes_scope on vb.wage_disputes(organization_id,site_id,worker_user_id,state);
do $$ declare relation text; begin
 foreach relation in array array['availability_periods','attendance','wage_disputes'] loop
 execute format('alter table vb.%I enable row level security',relation);
 execute format('alter table vb.%I force row level security',relation);
 execute format('revoke all on vb.%I from public,anon,authenticated',relation);
 execute format('grant select,insert,update on vb.%I to vb_runtime',relation);
 execute format('create policy p1_workforce_read on vb.%I for select to vb_runtime using (vb.site_role(organization_id,site_id,''contractor'') or (worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,''worker'')))',relation);
 execute format('create policy p1_workforce_insert on vb.%I for insert to vb_runtime with check (vb.site_role(organization_id,site_id,''contractor'') or (worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,''worker'')))',relation);
 execute format('create policy p1_workforce_update on vb.%I for update to vb_runtime using (vb.site_role(organization_id,site_id,''contractor'') or (worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,''worker''))) with check (vb.site_role(organization_id,site_id,''contractor'') or (worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,''worker'')))',relation);
 end loop;
end $$;
-- Workers cannot promote their own attendance or answer their own wage dispute.
create function vb.p1_workforce_guard() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if tg_table_name='attendance' and new.verification='supervisor_verified' then
  if not vb.site_role(new.organization_id,new.site_id,'contractor') or new.verifier_id is distinct from vb.actor() then raise exception 'Supervisor verification required' using errcode='42501'; end if;
 end if;
 if tg_table_name='wage_disputes' then
  if not exists(select 1 from vb.wages w where w.id=new.wage_id and w.organization_id=new.organization_id and w.worker_user_id=new.worker_user_id and w.site_id=new.site_id) then raise exception 'Wage owner mismatch' using errcode='42501';end if;
  if (new.response is not null or new.state<>'open') and not vb.site_role(new.organization_id,new.site_id,'contractor') then raise exception 'Contractor response required' using errcode='42501';end if;
 end if;
 if tg_op='UPDATE' and (new.organization_id<>old.organization_id or new.site_id<>old.site_id or new.worker_user_id<>old.worker_user_id) then raise exception 'Scope immutable' using errcode='42501';end if;
 return new;
end $$;
revoke all on function vb.p1_workforce_guard() from public,anon,authenticated;
create trigger p1_attendance_guard before insert or update on vb.attendance for each row execute function vb.p1_workforce_guard();
create trigger p1_wage_dispute_guard before insert or update on vb.wage_disputes for each row execute function vb.p1_workforce_guard();
-- Service-only reminder projections. No provider credentials or private wage amounts.
create function vb.p1_reminder_candidates(org uuid,kind text) returns table(site_id uuid,recipient_id uuid,record_id uuid,event_type text,event_key text) language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not vb.is_service() then raise exception 'Service required' using errcode='42501';end if;
 if kind='procurement' then return query select p.site_id,m.user_id,p.id,'procurement.review_reminder'::text,'procurement-reminder:'||p.id||':'||p.version||':'||current_date||':'||m.user_id from vb.procurements p join vb.site_memberships m on m.organization_id=p.organization_id and m.site_id=p.site_id and m.role='contractor' and m.status='active' where p.organization_id=org and p.state='under_review' and p.updated_at<now()-interval '30 minutes' limit 100;
 elsif kind='assignments' then return query select t.site_id,a.worker_user_id,t.id,'assignment.pending_reminder'::text,'assignment-reminder:'||a.id||':'||t.version||':'||current_date from vb.task_assignments a join vb.tasks t on t.id=a.task_id where t.organization_id=org and not t.cancelled and a.state='assigned' and a.created_at<now()-interval '2 hours' limit 100;
 elsif kind='materials' then return query select t.site_id,m.user_id,t.id,'materials.shortage_reported'::text,'material-reminder:'||a.id||':'||a.version||':'||current_date||':'||m.user_id from vb.task_assignments a join vb.tasks t on t.id=a.task_id join vb.site_memberships m on m.organization_id=t.organization_id and m.site_id=t.site_id and m.role='contractor' and m.status='active' where t.organization_id=org and not t.cancelled and a.state='blocked' and exists(select 1 from vb.task_events e where e.assignment_id=a.id and e.payload::text ~* 'material|cement|sand|steel|brick') limit 100;
 elsif kind='wages' then return query select d.site_id,m.user_id,d.id,'wage_dispute.pending_update'::text,'dispute-reminder:'||d.id||':'||d.version||':'||current_date||':'||m.user_id from vb.wage_disputes d join vb.site_memberships m on m.organization_id=d.organization_id and m.site_id=d.site_id and m.role='contractor' and m.status='active' where d.organization_id=org and d.state='open' and d.updated_at<now()-interval '1 day' limit 100;
 elsif kind='hospital' then return query select h.site_id,m.user_id,h.id,'handover.acknowledgement_timeout'::text,'handover-reminder:'||h.id||':'||h.version||':'||current_date||':'||m.user_id from vb.hospital_handovers h join vb.site_memberships m on m.organization_id=h.organization_id and m.site_id=h.site_id and m.role='contractor' and m.status='active' where h.organization_id=org and h.acknowledgement='pending' and h.created_at<now()-interval '15 minutes' limit 100;
 else raise exception 'Unsupported reminder kind' using errcode='22023';end if;
end $$;
revoke all on function vb.p1_reminder_candidates(uuid,text) from public,anon,authenticated;
grant execute on function vb.p1_reminder_candidates(uuid,text) to vb_runtime;
