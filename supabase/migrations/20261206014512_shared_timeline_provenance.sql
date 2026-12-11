alter table vb.clarification_requests add column source_locale text check(source_locale in ('en','hi','bn','ta')),add column response_locale text check(response_locale in ('en','hi','bn','ta')),add column responded_at timestamptz;
alter table vb.work_shifts add column source_locale text check(source_locale in ('en','hi','bn','ta'));
-- Recover reply timestamps only from recorded audit events; never use question time.
update vb.clarification_requests q set responded_at=a.replied_at from(select record_id,max(created_at) replied_at from vb.audit_logs where action='clarification.replied' group by record_id) a where q.id=a.record_id and q.response is not null;
alter table vb.business_translations drop constraint business_translations_kind_check;
alter table vb.business_translations add constraint business_translations_kind_check check(kind in ('task','message','leave','question','shift'));
drop policy business_translation_read on vb.business_translations;
drop policy business_translation_append on vb.business_translations;
create policy business_translation_read on vb.business_translations for select to vb_runtime using(vb.can_site(organization_id,site_id) and (
 kind='task' and vb.can_task(organization_id,record_id) or
 kind='message' and exists(select 1 from vb.task_messages m where m.id=record_id and m.organization_id=business_translations.organization_id) or
 kind='question' and exists(select 1 from vb.clarification_requests q where q.id=record_id and q.organization_id=business_translations.organization_id) or kind='shift' and exists(select 1 from vb.work_shifts sh where sh.id=record_id and sh.organization_id=business_translations.organization_id) or kind='leave' and exists(select 1 from vb.leave_requests r where r.id=record_id and r.organization_id=business_translations.organization_id)));
create policy business_translation_append on vb.business_translations for insert to vb_runtime with check(vb.can_site(organization_id,site_id) and (
 kind='task' and vb.can_task(organization_id,record_id) or
 kind='message' and exists(select 1 from vb.task_messages m where m.id=record_id and m.organization_id=business_translations.organization_id) or
 kind='question' and exists(select 1 from vb.clarification_requests q where q.id=record_id and q.organization_id=business_translations.organization_id) or kind='shift' and exists(select 1 from vb.work_shifts sh where sh.id=record_id and sh.organization_id=business_translations.organization_id) or kind='leave' and exists(select 1 from vb.leave_requests r where r.id=record_id and r.organization_id=business_translations.organization_id)));
