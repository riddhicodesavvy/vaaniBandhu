alter table vb.notifications add column message text check(char_length(message)<=1000);
alter table vb.outbox add column facility_id uuid references vb.facilities(id);
alter table vb.clarification_requests add column requester_facility_id uuid references vb.facilities(id);
create index outbox_facility_idx on vb.outbox(facility_id);
create index clarification_facility_idx on vb.clarification_requests(requester_facility_id);
