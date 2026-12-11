-- Additive VaaniBandhu P0 schema. No existing schema/data is reset or removed.
create schema if not exists vb;
revoke all on schema vb from public, anon, authenticated;

create table vb.schema_migrations (version text primary key, applied_at timestamptz not null default now());
create table vb.users (
 id uuid primary key default gen_random_uuid(), firebase_uid text not null unique,
 locale text not null default 'en' check(locale in ('en','hi','bn','ta')),
 status text not null default 'active' check(status in ('active','disabled')),
 created_at timestamptz not null default now()
);
create table vb.organizations (id uuid primary key default gen_random_uuid(),name text not null);
create table vb.facilities (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references vb.organizations(id),
 name text not null, facility_code text not null, simulated boolean not null default true check(simulated),
 capabilities jsonb not null default '[]', availability text not null default 'simulated_available',
 unique(organization_id,id),unique(organization_id,facility_code)
);
create table vb.sites (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references vb.organizations(id),
 name text not null, timezone text not null default 'Asia/Kolkata', address text not null default '',
 default_facility_id uuid,unique(organization_id,id),
 foreign key(organization_id,default_facility_id) references vb.facilities(organization_id,id)
);
create table vb.organization_memberships (
 organization_id uuid not null references vb.organizations(id),user_id uuid not null references vb.users(id),
 role text not null check(role in ('contractor','worker','hospital')),status text not null default 'active' check(status in ('active','pending','revoked')),
 approved_at timestamptz,primary key(organization_id,user_id,role)
);
create table vb.site_memberships (
 organization_id uuid not null,site_id uuid not null,user_id uuid not null,role text not null check(role in ('contractor','worker')),
 status text not null default 'active' check(status in ('active','pending','revoked')),
 primary key(organization_id,site_id,user_id,role),
 foreign key(organization_id,site_id) references vb.sites(organization_id,id),
 foreign key(organization_id,user_id,role) references vb.organization_memberships(organization_id,user_id,role)
);
create table vb.facility_memberships (
 organization_id uuid not null,facility_id uuid not null,user_id uuid not null,role text not null default 'hospital' check(role='hospital'),
 status text not null default 'active' check(status in ('active','revoked')),
 primary key(organization_id,facility_id,user_id),
 foreign key(organization_id,facility_id) references vb.facilities(organization_id,id),
 foreign key(organization_id,user_id,role) references vb.organization_memberships(organization_id,user_id,role)
);
create table vb.worker_profiles (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,user_id uuid not null,
 role text not null default 'worker' check(role='worker'),worker_code text not null,display_name text not null,trade text not null,
 locale text not null check(locale in ('en','hi','bn','ta')),qualifications jsonb not null default '[]',available boolean not null default true,
 unique(organization_id,id),unique(organization_id,site_id,user_id),unique(organization_id,worker_code),
 foreign key(organization_id,site_id,user_id,role) references vb.site_memberships(organization_id,site_id,user_id,role)
);
create table vb.contractor_profiles (
 organization_id uuid not null,site_id uuid not null,user_id uuid not null,role text not null default 'contractor' check(role='contractor'),display_name text not null,
 primary key(organization_id,site_id,user_id),foreign key(organization_id,site_id,user_id,role) references vb.site_memberships(organization_id,site_id,user_id,role)
);
create table vb.hospital_profiles (
 organization_id uuid not null,facility_id uuid not null,user_id uuid not null,display_name text not null,
 primary key(organization_id,facility_id,user_id),foreign key(organization_id,facility_id,user_id) references vb.facility_memberships(organization_id,facility_id,user_id)
);
create table vb.safety_templates (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,name text not null,
 unique(organization_id,id),foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create table vb.safety_checklist_versions (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,template_id uuid not null,version integer not null check(version>0),
 approved_by uuid not null references vb.users(id),approved_at timestamptz not null default now(),
 required_concepts jsonb not null check(jsonb_typeof(required_concepts)='array'),instructions text not null,
 unique(organization_id,id),unique(template_id,version),foreign key(organization_id,template_id) references vb.safety_templates(organization_id,id)
);
create table vb.tasks (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,creator_id uuid not null references vb.users(id),
 title text not null,instructions text not null,location text not null,scheduled_start timestamptz not null,scheduled_end timestamptz not null,
 priority text not null default 'normal' check(priority in ('normal','high')),clearance_required boolean not null default false,
 checklist_version_id uuid,current_revision_id uuid not null,version integer not null default 1 check(version>0),
 cancelled boolean not null default false,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check(scheduled_end>scheduled_start),check(not clearance_required or checklist_version_id is not null),
 unique(organization_id,id),unique(organization_id,site_id,id),foreign key(organization_id,site_id) references vb.sites(organization_id,id),
 foreign key(organization_id,checklist_version_id) references vb.safety_checklist_versions(organization_id,id)
);
create table vb.task_versions (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,task_id uuid not null,version integer not null,
 snapshot jsonb not null,actor_id uuid not null references vb.users(id),created_at timestamptz not null default now(),
 unique(organization_id,id),unique(task_id,version),unique(organization_id,task_id,id),
 foreign key(organization_id,task_id) references vb.tasks(organization_id,id)
);
alter table vb.tasks add constraint tasks_revision_fk foreign key(organization_id,id,current_revision_id) references vb.task_versions(organization_id,task_id,id) deferrable initially deferred;
create table vb.task_assignments (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,task_id uuid not null,worker_user_id uuid not null,
 state text not null default 'assigned' check(state in ('assigned','acknowledged','in_progress','paused','blocked','submitted','completed','cancelled')),
 acknowledged_version integer,version integer not null default 1,created_at timestamptz not null default now(),
 unique(organization_id,id),unique(task_id,worker_user_id),
 foreign key(organization_id,site_id,task_id) references vb.tasks(organization_id,site_id,id),
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id)
);
create table vb.task_events (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,assignment_id uuid not null,event_type text not null,
 actor_id uuid not null references vb.users(id),payload jsonb not null default '{}',created_at timestamptz not null default now(),
 foreign key(organization_id,assignment_id) references vb.task_assignments(organization_id,id)
);
create table vb.task_translations (
 organization_id uuid not null,task_id uuid not null,version integer not null,locale text not null check(locale in ('en','hi','bn','ta')),
 translated_fields jsonb not null,validation_status text not null default 'unverified',primary key(task_id,version,locale),
 foreign key(organization_id,task_id) references vb.tasks(organization_id,id)
);
create table vb.safety_assessments (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,assignment_id uuid not null,task_revision_id uuid not null,checklist_version_id uuid not null,
 concepts_found jsonb not null,result text not null check(result in ('incomplete','comprehension_recorded')),review_status text not null default 'not_physical_clearance',
 created_at timestamptz not null default now(),foreign key(organization_id,assignment_id) references vb.task_assignments(organization_id,id),
 foreign key(organization_id,task_revision_id) references vb.task_versions(organization_id,id),foreign key(organization_id,checklist_version_id) references vb.safety_checklist_versions(organization_id,id)
);
create table vb.safety_clearances (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,assignment_id uuid not null,task_revision_id uuid not null,checklist_version_id uuid not null,
 supervisor_id uuid not null references vb.users(id),status text not null default 'approved' check(status in ('approved','revoked')),
 approved_at timestamptz not null default now(),revoked_at timestamptz,revocation_reason text,
 check((status='approved' and revoked_at is null) or (status='revoked' and revoked_at is not null and revocation_reason is not null)),
 foreign key(organization_id,assignment_id) references vb.task_assignments(organization_id,id),foreign key(organization_id,task_revision_id) references vb.task_versions(organization_id,id),
 foreign key(organization_id,checklist_version_id) references vb.safety_checklist_versions(organization_id,id)
);
create unique index clearance_one_active on vb.safety_clearances(assignment_id,task_revision_id,checklist_version_id) where status='approved';
create table vb.wages (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,worker_user_id uuid not null,period text not null,
 rate_paise integer not null check(rate_paise>=0),regular_minutes integer not null check(regular_minutes>=0),overtime_minutes integer not null check(overtime_minutes>=0),
 overtime_multiplier_bps integer not null default 15000 check(overtime_multiplier_bps>=10000),paid_recorded_paise integer not null default 0 check(paid_recorded_paise>=0),
 policy_label text not null default 'Fictional demo policy, not statutory advice',version integer not null default 1,
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id)
);
create table vb.incidents (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,reporter_id uuid not null references vb.users(id),
 kind text not null check(kind in ('hazard','injury')),reported_facts text not null,patient_label text not null default 'Unknown person',
 simulated boolean not null default true check(simulated),status text not null default 'reported',created_at timestamptz not null default now(),
 unique(organization_id,id),unique(organization_id,site_id,id),foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create table vb.hospital_handovers (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,incident_id uuid not null,facility_id uuid not null,
 summary jsonb not null,acknowledgement text not null default 'pending' check(acknowledgement in ('pending','acknowledged')),
 acceptance text not null default 'pending' check(acceptance in ('pending','accepted','declined')),transport text not null default 'unknown' check(transport in ('unknown','verified')),
 arrival text not null default 'unknown' check(arrival in ('unknown','verified')),version integer not null default 1,created_at timestamptz not null default now(),
 unique(organization_id,id),foreign key(organization_id,site_id,incident_id) references vb.incidents(organization_id,site_id,id),
 foreign key(organization_id,facility_id) references vb.facilities(organization_id,id)
);
create table vb.handover_events (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,handover_id uuid not null,actor_id uuid not null references vb.users(id),
 event_type text not null,payload jsonb not null default '{}',created_at timestamptz not null default now(),foreign key(organization_id,handover_id) references vb.hospital_handovers(organization_id,id)
);
create table vb.clarification_requests (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,task_id uuid,incident_id uuid,
 requester_id uuid not null references vb.users(id),question text not null,response text,responder_id uuid references vb.users(id),
 state text not null default 'open' check(state in ('open','answered')),created_at timestamptz not null default now(),
 check(num_nonnulls(task_id,incident_id)=1),foreign key(organization_id,site_id,task_id) references vb.tasks(organization_id,site_id,id),
 foreign key(organization_id,site_id,incident_id) references vb.incidents(organization_id,site_id,id)
);
create table vb.pending_actions (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,actor_id uuid not null references vb.users(id),
 action_type text not null,payload jsonb not null,payload_hash text not null,version integer not null default 1,target_version integer,
 expires_at timestamptz not null default now()+interval '10 minutes',consumed_at timestamptz,cancelled_at timestamptz,
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create table vb.idempotency_records (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,actor_id uuid not null references vb.users(id),operation text not null,
 idempotency_key text not null check(length(idempotency_key) between 8 and 200),payload_hash text not null,
 processing_status text not null check(processing_status in ('processing','completed','rejected')),http_response_status integer,response_body jsonb,
 created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '24 hours',
 unique(organization_id,actor_id,operation,idempotency_key)
);
create table vb.outbox (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid,recipient_id uuid not null references vb.users(id),
 event_key text not null unique,dispatch_id uuid not null default gen_random_uuid() unique,event_type text not null,payload jsonb not null,
 dispatch_status text not null default 'pending' check(dispatch_status in ('pending','claimed','sending','sent','retry','uncertain','dead_letter','blocked')),
 lease_owner text,lease_token uuid,lease_expires_at timestamptz,attempt_count integer not null default 0,next_retry_at timestamptz not null default now(),
 provider_message_id text,last_error text,created_at timestamptz not null default now(),
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create table vb.notifications (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid,user_id uuid not null references vb.users(id),
 record_ref uuid not null,event_type text not null,channel text not null default 'pwa',provider_message_id text,
 delivery_status text not null default 'available',read_at timestamptz,acknowledged_at timestamptz,created_at timestamptz not null default now(),
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create table vb.inbound_events (
 id uuid primary key default gen_random_uuid(),provider text not null default 'whatsapp',provider_event_key text not null unique,payload jsonb not null,
 state text not null default 'pending' check(state in ('pending','claimed','done','retry','dead_letter')),attempts integer not null default 0,
 lease_owner text,lease_token uuid,lease_until timestamptz,next_attempt_at timestamptz not null default now(),last_error text,created_at timestamptz not null default now()
);
create table vb.conversation_sessions (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid,actor_id uuid not null references vb.users(id),channel text not null,
 locale text not null,context jsonb not null default '{}',expires_at timestamptz not null default now()+interval '1 day',updated_at timestamptz not null default now(),
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create table vb.whatsapp_link_challenges (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid,actor_id uuid not null references vb.users(id),
 code_hash text not null unique,expires_at timestamptz not null default now()+interval '10 minutes',consumed_at timestamptz,
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create table vb.whatsapp_links (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid,user_id uuid not null references vb.users(id),provider_sender_id text not null,
 consent_at timestamptz not null,verified_at timestamptz not null default now(),revoked_at timestamptz,sensitive_auth_until timestamptz,
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create unique index whatsapp_sender_active on vb.whatsapp_links(provider_sender_id) where revoked_at is null;
create unique index whatsapp_user_active on vb.whatsapp_links(user_id) where revoked_at is null;
create table vb.enrollment_codes (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,code_hash text not null unique,
 assigned_role text not null default 'worker' check(assigned_role='worker'),created_by uuid not null references vb.users(id),
 expires_at timestamptz not null default now()+interval '1 day',redeemed_at timestamptz,redeemed_by uuid references vb.users(id),
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create table vb.audit_logs (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid,actor_id uuid not null references vb.users(id),
 action text not null,record_id uuid not null,metadata jsonb not null default '{}',request_id uuid not null,created_at timestamptz not null default now(),
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);

-- Narrow private authorization helpers intentionally bypass membership RLS to
-- avoid recursive policies. They never accept a caller-supplied actor identity.
create function vb.actor() returns uuid language sql stable as $$select nullif(current_setting('app.actor_id',true),'')::uuid$$;
create function vb.scope_org() returns uuid language sql stable as $$select nullif(current_setting('app.organization_id',true),'')::uuid$$;
create function vb.is_service() returns boolean language sql stable as $$select coalesce(current_setting('app.service',true),'')='true'$$;
create function vb.org_member(org uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from vb.organization_memberships m where m.organization_id=org and m.user_id=vb.actor() and m.status='active')
$$;
create function vb.site_role(org uuid,site uuid,wanted text) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select org=vb.scope_org() and exists(select 1 from vb.site_memberships m join vb.organization_memberships o using(organization_id,user_id,role)
 where m.organization_id=org and m.site_id=site and m.user_id=vb.actor() and m.role=wanted and m.status='active' and o.status='active')
$$;
create function vb.facility_member(org uuid,facility uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select org=vb.scope_org() and exists(select 1 from vb.facility_memberships m join vb.organization_memberships o using(organization_id,user_id,role)
 where m.organization_id=org and m.facility_id=facility and m.user_id=vb.actor() and m.status='active' and o.status='active')
$$;
create function vb.can_site(org uuid,site uuid) returns boolean language sql stable as $$select vb.site_role(org,site,'contractor') or vb.site_role(org,site,'worker')$$;
create function vb.can_task(org uuid,task uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from vb.tasks t where t.organization_id=org and t.id=task and (vb.site_role(org,t.site_id,'contractor') or exists(select 1 from vb.task_assignments a where a.organization_id=org and a.task_id=t.id and a.worker_user_id=vb.actor() and vb.site_role(org,t.site_id,'worker'))))
$$;
create function vb.can_incident(org uuid,incident uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from vb.incidents i where i.organization_id=org and i.id=incident and org=vb.scope_org() and (vb.site_role(org,i.site_id,'contractor') or (i.reporter_id=vb.actor() and vb.can_site(org,i.site_id)) or exists(select 1 from vb.hospital_handovers h where h.incident_id=i.id and h.organization_id=org and vb.facility_member(org,h.facility_id))))
$$;

-- Index scoped lookup and foreign-key paths, plus bounded queue scans.
create index workers_site_idx on vb.worker_profiles(organization_id,site_id,display_name);
create index sites_org_idx on vb.sites(organization_id);
create index assignments_worker_idx on vb.task_assignments(organization_id,worker_user_id,state);
create index memberships_user_idx on vb.organization_memberships(user_id,organization_id);
create index site_memberships_user_idx on vb.site_memberships(user_id,organization_id,site_id);
create index facility_memberships_user_idx on vb.facility_memberships(user_id,organization_id,facility_id);
create index handovers_facility_idx on vb.hospital_handovers(organization_id,facility_id,created_at desc);
create index handovers_incident_idx on vb.hospital_handovers(incident_id);
create index clearances_assignment_idx on vb.safety_clearances(assignment_id,status);
create index outbox_due_idx on vb.outbox(next_retry_at,created_at) where dispatch_status in ('pending','retry');
create index outbox_lease_idx on vb.outbox(lease_expires_at) where dispatch_status in ('claimed','sending');
create index inbound_due_idx on vb.inbound_events(next_attempt_at,created_at) where state in ('pending','retry','claimed');
create index notifications_user_idx on vb.notifications(organization_id,user_id,created_at desc);
create index pending_actor_idx on vb.pending_actions(organization_id,actor_id,expires_at);
create index wages_worker_idx on vb.wages(organization_id,worker_user_id);
create index incidents_site_idx on vb.incidents(organization_id,site_id,created_at desc);
create index audit_scope_idx on vb.audit_logs(organization_id,site_id,created_at desc);

-- Runtime role is provisioned separately with a generated local-only password.
do $$begin if not exists(select 1 from pg_roles where rolname='vb_runtime') then create role vb_runtime login nosuperuser nocreatedb nocreaterole noinherit nobypassrls; end if; end$$;
grant usage on schema vb to vb_runtime;
revoke all on all tables in schema vb from public,anon,authenticated;
revoke all on all functions in schema vb from public,anon,authenticated;
grant execute on all functions in schema vb to vb_runtime;
grant select,insert,update on all tables in schema vb to vb_runtime;
revoke all on vb.schema_migrations from vb_runtime;
revoke update on vb.task_versions,vb.safety_checklist_versions,vb.task_events,vb.handover_events,vb.audit_logs,vb.safety_assessments from vb_runtime;

do $$declare item record;begin for item in select tablename from pg_tables where schemaname='vb' and tablename<>'schema_migrations' loop
 execute format('alter table vb.%I enable row level security',item.tablename);
 execute format('alter table vb.%I force row level security',item.tablename);
end loop;end$$;

create policy users_self on vb.users for all to vb_runtime using(firebase_uid=current_setting('app.firebase_uid',true)) with check(firebase_uid=current_setting('app.firebase_uid',true));
create policy organizations_member on vb.organizations for select to vb_runtime using(vb.org_member(id));
create policy org_membership_self on vb.organization_memberships for select to vb_runtime using(user_id=vb.actor());
create policy site_membership_self on vb.site_memberships for select to vb_runtime using(user_id=vb.actor());
create policy facility_membership_self on vb.facility_memberships for select to vb_runtime using(user_id=vb.actor());
create policy sites_member on vb.sites for select to vb_runtime using(vb.can_site(organization_id,id));
create policy facilities_member on vb.facilities for select to vb_runtime using(vb.facility_member(organization_id,id) or (organization_id=vb.scope_org() and vb.org_member(organization_id) and exists(select 1 from vb.site_memberships m where m.organization_id=organization_id and m.user_id=vb.actor() and m.role='contractor' and m.status='active')));
create policy workers_scoped on vb.worker_profiles for select to vb_runtime using(vb.site_role(organization_id,site_id,'contractor') or (user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker')));
create policy contractors_scoped on vb.contractor_profiles for select to vb_runtime using(vb.can_site(organization_id,site_id));
create policy hospital_profile_self on vb.hospital_profiles for select to vb_runtime using(user_id=vb.actor() and vb.facility_member(organization_id,facility_id));
create policy templates_read on vb.safety_templates for select to vb_runtime using(vb.can_site(organization_id,site_id));
create policy checklist_read on vb.safety_checklist_versions for select to vb_runtime using(exists(select 1 from vb.safety_templates t where t.id=template_id and vb.can_site(t.organization_id,t.site_id)));
create policy tasks_read on vb.tasks for select to vb_runtime using(vb.can_task(organization_id,id));
create policy tasks_create on vb.tasks for insert to vb_runtime with check(vb.site_role(organization_id,site_id,'contractor') and creator_id=vb.actor());
create policy tasks_update on vb.tasks for update to vb_runtime using(vb.site_role(organization_id,site_id,'contractor')) with check(vb.site_role(organization_id,site_id,'contractor'));
create policy revisions_read on vb.task_versions for select to vb_runtime using(vb.can_task(organization_id,task_id));
create policy revisions_create on vb.task_versions for insert to vb_runtime with check(actor_id=vb.actor() and exists(select 1 from vb.tasks t where t.id=task_id and vb.site_role(t.organization_id,t.site_id,'contractor')));
create policy assignments_read on vb.task_assignments for select to vb_runtime using(vb.can_task(organization_id,task_id));
create policy assignments_create on vb.task_assignments for insert to vb_runtime with check(vb.site_role(organization_id,site_id,'contractor'));
create policy assignments_update on vb.task_assignments for update to vb_runtime using(vb.site_role(organization_id,site_id,'contractor') or (worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker'))) with check(vb.site_role(organization_id,site_id,'contractor') or (worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker')));
create policy task_events_read on vb.task_events for select to vb_runtime using(exists(select 1 from vb.task_assignments a where a.id=assignment_id and vb.can_task(a.organization_id,a.task_id)));
create policy task_events_insert on vb.task_events for insert to vb_runtime with check(actor_id=vb.actor() and exists(select 1 from vb.task_assignments a where a.id=assignment_id and vb.can_task(a.organization_id,a.task_id)));
create policy translations_read on vb.task_translations for select to vb_runtime using(vb.can_task(organization_id,task_id));
create policy translations_insert on vb.task_translations for insert to vb_runtime with check(vb.can_task(organization_id,task_id));
create policy assessments_read on vb.safety_assessments for select to vb_runtime using(exists(select 1 from vb.task_assignments a where a.id=assignment_id and vb.can_task(a.organization_id,a.task_id)));
create policy assessments_insert on vb.safety_assessments for insert to vb_runtime with check(exists(select 1 from vb.task_assignments a where a.id=assignment_id and a.worker_user_id=vb.actor() and vb.can_task(a.organization_id,a.task_id)));
create policy clearances_read on vb.safety_clearances for select to vb_runtime using(exists(select 1 from vb.task_assignments a where a.id=assignment_id and vb.can_task(a.organization_id,a.task_id)));
create policy clearances_insert on vb.safety_clearances for insert to vb_runtime with check(supervisor_id=vb.actor() and exists(select 1 from vb.task_assignments a where a.id=assignment_id and vb.site_role(a.organization_id,a.site_id,'contractor')));
create policy clearances_revoke on vb.safety_clearances for update to vb_runtime using(exists(select 1 from vb.task_assignments a where a.id=assignment_id and vb.site_role(a.organization_id,a.site_id,'contractor'))) with check(status='revoked');
create policy wages_read on vb.wages for select to vb_runtime using(vb.site_role(organization_id,site_id,'contractor') or (worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker')));
create policy incidents_read on vb.incidents for select to vb_runtime using(vb.can_incident(organization_id,id));
create policy incidents_create on vb.incidents for insert to vb_runtime with check(reporter_id=vb.actor() and vb.can_site(organization_id,site_id));
create policy handovers_read on vb.hospital_handovers for select to vb_runtime using(vb.facility_member(organization_id,facility_id) or vb.can_incident(organization_id,incident_id));
create policy handovers_create on vb.hospital_handovers for insert to vb_runtime with check(exists(select 1 from vb.incidents i where i.id=incident_id and i.reporter_id=vb.actor() and vb.can_site(i.organization_id,i.site_id)));
create policy handovers_update on vb.hospital_handovers for update to vb_runtime using(vb.facility_member(organization_id,facility_id)) with check(vb.facility_member(organization_id,facility_id));
create policy handover_events_read on vb.handover_events for select to vb_runtime using(exists(select 1 from vb.hospital_handovers h where h.id=handover_id));
create policy handover_events_create on vb.handover_events for insert to vb_runtime with check(actor_id=vb.actor() and exists(select 1 from vb.hospital_handovers h where h.id=handover_id));
create policy clarifications_read on vb.clarification_requests for select to vb_runtime using((task_id is not null and vb.can_task(organization_id,task_id)) or (incident_id is not null and vb.can_incident(organization_id,incident_id)));
create policy clarifications_create on vb.clarification_requests for insert to vb_runtime with check(requester_id=vb.actor() and ((task_id is not null and vb.can_task(organization_id,task_id)) or (incident_id is not null and vb.can_incident(organization_id,incident_id))));
create policy clarifications_update on vb.clarification_requests for update to vb_runtime using(vb.site_role(organization_id,site_id,'contractor') or (incident_id is not null and vb.can_incident(organization_id,incident_id))) with check(responder_id=vb.actor());
create policy pending_self on vb.pending_actions for all to vb_runtime using(actor_id=vb.actor() and organization_id=vb.scope_org() and vb.org_member(organization_id)) with check(actor_id=vb.actor() and vb.can_site(organization_id,site_id));
create policy idempotency_self on vb.idempotency_records for all to vb_runtime using(actor_id=vb.actor() and organization_id=vb.scope_org() and vb.org_member(organization_id)) with check(actor_id=vb.actor() and organization_id=vb.scope_org() and vb.org_member(organization_id));
create policy outbox_read on vb.outbox for select to vb_runtime using((organization_id=vb.scope_org() and (recipient_id=vb.actor() or vb.site_role(organization_id,site_id,'contractor'))) or vb.is_service());
create policy outbox_insert on vb.outbox for insert to vb_runtime with check((organization_id=vb.scope_org() and vb.org_member(organization_id)) or vb.is_service());
create policy outbox_dispatch on vb.outbox for update to vb_runtime using(vb.is_service()) with check(vb.is_service());
create policy notifications_read on vb.notifications for select to vb_runtime using(organization_id=vb.scope_org() and (user_id=vb.actor() or vb.site_role(organization_id,site_id,'contractor')));
create policy notifications_insert on vb.notifications for insert to vb_runtime with check((organization_id=vb.scope_org() and vb.org_member(organization_id)) or vb.is_service());
create policy notifications_update on vb.notifications for update to vb_runtime using(vb.is_service() or (organization_id=vb.scope_org() and user_id=vb.actor())) with check(vb.is_service() or user_id=vb.actor());
create policy inbound_service on vb.inbound_events for all to vb_runtime using(vb.is_service()) with check(vb.is_service());
create policy sessions_self on vb.conversation_sessions for all to vb_runtime using(actor_id=vb.actor() and organization_id=vb.scope_org()) with check(actor_id=vb.actor() and organization_id=vb.scope_org() and vb.org_member(organization_id));
create policy link_challenge_self on vb.whatsapp_link_challenges for all to vb_runtime using((actor_id=vb.actor() and organization_id=vb.scope_org()) or vb.is_service()) with check((actor_id=vb.actor() and organization_id=vb.scope_org() and vb.org_member(organization_id)) or vb.is_service());
create policy links_self on vb.whatsapp_links for all to vb_runtime using((user_id=vb.actor() and organization_id=vb.scope_org()) or vb.is_service()) with check((user_id=vb.actor() and organization_id=vb.scope_org() and vb.org_member(organization_id)) or vb.is_service());
create policy enrollment_contractors on vb.enrollment_codes for all to vb_runtime using(vb.site_role(organization_id,site_id,'contractor')) with check(vb.site_role(organization_id,site_id,'contractor') and created_by=vb.actor());
create policy audit_read on vb.audit_logs for select to vb_runtime using(organization_id=vb.scope_org() and (actor_id=vb.actor() or vb.site_role(organization_id,site_id,'contractor')));
create policy audit_insert on vb.audit_logs for insert to vb_runtime with check(actor_id=vb.actor() and organization_id=vb.scope_org() and vb.org_member(organization_id));

insert into vb.schema_migrations(version) values('20261128132841_p0_core');
