-- Sending a protected wire. The ledger moves the money before the row can say
-- so, and refusing the row afterwards would leave the two disagreeing. So the
-- decision is taken here first, as a release claim on the wire, and "completed"
-- only records what a claim already allowed. Protected means a client prepared
-- it or the business has a bank-approved wire limit.
--
-- release_hold_id keeps the ledger hold, because the webhook later replaces
-- blnk_transaction_id. With the amount, it lets a retry find out whether the
-- ledger already paid before anything is sent again.
alter table "core"."wire_transfer"
  add column "release_by" text,
  add column "release_person" text references core.entity(id),
  add column "release_at" timestamptz,
  add column "release_amount_cents" bigint,
  add column "release_hold_id" text,
  add constraint wire_release_complete check (
    num_nonnulls(release_by,release_at,release_amount_cents,release_hold_id) in (0,4)
    and (release_person is null or release_by is not null)
    and (release_amount_cents is null or release_amount_cents between 1 and amount));

-- Is a claimed release possibly still at the ledger? The ledger refuses a
-- second full payment of one hold by itself. It would accept a second partial
-- one, so that waits longer than any request can run. PostgREST serves this as
-- a column.
create function core.release_pending(core.wire_transfer) returns boolean
  language sql stable set search_path = '' as $$
  select coalesce(($1).status='submitted' and ($1).release_at > clock_timestamp()
    - case when ($1).release_amount_cents < ($1).amount then interval '10 minutes' else interval '1 minute' end, false)
$$;

create function core.guard_wire_release() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  protected boolean := new.business_prior_cents is not null or new.prepared_by_person is not null;
  actor record;
begin
  if tg_op='INSERT' then
    if new.release_by is not null or new.release_at is not null then
      raise exception using errcode='P4009', message='release_required';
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
  if row(new.release_by,new.release_person,new.release_amount_cents,new.release_hold_id)
      is distinct from row(old.release_by,old.release_person,old.release_amount_cents,old.release_hold_id)
    and (new.release_at is not distinct from old.release_at or not protected) then
    raise exception using errcode='P4009', message='release_required';
  end if;
  if not protected then return new; end if;
  if new.created_at is distinct from old.created_at then raise exception 'wire_created_at_is_final'; end if;

  if new.dual_control_status is distinct from old.dual_control_status
    and new.dual_control_status in ('approved','rejected')
    and not exists (select 1 from core.payment_approval p
      where p.resource_type='wire_transfer' and p.resource_id=new.id::text
        and case new.dual_control_status when 'approved' then p.approved_at else p.rejected_at end is not null) then
    raise exception 'approval_record_required';
  end if;

  if new.release_at is distinct from old.release_at then
    if old.status is distinct from 'submitted' or new.status is distinct from old.status then
      raise exception using errcode='P4009', message='invalid_state';
    elsif core.release_pending(old) then
      raise exception using errcode='P4009', message='release_in_progress';
    elsif new.release_by is null or new.release_amount_cents is null
      or new.release_amount_cents not between 1 and new.amount
      or new.release_amount_cents is distinct from coalesce(old.release_amount_cents,new.release_amount_cents) then
      raise exception using errcode='P4009', message='release_amount_is_final';
    elsif coalesce(old.release_hold_id,old.blnk_transaction_id) is null then
      raise exception using errcode='P4009', message='not_held';
    elsif new.dual_control_status is distinct from 'approved' or not exists (select 1 from core.payment_approval p
        where p.resource_type='wire_transfer' and p.resource_id=new.id::text
          and p.approved_at is not null and p.rejected_at is null
          and (new.prepared_by_person is null or p.approved_by_person is not null)) then
      raise exception using errcode='P4009', message='dual_control_required';
    elsif core.payee_check(new)='unconfirmed' then
      raise exception using errcode='P4009', message='callback_required';
    end if;
    new.release_person := null;
    if new.prepared_by_person is not null then
      -- Wait for a concurrent sign-out or account restriction, then read again.
      perform 1 from core.client_session where id=new.release_by for share;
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
  end if;

  if new.status is distinct from old.status then
    -- A refused return goes back to completed. Only a completed wire gets there.
    if new.status in ('completed','settled') and old.status is distinct from 'return_requested'
      and (old.status is distinct from 'submitted' or old.release_by is null) then
      raise exception using errcode='P4009', message='release_required';
    elsif new.status in ('return_requested','returned')
      and coalesce(old.status,'') not in ('completed','return_requested') then
      raise exception using errcode='P4009', message='invalid_state';
    elsif new.status in ('canceled','rejected') and core.release_pending(old) then
      raise exception using errcode='P4009', message='release_in_progress';
    end if;
  end if;
  return new;
end
$$;
revoke all on function core.release_pending(core.wire_transfer),core.guard_wire_release() from public,anon,authenticated;
grant execute on function core.release_pending(core.wire_transfer) to service_role;
-- Named to run last, after the preparer and the business limit are stamped.
create trigger wire_release_guard before insert or update on core.wire_transfer
  for each row execute function core.guard_wire_release();
