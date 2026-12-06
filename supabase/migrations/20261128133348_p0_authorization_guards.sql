-- Tighten the initial private schema; no existing records are removed.
alter policy facilities_member on vb.facilities using(
 vb.facility_member(organization_id,id) or (organization_id=vb.scope_org() and vb.org_member(organization_id) and exists(
 select 1 from vb.site_memberships m where m.organization_id=facilities.organization_id and m.user_id=vb.actor() and m.role='contractor' and m.status='active'))
);
create function vb.is_incident_reporter(org uuid,incident uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from vb.incidents i where i.organization_id=org and i.id=incident and i.reporter_id=vb.actor() and vb.can_site(org,i.site_id))
$$;
alter policy handovers_read on vb.hospital_handovers using(vb.facility_member(organization_id,facility_id) or vb.site_role(organization_id,site_id,'contractor') or vb.is_incident_reporter(organization_id,incident_id));
create function vb.supervisor_active(org uuid,site uuid,supervisor uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select org=vb.scope_org() and exists(select 1 from vb.site_memberships s join vb.organization_memberships o using(organization_id,user_id,role)
 where s.organization_id=org and s.site_id=site and s.user_id=supervisor and s.role='contractor' and s.status='active' and o.status='active')
$$;
create function vb.guard_assignment() returns trigger language plpgsql set search_path=pg_catalog as $$
declare task vb.tasks; allowed boolean;begin
 if current_user='postgres' then return new; end if;
 if new.organization_id<>old.organization_id or new.site_id<>old.site_id or new.task_id<>old.task_id or new.worker_user_id<>old.worker_user_id then raise exception 'Assignment identity is immutable' using errcode='42501'; end if;
 select * into task from vb.tasks where id=new.task_id and organization_id=new.organization_id;
 if not found then raise exception 'Task unavailable' using errcode='42501'; end if;
 if vb.site_role(new.organization_id,new.site_id,'contractor') then
  allowed=(new.state='completed' and old.state='submitted') or (new.state='in_progress' and old.state='submitted') or new.state in ('cancelled','assigned','paused') or new.state=old.state;
 else
  allowed=new.worker_user_id=vb.actor() and (
   (new.state='acknowledged' and old.state in ('assigned','paused','blocked','acknowledged')) or
   (new.state='in_progress' and old.state in ('acknowledged','paused','blocked')) or
   (new.state in ('paused','blocked','submitted') and old.state='in_progress') or new.state=old.state);
 end if;
 if not allowed or (old.state in ('completed','cancelled') and new.state<>old.state) then raise exception 'Invalid task transition' using errcode='23514'; end if;
 if new.state='in_progress' then
  if task.cancelled or new.acknowledged_version is distinct from task.version then raise exception 'Current revision acknowledgement required' using errcode='23514'; end if;
  if task.clearance_required and not exists(select 1 from vb.safety_clearances c where c.assignment_id=new.id and c.task_revision_id=task.current_revision_id and c.checklist_version_id=task.checklist_version_id and c.status='approved' and vb.supervisor_active(new.organization_id,new.site_id,c.supervisor_id)) then raise exception 'Current supervisor clearance required' using errcode='23514'; end if;
  if task.clearance_required and not exists(select 1 from vb.safety_assessments a where a.assignment_id=new.id and a.task_revision_id=task.current_revision_id and a.checklist_version_id=task.checklist_version_id and a.result='comprehension_recorded') then raise exception 'Current comprehension record required' using errcode='23514'; end if;
 end if;
 return new;
end$$;
create trigger assignment_transition_guard before update on vb.task_assignments for each row execute function vb.guard_assignment();

create function vb.guard_clearance() returns trigger language plpgsql set search_path=pg_catalog as $$
declare task vb.tasks; assignment vb.task_assignments;begin
 if current_user='postgres' then return new; end if;
 if TG_OP='UPDATE' then
  if row(new.organization_id,new.assignment_id,new.task_revision_id,new.checklist_version_id,new.supervisor_id,new.approved_at) is distinct from row(old.organization_id,old.assignment_id,old.task_revision_id,old.checklist_version_id,old.supervisor_id,old.approved_at) or new.status<>'revoked' or old.status='revoked' then raise exception 'Historical clearance is immutable' using errcode='42501'; end if;
  return new;
 end if;
 select * into assignment from vb.task_assignments where id=new.assignment_id and organization_id=new.organization_id;
 if not found or not vb.site_role(new.organization_id,assignment.site_id,'contractor') or new.supervisor_id<>vb.actor() then raise exception 'Supervisor permission required' using errcode='42501'; end if;
 select * into task from vb.tasks where id=assignment.task_id and organization_id=new.organization_id;
 if new.task_revision_id<>task.current_revision_id or new.checklist_version_id is distinct from task.checklist_version_id then raise exception 'Stale clearance revision' using errcode='40001'; end if;
 return new;
end$$;
create trigger clearance_guard before insert or update on vb.safety_clearances for each row execute function vb.guard_clearance();

create function vb.invalidate_task_clearance() returns trigger language plpgsql security definer set search_path=pg_catalog as $$begin
 if new.current_revision_id is distinct from old.current_revision_id or new.checklist_version_id is distinct from old.checklist_version_id then
  update vb.safety_clearances set status='revoked',revoked_at=now(),revocation_reason='task_or_checklist_revision_changed'
   where assignment_id in(select id from vb.task_assignments where task_id=new.id and organization_id=new.organization_id) and status='approved';
  update vb.task_assignments set acknowledged_version=null,version=version+1,state=case when state='in_progress' then 'paused' else 'assigned' end
   where task_id=new.id and organization_id=new.organization_id and state not in ('completed','cancelled');
 end if;return new;
end$$;
create trigger task_revision_invalidate after update on vb.tasks for each row execute function vb.invalidate_task_clearance();

-- Explicit scope guards for pending enrollment operations; clients cannot pick a role.
create function vb.redeem_enrollment(code text,person_name text,person_trade text,person_locale text) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare invitation vb.enrollment_codes;person uuid:=vb.actor();begin
 if person is null or length(person_name) not between 1 and 120 or length(person_trade) not between 1 and 80 or person_locale not in ('en','hi','bn','ta') then raise exception 'Invalid enrollment' using errcode='22023';end if;
 select * into invitation from vb.enrollment_codes where code_hash=code for update;
 if not found or invitation.expires_at<now() or invitation.redeemed_at is not null then raise exception 'Invitation unavailable' using errcode='22023';end if;
 insert into vb.organization_memberships(organization_id,user_id,role,status) values(invitation.organization_id,person,'worker','pending') on conflict do nothing;
 insert into vb.site_memberships(organization_id,site_id,user_id,role,status) values(invitation.organization_id,invitation.site_id,person,'worker','pending') on conflict do nothing;
 insert into vb.worker_profiles(organization_id,site_id,user_id,worker_code,display_name,trade,locale,available) values(invitation.organization_id,invitation.site_id,person,'WKR-'||substr(person::text,1,8),person_name,person_trade,person_locale,false) on conflict do nothing;
 update vb.enrollment_codes set redeemed_at=now(),redeemed_by=person where id=invitation.id;
 return jsonb_build_object('status','pending_approval');
end$$;
create function vb.approve_worker(org uuid,site uuid,person uuid) returns boolean language plpgsql security definer set search_path=pg_catalog as $$begin
 if not vb.site_role(org,site,'contractor') then raise exception 'Site supervisor required' using errcode='42501';end if;
 update vb.organization_memberships set status='active',approved_at=now() where organization_id=org and user_id=person and role='worker' and status='pending';
 update vb.site_memberships set status='active' where organization_id=org and site_id=site and user_id=person and role='worker' and status='pending';
 update vb.worker_profiles set available=true where organization_id=org and site_id=site and user_id=person;
 return found;
end$$;
revoke all on all functions in schema vb from public,anon,authenticated;
grant execute on all functions in schema vb to vb_runtime;
insert into vb.schema_migrations(version) values('20261128133348_p0_authorization_guards');
