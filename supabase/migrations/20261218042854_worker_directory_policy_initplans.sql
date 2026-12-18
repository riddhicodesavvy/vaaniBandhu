-- Reviewed generated migration: SELECT policy InitPlans only.
-- Unrelated restored public defaults/extensions and equivalent coordinate formatting excluded.
BEGIN;
DROP POLICY "site_membership_self" ON "vb"."site_memberships";
DROP POLICY "workers_scoped" ON "vb"."worker_profiles";
CREATE POLICY "site_membership_self" ON "vb"."site_memberships"
  FOR SELECT
  TO "vb_runtime"
  USING
    (((user_id = vb.actor()) OR ((organization_id = vb.scope_org()) AND (site_id = (NULLIF(current_setting('app.site_id'::text, true), ''::text))::uuid) AND ( SELECT
    vb.site_role(vb.scope_org(), (NULLIF(current_setting('app.site_id'::text, true), ''::text))::uuid, 'contractor'::text) AS site_role))));

CREATE POLICY "workers_scoped" ON "vb"."worker_profiles"
  FOR SELECT
  TO "vb_runtime"
  USING
    (((organization_id = vb.scope_org()) AND (site_id = (NULLIF(current_setting('app.site_id'::text, true), ''::text))::uuid) AND (( SELECT vb.site_role(vb.scope_org(),
    (NULLIF(current_setting('app.site_id'::text, true), ''::text))::uuid,
    'contractor'::text) AS site_role) OR
    ((user_id = vb.actor()) AND ( SELECT vb.site_role(vb.scope_org(), (NULLIF(current_setting('app.site_id'::text, true), ''::text))::uuid, 'worker'::text) AS site_role)))));


INSERT INTO vb.schema_migrations(version) VALUES('20261218042854_worker_directory_policy_initplans') ON CONFLICT(version) DO NOTHING;
COMMIT;
