SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION vb.customer_provider_policy()
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'pg_catalog'
  AS $function$
DECLARE policy vb.customer_workspaces%ROWTYPE;
BEGIN
 IF vb.actor() IS NULL OR vb.scope_org() IS NULL OR NOT vb.org_member(vb.scope_org())
  OR NOT EXISTS(SELECT 1 FROM vb.users WHERE id=vb.actor() AND status='active') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Authorized organization membership required';
 END IF;
 SELECT * INTO policy FROM vb.customer_workspaces WHERE organization_id=vb.scope_org();
 IF NOT FOUND THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('serviceStatus',policy.service_status,'providerAccessEnabled',policy.service_status='pilot' AND policy.provider_access_enabled);
END;
$function$;

REVOKE ALL ON FUNCTION "vb"."customer_provider_policy"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "vb"."customer_provider_policy"() TO "vb_runtime";

