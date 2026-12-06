create policy site_membership_supervisor on vb.site_memberships for select to vb_runtime using(vb.site_role(organization_id,site_id,'contractor'));
create function vb.worker_active(org uuid,site uuid,worker uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select (vb.site_role(org,site,'contractor') or (worker=vb.actor() and vb.site_role(org,site,'worker'))) and exists(
 select 1 from vb.site_memberships m join vb.organization_memberships o using(organization_id,user_id,role)
 where m.organization_id=org and m.site_id=site and m.user_id=worker and m.role='worker' and m.status='active' and o.status='active')
$$;
revoke all on function vb.worker_active(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function vb.worker_active(uuid,uuid,uuid) to vb_runtime;
