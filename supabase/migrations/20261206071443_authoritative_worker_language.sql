-- Preserve all existing directory scope predicates; account locale is authoritative.
create or replace function vb.authorized_worker_directory() returns setof vb.worker_profiles language sql stable security definer set search_path=pg_catalog as $$
 select (jsonb_populate_record(w,jsonb_build_object('locale',u.locale))).* from vb.worker_profiles w
 join vb.site_memberships m on m.organization_id=w.organization_id and m.site_id=w.site_id and m.user_id=w.user_id and m.role='worker'
 join vb.organization_memberships om on om.organization_id=m.organization_id and om.user_id=m.user_id and om.role=m.role
 join vb.users u on u.id=w.user_id
 where w.organization_id=vb.scope_org() and m.status='active' and om.status='active' and u.status='active'
 and exists(select 1 from vb.authorized_workspace_directory() d where d.organization_id=w.organization_id and d.site_id=w.site_id and d.role='contractor')
$$;
revoke all on function vb.authorized_worker_directory() from public;
grant execute on function vb.authorized_worker_directory() to vb_runtime;
