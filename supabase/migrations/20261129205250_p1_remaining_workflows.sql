-- Additive P1 workflows. No grants to public API roles and no hosted resets.
create table vb.work_shifts (
 id uuid primary key, organization_id uuid not null,site_id uuid not null,worker_user_id uuid not null,
 starts_at timestamptz not null,ends_at timestamptz not null check(ends_at>starts_at and ends_at-starts_at<=interval '24 hours'),
 label text not null,cancelled boolean not null default false,version integer not null default 1,
 created_at timestamptz not null default now(),
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id)
);
create index shifts_worker_schedule on vb.work_shifts(organization_id,site_id,worker_user_id,starts_at,ends_at) where not cancelled;
create table vb.wage_versions (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,wage_id uuid not null,
 version integer not null,snapshot jsonb not null,reason text not null,actor_id uuid not null references vb.users(id),
 created_at timestamptz not null default now(),unique(wage_id,version),
 foreign key(organization_id,site_id,wage_id) references vb.wages(organization_id,site_id,id)
);
create table vb.materials (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,item text not null,unit text not null,
 quantity_milli bigint not null check(quantity_milli between 0 and 1000000000000),
 reorder_point_milli bigint not null default 0 check(reorder_point_milli between 0 and 1000000000000),
 version integer not null default 1,created_at timestamptz not null default now(),
 unique(organization_id,site_id,id),unique(organization_id,site_id,item,unit),
 foreign key(organization_id,site_id) references vb.sites(organization_id,id)
);
create table vb.material_movements (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,material_id uuid not null,
 delta_milli bigint not null,quantity_after_milli bigint not null check(quantity_after_milli>=0),
 version integer not null,reason text not null,actor_id uuid not null references vb.users(id),created_at timestamptz not null default now(),
 unique(material_id,version),foreign key(organization_id,site_id,material_id) references vb.materials(organization_id,site_id,id)
);
create table vb.task_requests (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,task_id uuid not null,
 worker_user_id uuid not null,task_version integer not null,
 kind text not null check(kind in ('deadline_extension','wrong_assignment')),requested_end timestamptz,reason text not null,
 state text not null default 'open' check(state in ('open','approved','rejected')),response text,version integer not null default 1,
 created_at timestamptz not null default now(),
 foreign key(organization_id,site_id,task_id) references vb.tasks(organization_id,site_id,id),
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id),
 check((kind='deadline_extension' and requested_end is not null) or (kind='wrong_assignment' and requested_end is null))
);
create index task_requests_worker on vb.task_requests(organization_id,site_id,worker_user_id,created_at desc);
create index task_requests_task on vb.task_requests(task_id);
create table vb.task_messages (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,task_id uuid not null,
 sender_id uuid not null references vb.users(id),recipient_id uuid not null references vb.users(id),
 text text not null,locale text not null check(locale in ('en','hi','bn','ta')),created_at timestamptz not null default now(),
 foreign key(organization_id,site_id,task_id) references vb.tasks(organization_id,site_id,id),check(sender_id<>recipient_id)
);
create index task_messages_participants on vb.task_messages(organization_id,site_id,recipient_id,sender_id,created_at desc);
create index task_messages_task on vb.task_messages(task_id);
create table vb.completion_photos (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,task_id uuid not null,
 worker_user_id uuid not null,task_revision_id uuid not null,caption text not null,sha256 text not null,
 mime_type text not null check(mime_type='image/png'),content bytea not null check(octet_length(content)<=2097152),
 width integer not null check(width between 1 and 2048),height integer not null check(height between 1 and 2048),
 created_at timestamptz not null default now(),
 foreign key(organization_id,site_id,task_id) references vb.tasks(organization_id,site_id,id),
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id),
 foreign key(organization_id,task_id,task_revision_id) references vb.task_versions(organization_id,task_id,id)
);
create index photos_task on vb.completion_photos(organization_id,site_id,task_id,worker_user_id);
create index photos_revision on vb.completion_photos(task_revision_id);
create table vb.incident_people (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,incident_id uuid not null,
 worker_user_id uuid,provisional_label text not null,reported_observation text not null,
 version integer not null default 1,created_at timestamptz not null default now(),
 foreign key(organization_id,site_id,incident_id) references vb.incidents(organization_id,site_id,id),
 foreign key(organization_id,site_id,worker_user_id) references vb.worker_profiles(organization_id,site_id,user_id)
);
create index people_incident on vb.incident_people(organization_id,site_id,incident_id);
create table vb.incident_duplicate_reviews (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,incident_id uuid not null,other_incident_id uuid not null,
 decision text not null check(decision in ('possible_duplicate','distinct')),reason text not null,actor_id uuid not null references vb.users(id),
 created_at timestamptz not null default now(),check(incident_id<>other_incident_id),
 foreign key(organization_id,site_id,incident_id) references vb.incidents(organization_id,site_id,id),
 foreign key(organization_id,site_id,other_incident_id) references vb.incidents(organization_id,site_id,id)
);
create index duplicate_incidents on vb.incident_duplicate_reviews(organization_id,site_id,incident_id,other_incident_id);
create index duplicate_other_incident on vb.incident_duplicate_reviews(other_incident_id);
create table vb.handover_transfers (
 id uuid primary key,organization_id uuid not null,site_id uuid not null,source_handover_id uuid not null,
 destination_handover_id uuid not null,reason text not null,actor_id uuid not null references vb.users(id),created_at timestamptz not null default now(),
 unique(source_handover_id),foreign key(organization_id,source_handover_id) references vb.hospital_handovers(organization_id,id),
 foreign key(organization_id,destination_handover_id) references vb.hospital_handovers(organization_id,id)
);
create index transfers_destination on vb.handover_transfers(destination_handover_id);
alter table vb.wage_disputes drop constraint wage_disputes_state_check;
alter table vb.wage_disputes add constraint wage_disputes_state_check check(state in ('open','responded','resolved'));

do $$declare t text;begin
 foreach t in array array['work_shifts','wage_versions','materials','material_movements','task_requests','task_messages','completion_photos','incident_people','incident_duplicate_reviews','handover_transfers'] loop
 execute format('alter table vb.%I enable row level security',t);
 execute format('alter table vb.%I force row level security',t);
 execute format('revoke all on vb.%I from public,anon,authenticated',t);
 execute format('grant select,insert on vb.%I to vb_runtime',t);
 end loop;
end $$;
grant update on vb.work_shifts,vb.materials,vb.task_requests to vb_runtime;
create policy shifts_read on vb.work_shifts for select to vb_runtime using(vb.site_role(organization_id,site_id,'contractor') or (worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker')));
create policy shifts_insert on vb.work_shifts for insert to vb_runtime with check(vb.site_role(organization_id,site_id,'contractor'));
create policy shifts_update on vb.work_shifts for update to vb_runtime using(vb.site_role(organization_id,site_id,'contractor')) with check(vb.site_role(organization_id,site_id,'contractor'));
create policy wage_versions_read on vb.wage_versions for select to vb_runtime using(exists(select 1 from vb.wages w where w.id=wage_id));
create policy wage_versions_insert on vb.wage_versions for insert to vb_runtime with check(actor_id=vb.actor() and vb.site_role(organization_id,site_id,'contractor'));
create policy wages_p1_update on vb.wages for update to vb_runtime using(vb.site_role(organization_id,site_id,'contractor')) with check(vb.site_role(organization_id,site_id,'contractor'));
create policy materials_contractor on vb.materials for all to vb_runtime using(vb.site_role(organization_id,site_id,'contractor')) with check(vb.site_role(organization_id,site_id,'contractor'));
create policy movements_read on vb.material_movements for select to vb_runtime using(vb.site_role(organization_id,site_id,'contractor'));
create policy movements_insert on vb.material_movements for insert to vb_runtime with check(actor_id=vb.actor() and vb.site_role(organization_id,site_id,'contractor'));
create policy requests_read on vb.task_requests for select to vb_runtime using(vb.site_role(organization_id,site_id,'contractor') or (worker_user_id=vb.actor() and vb.can_task(organization_id,task_id)));
create policy requests_insert on vb.task_requests for insert to vb_runtime with check(worker_user_id=vb.actor() and state='open' and version=1 and response is null and vb.site_role(organization_id,site_id,'worker') and vb.can_task(organization_id,task_id));
create policy requests_update on vb.task_requests for update to vb_runtime using(vb.site_role(organization_id,site_id,'contractor')) with check(vb.site_role(organization_id,site_id,'contractor'));
create policy messages_read on vb.task_messages for select to vb_runtime using(vb.can_task(organization_id,task_id) and (sender_id=vb.actor() or recipient_id=vb.actor()));
create policy messages_insert on vb.task_messages for insert to vb_runtime with check(sender_id=vb.actor() and vb.can_task(organization_id,task_id) and (
 (vb.site_role(organization_id,site_id,'worker') and exists(select 1 from vb.tasks t where t.id=task_id and t.creator_id=recipient_id) and vb.supervisor_active(organization_id,site_id,recipient_id)) or
 (vb.site_role(organization_id,site_id,'contractor') and exists(select 1 from vb.task_assignments a where a.task_id=task_messages.task_id and a.worker_user_id=recipient_id) and vb.worker_active(organization_id,site_id,recipient_id))));
create policy photos_read on vb.completion_photos for select to vb_runtime using(vb.site_role(organization_id,site_id,'contractor') or (worker_user_id=vb.actor() and vb.can_task(organization_id,task_id)));
create policy photos_insert on vb.completion_photos for insert to vb_runtime with check(worker_user_id=vb.actor() and vb.site_role(organization_id,site_id,'worker') and vb.can_task(organization_id,task_id));
create policy people_read on vb.incident_people for select to vb_runtime using(vb.can_incident(organization_id,incident_id));
create policy people_insert on vb.incident_people for insert to vb_runtime with check(vb.site_role(organization_id,site_id,'contractor') and vb.can_incident(organization_id,incident_id));
create policy duplicate_read on vb.incident_duplicate_reviews for select to vb_runtime using(vb.site_role(organization_id,site_id,'contractor'));
create policy duplicate_insert on vb.incident_duplicate_reviews for insert to vb_runtime with check(actor_id=vb.actor() and vb.site_role(organization_id,site_id,'contractor') and vb.can_incident(organization_id,incident_id) and vb.can_incident(organization_id,other_incident_id));
create policy transfers_read on vb.handover_transfers for select to vb_runtime using(exists(select 1 from vb.hospital_handovers h where h.id=source_handover_id or h.id=destination_handover_id));
create policy transfers_insert on vb.handover_transfers for insert to vb_runtime with check(actor_id=vb.actor() and vb.site_role(organization_id,site_id,'contractor'));
create policy facilities_p1_catalog on vb.facilities for select to vb_runtime using(vb.can_site(organization_id,nullif(current_setting('app.site_id',true),'')::uuid));
create policy handovers_p1_transfer on vb.hospital_handovers for insert to vb_runtime with check(vb.site_role(organization_id,site_id,'contractor') and vb.can_incident(organization_id,incident_id));
