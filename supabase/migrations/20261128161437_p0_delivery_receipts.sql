alter table vb.inbound_events add column processing_result jsonb;
alter table vb.outbox add column delivery_status text not null default 'queued' check(delivery_status in ('queued','sent','delivered','read','failed'));
create index outbox_provider_id_idx on vb.outbox(provider_message_id) where provider_message_id is not null;
create index whatsapp_link_sender_idx on vb.whatsapp_links(provider_sender_id,last_inbound_at) where revoked_at is null;
