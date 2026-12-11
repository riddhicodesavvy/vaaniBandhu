-- Selected-site row policies remain unchanged. This directory exposes only
-- the current active actor's own active workspace memberships and labels.
create function vb.authorized_workspace_directory()
returns table(organization_id uuid,site_id uuid,facility_id uuid,role text,organization_name text,name text,timezone text,display_name text)
language sql stable security definer set search_path=pg_catalog as $$
 select m.organization_id,m.site_id,null::uuid,m.role,o.name,s.name,s.timezone,coalesce(c.display_name,w.display_name,'Team member')
 from vb.site_memberships m join vb.organization_memberships om using(organization_id,user_id,role) join vb.users u on u.id=m.user_id join vb.organizations o on o.id=m.organization_id join vb.sites s on s.id=m.site_id
 left join vb.contractor_profiles c on c.organization_id=m.organization_id and c.site_id=m.site_id and c.user_id=m.user_id and m.role='contractor'
 left join vb.worker_profiles w on w.organization_id=m.organization_id and w.site_id=m.site_id and w.user_id=m.user_id and m.role='worker'
 where m.user_id=vb.actor() and u.status='active' and m.status='active' and om.status='active'
 union all
 select m.organization_id,null::uuid,m.facility_id,m.role,o.name,f.name,'Asia/Kolkata',coalesce(h.display_name,'Team member')
 from vb.facility_memberships m join vb.organization_memberships om using(organization_id,user_id,role) join vb.users u on u.id=m.user_id join vb.organizations o on o.id=m.organization_id join vb.facilities f on f.id=m.facility_id
 left join vb.hospital_profiles h on h.organization_id=m.organization_id and h.facility_id=m.facility_id and h.user_id=m.user_id
 where m.user_id=vb.actor() and u.status='active' and m.status='active' and om.status='active'
$$;
revoke all on function vb.authorized_workspace_directory() from public;
grant execute on function vb.authorized_workspace_directory() to vb_runtime;

create or replace function vb.worker_allocation_conflicts(org uuid, target_site uuid, person uuid, starts timestamptz, ends timestamptz, excluded uuid default null)
returns table(task_id uuid,site_id uuid,site_name text,title text,starts_at timestamptz,ends_at timestamptz,cross_site boolean)
language plpgsql stable security definer set search_path=pg_catalog as $$begin
 if org is distinct from vb.scope_org() or not (vb.site_role(org,target_site,'contractor') or (person=vb.actor() and vb.site_role(org,target_site,'worker'))) then raise exception 'Scope unavailable' using errcode='42501';end if;
 return query select case when permitted.visible then t.id end,case when permitted.visible then t.site_id end,
 case when permitted.visible then s.name end,case when permitted.visible then t.title end,
 case when permitted.visible then t.scheduled_start end,case when permitted.visible then t.scheduled_end end,t.site_id<>target_site
 from vb.task_assignments a join vb.tasks t on t.id=a.task_id join vb.sites s on s.id=t.site_id
 cross join lateral(select exists(select 1 from vb.authorized_workspace_directory() d where d.organization_id=org and d.site_id=t.site_id and (d.role='contractor' or (d.role='worker' and a.worker_user_id=vb.actor()))) visible) permitted
 where a.organization_id=org and a.worker_user_id=person and not t.cancelled and a.state not in ('completed','cancelled') and (excluded is null or t.id<>excluded) and t.scheduled_start<ends and t.scheduled_end>starts;
end$$;
