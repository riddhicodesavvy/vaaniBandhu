-- Trusted service lookups expose only the minimal identity or coordinator keys.
-- They cannot be invoked successfully from an end-user transaction.
create function vb.channel_identity(target uuid) returns text language sql stable security definer set search_path=pg_catalog as $$
 select u.firebase_uid from vb.users u where vb.is_service() and u.id=target and u.status='active' and (
 exists(select 1 from vb.whatsapp_links l where l.user_id=u.id and l.revoked_at is null) or
 exists(select 1 from vb.whatsapp_link_challenges c where c.actor_id=u.id and c.consumed_at is null and c.expires_at>now()))
$$;
create function vb.automation_coordinator(org uuid) returns table(user_id uuid,site_id uuid) language sql stable security definer set search_path=pg_catalog as $$
 select p.user_id,p.site_id from vb.contractor_profiles p join vb.site_memberships m using(organization_id,site_id,user_id,role)
 join vb.organization_memberships o using(organization_id,user_id,role)
 where vb.is_service() and p.organization_id=org and m.status='active' and o.status='active' order by p.user_id limit 1
$$;
revoke all on function vb.channel_identity(uuid),vb.automation_coordinator(uuid) from public,anon,authenticated;
grant execute on function vb.channel_identity(uuid),vb.automation_coordinator(uuid) to vb_runtime;
