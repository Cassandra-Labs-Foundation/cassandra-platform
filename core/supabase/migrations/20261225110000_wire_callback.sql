-- PAY-2. No verified contact or independent source of positive call evidence
-- exists yet. The receipt is deliberately separate from a completed call.
alter table "core"."wire_transfer"
  add column "beneficiary_screening" jsonb,
  add column "callback" jsonb,
  add column "callback_key_hash" text unique,
  add constraint wire_no_contact_only check (
    (callback is null and callback_key_hash is null) or
    (callback_key_hash is not null and callback is not null and
     callback @> jsonb_build_object('wire_id',id,'outcome','not_attempted','reason','no_verified_contact') and
     not (callback ?| array['contact_id','phone','reference','performed_at','performed_by']))
  );

-- reserve_wire_volume runs first on insert and fixes business_prior_cents.
-- Lock the screened destination and keep existing G1 instructions blocked
-- too. A missing screen on a pre-migration wire still permits cancellation.
create function core.guard_wire_beneficiary() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if new.business_prior_cents is null then return new; end if;
  if tg_op = 'UPDATE' then
    if row(new.id,new.originator,new.beneficiary,new.amount,new.partner_id)
        is distinct from row(old.id,old.originator,old.beneficiary,old.amount,old.partner_id)
      or (old.beneficiary_screening is not null and new.beneficiary_screening is distinct from old.beneficiary_screening)
      or (old.callback is not null and row(new.callback,new.callback_key_hash)
        is distinct from row(old.callback,old.callback_key_hash))
    then raise exception 'wire_beneficiary_is_final'; end if;
  end if;
  if (new.status in ('completed','settled') and (tg_op='INSERT' or new.status is distinct from old.status))
    or (new.dual_control_status in ('approved','not_required') and
        (tg_op='INSERT' or new.dual_control_status is distinct from old.dual_control_status))
  then raise exception 'callback_required'; end if;
  if new.status in ('in_review','submitted') and (tg_op='INSERT' or new.status is distinct from old.status)
    and (new.beneficiary_screening->>'result') is distinct from 'clear'
  then raise exception 'beneficiary_screening_required'; end if;
  return new;
end
$$;
create trigger wire_beneficiary_guard before insert or update on core.wire_transfer
  for each row execute function core.guard_wire_beneficiary();

create function core.guard_wire_approval() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if new.resource_type='wire_transfer' and (new.approved_at is not null or new.approved_by is not null)
    and exists (select 1 from core.wire_transfer where id=new.resource_id::uuid and business_prior_cents is not null)
  then raise exception 'callback_required'; end if;
  return new;
end
$$;
create trigger wire_callback_before_approval before insert or update on core.payment_approval
  for each row execute function core.guard_wire_approval();

-- Tie the receipt to one credential and instruction. A retry after a lost
-- response recovers the first filing even if the customer has since canceled.
create function core.record_wire_no_contact(p_id uuid, p_actor text, p_key text, code text, p_provenance text)
  returns jsonb language plpgsql set search_path = '' as $$
declare
  w core.wire_transfer%rowtype;
  receipt jsonb;
  stamp timestamptz;
begin
  select * into w from core.wire_transfer where id=p_id for update;
  if not found or w.business_prior_cents is null then
    raise exception using errcode='P4004', message='wire_not_found';
  end if;
  if w.callback_key_hash=p_key and w.callback->>'recorded_by'=p_actor then
    return jsonb_build_object('receipt',w.callback,'replay',true);
  end if;
  if exists (select 1 from core.wire_transfer where callback_key_hash=p_key) then
    raise exception using errcode='P4009', message='idempotency_key_reused';
  end if;
  if w.status is distinct from 'submitted' or w.dual_control_status is distinct from 'required'
    or w.created_by=p_actor or w.callback is not null
    or w.beneficiary_screening->>'result' is distinct from 'clear'
    or code is distinct from 'wire_transfer.callback.recorded' then
    raise exception using errcode='P4009', message='invalid_state';
  end if;
  stamp := clock_timestamp();
  receipt := jsonb_build_object('id',gen_random_uuid(),'wire_id',w.id,'outcome','not_attempted',
    'reason','no_verified_contact','recorded_at',stamp,'recorded_by',p_actor);
  begin
    update core.wire_transfer set callback=receipt,callback_key_hash=p_key where id=w.id;
  exception when unique_violation then
    raise exception using errcode='P4009', message='idempotency_key_reused';
  end;
  insert into core.event(id,code,resource_type,resource_id,created_at,provenance,payload)
    values ('evt_' || w.id || '_no_contact',code,'wire_transfer','wire_transfer:' || w.id,stamp,
      p_provenance,receipt - 'recorded_by');
  return jsonb_build_object('receipt',receipt,'replay',false);
end
$$;
revoke all on function core.record_wire_no_contact(uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function core.record_wire_no_contact(uuid,text,text,text,text) to service_role;
