create function vb.p1_internal_notification(org uuid,recipient uuid,record uuid,event text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare result uuid;
begin
 if not vb.is_service() then raise exception 'Service required' using errcode='42501';end if;
 select n.id into result from vb.notifications n where n.organization_id=org and n.user_id=recipient and n.record_ref=record and n.event_type=event limit 1;
 return result;
end $$;
revoke all on function vb.p1_internal_notification(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function vb.p1_internal_notification(uuid,uuid,uuid,text) to vb_runtime;
