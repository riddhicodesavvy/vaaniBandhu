create or replace function vb.correct_worker_language(org uuid,target_site uuid,person uuid,old_locale text,new_locale text)
returns void language plpgsql security definer set search_path=pg_catalog as $$begin
 if org is distinct from vb.scope_org() or target_site is distinct from nullif(current_setting('app.site_id',true),'')::uuid or not vb.site_role(org,target_site,'contractor') or not vb.worker_active(org,target_site,person) or new_locale not in ('en','hi','bn','ta') then raise exception 'Profile correction forbidden' using errcode='42501';end if;
 update vb.users set locale=new_locale where id=person and locale=old_locale and status='active';
 if not found then raise exception 'Profile language changed' using errcode='40001';end if;
end$$;

