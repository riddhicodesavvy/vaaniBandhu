-- Scope selectors come only from membership resolution, and are transaction-local.
create or replace function vb.site_role(org uuid,site uuid,wanted text) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select org=vb.scope_org() and site=nullif(current_setting('app.site_id',true),'')::uuid and exists(
 select 1 from vb.site_memberships m join vb.organization_memberships o using(organization_id,user_id,role)
 where m.organization_id=org and m.site_id=site and m.user_id=vb.actor() and m.role=wanted and m.status='active' and o.status='active')
$$;
create or replace function vb.facility_member(org uuid,facility uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select org=vb.scope_org() and facility=nullif(current_setting('app.facility_id',true),'')::uuid and exists(
 select 1 from vb.facility_memberships m join vb.organization_memberships o using(organization_id,user_id,role)
 where m.organization_id=org and m.facility_id=facility and m.user_id=vb.actor() and m.status='active' and o.status='active')
$$;
alter table vb.conversation_sessions add column facility_id uuid references vb.facilities(id);
alter table vb.whatsapp_link_challenges add column facility_id uuid references vb.facilities(id);
alter table vb.whatsapp_links add column facility_id uuid references vb.facilities(id),add column last_inbound_at timestamptz;
create table vb.audio_assets (
 id uuid primary key,organization_id uuid not null references vb.organizations(id),site_id uuid references vb.sites(id),facility_id uuid references vb.facilities(id),
 actor_id uuid not null references vb.users(id),locale text not null check(locale in ('en','hi','bn','ta')),mime_type text not null default 'audio/wav',
 created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '1 day'
);
alter table vb.audio_assets enable row level security;
alter table vb.audio_assets force row level security;
revoke all on vb.audio_assets from public,anon,authenticated;
grant select,insert,update on vb.audio_assets to vb_runtime;
create policy audio_self on vb.audio_assets for all to vb_runtime using(actor_id=vb.actor() and organization_id=vb.scope_org() and (vb.can_site(organization_id,site_id) or vb.facility_member(organization_id,facility_id))) with check(actor_id=vb.actor() and organization_id=vb.scope_org() and (vb.can_site(organization_id,site_id) or vb.facility_member(organization_id,facility_id)));
create index audio_actor_idx on vb.audio_assets(organization_id,actor_id,expires_at);
create index audio_site_idx on vb.audio_assets(site_id);
create index audio_facility_idx on vb.audio_assets(facility_id);
create index sessions_facility_idx on vb.conversation_sessions(facility_id);
create index link_challenge_facility_idx on vb.whatsapp_link_challenges(facility_id);
create index link_facility_idx on vb.whatsapp_links(facility_id);
