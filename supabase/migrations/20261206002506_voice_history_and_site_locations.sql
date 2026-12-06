-- Additive, authoritative locations. No inferred street addresses or coordinates.
alter table vb.sites add column city text, add column state text, add column country text,
 add column postal_code text, add column latitude double precision, add column longitude double precision;
alter table vb.sites add constraint sites_coordinates check (
 (latitude is null and longitude is null) or
 (latitude between -90 and 90 and longitude between -180 and 180));
update vb.sites set city=v.city,state='Tamil Nadu',country='India'
from (values
 ('eb54a087-045a-4f3b-af9c-a6204a1d167e'::uuid,'Chennai'),
 ('b48b251d-93ac-460f-ac5e-5d3177f2177f'::uuid,'Madurai'),
 ('f5f42aa6-af73-40a2-a8e5-cb5ac1f7e302'::uuid,'Kanyakumari')
) v(id,city) where vb.sites.id=v.id and organization_id='e9f0bfe2-e905-4019-a0e0-07d6fd435b78';

-- Session context is deliberately disposable inference state. Messages are private,
-- append-only to the application role and survive the session's inference expiry.
create table vb.conversation_messages (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references vb.conversation_sessions(id),
 organization_id uuid not null references vb.organizations(id),
 actor_id uuid not null references vb.users(id),
 request_id text not null, role text not null check(role in ('user','assistant','error')),
 locale text not null check(locale in ('en','hi','bn','ta')),
 text text not null check(length(text) between 1 and 24000),
 created_at timestamptz not null default now(), unique(session_id,request_id,role)
);
create index conversation_messages_timeline on vb.conversation_messages(session_id,created_at,id);
alter table vb.conversation_messages enable row level security;
alter table vb.conversation_messages force row level security;
revoke all on vb.conversation_messages from public,anon,authenticated,vb_runtime;
grant select,insert on vb.conversation_messages to vb_runtime;
create policy private_messages_read on vb.conversation_messages for select to vb_runtime
 using(actor_id=vb.actor() and organization_id=vb.scope_org() and exists(
 select 1 from vb.conversation_sessions s where s.id=session_id and s.actor_id=vb.actor() and s.organization_id=conversation_messages.organization_id));
create policy private_messages_append on vb.conversation_messages for insert to vb_runtime
 with check(actor_id=vb.actor() and organization_id=vb.scope_org() and exists(
 select 1 from vb.conversation_sessions s where s.id=session_id and s.actor_id=vb.actor() and s.organization_id=conversation_messages.organization_id));

update vb.users u set locale='hi' where exists(select 1 from vb.worker_profiles w
 where w.user_id=u.id and w.organization_id='e9f0bfe2-e905-4019-a0e0-07d6fd435b78' and w.display_name='Rahul Sharma');
