-- A facility's incident visibility must not reveal sibling transfer handovers.
alter policy handovers_read on vb.hospital_handovers using(
 vb.facility_member(organization_id,facility_id)
 or (vb.can_site(organization_id,site_id) and vb.can_incident(organization_id,incident_id))
);
