-- Every wire is sent, canceled or rejected once.
--
-- 20261226021100 made protected wires take a release claim before the ledger
-- pays. Ordinary partner wires did not, so two partial confirms could both
-- pay, and a cancel could answer "canceled" after money had left. Now both
-- ways out of "submitted" are decisions saved here first, under the row's
-- lock, and only one of them can be taken:
--   release_*  who sends how much, from which ledger hold
--   closing_*  who gives the hold back, and whether that is a cancel or a reject
-- The ledger is asked only after that, and the final status only records it.
--
-- An ordinary wire keeps its approval rule (approved or not_required) and
-- needs nothing new from the partner. Wires already submitted have neither
-- decision yet and take one like any other.
alter table "core"."wire_transfer" add column "closing_as" text check ("closing_as" in ('canceled','rejected'));
alter table "core"."wire_transfer" add column "closing_by" text;
alter table "core"."wire_transfer" add column "closing_at" timestamptz;
alter table "core"."wire_transfer" add constraint wire_closing_complete
  check (num_nonnulls(closing_as,closing_by,closing_at) in (0,3));

-- Two points a later migration extends without repeating the guard: which
-- sessions a payment can come from, and wires whose money is held elsewhere
-- until they are released.
create function core.lock_payment_session(p_session text) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  -- Wait for a concurrent sign-out. The caller then reads the session again.
  perform 1 from core.client_session where id=p_session for share;
end
$$;
create function core.wire_held_elsewhere(p_wire uuid) returns boolean
  language sql stable security definer set search_path = '' as $$ select false $$;

create or replace function core.guard_wire_release() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  protected boolean := new.business_prior_cents is not null or new.prepared_by_person is not null;
  actor record;
begin
  if tg_op='INSERT' then
    if new.release_by is not null or new.release_at is not null then
      raise exception using errcode='P4009', message='release_required';
    elsif new.closing_as is not null then
      raise exception using errcode='P4009', message='invalid_state';
    end if;
    if protected then
      if new.status is distinct from 'pending_approval' or new.dual_control_status is distinct from 'required' then
        raise exception using errcode='P4009', message='wire_must_start_unapproved';
      end if;
      -- A callback compares the contact's date with this one.
      new.created_at := clock_timestamp();
    end if;
    return new;
  end if;

  -- The account decides which protections apply, so no wire can change it.
  if new.originator->>'account_id' is distinct from old.originator->>'account_id'
    or new.partner_id is distinct from old.partner_id then
    raise exception 'wire_account_is_final';
  end if;
  if protected and new.created_at is distinct from old.created_at then raise exception 'wire_created_at_is_final'; end if;
  if protected and new.dual_control_status is distinct from old.dual_control_status
    and new.dual_control_status in ('approved','rejected')
    and not exists (select 1 from core.payment_approval p
      where p.resource_type='wire_transfer' and p.resource_id=new.id::text
        and case new.dual_control_status when 'approved' then p.approved_at else p.rejected_at end is not null) then
    raise exception 'approval_record_required';
  end if;

  if new.release_at is distinct from old.release_at then
    if old.status is distinct from 'submitted' or new.status is distinct from old.status then
      raise exception using errcode='P4009', message='invalid_state';
    elsif old.closing_as is not null or new.closing_as is not null then
      raise exception using errcode='P4009', message='wire_closing';
    elsif core.release_pending(old) then
      raise exception using errcode='P4009', message='release_in_progress';
    elsif new.release_by is null or new.release_amount_cents is null
      or new.release_amount_cents not between 1 and new.amount
      or new.release_amount_cents is distinct from coalesce(old.release_amount_cents,new.release_amount_cents) then
      raise exception using errcode='P4009', message='release_amount_is_final';
    elsif coalesce(old.release_hold_id,old.blnk_transaction_id) is null and not core.wire_held_elsewhere(new.id) then
      raise exception using errcode='P4009', message='not_held';
    elsif not protected and coalesce(new.dual_control_status,'') not in ('approved','not_required') then
      raise exception using errcode='P4009', message='dual_control_required';
    elsif protected and (new.dual_control_status is distinct from 'approved' or not exists (select 1 from core.payment_approval p
        where p.resource_type='wire_transfer' and p.resource_id=new.id::text
          and p.approved_at is not null and p.rejected_at is null
          and (new.prepared_by_person is null or p.approved_by_person is not null))) then
      raise exception using errcode='P4009', message='dual_control_required';
    elsif core.payee_check(new)='unconfirmed' then
      raise exception using errcode='P4009', message='callback_required';
    end if;
    new.release_person := null;
    if new.prepared_by_person is not null then
      -- Wait for a concurrent sign-out or account restriction, then read again.
      perform core.lock_payment_session(new.release_by);
      perform 1 from core.account where id=new.originator->>'account_id' for share;
      select * into actor from core.client_payment_access(new.release_by,new.originator->>'account_id');
      if not found then
        raise exception using errcode='P4003', message='payment_access_refused';
      elsif actor.role<>'administrator' then
        raise exception using errcode='P4003', message='administrator_required';
      end if;
      new.release_person := actor.person_entity_id;
    end if;
    new.release_at := clock_timestamp();
    new.release_hold_id := coalesce(old.release_hold_id,old.blnk_transaction_id);
  elsif row(new.release_by,new.release_person,new.release_amount_cents,new.release_hold_id)
      is distinct from row(old.release_by,old.release_person,old.release_amount_cents,old.release_hold_id)
    -- A wire held elsewhere gets its own hold during the release, once.
    and not (old.release_by is not null and old.release_hold_id is null and new.release_hold_id is not null
      and row(new.release_by,new.release_person,new.release_amount_cents)
        is not distinct from row(old.release_by,old.release_person,old.release_amount_cents)) then
    raise exception using errcode='P4009', message='release_required';
  end if;

  if row(new.closing_as,new.closing_by,new.closing_at) is distinct from row(old.closing_as,old.closing_by,old.closing_at) then
    if old.closing_as is not null or new.closing_as is null then
      raise exception using errcode='P4009', message='wire_closing';
    elsif old.status is distinct from 'submitted' or new.status is distinct from old.status then
      raise exception using errcode='P4009', message='invalid_state';
    elsif core.release_pending(old) or core.wire_held_elsewhere(new.id) then
      raise exception using errcode='P4009', message='release_in_progress';
    end if;
    new.closing_at := clock_timestamp();
  end if;

  if new.status is distinct from old.status and old.status is not null then
    if not coalesce(case old.status
        when 'pending_approval' then new.status in ('submitted','in_review','rejected','canceled')
        when 'in_review' then new.status in ('pending_approval','rejected','canceled')
        when 'submitted' then new.status in ('completed','rejected','canceled')
        when 'completed' then new.status='return_requested'
        -- A refused return goes back to completed.
        when 'return_requested' then new.status in ('completed','returned')
        else false end,false) then
      raise exception using errcode='P4009', message='invalid_state';
    elsif old.status='submitted' and new.status='completed' then
      -- Money the ledger has paid is recorded, whatever was decided since.
      if old.release_by is null or old.release_hold_id is null then
        raise exception using errcode='P4009', message='release_required';
      end if;
    elsif old.status='submitted' and old.closing_as is distinct from new.status then
      raise exception using errcode='P4009',
        message=case when core.release_pending(old) then 'release_in_progress' else 'wire_closing_required' end;
    end if;
  end if;
  return new;
end
$$;
revoke all on function core.guard_wire_release(),core.lock_payment_session(text),core.wire_held_elsewhere(uuid)
  from public,anon,authenticated;
