-- Which rule applies: once the bank has activated an administrator or an
-- approver on a business, every outgoing wire from its accounts needs those
-- people. A business with neither keeps its existing partner wire flow.
create function core.personal_payments_required(p_entity text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from core.entity_role where entity_id=p_entity and auth_user_id is not null
    and status='active' and role in ('administrator','approver'))
$$;

-- The person behind a live session who may act on this account now. No row
-- means no: a pending role, a viewer, another company's account, an ended or
-- expired session, a lost second factor, or a closed, locked, restricted or
-- frozen account. Callers compare the returned role with the act.
create function core.client_payment_access(p_session text,p_account text)
returns table (entity_id text,person_entity_id text,role text)
language sql stable security definer set search_path = '' as $$
  select r.entity_id,r.person_entity_id,r.role
  from core.client_session s
  join core.entity_role r on r.id=s.role_id and r.status='active' and r.auth_user_id is not null
    and r.role in ('administrator','approver')
  join core.entity b on b.id=r.entity_id and b.partner_id=r.partner_id and b.status in ('pending','active')
  join core.entity e on e.id=r.person_entity_id and e.partner_id=r.partner_id and e.status in ('pending','active')
  join core.partner p on p.id=r.partner_id and p.status='active'
  join core.api_token t on t.id=s.issuer_token_id and t.partner_id=p.id and t.instance_id=p.instance_id
    and t.status='active' and t.actor_type='partner' and (t.expires_at is null or t.expires_at>clock_timestamp())
  join core.account a on a.id=p_account and a.entity_id=r.entity_id and a.partner_id=r.partner_id
  join core.account_opening o on o.id=a.id and o.entity_id=a.entity_id and o.status='open' and o.approved_at is not null
  where s.id=p_session and s.revoked_at is null and s.expires_at>clock_timestamp()
    and a.status='open' and coalesce(a.lock_type,'none')='none' and coalesce(a.restriction,'none')='none'
    and a.debits_blocked is not true
    and not exists (select 1 from core.account_freeze f where f.account_ref=a.id and f.released_at is null)
    and not exists (select 1 from core.institution_freeze i where i.activated_at is not null and i.released_at is null)
    and core.client_mfa_live(r.auth_user_id,s.auth_session_id)
$$;
revoke all on function core.personal_payments_required(text), core.client_payment_access(text,text)
  from public,anon,authenticated;
grant execute on function core.personal_payments_required(text), core.client_payment_access(text,text)
  to service_role;

-- created_by keeps the session and created_at the time. The person and role
-- are read from that session by the trigger below, never from the caller.
alter table "core"."wire_transfer"
  add column "prepared_by_person" text references core.entity(id),
  add column "prepared_by_role" text check ("prepared_by_role" in ('administrator')),
  add constraint wire_preparer_complete check (num_nonnulls(prepared_by_person,prepared_by_role) in (0,2)
    and (prepared_by_person is null or created_by is not null));

-- approved_by or rejected_by keeps the session that decided, and
-- approved_at or rejected_at the time.
alter table "core"."payment_approval"
  add column "prepared_by_person" text references core.entity(id),
  add column "approved_by_person" text references core.entity(id),
  add column "rejected_by_person" text references core.entity(id),
  add column "decided_by_role" text check ("decided_by_role" in ('approver')),
  add constraint payment_approval_two_people check (
    approved_by_person is distinct from prepared_by_person or approved_by_person is null),
  add constraint payment_approval_rejector_person check (
    rejected_by_person is distinct from prepared_by_person or rejected_by_person is null),
  add constraint payment_approval_person_decision check (
    (prepared_by_person is null and num_nonnulls(approved_by_person,rejected_by_person,decided_by_role)=0)
    or (prepared_by_person is not null
      and (approved_at is null) = (approved_by_person is null)
      and (rejected_at is null) = (rejected_by_person is null)
      and (decided_by_role is null) = (approved_at is null and rejected_at is null)));

create function core.guard_wire_preparer() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  source text := new.originator->>'account_id';
  actor record;
begin
  if tg_op='UPDATE' then
    if row(new.prepared_by_person,new.prepared_by_role)
        is distinct from row(old.prepared_by_person,old.prepared_by_role)
      or (old.prepared_by_person is not null
        and row(new.created_by,new.created_at) is distinct from row(old.created_by,old.created_at))
    then raise exception 'wire_preparer_is_final'; end if;
    -- The approval record carries the person. The wire's flag follows it.
    if new.prepared_by_person is not null and new.dual_control_status is distinct from old.dual_control_status
      and not exists (select 1 from core.payment_approval p
        where p.resource_type='wire_transfer' and p.resource_id=new.id::text
          and case new.dual_control_status when 'approved' then p.approved_by_person is not null
            when 'rejected' then p.rejected_by_person is not null else false end)
    then raise exception 'personal_approval_required'; end if;
    return new;
  end if;

  new.prepared_by_person := null;
  new.prepared_by_role := null;
  if not exists (select 1 from core.account where id=source
      and core.personal_payments_required(entity_id)) then
    if exists (select 1 from core.client_session where id=new.created_by) then
      raise exception using errcode='P4003', message='payment_access_refused';
    end if;
    return new;
  end if;
  -- Wait for a concurrent sign-out or account restriction, then read again.
  perform 1 from core.client_session where id=new.created_by for share;
  perform 1 from core.account where id=source for share;
  select * into actor from core.client_payment_access(new.created_by,source);
  if not found then
    raise exception using errcode='P4003', message='payment_access_refused';
  end if;
  if actor.role<>'administrator' then
    raise exception using errcode='P4003', message='administrator_required';
  end if;
  new.prepared_by_person := actor.person_entity_id;
  new.prepared_by_role := actor.role;
  return new;
end
$$;
revoke all on function core.guard_wire_preparer() from public,anon,authenticated;
-- Runs before reserve_wire_volume and wire_beneficiary_guard, which read the
-- stamped preparer. PostgreSQL fires same-event triggers in name order.
create trigger personal_wire_preparer before insert or update on core.wire_transfer
  for each row execute function core.guard_wire_preparer();
