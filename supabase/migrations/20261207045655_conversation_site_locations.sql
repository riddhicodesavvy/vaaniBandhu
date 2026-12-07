-- The existing directory deliberately spans only the actor's active memberships.
-- Keep the same authorization boundary while exposing location metadata in one read.
create function vb.authorized_site_locations(wanted_role text)
returns table(id uuid,name text,timezone text,city text,state text,country text,address text)
language sql stable security definer set search_path=pg_catalog as $$
 select s.id,s.name,s.timezone,s.city,s.state,s.country,s.address
 from vb.sites s
 where s.organization_id=vb.scope_org() and exists(
  select 1 from vb.authorized_workspace_directory() d
  where d.organization_id=s.organization_id and d.site_id=s.id and d.role=wanted_role
 )
$$;
revoke all on function vb.authorized_site_locations(text) from public;
grant execute on function vb.authorized_site_locations(text) to vb_runtime;
