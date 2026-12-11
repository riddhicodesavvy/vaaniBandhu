-- Additive P1 data. Application runtime remains restricted; no public Data API grants.
create table vb.sponsor_requests (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,actor_id uuid not null references vb.users(id),
 provider text not null check(provider in ('crustdata','olostep')),endpoint text not null,request_hash text not null,
 state text not null check(state in ('reserved','succeeded','failed','uncertain')),http_status integer,credits_used numeric,
 latency_ms integer,safe_error text,created_at timestamptz not null default now(),finished_at timestamptz,
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create index sponsor_usage_scope on vb.sponsor_requests(organization_id,provider,created_at);
create table vb.sponsor_cache (
 organization_id uuid not null,site_id uuid not null,provider text not null,endpoint text not null,request_hash text not null,
 result jsonb,expires_at timestamptz not null default now(),lease_until timestamptz not null default now(),
 primary key(organization_id,site_id,provider,endpoint,request_hash),
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create table vb.supplier_research (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,actor_id uuid not null references vb.users(id),
 requirements jsonb not null,result jsonb not null,created_at timestamptz not null default now(),
 unique(organization_id,site_id,id),foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create index supplier_research_scope on vb.supplier_research(organization_id,site_id,created_at desc);
create table vb.procurements (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,creator_id uuid not null references vb.users(id),
 research_id uuid not null,supplier_id text not null,requirements jsonb not null,supplier_snapshot jsonb not null,
 state text not null default 'draft' check(state in ('draft','under_review','approved','rejected','cancelled')),
 version integer not null default 1 check(version>0),note text not null default '',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(organization_id,site_id,id),foreign key(organization_id,site_id,research_id) references vb.supplier_research(organization_id,site_id,id),
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create index procurements_scope on vb.procurements(organization_id,site_id,state,updated_at);
create table vb.procurement_events (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,procurement_id uuid not null,
 actor_id uuid not null references vb.users(id),version integer not null,state text not null,snapshot jsonb not null,
 created_at timestamptz not null default now(),unique(procurement_id,version),
 foreign key(organization_id,site_id,procurement_id) references vb.procurements(organization_id,site_id,id)
);
create index procurement_events_scope on vb.procurement_events(organization_id,site_id,procurement_id);
do $$ declare relation text; begin
 foreach relation in array array['sponsor_requests','sponsor_cache','supplier_research','procurements','procurement_events'] loop
 execute format('alter table vb.%I enable row level security',relation);
 execute format('alter table vb.%I force row level security',relation);
 execute format('revoke all on vb.%I from public,anon,authenticated',relation);
 execute format('grant select,insert,update on vb.%I to vb_runtime',relation);
 execute format('create policy p1_contractor_scope on vb.%I for all to vb_runtime using (vb.site_role(organization_id,site_id,''contractor'')) with check (vb.site_role(organization_id,site_id,''contractor''))',relation);
 end loop;
end $$;
revoke update on vb.procurement_events from vb_runtime;
