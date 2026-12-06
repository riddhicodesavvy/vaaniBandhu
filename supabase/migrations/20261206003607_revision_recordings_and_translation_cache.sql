alter table vb.task_messages add column task_revision_id uuid references vb.task_versions(id),
 add column sender_role text,add column sender_name text,add column channel text not null default 'unknown';
-- Unknown provenance of historical messages is intentionally not fabricated.
create table vb.source_recordings (
 id uuid primary key,organization_id uuid not null references vb.organizations(id),site_id uuid,
 actor_id uuid not null references vb.users(id),locale text not null check(locale in ('en','hi','bn','ta')),
 mime_type text not null,sha256 text not null,byte_size integer not null check(byte_size between 45 and 10485760),
 consent_at timestamptz not null,retention_days integer not null default 30 check(retention_days=30),
 task_id uuid,task_revision_id uuid references vb.task_versions(id),message_id uuid references vb.task_messages(id),
 expires_at timestamptz not null default now()+interval '1 day',created_at timestamptz not null default now(),
 foreign key(organization_id,site_id,task_id) references vb.tasks(organization_id,site_id,id),
 check((task_id is null)=(task_revision_id is null))
);
create index source_recordings_task on vb.source_recordings(task_id,task_revision_id);
alter table vb.source_recordings enable row level security;
alter table vb.source_recordings force row level security;
revoke all on vb.source_recordings from public,anon,authenticated,vb_runtime;
grant select,insert,update on vb.source_recordings to vb_runtime;
create policy recordings_read on vb.source_recordings for select to vb_runtime using(organization_id=vb.scope_org() and (
 actor_id=vb.actor() and vb.org_member(organization_id) or vb.can_site(organization_id,site_id) and task_id is not null and vb.can_task(organization_id,task_id) and
 (message_id is null or exists(select 1 from vb.task_messages m where m.id=message_id))));
create policy recordings_insert on vb.source_recordings for insert to vb_runtime with check(actor_id=vb.actor() and organization_id=vb.scope_org() and vb.org_member(organization_id) and task_id is null and task_revision_id is null and message_id is null);
create policy recordings_bind on vb.source_recordings for update to vb_runtime using(actor_id=vb.actor() and task_id is null and organization_id=vb.scope_org() and vb.org_member(organization_id)) with check(actor_id=vb.actor() and vb.can_site(organization_id,site_id) and vb.can_task(organization_id,task_id) and exists(select 1 from vb.task_versions v where v.id=task_revision_id and v.task_id=source_recordings.task_id));

create table vb.business_translations (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,site_id uuid not null,
 kind text not null check(kind in ('task','message','leave')),record_id uuid not null,revision integer not null,
 locale text not null check(locale in ('hi','bn','ta')),source_hash text not null,fields jsonb not null,
 provenance text not null default 'machine_unreviewed',created_at timestamptz not null default now(),
 unique(kind,record_id,revision,locale,source_hash)
);
alter table vb.business_translations enable row level security;
alter table vb.business_translations force row level security;
revoke all on vb.business_translations from public,anon,authenticated,vb_runtime;
grant select,insert on vb.business_translations to vb_runtime;
create policy business_translation_read on vb.business_translations for select to vb_runtime using(vb.can_site(organization_id,site_id) and (
 kind='task' and vb.can_task(organization_id,record_id) or
 kind='message' and exists(select 1 from vb.task_messages m where m.id=record_id and m.organization_id=business_translations.organization_id) or
 kind='leave' and exists(select 1 from vb.leave_requests r where r.id=record_id and r.organization_id=business_translations.organization_id)));
create policy business_translation_append on vb.business_translations for insert to vb_runtime with check(vb.can_site(organization_id,site_id) and (
 kind='task' and vb.can_task(organization_id,record_id) or
 kind='message' and exists(select 1 from vb.task_messages m where m.id=record_id and m.organization_id=business_translations.organization_id) or
 kind='leave' and exists(select 1 from vb.leave_requests r where r.id=record_id and r.organization_id=business_translations.organization_id)));
