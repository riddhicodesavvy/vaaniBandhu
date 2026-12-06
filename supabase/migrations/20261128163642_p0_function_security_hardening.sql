alter function vb.actor() set search_path=pg_catalog;
alter function vb.scope_org() set search_path=pg_catalog;
alter function vb.is_service() set search_path=pg_catalog;
alter function vb.can_site(uuid,uuid) set search_path=pg_catalog;
alter policy users_self on vb.users using(firebase_uid=(select current_setting('app.firebase_uid',true))) with check(firebase_uid=(select current_setting('app.firebase_uid',true)));
