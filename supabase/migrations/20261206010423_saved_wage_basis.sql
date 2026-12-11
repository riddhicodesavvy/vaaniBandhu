-- Existing rate snapshots have always used an hourly calculation.
alter table vb.wages add column basis text not null default 'hourly' check(basis in ('hourly','daily','task')),
 add column standard_day_minutes integer check(standard_day_minutes between 1 and 1440),
 add column agreed_task_id uuid references vb.tasks(id);
alter table vb.wages add constraint saved_wage_basis_evidence check(
 (basis='hourly') or (basis='daily' and standard_day_minutes is not null) or
 (basis='task' and agreed_task_id is not null and regular_minutes=0 and overtime_minutes=0));
create unique index task_wage_agreement on vb.wages(organization_id,site_id,worker_user_id,agreed_task_id) where basis='task';

create function vb.correct_worker_language(org uuid,target_site uuid,person uuid,old_locale text,new_locale text)
returns void language plpgsql security definer set search_path=pg_catalog as $$begin
 if org is distinct from vb.scope_org() or target_site is distinct from vb.scope_site() or not vb.site_role(org,target_site,'contractor') or not vb.worker_active(org,target_site,person) or new_locale not in ('en','hi','bn','ta') then raise exception 'Profile correction forbidden' using errcode='42501';end if;
 update vb.users set locale=new_locale where id=person and locale=old_locale and status='active';
 if not found then raise exception 'Profile language changed' using errcode='40001';end if;
end$$;
revoke all on function vb.correct_worker_language(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function vb.correct_worker_language(uuid,uuid,uuid,text,text) to vb_runtime;
