alter table vb.pending_actions alter column site_id drop not null;
alter table vb.pending_actions add column facility_id uuid;
alter table vb.pending_actions add constraint pending_facility_fk foreign key(organization_id,facility_id) references vb.facilities(organization_id,id);
alter policy pending_self on vb.pending_actions with check(actor_id=vb.actor() and organization_id=vb.scope_org() and (vb.can_site(organization_id,site_id) or vb.facility_member(organization_id,facility_id)));
alter policy assignments_read on vb.task_assignments using(vb.site_role(organization_id,site_id,'contractor') or (worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker')));
create function vb.can_coordinate(org uuid,site uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select vb.can_site(org,site) or exists(select 1 from vb.hospital_handovers h where h.organization_id=org and h.site_id=site and vb.facility_member(org,h.facility_id))
$$;
alter policy contractors_scoped on vb.contractor_profiles using(vb.can_coordinate(organization_id,site_id));
-- Return only recipient IDs to an authenticated reporter/supervisor, never credentials.
create function vb.facility_recipients(org uuid,site uuid,facility uuid) returns setof uuid language sql stable security definer set search_path=pg_catalog as $$
 select f.user_id from vb.facility_memberships f join vb.organization_memberships o using(organization_id,user_id,role)
 where f.organization_id=org and f.facility_id=facility and f.status='active' and o.status='active' and vb.can_site(org,site)
$$;
revoke all on all functions in schema vb from public,anon,authenticated;
grant execute on all functions in schema vb to vb_runtime;
insert into vb.schema_migrations(version) values('20261128153916_p0_scope_and_notifications');
