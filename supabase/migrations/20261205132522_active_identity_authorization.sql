-- Keep the existing active organization/site/facility predicates and add the
-- same active-identity requirement used at Firebase principal resolution.
create or replace function vb.org_member(org uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from vb.organization_memberships m join vb.users u on u.id=m.user_id
 where m.organization_id=org and m.user_id=vb.actor() and m.status='active' and u.status='active')
$$;
create or replace function vb.site_role(org uuid,site uuid,wanted text) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select org=vb.scope_org() and site=nullif(current_setting('app.site_id',true),'')::uuid and exists(
 select 1 from vb.site_memberships m join vb.organization_memberships o using(organization_id,user_id,role) join vb.users u on u.id=m.user_id
 where m.organization_id=org and m.site_id=site and m.user_id=vb.actor() and m.role=wanted and m.status='active' and o.status='active' and u.status='active')
$$;
create or replace function vb.facility_member(org uuid,facility uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select org=vb.scope_org() and facility=nullif(current_setting('app.facility_id',true),'')::uuid and exists(
 select 1 from vb.facility_memberships m join vb.organization_memberships o using(organization_id,user_id,role) join vb.users u on u.id=m.user_id
 where m.organization_id=org and m.facility_id=facility and m.user_id=vb.actor() and m.status='active' and o.status='active' and u.status='active')
$$;
create or replace function vb.supervisor_active(org uuid,site uuid,supervisor uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select org=vb.scope_org() and exists(select 1 from vb.site_memberships s join vb.organization_memberships o using(organization_id,user_id,role) join vb.users u on u.id=s.user_id
 where s.organization_id=org and s.site_id=site and s.user_id=supervisor and s.role='contractor' and s.status='active' and o.status='active' and u.status='active')
$$;
revoke all on function vb.org_member(uuid),vb.site_role(uuid,uuid,text),vb.facility_member(uuid,uuid),vb.supervisor_active(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function vb.org_member(uuid),vb.site_role(uuid,uuid,text),vb.facility_member(uuid,uuid),vb.supervisor_active(uuid,uuid,uuid) to vb_runtime;
