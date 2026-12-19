SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION vb.create_construction_site (
  input            jsonb,
  request_id_input uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'pg_catalog'
  AS $function$
DECLARE organization uuid:=vb.scope_org(); actor uuid:=vb.actor(); site uuid; display text;
BEGIN
 IF actor IS NULL OR organization IS NULL OR NOT vb.site_role(organization,nullif(current_setting('app.site_id',true),'')::uuid,'contractor')
  OR NOT EXISTS(SELECT 1 FROM vb.users WHERE id=actor AND status='active' AND firebase_uid=current_setting('app.firebase_uid',true)) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Active contractor site membership required';
 END IF;
 IF input IS NULL OR jsonb_typeof(input) IS DISTINCT FROM 'object' OR request_id_input IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid construction site details';
 END IF;
 IF EXISTS(SELECT 1 FROM unnest(ARRAY['name','address','city','state','country','timezone']) field WHERE jsonb_typeof(input->field) IS DISTINCT FROM 'string')
  OR EXISTS(SELECT 1 FROM jsonb_object_keys(input) k WHERE k NOT IN ('name','address','city','state','country','timezone'))
  OR COALESCE(length(btrim(input->>'name')),0) NOT BETWEEN 1 AND 160
  OR COALESCE(length(btrim(input->>'city')),0) NOT BETWEEN 1 AND 100
  OR COALESCE(length(btrim(input->>'state')),0) NOT BETWEEN 1 AND 100
  OR COALESCE(length(btrim(input->>'country')),0) NOT BETWEEN 1 AND 100
  OR length(input->>'address')>500 OR length(input->>'timezone')>80
  OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=input->>'timezone') THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid construction site details';
 END IF;
 SELECT cp.display_name INTO display FROM vb.contractor_profiles cp
  WHERE cp.organization_id=organization AND cp.user_id=actor AND cp.site_id=nullif(current_setting('app.site_id',true),'')::uuid;
 IF display IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Current contractor profile required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('site-create:'||organization,0));
 site:=gen_random_uuid();
 INSERT INTO vb.sites(id,organization_id,name,address,city,state,country,timezone)
 VALUES(site,organization,btrim(input->>'name'),btrim(input->>'address'),btrim(input->>'city'),btrim(input->>'state'),btrim(input->>'country'),input->>'timezone');
 INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES(organization,site,actor,'contractor','active');
 INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,display_name) VALUES(organization,site,actor,display);
 INSERT INTO vb.audit_logs(organization_id,site_id,actor_id,action,record_id,request_id,metadata)
 VALUES(organization,site,actor,'site.created',site,request_id_input,'{}'::jsonb);
 RETURN jsonb_build_object('id',site,'name',btrim(input->>'name'),'timezone',input->>'timezone','organizationId',organization);
END;
$function$;

REVOKE ALL ON FUNCTION "vb"."create_construction_site"(jsonb, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "vb"."create_construction_site"(jsonb, uuid) TO "vb_runtime";
