-- Preserve the existing private authorization helper and its caller scope.
-- A disabled identity cannot remain an active worker through old memberships.
create or replace function vb.worker_active(org uuid,site uuid,worker uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select (vb.site_role(org,site,'contractor') or (worker=vb.actor() and vb.site_role(org,site,'worker'))) and exists(
  select 1 from vb.site_memberships m
  join vb.organization_memberships o using(organization_id,user_id,role)
  join vb.users u on u.id=m.user_id
  where m.organization_id=org and m.site_id=site and m.user_id=worker
   and m.role='worker' and m.status='active' and o.status='active' and u.status='active'
 )
$$;
revoke all on function vb.worker_active(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function vb.worker_active(uuid,uuid,uuid) to vb_runtime;

-- Identity and membership changes invalidate derived views after commit.
do $$declare relation text;begin
 foreach relation in array array['users','site_memberships','organization_memberships','facility_memberships'] loop
  if not exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='vb' and c.relname=relation and t.tgname='live_change_hint') then
   execute format('create trigger live_change_hint after insert or update or delete on vb.%I for each statement execute function vb.notify_committed_change()',relation);
  end if;
 end loop;
end$$;
