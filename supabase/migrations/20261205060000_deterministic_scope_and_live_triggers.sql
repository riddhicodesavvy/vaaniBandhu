-- Deterministic primary-site ordering in authorized workspace directory and
-- complete live_change_hint triggers for P0/P1 synchronized state.
create or replace function vb.authorized_workspace_directory()
returns table(organization_id uuid,site_id uuid,facility_id uuid,role text,organization_name text,name text,timezone text,display_name text)
language sql stable security definer set search_path=pg_catalog as $$
 select organization_id,site_id,facility_id,role,organization_name,name,timezone,display_name from (
  select m.organization_id,m.site_id,null::uuid as facility_id,m.role,o.name as organization_name,s.name,s.timezone,coalesce(c.display_name,w.display_name,'Team member') as display_name,(s.default_facility_id is null) as secondary,0 as kind_rank
  from vb.site_memberships m join vb.organization_memberships om using(organization_id,user_id,role) join vb.users u on u.id=m.user_id join vb.organizations o on o.id=m.organization_id join vb.sites s on s.id=m.site_id
  left join vb.contractor_profiles c on c.organization_id=m.organization_id and c.site_id=m.site_id and c.user_id=m.user_id and m.role='contractor'
  left join vb.worker_profiles w on w.organization_id=m.organization_id and w.site_id=m.site_id and w.user_id=m.user_id and m.role='worker'
  where m.user_id=vb.actor() and u.status='active' and m.status='active' and om.status='active'
  union all
  select m.organization_id,null::uuid as site_id,m.facility_id,m.role,o.name as organization_name,f.name,'Asia/Kolkata',coalesce(h.display_name,'Team member') as display_name,true as secondary,1 as kind_rank
  from vb.facility_memberships m join vb.organization_memberships om using(organization_id,user_id,role) join vb.users u on u.id=m.user_id join vb.organizations o on o.id=m.organization_id join vb.facilities f on f.id=m.facility_id
  left join vb.hospital_profiles h on h.organization_id=m.organization_id and h.facility_id=m.facility_id and h.user_id=m.user_id
  where m.user_id=vb.actor() and u.status='active' and m.status='active' and om.status='active'
 ) entries
 order by kind_rank, secondary, organization_id, name, site_id, facility_id
$$;

do $$declare relation text;begin
 foreach relation in array array['safety_clearances','safety_assessments','completion_photos','attendance','wage_disputes','wages','materials','procurements','handover_transfers','incident_people'] loop
  if not exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='vb' and c.relname=relation and t.tgname='live_change_hint') then
   execute format('create trigger live_change_hint after insert or update or delete on vb.%I for each statement execute function vb.notify_committed_change()',relation);
  end if;
 end loop;
end$$;

