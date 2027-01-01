-- Every outgoing wire's payee is screened, not only wires under the bank profile.
--
-- Until now this guard returned at once for a wire with no bank-approved
-- business limit and no personal preparer, so such a wire could be submitted,
-- approved and released with no sanctions comparison on its record. The rule
-- in x-gates.wire_beneficiary (screening_required) now covers every wire, and
-- this guard holds the same line against every writer, service_role included:
--
--   * no wire enters in_review or submitted without a clear comparison;
--   * no wire is approved without one;
--   * no release is claimed without one. The claim is the last row change
--     before the ledger pays, so a wire submitted before this migration with
--     no comparison stops here and never after the money has moved;
--   * once a comparison is saved, neither it nor the payee it speaks for can
--     change.
--
-- The callback rules stay exactly as they were, and still apply only to wires
-- under the bank profile. Their checks run in the same order as before.
--
-- Apply AFTER the api function that screens every wire is deployed. With the
-- older function, a wire outside the profile reaches "submitted" with no
-- comparison and is refused here with beneficiary_screening_required.
--
-- Wires already in flight without a comparison: they can still be canceled or
-- rejected. They cannot be approved, released, or (from in_review) submitted.
-- The remedy is to cancel and prepare again.
create or replace function core.guard_wire_beneficiary() returns trigger
  language plpgsql set search_path = '' as $$
declare
  profiled boolean := new.business_prior_cents is not null or new.prepared_by_person is not null;
  clear boolean := (new.beneficiary_screening->>'result') is not distinct from 'clear';
begin
  if profiled then
    if tg_op = 'UPDATE' then
      if row(new.id,new.originator,new.beneficiary,new.amount,new.partner_id)
          is distinct from row(old.id,old.originator,old.beneficiary,old.amount,old.partner_id)
        or (old.beneficiary_screening is not null and new.beneficiary_screening is distinct from old.beneficiary_screening)
        or (old.callback is not null and row(new.callback,new.callback_key_hash)
          is distinct from row(old.callback,old.callback_key_hash))
      then raise exception 'wire_beneficiary_is_final'; end if;
      if old.callback is null and new.callback is not null
        and exists (select 1 from core.beneficiary_callback c where c.wire_id=new.id and c.outcome='confirmed')
      then raise exception using errcode='P4009', message='callback_already_recorded'; end if;
    end if;
    if new.dual_control_status = 'not_required' and (tg_op='INSERT' or old.dual_control_status is distinct from 'not_required')
    then raise exception 'callback_required'; end if;
    if new.dual_control_status = 'approved' and (tg_op='INSERT' or old.dual_control_status is distinct from 'approved')
      and core.payee_check(new) = 'unconfirmed'
    then raise exception 'callback_required'; end if;
    -- The ledger has already moved the funds when this row is marked. Rely on
    -- the approval, so a call filed in between cannot split the two records.
    if new.status in ('completed','settled') and (tg_op='INSERT' or new.status is distinct from old.status)
      and new.dual_control_status is distinct from 'approved'
    then raise exception 'callback_required'; end if;
  elsif tg_op = 'UPDATE' and old.beneficiary_screening is not null
    and (new.beneficiary is distinct from old.beneficiary
      or new.beneficiary_screening is distinct from old.beneficiary_screening)
  then raise exception 'wire_beneficiary_is_final'; end if;

  -- Every wire, whatever its profile.
  if not clear then
    if new.status in ('in_review','submitted') and (tg_op='INSERT' or new.status is distinct from old.status)
    then raise exception 'beneficiary_screening_required'; end if;
    if new.dual_control_status in ('approved','not_required')
      and (tg_op='INSERT' or new.dual_control_status is distinct from old.dual_control_status)
    then raise exception using errcode='P4009', message='beneficiary_screening_required'; end if;
    if tg_op = 'UPDATE' and new.release_at is distinct from old.release_at
    then raise exception using errcode='P4009', message='beneficiary_screening_required'; end if;
  end if;
  return new;
end
$$;
