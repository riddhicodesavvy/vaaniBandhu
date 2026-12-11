-- Additive Telegram transport; legacy records and historical migrations remain.
create table vb.telegram_link_challenges (
 id uuid primary key default gen_random_uuid(), bot_id bigint not null,
 organization_id uuid not null,site_id uuid not null,actor_id uuid not null references vb.users(id),
 code_hash text not null unique,expires_at timestamptz not null,consumed_at timestamptz,
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create table vb.telegram_links (
 id uuid primary key default gen_random_uuid(),bot_id bigint not null,
 organization_id uuid not null,site_id uuid not null,user_id uuid not null references vb.users(id),
 sender_id bigint not null check(sender_id>0),chat_id bigint not null check(chat_id>0),
 consent_at timestamptz not null,verified_at timestamptz not null default now(),
 sensitive_auth_until timestamptz,last_inbound_at timestamptz,revoked_at timestamptz,
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create unique index telegram_sender_active on vb.telegram_links(bot_id,sender_id) where revoked_at is null;
create unique index telegram_user_active on vb.telegram_links(bot_id,user_id) where revoked_at is null;
create table vb.telegram_updates (
 id uuid primary key default gen_random_uuid(),bot_id bigint not null,update_id bigint not null,
 payload jsonb not null,state text not null default 'pending' check(state in ('pending','claimed','done','retry','dead_letter')),
 attempts integer not null default 0,lease_owner text,lease_token uuid,lease_until timestamptz,
 next_attempt_at timestamptz not null default now(),processing_result jsonb,last_error text,created_at timestamptz not null default now(),
 unique(bot_id,update_id)
);
create index telegram_updates_pending on vb.telegram_updates(bot_id,next_attempt_at,update_id) where state in ('pending','retry');
create table vb.telegram_polling_cursors (
 bot_id bigint primary key,next_offset bigint not null default 0,lease_owner text,lease_token uuid,lease_until timestamptz
);
alter table vb.outbox add column transport text not null default 'legacy';
create index outbox_telegram_pending on vb.outbox(organization_id,created_at) where transport='telegram' and dispatch_status in ('pending','retry');
alter table vb.telegram_link_challenges enable row level security;
alter table vb.telegram_link_challenges force row level security;
alter table vb.telegram_links enable row level security;
alter table vb.telegram_links force row level security;
alter table vb.telegram_updates enable row level security;
alter table vb.telegram_updates force row level security;
alter table vb.telegram_polling_cursors enable row level security;
alter table vb.telegram_polling_cursors force row level security;
revoke all on vb.telegram_link_challenges,vb.telegram_links,vb.telegram_updates,vb.telegram_polling_cursors from public,anon,authenticated;
grant select,insert,update on vb.telegram_link_challenges,vb.telegram_links,vb.telegram_updates,vb.telegram_polling_cursors to vb_runtime;
create policy telegram_challenges_self on vb.telegram_link_challenges for all to vb_runtime
 using(vb.is_service() or (actor_id=vb.actor() and organization_id=vb.scope_org() and vb.can_site(organization_id,site_id)))
 with check(vb.is_service() or (actor_id=vb.actor() and organization_id=vb.scope_org() and vb.can_site(organization_id,site_id)));
create policy telegram_links_self on vb.telegram_links for all to vb_runtime
 using(vb.is_service() or (user_id=vb.actor() and organization_id=vb.scope_org() and vb.can_site(organization_id,site_id)))
 with check(vb.is_service() or (user_id=vb.actor() and organization_id=vb.scope_org() and vb.can_site(organization_id,site_id)));
create policy telegram_updates_service on vb.telegram_updates for all to vb_runtime using(vb.is_service()) with check(vb.is_service());
create policy telegram_cursor_service on vb.telegram_polling_cursors for all to vb_runtime using(vb.is_service()) with check(vb.is_service());
