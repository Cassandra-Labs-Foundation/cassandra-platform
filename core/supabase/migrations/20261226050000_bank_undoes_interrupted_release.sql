-- The bank can undo a wire release that stopped part way.
--
-- Until now only the business's administrator could finish a release once its
-- first placement had come back. If a freeze stopped it there and that person
-- then lost access, nobody could move the money again.
--
-- This is the same undo every canceled wire takes, with one more way in: from
-- "releasing", for a bank reviewer only, with a reason. It pays nobody. What
-- already came back goes from the wire's own balance to the business's
-- operating account, the sources still held are given back where they are, and
-- the wire closes as canceled.
--
-- Undo and pay exclude each other twice over:
--   here    a payout is only committed after its hold was saved while the
--           state was "releasing". Leaving that state, under the wire's lock,
--           ends that. The closing decision then stops any later release claim.
--   ledger  if a payout hold was already saved, its commit may be on the way.
--           Then the state only changes once the ledger has voided that hold,
--           and it refuses to void a hold it has paid.
--
-- Who stopped a wire, and why, is saved with that decision, for every wire.
-- What the bank or operations wrote is for their own staff, so the words of a
-- partner or client are kept apart and are all their credentials are shown.
-- Rows closed before this have neither, and then the reason stays hidden.
alter table "core"."wire_transfer" add column "closer" jsonb;
alter table "core"."wire_transfer" add column "customer_reason" text;
alter table "core"."wire_transfer" add constraint wire_closer_named
  check (closer is null or coalesce(closer->>'party','') in ('bank','operations','partner','client') and closer->>'token' is not null);

-- One event when a person stops a wire, built from the saved decision, so it
-- is the same whoever finishes it, and however often.
create function core.record_wire_canceled(p_wire uuid,p_event jsonb)
returns void language sql volatile security definer set search_path = '' as $$
  insert into core.event(id,code,resource_type,resource_id,created_at,provenance,payload)
    select 'evt_'||w.id||'_canceled',p_event->>'code','wire_transfer','wire_transfer:'||w.id,clock_timestamp(),
      coalesce(p_event->>'provenance','demo'),jsonb_strip_nulls(jsonb_build_object('canceled_by',w.closer->>'token',
        'canceled_by_person',w.closer->>'person','role',w.closer->>'role','closed_by_party',w.closer->>'party',
        'reason',w.return_reason,'customer_reason',w.customer_reason))
    from core.wire_transfer w where w.id=p_wire and w.closer is not null
  on conflict (id) do nothing
$$;

-- No money is set aside for a wire somebody has decided to stop.
create function core.guard_wire_funding_open() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if exists (select from core.wire_transfer where id=new.wire_id and closer is not null) then
    raise exception using errcode='P4009',message='wire_closing'; end if;
  return new;
end
$$;
create trigger wire_funding_open before insert on core.wire_funding
  for each row execute function core.guard_wire_funding_open();
revoke all on function core.record_wire_canceled(uuid,jsonb),core.guard_wire_funding_open() from public,anon,authenticated,service_role;
grant execute on function core.record_wire_canceled(uuid,jsonb) to service_role;

alter table "core"."wire_funding" drop constraint wire_funding_undo_reason_check;
alter table "core"."wire_funding" add constraint wire_funding_undo_reason_check
  check ("undo_reason" in ('canceled','declined','expired','refused','abandoned','interrupted'));
alter table "core"."wire_funding" add column "payout_void_id" text unique;
alter table "core"."wire_funding" add column "refund_cents" bigint check (refund_cents > 0);
alter table "core"."wire_funding" add column "refund_transaction_id" text unique;
alter table core.wire_funding add constraint wire_funding_refund check (
  (refund_cents is null) = (refund_transaction_id is null)
  and (undo_reason is not distinct from 'interrupted' or num_nonnulls(payout_void_id,refund_cents) = 0)
  -- A voided payout is the only one an undone wire can have.
  and (undo_reason is distinct from 'interrupted' or (payout_hold_id is null) = (payout_void_id is null)));

-- Outcomes as before, and `payout`: this driver now holds the lease, but the
-- wire has a payout hold. Void it in the ledger, then ask again with the void.
drop function core.begin_wire_undo(uuid,text,uuid,text);
create function core.begin_wire_undo(p_wire uuid,p_reason text,p_lease uuid,p_actor text,
  p_note text default null,p_payout_void text default null,p_closer jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; w core.wire_transfer;
begin
  select * into w from core.wire_transfer where id=p_wire for update;
  select * into f from core.wire_funding where wire_id=p_wire for update;
  if not found then return jsonb_build_object('outcome','none'); end if;
  if f.state='undone' then return jsonb_build_object('outcome','undone','status',w.status); end if;
  if f.state='sent' or (f.state='releasing' and p_reason is distinct from 'interrupted') then
    return jsonb_build_object('outcome','releasing'); end if;
  if f.state<>'held' and f.lease<>p_lease and f.lease_until>clock_timestamp() then
    return jsonb_build_object('outcome','busy'); end if;
  if f.state='releasing' then
    if not core.sweep_actor(p_actor,(select instance_id from core.sweep_mandate where account_id=f.account_id),null) then
      raise exception using errcode='P4003',message='bank_reviewer_required'; end if;
    if coalesce(btrim(p_note),'')='' then raise exception using errcode='P4009',message='reason_required'; end if;
    if core.release_pending(w) then return jsonb_build_object('outcome','busy'); end if;
    if f.payout_hold_id is not null and p_payout_void is null then
      update core.wire_funding set lease=p_lease,lease_until=clock_timestamp()+interval '60 seconds'
        where wire_id=p_wire returning * into f;
      return jsonb_build_object('outcome','payout','funding',core.wire_funding_json(f));
    end if;
    -- Only the driver that asked the ledger to void it may say so.
    if p_payout_void is not null and (f.payout_hold_id is null or f.lease<>p_lease) then
      raise exception using errcode='P4009',message='wire_hold_mismatch'; end if;
    f.undo_reason := p_reason;
    f.payout_void_id := p_payout_void;
  elsif f.state<>'undoing' then
    if p_reason='interrupted'
      or p_reason='expired' and f.expires_at>clock_timestamp()
      or p_reason='abandoned' and f.state<>'reserving'
      or p_reason='declined' and w.dual_control_status is distinct from 'rejected'
    then raise exception using errcode='P4009',message='invalid_undo'; end if;
    f.undo_reason := p_reason;
  end if;
  -- The first decision and its reason stay, whoever finishes it.
  if f.state<>'undoing' and w.closer is null then
    update core.wire_transfer set closer=p_closer,return_reason=coalesce(nullif(btrim(p_note),''),return_reason),
      customer_reason=case when p_closer->>'party' in ('partner','client') then nullif(btrim(p_note),'') end where id=p_wire;
  end if;
  update core.wire_funding set state='undoing',undo_reason=f.undo_reason,payout_void_id=f.payout_void_id,lease=p_lease,
    lease_until=clock_timestamp()+interval '60 seconds' where wire_id=p_wire returning * into f;
  -- A waiting wire is closed the way every wire is: from here no release can start.
  if w.status='submitted' and w.closing_as is null then
    update core.wire_transfer set closing_as=case when f.undo_reason in ('declined','refused') then 'rejected' else 'canceled' end,
      closing_by=coalesce(p_actor,'wire_funding'),closing_at=clock_timestamp() where id=p_wire;
  end if;
  return jsonb_build_object('outcome','undo','funding',core.wire_funding_json(f));
end
$$;

-- As before, and also while an interrupted release is undone: the ledger may
-- have made a return whose answer was lost, and then it is saved, not voided.
create or replace function core.record_wire_return(p_wire uuid,p_line text,p_hold text,p_return text,p_source text,p_destination text,p_amount bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; l core.wire_reservation; j jsonb;
begin
  select * into f from core.wire_funding where wire_id=p_wire for update;
  select * into l from core.wire_reservation where id=p_line and wire_id=p_wire;
  if not found then return false; end if;
  if l.outcome is not null then return l.outcome='returned' and l.settlement_id=p_return; end if;
  j := core.wire_funding_json(f);
  if not (f.state='releasing' or f.state='undoing' and f.undo_reason='interrupted')
    or l.transaction_id is distinct from p_hold or p_amount is distinct from l.amount_cents
    or p_destination is distinct from j->>'settlement_ref'
    or p_source is distinct from (select x->>'source_ref' from jsonb_array_elements(j->'lines') x where x->>'id'=l.id)
  then raise exception using errcode='P4009',message='wire_return_mismatch'; end if;
  update core.wire_reservation set outcome='returned',settlement_id=p_return,released_at=clock_timestamp() where id=l.id;
  if l.program_bank is not null then
    insert into core.sweep_ledger_entry(run_id,account_id,program_bank,direction,amount_cents,transaction_id)
      values(l.run_id,f.account_id,l.program_bank,'debit',l.amount_cents,p_return);
  end if;
  return true;
end
$$;

-- As before. The overshoot can also be saved during such an undo, a payout never.
create or replace function core.record_wire_leg(p_wire uuid,p_leg text,p_transaction text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding;
begin
  select * into f from core.wire_funding where wire_id=p_wire for update;
  if not found or not (f.state='releasing' or f.state='undoing' and f.undo_reason='interrupted' and p_leg='remainder')
    or p_transaction is null
    or exists (select from core.wire_reservation where wire_id=p_wire and outcome is distinct from 'returned') then return false; end if;
  if p_leg='remainder' and f.remainder_cents>0 then
    if f.remainder_transaction_id is not null then return f.remainder_transaction_id=p_transaction; end if;
    update core.wire_funding set remainder_transaction_id=p_transaction where wire_id=p_wire;
  elsif p_leg='payout' and (f.remainder_cents=0) = (f.remainder_transaction_id is null) then
    if f.payout_hold_id is not null then return f.payout_hold_id=p_transaction; end if;
    update core.wire_funding set payout_hold_id=p_transaction where wire_id=p_wire;
    update core.wire_transfer set blnk_transaction_id=p_transaction,blnk_reference='wire_transfer:'||p_wire,
      release_hold_id=p_transaction where id=p_wire;
  else return false; end if;
  return true;
end
$$;

-- What the wire's own balance still owes the business: everything returned,
-- less an overshoot, which goes back on its own fixed reference.
create function core.wire_refund_due(f core.wire_funding)
returns bigint language sql stable set search_path = '' as $$
  select coalesce(sum(amount_cents) filter (where outcome='returned'),0)::bigint
    - case when bool_and(outcome is not distinct from 'returned') then f.remainder_cents else 0 end
  from core.wire_reservation where wire_id=f.wire_id
$$;

-- Save the posting Blnk reports as APPLIED from the wire's own balance to operating.
create function core.record_wire_refund(p_wire uuid,p_transaction text,p_source text,p_destination text,p_amount bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; j jsonb;
begin
  select * into f from core.wire_funding where wire_id=p_wire for update;
  if not found or p_transaction is null then return false; end if;
  if f.refund_transaction_id is not null then return f.refund_transaction_id=p_transaction; end if;
  j := core.wire_funding_json(f);
  if f.state<>'undoing' or f.undo_reason<>'interrupted'
    or exists (select from core.wire_reservation where wire_id=p_wire and outcome is null)
    or p_amount is distinct from core.wire_refund_due(f)
    or p_source is distinct from j->>'settlement_ref' or p_destination is distinct from j->>'operating_ref'
  then raise exception using errcode='P4009',message='wire_refund_mismatch'; end if;
  update core.wire_funding set refund_cents=p_amount,refund_transaction_id=p_transaction where wire_id=p_wire;
  return true;
end
$$;

-- As before, and the events now say who closed the wire and why. A wire a
-- person stopped gets its canceled event here, in the same step that closes
-- it, so an undo finished after a crash has it too.
create or replace function core.finish_wire_undo(p_wire uuid,p_lease uuid,p_event jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; w core.wire_transfer; due bigint;
begin
  select * into w from core.wire_transfer where id=p_wire for update;
  select * into f from core.wire_funding where wire_id=p_wire for update;
  if f.state='undone' then return w.status; end if;
  if f.state is distinct from 'undoing' or f.lease<>p_lease
    or exists (select from core.wire_reservation where wire_id=p_wire and (outcome is null
      or outcome<>'voided' and f.undo_reason<>'interrupted')) then return null; end if;
  due := core.wire_refund_due(f);
  -- Every returned cent is in operating before the wire closes.
  if due<>coalesce(f.refund_cents,0) or (f.remainder_cents>0 and f.remainder_transaction_id is null
      and not exists (select from core.wire_reservation where wire_id=p_wire and outcome='voided')) then return null; end if;
  update core.wire_funding set state='undone',released_at=clock_timestamp() where wire_id=p_wire;
  update core.wire_transfer set status=case when f.undo_reason in ('declined','refused') then 'rejected' else 'canceled' end,
    synced_at=clock_timestamp() where id=p_wire returning * into w;
  perform core.wire_funding_event(p_wire,'reservation_released',p_event,jsonb_build_object('run_id',f.run_id,
    'reason',f.undo_reason,'operating_cents',f.operating_cents,'placed_cents',f.placed_cents,
    'closed_by',w.closing_by,'closed_by_party',w.closer->>'party','note',w.return_reason,'customer_reason',w.customer_reason)
    || case when f.undo_reason='interrupted' then jsonb_build_object('refund_cents',due,'refund_transaction_id',f.refund_transaction_id,
      'remainder_cents',case when f.remainder_transaction_id is null then 0 else f.remainder_cents end,
      'payout_void_id',f.payout_void_id) else '{}' end);
  if w.status='canceled' and p_event ? 'canceled' then
    perform core.record_wire_canceled(p_wire,jsonb_build_object('code',p_event->>'canceled'));
  end if;
  return w.status;
end
$$;

-- As before, plus what had come back from the sources when a release was undone.
create or replace function core.wire_reservation_view(p_wire uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('run_id',f.run_id,
    'status',case when f.released_at is null then 'held' else 'released' end,
    'outcome',case f.state when 'sent' then 'sent' when 'undone' then f.undo_reason end,
    'operating_cents',f.operating_cents,'remainder_cents',f.remainder_cents,
    'returned_cents',(select coalesce(sum(r.amount_cents),0) from core.wire_reservation r where r.wire_id=f.wire_id and r.outcome='returned'),
    'placements',(select jsonb_agg(jsonb_build_object('program_bank',w.program_bank,'name',b.name,'run_id',w.run_id,
        'amount_cents',w.amount_cents) order by w.position)
      from core.wire_reservation w join core.sweep_placement p on p.id=w.placement_id
      join core.sweep_disclosure_bank b on b.disclosure_version=p.disclosure_version and b.program_bank=p.program_bank
      where w.wire_id=f.wire_id),
    'reserved_at',f.reserved_at,'expires_at',f.expires_at,'released_at',f.released_at)
  from core.wire_funding f where f.wire_id=p_wire
$$;

-- For bank and operations staff: a release that stopped part way, or the undo
-- of one. `busy_until` is when the request that may still be running must have
-- ended, `reviewer` whether this credential may undo it, `operating_cents` what
-- is in operating after an undo and `placed_cents` what stays at the banks.
create function core.interrupted_release(p_actor text,p_wire uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('undoing',f.state='undoing',
    'busy_until',(select max(t) from (values (f.lease_until),
        (case when core.release_pending(w) then w.release_at+interval '1 minute' end)) v(t) where t>clock_timestamp()),
    'reviewer',core.sweep_actor(p_actor,(select instance_id from core.sweep_mandate where account_id=f.account_id),null),
    'operating_cents',(select coalesce(sum(r.amount_cents) filter (where r.outcome='returned' or r.program_bank is null),0) from core.wire_reservation r where r.wire_id=f.wire_id),
    'placed_cents',(select coalesce(sum(r.amount_cents) filter (where r.outcome is distinct from 'returned' and r.program_bank is not null),0)
      from core.wire_reservation r where r.wire_id=f.wire_id))
  from core.wire_funding f join core.wire_transfer w on w.id=f.wire_id
  where f.wire_id=p_wire and (f.state='releasing' or f.state='undoing' and f.undo_reason='interrupted')
$$;

revoke all on function core.interrupted_release(text,uuid) from public,anon,authenticated;
grant execute on function core.interrupted_release(text,uuid) to service_role;
revoke all on function core.begin_wire_undo(uuid,text,uuid,text,text,text,jsonb), core.wire_refund_due(core.wire_funding),
  core.record_wire_refund(uuid,text,text,text,bigint) from public,anon,authenticated;
revoke all on function core.wire_refund_due(core.wire_funding) from service_role;
grant execute on function core.begin_wire_undo(uuid,text,uuid,text,text,text,jsonb),
  core.record_wire_refund(uuid,text,text,text,bigint) to service_role;
