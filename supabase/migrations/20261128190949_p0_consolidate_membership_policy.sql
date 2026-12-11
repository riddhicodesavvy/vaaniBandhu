-- Preserve exactly the prior self-or-scoped-supervisor read semantics with one policy.
alter policy site_membership_self on vb.site_memberships using(user_id=vb.actor() or vb.site_role(organization_id,site_id,'contractor'));
drop policy site_membership_supervisor on vb.site_memberships;
