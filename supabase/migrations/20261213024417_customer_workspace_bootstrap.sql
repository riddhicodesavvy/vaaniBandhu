SET local check_function_bodies = off;

CREATE TABLE "vb"."customer_workspaces" (
  "organization_id"         uuid                     NOT NULL,
  "owner_user_id"           uuid                     NOT NULL,
  "first_site_id"           uuid                     NOT NULL,
  "request_key"             uuid                     NOT NULL,
  "request_hash"            text                     NOT NULL,
  "notice_version"          text                     NOT NULL,
  "acknowledged_at"         timestamp with time zone NOT NULL DEFAULT now(),
  "created_at"              timestamp with time zone NOT NULL DEFAULT now(),
  "service_status"          text                     NOT NULL DEFAULT 'pilot'::text,
  "provider_access_enabled" boolean                  NOT NULL DEFAULT false,
  CONSTRAINT "customer_workspaces_notice_version_check" CHECK ((notice_version = 'workspace-2026-12-13'::text)),
  CONSTRAINT "customer_workspaces_owner_user_id_key" UNIQUE (owner_user_id),
  CONSTRAINT "customer_workspaces_pkey" PRIMARY KEY (organization_id),
  CONSTRAINT "customer_workspaces_request_hash_check" CHECK ((request_hash ~ '^[a-f0-9]{64}$'::text)),
  CONSTRAINT "customer_workspaces_service_status_check" CHECK ((service_status = ANY (ARRAY['pilot'::text, 'suspended'::text])))
);

ALTER TABLE "vb"."customer_workspaces"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "vb"."customer_workspaces"
  FORCE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION vb.bootstrap_contractor_workspace (
  input             jsonb,
  request_key_input uuid,
  request_id_input  uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'pg_catalog'
  AS $function$
DECLARE
 uid text:=current_setting('app.firebase_uid',true);
 actor uuid; organization uuid; site uuid; prior vb.customer_workspaces%ROWTYPE;
 fingerprint text; auth_seconds double precision;
BEGIN
 IF uid IS NULL OR length(uid)<1 OR length(uid)>128 OR uid ~ '^(vb-manual-sunrise-|vb-demo-|vb-release-|isolated-)' THEN
  RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='ONBOARDING_IDENTITY_REQUIRED';
 END IF;
 IF current_setting('app.onboarding_email_verified',true) IS DISTINCT FROM 'true'
  OR current_setting('app.onboarding_provider',true) IS DISTINCT FROM 'password' THEN
  RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='EMAIL_VERIFICATION_REQUIRED';
 END IF;
 IF COALESCE(current_setting('app.onboarding_auth_time',true),'') !~ '^[0-9]+([.][0-9]+)?$' THEN
  RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='RECENT_AUTH_REQUIRED';
 END IF;
 auth_seconds:=current_setting('app.onboarding_auth_time')::double precision;
 IF to_timestamp(auth_seconds)<clock_timestamp()-interval '10 minutes' OR to_timestamp(auth_seconds)>clock_timestamp()+interval '1 minute' THEN
  RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='RECENT_AUTH_REQUIRED';
 END IF;
 IF jsonb_typeof(input) IS DISTINCT FROM 'object' OR jsonb_typeof(input->'site') IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='INVALID_WORKSPACE_DETAILS';
 END IF;
 IF EXISTS(SELECT 1 FROM unnest(ARRAY['displayName','organizationName','locale','noticeVersion']) field WHERE jsonb_typeof(input->field) IS DISTINCT FROM 'string')
  OR EXISTS(SELECT 1 FROM unnest(ARRAY['name','address','city','state','country','timezone']) field WHERE jsonb_typeof(input->'site'->field) IS DISTINCT FROM 'string') THEN
  RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='INVALID_WORKSPACE_DETAILS';
 END IF;
 IF input IS NULL OR jsonb_typeof(input)<>'object' OR request_key_input IS NULL OR request_id_input IS NULL
  OR input->>'noticeVersion' IS DISTINCT FROM 'workspace-2026-12-13'
  OR input->'acknowledged' IS DISTINCT FROM 'true'::jsonb
  OR input->>'locale' NOT IN ('en','hi','bn','ta')
  OR COALESCE(length(btrim(input->>'displayName')),0) NOT BETWEEN 1 AND 120
  OR COALESCE(length(btrim(input->>'organizationName')),0) NOT BETWEEN 1 AND 160
  OR COALESCE(length(btrim(input->'site'->>'name')),0) NOT BETWEEN 1 AND 160
  OR COALESCE(length(btrim(input->'site'->>'city')),0) NOT BETWEEN 1 AND 100
  OR COALESCE(length(btrim(input->'site'->>'state')),0) NOT BETWEEN 1 AND 100
  OR COALESCE(length(btrim(input->'site'->>'country')),0) NOT BETWEEN 1 AND 100
  OR input->'site'->>'address' IS NULL OR length(input->'site'->>'address')>500
  OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=input->'site'->>'timezone')
  OR EXISTS(SELECT 1 FROM jsonb_object_keys(input) k WHERE k NOT IN ('displayName','organizationName','locale','site','noticeVersion','acknowledged'))
  OR EXISTS(SELECT 1 FROM jsonb_object_keys(input->'site') k WHERE k NOT IN ('name','address','city','state','country','timezone')) THEN
  RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='INVALID_WORKSPACE_DETAILS';
 END IF;
 fingerprint:=encode(sha256(convert_to(input::text,'UTF8')),'hex');
 PERFORM pg_advisory_xact_lock(hashtextextended('customer-bootstrap:'||uid,0));
 SELECT id INTO actor FROM vb.users WHERE firebase_uid=uid;
 IF actor IS NOT NULL THEN
  SELECT * INTO prior FROM vb.customer_workspaces WHERE owner_user_id=actor;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='ACCOUNT_ALREADY_ENROLLED'; END IF;
  IF NOT EXISTS(SELECT 1 FROM vb.users WHERE id=actor AND status='active')
   OR NOT EXISTS(SELECT 1 FROM vb.organization_memberships WHERE organization_id=prior.organization_id AND user_id=actor AND role='contractor' AND status='active')
   OR NOT EXISTS(SELECT 1 FROM vb.site_memberships WHERE organization_id=prior.organization_id AND site_id=prior.first_site_id AND user_id=actor AND role='contractor' AND status='active')
   OR prior.service_status<>'pilot' THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='ACCOUNT_UNAVAILABLE';
  END IF;
  IF prior.request_key<>request_key_input OR prior.request_hash<>fingerprint THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='WORKSPACE_ALREADY_EXISTS';
  END IF;
  RETURN jsonb_build_object('userId',actor,'organizationId',prior.organization_id,'siteId',prior.first_site_id,'serviceStatus','pilot','billingConfigured',false,'replayed',true);
 END IF;
 actor:=gen_random_uuid();organization:=gen_random_uuid();site:=gen_random_uuid();
 INSERT INTO vb.users(id,firebase_uid,locale) VALUES(actor,uid,input->>'locale');
 INSERT INTO vb.organizations(id,name) VALUES(organization,btrim(input->>'organizationName'));
 INSERT INTO vb.sites(id,organization_id,name,address,city,state,country,timezone)
  VALUES(site,organization,btrim(input->'site'->>'name'),input->'site'->>'address',btrim(input->'site'->>'city'),btrim(input->'site'->>'state'),btrim(input->'site'->>'country'),input->'site'->>'timezone');
 INSERT INTO vb.organization_memberships(organization_id,user_id,role,status,approved_at) VALUES(organization,actor,'contractor','active',now());
 INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES(organization,site,actor,'contractor','active');
 INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,display_name) VALUES(organization,site,actor,btrim(input->>'displayName'));
 INSERT INTO vb.customer_workspaces(organization_id,owner_user_id,first_site_id,request_key,request_hash,notice_version)
  VALUES(organization,actor,site,request_key_input,fingerprint,input->>'noticeVersion');
 INSERT INTO vb.audit_logs(organization_id,site_id,actor_id,action,record_id,request_id,metadata)
  VALUES(organization,site,actor,'workspace.created',organization,request_id_input,jsonb_build_object('noticeVersion',input->>'noticeVersion','serviceStatus','pilot'));
 RETURN jsonb_build_object('userId',actor,'organizationId',organization,'siteId',site,'serviceStatus','pilot','billingConfigured',false,'replayed',false);
END;
$function$;

ALTER TABLE "vb"."customer_workspaces"
  ADD CONSTRAINT "customer_workspaces_organization_id_first_site_id_fkey" FOREIGN KEY (organization_id, first_site_id) REFERENCES vb.sites(organization_id, id);

ALTER TABLE "vb"."customer_workspaces"
  ADD CONSTRAINT "customer_workspaces_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES vb.organizations(id);

ALTER TABLE "vb"."customer_workspaces"
  ADD CONSTRAINT "customer_workspaces_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES vb.users(id);

CREATE POLICY "customer_workspace_owner" ON "vb"."customer_workspaces"
  FOR SELECT
  TO "vb_runtime"
  USING (((owner_user_id = vb.actor()) AND vb.org_member(organization_id)));

REVOKE ALL ON FUNCTION "vb"."bootstrap_contractor_workspace"(jsonb, uuid, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "vb"."bootstrap_contractor_workspace"(jsonb, uuid, uuid) TO "vb_runtime";

GRANT SELECT ON TABLE "vb"."customer_workspaces" TO "vb_runtime";

