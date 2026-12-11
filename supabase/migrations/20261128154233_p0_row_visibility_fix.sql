-- INSERT ... RETURNING must authorize a reporter from the new row directly.
alter policy incidents_read on vb.incidents using(
 organization_id=vb.scope_org() and (
  (reporter_id=vb.actor() and vb.can_site(organization_id,site_id)) or
  vb.site_role(organization_id,site_id,'contractor') or vb.can_incident(organization_id,id)
 )
);
insert into vb.schema_migrations(version) values('20261128154233_p0_row_visibility_fix');
