-- Demo only. Paying a wire out of swept money.
--
-- A wire larger than operating can give above its signed target is funded
-- from whole placements, newest first. This file saves the plan and guards
-- it. Blnk still holds and moves the money.
--
-- Reserving: one ledger hold per source, all pointing at a balance that
-- belongs to this wire alone. Nothing moves, so the customer's total is
-- unchanged and what is available falls. Undoing voids those holds.
-- Releasing commits them, which returns each placement to the wire's own
-- balance, sends any overshoot to operating and then pays the wire. No other
-- payment or sweep can draw on that balance, so the returned money cannot be
-- spent twice on the way.
--
-- Every ledger reference is wire:source. A driver holds a 60 second lease,
-- renewed before each posting. When it is lost, repeating the request goes on
-- from what is saved here and from what Blnk already has.
create table "core"."wire_funding" (
  "wire_id" uuid primary key references core.wire_transfer(id),
  "account_id" text not null references core.account(id),
  "run_id" text not null references core.sweep_run(id),
  "amount_cents" bigint not null check (amount_cents > 0),
  "operating_cents" bigint not null check (operating_cents >= 0),
  "placed_cents" bigint not null check (placed_cents > 0),
  "remainder_cents" bigint not null check (remainder_cents >= 0),
  "state" text not null default 'reserving' check (state in ('reserving','held','undoing','undone','releasing','sent')),
  "undo_reason" text check (undo_reason in ('canceled','declined','expired','refused','abandoned')),
  "lease" uuid not null,
  "lease_until" timestamptz not null,
  "reserved_at" timestamptz not null default clock_timestamp(),
  "expires_at" timestamptz not null default clock_timestamp()+interval '7 days',
  "released_at" timestamptz,
  "remainder_transaction_id" text unique,
  "payout_hold_id" text unique,
  "provenance" text not null default 'demo' check (provenance = 'demo'),
  check (operating_cents + placed_cents = amount_cents + remainder_cents),
  check (operating_cents = 0 or remainder_cents = 0),
  check ((state in ('undoing','undone')) = (undo_reason is not null)),
  check ((state in ('undone','sent')) = (released_at is not null)),
  check (state <> 'sent' or (payout_hold_id is not null and (remainder_cents = 0) = (remainder_transaction_id is null)))
);
create index wire_funding_account on core.wire_funding(account_id,state);
comment on table core.wire_funding is 'Where the money for one wire comes from, and how far reserving, undoing or releasing it got.';

-- One row per source, kept after release. transaction_id is the ledger hold.
-- settlement_id is the entry that ended it: a void, or the return itself.
create table "core"."wire_reservation" (
  "id" text primary key default 'wrv_'||gen_random_uuid(),
  "wire_id" uuid not null references core.wire_funding(wire_id),
  "run_id" text not null references core.sweep_run(id),
  "placement_id" text references core.sweep_placement(id),
  "program_bank" text,
  "amount_cents" bigint not null check (amount_cents > 0),
  "position" integer not null,
  "attempted_at" timestamptz,
  "transaction_id" text unique,
  "reserved_at" timestamptz not null default clock_timestamp(),
  "outcome" text check (outcome in ('voided','returned')),
  "settlement_id" text unique,
  "released_at" timestamptz,
  "provenance" text not null default 'demo' check (provenance = 'demo'),
  unique (wire_id,position),
  check ((placement_id is null) = (program_bank is null)),
  check ((outcome is null) = (released_at is null)),
  check (outcome is distinct from 'returned' or (transaction_id is not null and settlement_id is not null))
);
-- The rule that no two wires can hold the same placement, whatever the code
-- above it does. Only a voided reservation gives the placement back.
create unique index wire_reservation_once on core.wire_reservation(placement_id)
  where placement_id is not null and outcome is distinct from 'voided';

alter table core.wire_funding enable row level security;
alter table core.wire_reservation enable row level security;
revoke all on core.wire_funding,core.wire_reservation from public,anon,authenticated,service_role;
grant select on core.wire_funding,core.wire_reservation to service_role;

------------------------------------------------------------ private helpers

-- Whole placements the ledger has confirmed and no wire holds, newest first.
create function core.free_placements(p_account text)
returns table (id text,run_id text,program_bank text,amount_cents bigint,rank bigint)
language sql stable set search_path = '' as $$
  select p.id,p.run_id,p.program_bank,p.amount_cents,row_number() over (order by r.created_at desc,b.position desc)
  from core.sweep_placement p
  join core.sweep_run r on r.id=p.run_id and r.account_id=p_account
  join core.sweep_disclosure_bank b on b.disclosure_version=p.disclosure_version and b.program_bank=p.program_bank
  where exists (select from core.sweep_ledger_entry l
      where l.run_id=p.run_id and l.program_bank=p.program_bank and l.direction='credit')
    and not exists (select from core.sweep_ledger_entry l
      where l.run_id=p.run_id and l.program_bank=p.program_bank and l.direction='debit')
    and not exists (select from core.wire_reservation w
      where w.placement_id=p.id and w.outcome is distinct from 'voided')
$$;

-- What a driver needs for each source: its balances, its fixed ledger leg and
-- how far it got.
create function core.wire_funding_json(f core.wire_funding)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('wire_id',f.wire_id,'account_id',f.account_id,'state',f.state,'amount_cents',f.amount_cents,
    'operating_cents',f.operating_cents,'placed_cents',f.placed_cents,'remainder_cents',f.remainder_cents,
    'undo_reason',f.undo_reason,'payout_hold_id',f.payout_hold_id,'remainder_transaction_id',f.remainder_transaction_id,
    'operating_ref',a.blnk_balance_id,
    'settlement_ref',(select blnk_balance_id from core.sweep_balance
      where account_id=f.account_id and purpose='wire:'||f.wire_id),
    'lines',(select jsonb_agg(jsonb_build_object('id',w.id,'leg',f.wire_id||':'||coalesce(w.placement_id,'operating'),
        'program_bank',w.program_bank,'amount_cents',w.amount_cents,'attempted',w.attempted_at is not null,
        'transaction_id',w.transaction_id,'outcome',w.outcome,'settlement_id',w.settlement_id,
        'source_ref',case when w.program_bank is null then a.blnk_balance_id else (select blnk_balance_id
          from core.sweep_balance s where s.account_id=f.account_id and s.purpose=w.program_bank) end) order by w.position)
      from core.wire_reservation w where w.wire_id=f.wire_id))
  from core.account a where a.id=f.account_id
$$;

-- Wire events go to the general event log with the same deterministic ids.
create function core.wire_funding_event(p_wire uuid,p_suffix text,p_event jsonb,p_payload jsonb)
returns void language sql volatile set search_path = '' as $$
  insert into core.event(id,code,resource_type,resource_id,created_at,provenance,payload)
    values('evt_'||p_wire||'_'||p_suffix,p_event->>'code','wire_transfer','wire_transfer:'||p_wire,clock_timestamp(),'demo',p_payload)
  on conflict (id) do nothing
$$;
revoke all on function core.free_placements(text),core.wire_funding_json(core.wire_funding),
  core.wire_funding_event(uuid,text,jsonb,jsonb) from public,anon,authenticated,service_role;

------------------------------------------------------------ reserving

-- Read before the money check. placed_cents is what whole placements could
-- add for this wire, and own_cents what an interrupted attempt already holds.
-- Null unless a person prepared the wire and the account has a signed sweep.
create function core.wire_capacity(p_wire uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('target_cents',e.target_balance_cents,
    'placed_cents',(select coalesce(sum(p.amount_cents),0) from core.free_placements(e.account_id) p),
    'own_cents',(select coalesce(sum(w.amount_cents),0) from core.wire_reservation w
      where w.wire_id=t.id and w.outcome is null and (w.program_bank is not null or w.transaction_id is not null)),
    'seen',(select count(*) from core.wire_funding f where f.account_id=e.account_id))
  from core.wire_transfer t join core.sweep_enrollment e on e.account_id=t.originator->>'account_id'
  where t.id=p_wire and t.prepared_by_person is not null
$$;

-- Choose and save the sources. The lock on the signed instruction is the one
-- a starting sweep takes, so two requests, or a request and a run, plan one
-- after the other. p_available is what the ledger says operating can still
-- give, read after p_seen: a reservation saved in between makes the caller
-- read again. The ledger hold on operating is the final word on that part.
create function core.plan_wire_funding(p_wire uuid,p_available bigint,p_seen bigint,p_lease uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  w core.wire_transfer;
  e core.sweep_enrollment;
  f core.wire_funding;
  o core.wire_funding;
  need bigint;
  placed bigint;
  free bigint;
  newest text;
begin
  select * into w from core.wire_transfer where id=p_wire for update;
  if not found or w.prepared_by_person is null or w.status<>'pending_approval' then
    return jsonb_build_object('outcome','lost'); end if;
  select * into e from core.sweep_enrollment where account_id=w.originator->>'account_id' for update;
  if not found then return jsonb_build_object('outcome','operating'); end if;

  select * into f from core.wire_funding where wire_id=p_wire for update;
  if found then
    if f.state<>'reserving' then return jsonb_build_object('outcome','lost'); end if;
    if f.lease<>p_lease and f.lease_until>clock_timestamp() then return jsonb_build_object('outcome','busy'); end if;
    update core.wire_funding set lease=p_lease,lease_until=clock_timestamp()+interval '60 seconds'
      where wire_id=p_wire returning * into f;
    return jsonb_build_object('outcome','reserve','target_cents',e.target_balance_cents,'funding',core.wire_funding_json(f));
  end if;
  -- One reservation at a time per account. An abandoned one is undone first.
  select * into o from core.wire_funding x where x.account_id=e.account_id and x.state in ('reserving','undoing')
    order by x.reserved_at limit 1;
  if found then
    return jsonb_build_object('outcome',case when o.lease_until>clock_timestamp() then 'busy' else 'stale' end,'wire_id',o.wire_id);
  end if;
  if (select count(*) from core.wire_funding x where x.account_id=e.account_id)<>p_seen then
    return jsonb_build_object('outcome','busy'); end if;

  need := w.amount-greatest(p_available-e.target_balance_cents,0);
  select coalesce(sum(p.amount_cents),0) into free from core.free_placements(e.account_id) p;
  if need<=0 or free=0 then return jsonb_build_object('outcome','operating'); end if;
  if not core.sweep_movable(e.account_id,(select instance_id from core.sweep_mandate where account_id=e.account_id)) then
    return jsonb_build_object('outcome','restricted'); end if;
  if free+greatest(p_available,0)<w.amount then
    return jsonb_build_object('outcome','insufficient','available_cents',free+greatest(p_available,0)); end if;

  select sum(q.amount_cents),(array_agg(q.run_id order by q.rank))[1] into placed,newest
    from (select p.*,coalesce(sum(p.amount_cents) over (order by p.rank
        rows between unbounded preceding and 1 preceding),0) before
      from core.free_placements(e.account_id) p) q where q.before<need;
  insert into core.wire_funding(wire_id,account_id,run_id,amount_cents,operating_cents,placed_cents,remainder_cents,lease,lease_until)
    values(p_wire,e.account_id,newest,w.amount,greatest(w.amount-placed,0),placed,greatest(placed-w.amount,0),
      p_lease,clock_timestamp()+interval '60 seconds') returning * into f;
  insert into core.wire_reservation(wire_id,run_id,placement_id,program_bank,amount_cents,position)
    select p_wire,q.run_id,q.id,q.program_bank,q.amount_cents,q.rank
      from (select p.*,coalesce(sum(p.amount_cents) over (order by p.rank
          rows between unbounded preceding and 1 preceding),0) before
        from core.free_placements(e.account_id) p) q where q.before<need;
  if f.operating_cents>0 then
    insert into core.wire_reservation(wire_id,run_id,amount_cents,position) values(p_wire,newest,f.operating_cents,0);
  end if;
  return jsonb_build_object('outcome','reserve','target_cents',e.target_balance_cents,'free_cents',free,
    'available_cents',p_available,'funding',core.wire_funding_json(f));
end
$$;

-- The wire's own balance. The first one saved wins, as for the sweep.
create function core.link_wire_balance(p_wire uuid,p_lease uuid,p_balance text)
returns text language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; saved text;
begin
  select * into f from core.wire_funding where wire_id=p_wire and lease=p_lease and state='reserving' for update;
  if not found then return null; end if;
  insert into core.sweep_balance(account_id,purpose,blnk_balance_id) values(f.account_id,'wire:'||p_wire,p_balance)
    on conflict (account_id,purpose) do nothing;
  select blnk_balance_id into saved from core.sweep_balance where account_id=f.account_id and purpose='wire:'||p_wire;
  return saved;
end
$$;

-- Asked before every hold (p_state reserving, with the source) and before
-- every release posting (p_state releasing). A freeze, sanctions hold, safe
-- mode or lost lease stops the next one.
create function core.authorize_wire_posting(p_wire uuid,p_lease uuid,p_state text,p_line text)
returns text language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; w core.wire_transfer;
begin
  select * into w from core.wire_transfer where id=p_wire for update;
  select * into f from core.wire_funding where wire_id=p_wire for update;
  if not found or f.lease<>p_lease or f.state<>p_state or p_state not in ('reserving','releasing')
    or w.status<>(case p_state when 'reserving' then 'pending_approval' else 'submitted' end) then return 'lost'; end if;
  if not core.sweep_movable(f.account_id,(select instance_id from core.sweep_mandate where account_id=f.account_id))
  then return 'restricted'; end if;
  update core.wire_funding set lease_until=clock_timestamp()+interval '60 seconds' where wire_id=p_wire;
  if p_state='reserving' then
    update core.wire_reservation set attempted_at=coalesce(attempted_at,clock_timestamp()) where id=p_line and wire_id=p_wire;
    if not found then return 'lost'; end if;
  end if;
  return 'ready';
end
$$;

-- Save a hold Blnk reports as INFLIGHT. It needs no lease: the money is held.
create function core.record_wire_hold(p_wire uuid,p_line text,p_transaction text,p_source text,p_destination text,p_amount bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; l core.wire_reservation; j jsonb;
begin
  select * into f from core.wire_funding where wire_id=p_wire for update;
  select * into l from core.wire_reservation where id=p_line and wire_id=p_wire;
  if not found then return false; end if;
  if l.transaction_id is not null then return l.transaction_id=p_transaction; end if;
  j := core.wire_funding_json(f);
  if f.state not in ('reserving','undoing') or p_amount is distinct from l.amount_cents
    or p_destination is distinct from j->>'settlement_ref'
    or p_source is distinct from (select x->>'source_ref' from jsonb_array_elements(j->'lines') x where x->>'id'=l.id)
  then raise exception using errcode='P4009',message='wire_hold_mismatch'; end if;
  update core.wire_reservation set transaction_id=p_transaction where id=l.id;
  return true;
end
$$;

-- Every source is held, so the wire can wait for its second person. The two
-- changes are one: a submitted wire always has its money.
create function core.complete_wire_reservation(p_wire uuid,p_lease uuid,p_event jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding;
begin
  perform 1 from core.wire_transfer where id=p_wire and status='pending_approval' for update;
  if not found then return false; end if;
  select * into f from core.wire_funding where wire_id=p_wire and lease=p_lease and state='reserving' for update;
  if not found or exists (select from core.wire_reservation where wire_id=p_wire and transaction_id is null) then return false; end if;
  update core.wire_funding set state='held' where wire_id=p_wire;
  update core.wire_transfer set status='submitted',synced_at=clock_timestamp() where id=p_wire;
  perform core.wire_funding_event(p_wire,'reservation_held',p_event,jsonb_build_object('run_id',f.run_id,
    'operating_cents',f.operating_cents,'placed_cents',f.placed_cents,'expires_at',f.expires_at,
    'program_banks',(select jsonb_agg(program_bank order by position) from core.wire_reservation
      where wire_id=p_wire and program_bank is not null)));
  return true;
end
$$;

------------------------------------------------------------ undoing

-- Cancel, decline, expiry, a refused attempt and an abandoned one all end
-- here. Allowed during a freeze: it only gives the customer's money back to
-- where it already is. Once a release has started the only way is forward.
create function core.begin_wire_undo(p_wire uuid,p_reason text,p_lease uuid,p_actor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; w core.wire_transfer;
begin
  select * into w from core.wire_transfer where id=p_wire for update;
  select * into f from core.wire_funding where wire_id=p_wire for update;
  if not found then return jsonb_build_object('outcome','none'); end if;
  if f.state='undone' then return jsonb_build_object('outcome','undone','status',w.status); end if;
  if f.state in ('releasing','sent') then return jsonb_build_object('outcome','releasing'); end if;
  if f.state in ('reserving','undoing') and f.lease<>p_lease and f.lease_until>clock_timestamp() then
    return jsonb_build_object('outcome','busy'); end if;
  if f.state<>'undoing' then
    if p_reason='expired' and f.expires_at>clock_timestamp()
      or p_reason='abandoned' and f.state<>'reserving'
      or p_reason='declined' and w.dual_control_status is distinct from 'rejected'
    then raise exception using errcode='P4009',message='invalid_undo'; end if;
    f.undo_reason := p_reason;
  end if;
  update core.wire_funding set state='undoing',undo_reason=f.undo_reason,lease=p_lease,
    lease_until=clock_timestamp()+interval '60 seconds' where wire_id=p_wire returning * into f;
  -- A waiting wire is closed the way every wire is: from here no release can start.
  if w.status='submitted' and w.closing_as is null then
    update core.wire_transfer set closing_as=case when f.undo_reason in ('declined','refused') then 'rejected' else 'canceled' end,
      closing_by=coalesce(p_actor,'wire_funding'),closing_at=clock_timestamp() where id=p_wire;
  end if;
  return jsonb_build_object('outcome','undo','funding',core.wire_funding_json(f));
end
$$;

-- p_void is the VOID entry Blnk reports for this source's hold. Both ids are
-- null only when no hold was ever placed.
create function core.record_wire_void(p_wire uuid,p_line text,p_lease uuid,p_hold text,p_void text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; l core.wire_reservation;
begin
  select * into f from core.wire_funding where wire_id=p_wire for update;
  select * into l from core.wire_reservation where id=p_line and wire_id=p_wire;
  if not found or f.state not in ('undoing','undone') then return false; end if;
  if l.outcome is not null then return l.outcome='voided' and l.settlement_id is not distinct from p_void; end if;
  if (p_hold is null) <> (p_void is null) or (l.transaction_id is not null and l.transaction_id is distinct from p_hold)
  then raise exception using errcode='P4009',message='wire_hold_mismatch'; end if;
  update core.wire_reservation set transaction_id=p_hold,settlement_id=p_void,outcome='voided',released_at=clock_timestamp()
    where id=l.id;
  update core.wire_funding set lease_until=clock_timestamp()+interval '60 seconds' where wire_id=p_wire and lease=p_lease;
  return true;
end
$$;

create function core.finish_wire_undo(p_wire uuid,p_lease uuid,p_event jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; w core.wire_transfer;
begin
  select * into w from core.wire_transfer where id=p_wire for update;
  select * into f from core.wire_funding where wire_id=p_wire for update;
  if f.state='undone' then return w.status; end if;
  if f.state is distinct from 'undoing' or f.lease<>p_lease
    or exists (select from core.wire_reservation where wire_id=p_wire and outcome is distinct from 'voided') then return null; end if;
  update core.wire_funding set state='undone',released_at=clock_timestamp() where wire_id=p_wire;
  update core.wire_transfer set status=case when f.undo_reason in ('declined','refused') then 'rejected' else 'canceled' end,
    synced_at=clock_timestamp() where id=p_wire returning * into w;
  perform core.wire_funding_event(p_wire,'reservation_released',p_event,jsonb_build_object('run_id',f.run_id,
    'reason',f.undo_reason,'operating_cents',f.operating_cents,'placed_cents',f.placed_cents));
  return w.status;
end
$$;

-- Reservations that nobody is coming back for, for the scheduled job.
create function core.lapsed_wire_fundings(p_limit integer)
returns table (wire_id uuid,reason text) language sql stable security definer set search_path = '' as $$
  select f.wire_id,case when f.state='undoing' then f.undo_reason when f.state='reserving' then 'abandoned'
      when w.dual_control_status='rejected' then 'declined' else 'expired' end
  from core.wire_funding f join core.wire_transfer w on w.id=f.wire_id
  where (f.state in ('reserving','undoing') and f.lease_until<clock_timestamp()-interval '10 minutes')
    or (f.state='held' and (w.dual_control_status='rejected' or f.expires_at<=clock_timestamp()))
  order by f.reserved_at limit p_limit
$$;

------------------------------------------------------------ releasing

-- The administrator's own live session starts or resumes the release. What
-- is particular to placements is read here. Who may send the wire, and what
-- they sent, is the same release claim every wire takes (20261226029000).
create function core.begin_wire_release(p_session text,p_wire uuid,p_lease uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; w core.wire_transfer;
begin
  select * into w from core.wire_transfer where id=p_wire for update;
  if not found then return jsonb_build_object('outcome','none'); end if;
  select * into f from core.wire_funding where wire_id=p_wire for update;
  if not found then return jsonb_build_object('outcome','none'); end if;
  if f.state='sent' then return jsonb_build_object('outcome','sent'); end if;
  if w.status<>'submitted' or f.state not in ('held','releasing') then return jsonb_build_object('outcome','lost'); end if;
  if f.state='held' and f.expires_at<=clock_timestamp() then return jsonb_build_object('outcome','expired'); end if;
  if f.state='releasing' and f.lease<>p_lease and f.lease_until>clock_timestamp() then
    return jsonb_build_object('outcome','busy'); end if;
  if not core.sweep_movable(f.account_id,(select instance_id from core.sweep_mandate where account_id=f.account_id))
  then return jsonb_build_object('outcome','restricted','funding',core.wire_funding_json(f)); end if;
  -- The claim on the wire decides. Its guard reads the second person, the
  -- payee and this administrator's live session, for every wire alike.
  begin
    update core.wire_transfer set release_by=p_session,release_amount_cents=amount,release_at=clock_timestamp() where id=p_wire;
  exception
    when sqlstate 'P4003' then return jsonb_build_object('outcome','denied');
    when sqlstate 'P4009' then
      if sqlerrm in ('dual_control_required','callback_required') then
        return jsonb_build_object('outcome','unapproved','funding',core.wire_funding_json(f));
      elsif sqlerrm='release_in_progress' then return jsonb_build_object('outcome','busy');
      end if;
      raise;
  end;
  update core.wire_funding set state='releasing',lease=p_lease,lease_until=clock_timestamp()+interval '60 seconds'
    where wire_id=p_wire returning * into f;
  return jsonb_build_object('outcome','release','funding',core.wire_funding_json(f));
end
$$;

-- Save the return Blnk reports as APPLIED: this source's hold, committed into
-- the wire's own balance. For a placement it is also the debit that lowers
-- the position at that program bank, linked to the run that placed it.
create function core.record_wire_return(p_wire uuid,p_line text,p_hold text,p_return text,p_source text,p_destination text,p_amount bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding; l core.wire_reservation; j jsonb;
begin
  select * into f from core.wire_funding where wire_id=p_wire for update;
  select * into l from core.wire_reservation where id=p_line and wire_id=p_wire;
  if not found then return false; end if;
  if l.outcome is not null then return l.outcome='returned' and l.settlement_id=p_return; end if;
  j := core.wire_funding_json(f);
  if f.state<>'releasing' or l.transaction_id is distinct from p_hold or p_amount is distinct from l.amount_cents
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

-- p_leg remainder: the overshoot is back in operating. p_leg payout: the
-- wire's own ledger hold, saved before it is committed so that a repeat and a
-- later return can always find it. Neither can precede the last return.
create function core.record_wire_leg(p_wire uuid,p_leg text,p_transaction text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding;
begin
  select * into f from core.wire_funding where wire_id=p_wire for update;
  if not found or f.state<>'releasing' or p_transaction is null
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

-- Called once Blnk reports the wire itself as paid out.
create function core.finish_wire_release(p_wire uuid,p_event jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare f core.wire_funding;
begin
  perform 1 from core.wire_transfer where id=p_wire for update;
  select * into f from core.wire_funding where wire_id=p_wire for update;
  if not found then return false; end if;
  if f.state='sent' then return true; end if;
  if f.state<>'releasing' or f.payout_hold_id is null then return false; end if;
  update core.wire_funding set state='sent',released_at=clock_timestamp() where wire_id=p_wire;
  update core.wire_transfer set status='completed',synced_at=clock_timestamp() where id=p_wire and status='submitted';
  if not found then raise exception using errcode='P4009',message='invalid_state'; end if;
  perform core.wire_funding_event(p_wire,'reservation_released',p_event,jsonb_build_object('run_id',f.run_id,
    'reason','sent','operating_cents',f.operating_cents,'placed_cents',f.placed_cents,'remainder_cents',f.remainder_cents));
  return true;
end
$$;

------------------------------------------------------------ reads

-- One answer for the client's people and the bank. The handler first decides
-- who may read the wire. Ledger balances are not returned.
create function core.wire_reservation_view(p_wire uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('run_id',f.run_id,
    'status',case when f.released_at is null then 'held' else 'released' end,
    'outcome',case f.state when 'sent' then 'sent' when 'undone' then f.undo_reason end,
    'operating_cents',f.operating_cents,'remainder_cents',f.remainder_cents,
    'placements',(select jsonb_agg(jsonb_build_object('program_bank',w.program_bank,'name',b.name,'run_id',w.run_id,
        'amount_cents',w.amount_cents) order by w.position)
      from core.wire_reservation w join core.sweep_placement p on p.id=w.placement_id
      join core.sweep_disclosure_bank b on b.disclosure_version=p.disclosure_version and b.program_bank=p.program_bank
      where w.wire_id=f.wire_id),
    'reserved_at',f.reserved_at,'expires_at',f.expires_at,'released_at',f.released_at)
  from core.wire_funding f where f.wire_id=p_wire
$$;

-- The balance a funded wire is paid from, to check its payment and a later return against.
create function core.wire_payer(p_wire uuid)
returns text language sql stable security definer set search_path = '' as $$
  select b.blnk_balance_id from core.wire_funding f
  join core.sweep_balance b on b.account_id=f.account_id and b.purpose='wire:'||f.wire_id
  where f.wire_id=p_wire and f.state in ('releasing','sent')
$$;

-- The money of a funded wire sits at its sources until the release has
-- returned it, so the claim comes before the wire has a ledger hold of its own.
alter table core.wire_transfer drop constraint wire_release_complete;
alter table core.wire_transfer add constraint wire_release_complete check (
  num_nonnulls(release_by,release_at,release_amount_cents) in (0,3)
  and (release_by is not null or num_nonnulls(release_hold_id,release_person)=0)
  and (release_amount_cents is null or release_amount_cents between 1 and amount));
create or replace function core.wire_held_elsewhere(p_wire uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from core.wire_funding where wire_id=p_wire and state in ('held','releasing')) $$;

revoke all on function core.wire_payer(uuid), core.wire_capacity(uuid), core.plan_wire_funding(uuid,bigint,bigint,uuid),
  core.link_wire_balance(uuid,uuid,text), core.authorize_wire_posting(uuid,uuid,text,text),
  core.record_wire_hold(uuid,text,text,text,text,bigint), core.complete_wire_reservation(uuid,uuid,jsonb),
  core.begin_wire_undo(uuid,text,uuid,text), core.record_wire_void(uuid,text,uuid,text,text),
  core.finish_wire_undo(uuid,uuid,jsonb), core.lapsed_wire_fundings(integer),
  core.begin_wire_release(text,uuid,uuid), core.record_wire_return(uuid,text,text,text,text,text,bigint),
  core.record_wire_leg(uuid,text,text), core.finish_wire_release(uuid,jsonb), core.wire_reservation_view(uuid)
  from public,anon,authenticated;
grant execute on function core.wire_payer(uuid), core.wire_capacity(uuid), core.plan_wire_funding(uuid,bigint,bigint,uuid),
  core.link_wire_balance(uuid,uuid,text), core.authorize_wire_posting(uuid,uuid,text,text),
  core.record_wire_hold(uuid,text,text,text,text,bigint), core.complete_wire_reservation(uuid,uuid,jsonb),
  core.begin_wire_undo(uuid,text,uuid,text), core.record_wire_void(uuid,text,uuid,text,text),
  core.finish_wire_undo(uuid,uuid,jsonb), core.lapsed_wire_fundings(integer),
  core.begin_wire_release(text,uuid,uuid), core.record_wire_return(uuid,text,text,text,text,text,bigint),
  core.record_wire_leg(uuid,text,text), core.finish_wire_release(uuid,jsonb), core.wire_reservation_view(uuid)
  to service_role;

------------------------------------------------------------ existing functions

-- As before, with the payment session locked like any other, and no approval
-- of a wire whose reservation has lapsed or is being undone.
create or replace function core.decide_client_wire(p_session text,p_partner text,p_wire uuid,p_outcome text,p_note text,
  p_provenance text,code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  w core.wire_transfer%rowtype;
  a core.payment_approval%rowtype;
  actor record;
  stamp timestamptz;
begin
  if p_outcome not in ('approve','reject') or p_outcome is null or code is distinct from 'eps.wire.second_approval' then
    raise exception using errcode='P4009', message='invalid_decision';
  end if;
  select * into w from core.wire_transfer where id=p_wire and partner_id=p_partner for update;
  if not found then raise exception using errcode='P4004', message='wire_not_found'; end if;
  perform core.lock_payment_session(p_session);
  perform 1 from core.account where id=w.originator->>'account_id' for share;
  select * into actor from core.client_payment_access(p_session,w.originator->>'account_id');
  if not found or w.prepared_by_person is null then
    raise exception using errcode='P4003', message='payment_access_refused';
  elsif actor.person_entity_id=w.prepared_by_person then
    raise exception using errcode='P4009', message='dual_control_violation';
  elsif actor.role<>'approver' then
    raise exception using errcode='P4003', message='approver_required';
  elsif w.status='in_review' then
    raise exception using errcode='P4009', message='review_required';
  end if;
  -- Submission opens this record in a separate request. Recover it here if
  -- that request was lost, with the wire's own preparer.
  insert into core.payment_approval(id,resource_type,resource_id,created_by,basis,provenance)
    values ('appr_wire_transfer_' || w.id,'wire_transfer',w.id::text,w.created_by,
      'EPS-06: wire dual control is required unconditionally',p_provenance)
    on conflict do nothing;
  select * into a from core.payment_approval
    where resource_type='wire_transfer' and resource_id=w.id::text for update;
  if a.approved_at is not null or a.rejected_at is not null then
    if (p_outcome='approve' and a.approved_by_person=actor.person_entity_id)
      or (p_outcome='reject' and a.rejected_by_person=actor.person_entity_id) then
      return jsonb_build_object('approval_id',a.id,'decided_at',coalesce(a.approved_at,a.rejected_at),
        'originator_person',a.prepared_by_person,'approver_person',actor.person_entity_id,'replay',true);
    end if;
    raise exception using errcode='P4009', message='decision_already_recorded';
  end if;
  if w.status is distinct from 'submitted' or w.dual_control_status is distinct from 'required' then
    raise exception using errcode='P4009', message='invalid_state';
  end if;
  if p_outcome='approve' and exists (select 1 from core.wire_funding f where f.wire_id=w.id and f.expires_at<=clock_timestamp()) then
    raise exception using errcode='P4009', message='reservation_expired';
  end if;
  -- A cancel that stopped part way is still a cancel.
  if p_outcome='approve' and w.closing_as is not null then
    raise exception using errcode='P4009', message='wire_closing';
  end if;
  if p_outcome='approve' and core.payee_check(w)='unconfirmed' then
    raise exception using errcode='P4009', message='callback_required';
  end if;
  stamp := clock_timestamp();
  if p_outcome='approve' then
    update core.payment_approval set approved_by=p_session,approved_at=stamp,decision_note=p_note where id=a.id;
    update core.wire_transfer set dual_control_status='approved' where id=w.id;
  else
    update core.payment_approval set rejected_by=p_session,rejected_at=stamp,decision_note=p_note where id=a.id;
    update core.wire_transfer set dual_control_status='rejected' where id=w.id;
  end if;
  insert into core.event(id,code,resource_type,resource_id,created_at,provenance,payload)
    values ('evt_' || a.id || '_' || p_outcome,code,'wire_transfer','wire_transfer:' || w.id,stamp,p_provenance,
      jsonb_build_object('outcome',p_outcome,'approver',p_session,'originator',w.created_by,
        'approver_person',actor.person_entity_id,'originator_person',w.prepared_by_person,
        'approver_role',actor.role,'basis',a.basis));
  return jsonb_build_object('approval_id',a.id,'decided_at',stamp,
    'originator_person',w.prepared_by_person,'approver_person',actor.person_entity_id,'replay',false);
end
$$;

-- As before, plus what open reservations hold at each program bank and in
-- operating.
create or replace function core.read_sweep(p_actor text,p_hash text,p_instance text,p_account text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('account_id',m.account_id,'entity_id',m.entity_id,
    'operating_ref',a.blnk_balance_id,
    'balances',coalesce((select jsonb_object_agg(b.purpose,b.blnk_balance_id) from core.sweep_balance b
      where b.account_id=m.account_id),'{}'::jsonb),
    'run',(select core.sweep_run_json(r) from core.sweep_run r where r.account_id=m.account_id and r.status<>'refused'
      order by r.created_at desc limit 1),
    'credited_cents',(select coalesce(sum(l.amount_cents),0) from core.sweep_ledger_entry l
      join core.sweep_run r on r.id=l.run_id and r.status='posting'
      where l.account_id=m.account_id and l.direction='credit' and l.program_bank is not null),
    'placements',(select coalesce(jsonb_agg(jsonb_build_object('program_bank',q.program_bank,'name',q.name,
        'amount_cents',q.cents,'reserved_cents',coalesce(q.held,0),'wires',coalesce(q.wires,'[]'::jsonb)) order by q.position),'[]'::jsonb)
      from (select b.program_bank,b.name,b.position,core.sweep_placed(m.account_id,b.program_bank) cents,h.held,h.wires
        from core.sweep_disclosure_bank b left join lateral (select sum(w.amount_cents)::bigint held,
            jsonb_agg(distinct w.wire_id) wires
          from core.wire_reservation w join core.wire_funding f on f.wire_id=w.wire_id and f.account_id=m.account_id
          where w.program_bank=b.program_bank and w.outcome is null) h on true
        where b.disclosure_version=d.version) q where q.cents<>0),
    'operating_reserved_cents',(select coalesce(sum(w.amount_cents),0) from core.wire_reservation w
      join core.wire_funding f on f.wire_id=w.wire_id and f.account_id=m.account_id
      where w.program_bank is null and w.outcome is null),
    -- Money of a wire in release moves between balances before it is saved
    -- here, so the handler reads those from the ledger.
    'releasing',(select coalesce(jsonb_agg('wire:'||f.wire_id),'[]'::jsonb) from core.wire_funding f
      where f.account_id=m.account_id and f.state='releasing'),
    'enrollment',case when e.id is null then null else jsonb_build_object('id',e.id,
      'target_balance_cents',e.target_balance_cents,'disclosure_version',e.disclosure_version,'signed_by',e.signed_by,
      'signed_by_name',(select g.name from core.sweep_signer g where g.mandate_id=m.id and g.person_entity_id=e.signed_by),
      'signed_at',e.signed_at,
      'exclusions',(select coalesce(jsonb_agg(jsonb_build_object('program_bank',x.program_bank,'reason',x.reason,
        'excluded_by',x.excluded_by,'excluded_at',x.excluded_at) order by x.excluded_at),'[]'::jsonb)
        from core.sweep_exclusion x where x.enrollment_id=e.id)) end,
    'disclosure',jsonb_build_object('version',d.version,'text',d.text,
      'program_banks',(select jsonb_agg(jsonb_build_object('program_bank',b.program_bank,'name',b.name,
        'amount_limit_cents',b.amount_limit_cents) order by b.position)
        from core.sweep_disclosure_bank b where b.disclosure_version=d.version)))
  from core.sweep_mandate m
  join core.account a on a.id=m.account_id
  left join core.sweep_enrollment e on e.account_id=m.account_id
  join core.sweep_disclosure d on case when e.id is null then d.current else d.version=e.disclosure_version end
  where m.account_id=p_account and m.instance_id=p_instance
    and case when p_hash is null then core.sweep_actor(p_actor,p_instance,null)
      else exists (select from core.current_sweep_session(p_hash,p_instance) s where s.account_id=m.account_id) end
$$;
