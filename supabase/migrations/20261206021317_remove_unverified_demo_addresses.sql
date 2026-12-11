-- These strings came from the old synthetic seed, not verified street addresses.
-- Preserve any independently configured address and every historical audit row.
update vb.sites set address=''
where organization_id='e9f0bfe2-e905-4019-a0e0-07d6fd435b78'
and id in ('eb54a087-045a-4f3b-af9c-a6204a1d167e','b48b251d-93ac-460f-ac5e-5d3177f2177f','f5f42aa6-af73-40a2-a8e5-cb5ac1f7e302')
and address in ('Chennai, Tamil Nadu, India · Fictional construction site','Fictional commercial office project · Chennai','Fictional residential villa project · Chennai');
