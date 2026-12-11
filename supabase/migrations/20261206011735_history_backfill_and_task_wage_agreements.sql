alter table vb.conversation_messages add column provenance text not null default 'recorded_turn',add column legacy_order bigint;
insert into vb.conversation_messages(session_id,organization_id,actor_id,request_id,role,locale,text,created_at,provenance,legacy_order)
select s.id,s.organization_id,s.actor_id,'legacy-context:'||m.ordinality,m.value->>'role',s.locale,m.value->>'content',s.updated_at,'legacy_context_exact_turn_time_unknown',m.ordinality
from vb.conversation_sessions s cross join lateral jsonb_array_elements(coalesce(s.context->'messages','[]'::jsonb)) with ordinality m(value,ordinality)
where m.value->>'role' in ('user','assistant') and length(m.value->>'content') between 1 and 24000
and not exists(select 1 from vb.conversation_messages existing where existing.session_id=s.id)
on conflict do nothing;
alter table vb.business_translations drop constraint business_translations_locale_check;
alter table vb.business_translations add constraint business_translations_locale_check check(locale in ('en','hi','bn','ta'));
alter table vb.wages add constraint task_agreement_same_site foreign key(organization_id,site_id,agreed_task_id) references vb.tasks(organization_id,site_id,id);
alter table vb.wage_allocations add column agreement_task_id uuid;
alter table vb.wage_allocations add constraint allocation_agreement_same_site foreign key(organization_id,site_id,agreement_task_id) references vb.tasks(organization_id,site_id,id);
do $$declare constraint_name text;begin
 select c.conname into constraint_name from pg_constraint c where c.conrelid='vb.wage_allocations'::regclass and c.contype='u' and cardinality(c.conkey)=4;
 if constraint_name is not null then execute format('alter table vb.wage_allocations drop constraint %I',constraint_name);end if;
end$$;
alter table vb.wage_allocations add constraint wage_allocation_period_agreement_key unique nulls not distinct(organization_id,site_id,worker_user_id,period,agreement_task_id);
