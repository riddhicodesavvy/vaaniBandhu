alter table vb.attendance drop constraint attendance_reported_minutes_check;
alter table vb.attendance add constraint attendance_reported_minutes_check check(reported_minutes between 0 and 525600);
alter table vb.attendance drop constraint attendance_verified_minutes_check;
alter table vb.attendance add constraint attendance_verified_minutes_check check(verified_minutes is null or verified_minutes between 0 and reported_minutes);
alter table vb.business_translations drop constraint business_translations_kind_check;
alter table vb.business_translations add constraint business_translations_kind_check check(kind in ('task','message','leave','question','shift','attendance'));
create policy attendance_translation_read on vb.business_translations for select to vb_runtime using(kind='attendance' and exists(select 1 from vb.attendance a where a.id=record_id and a.organization_id=business_translations.organization_id and a.site_id=business_translations.site_id));
create policy attendance_translation_insert on vb.business_translations for insert to vb_runtime with check(kind='attendance' and exists(select 1 from vb.attendance a where a.id=record_id and a.organization_id=business_translations.organization_id and a.site_id=business_translations.site_id));
