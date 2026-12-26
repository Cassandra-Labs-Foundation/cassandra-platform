-- Only the first bank decision for a business adopts a staff limit. Sibling
-- openings share that snapshot, even after a later CDD refresh. Existing
-- decisions have no such authorization and stay on the default account cap.
alter table "core"."account_opening" add column "wire_limit_cents" bigint
  check (wire_limit_cents between 1 and 9007199254740991);

create function core.snapshot_opening_wire_limit() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if old.status = 'pending' and new.status = 'approved' then
    -- business_opening_check_review already holds the common entity lock.
    select wire_limit_cents into new.wire_limit_cents
      from core.account_opening
      where entity_id = old.entity_id and status in ('approved','open')
      order by approved_at, id limit 1;
    if not found then
      -- Conflicting assessments cannot expand the limit. A demo assessment
      -- must never confer authority on a production opening.
      select min(per_wire_limit_cents) into new.wire_limit_cents
        from core.cdd_profile where entity_id = old.entity_id
          and (new.provenance = 'demo' or provenance = 'production');
    end if;
  elsif new.wire_limit_cents is distinct from old.wire_limit_cents then
    raise exception 'wire_limit_is_final';
  end if;
  return new;
end
$$;
create trigger business_opening_wire_limit before update on core.account_opening
  for each row execute function core.snapshot_opening_wire_limit();

alter table "core"."wire_transfer"
  add column "limit_cents" bigint check (limit_cents between 1 and 9007199254740991),
  add column "business_prior_cents" bigint check (business_prior_cents >= 0),
  add column "hold_reason" text check ("hold_reason" in ('per_wire_limit','daily_outbound_limit'));

-- The pending row is the reservation against the limit, separate from a
-- ledger hold. The next insert waits for this transaction, then reads all
-- sibling accounts in a fresh statement, with no REST page limit. Counting
-- pending rows conservatively can cause an extra review during a refusal.
create function core.reserve_wire_volume() returns trigger
  language plpgsql set search_path = '' as $$
declare
  business text;
  approved_limit bigint;
  today timestamptz;
begin
  if tg_op = 'UPDATE' then
    if row(new.limit_cents, new.business_prior_cents) is distinct from
       row(old.limit_cents, old.business_prior_cents)
       or (old.hold_reason is not null and new.hold_reason is distinct from old.hold_reason)
    then raise exception 'wire_limit_is_final'; end if;
    -- The exception re-enters the counted states under the same lock.
    if old.status = 'in_review' and new.status = 'pending_approval' and old.business_prior_cents is not null then
      perform 1 from core.entity e join core.account a on a.entity_id = e.id
        where a.id = old.originator->>'account_id' for update of e;
    end if;
    return new;
  end if;

  new.business_prior_cents := null;
  select a.entity_id, o.wire_limit_cents into business, approved_limit
    from core.account a join core.account_opening o on o.id = a.id and o.entity_id = a.entity_id
    where a.id = new.originator->>'account_id' and o.status = 'open';
  if approved_limit is null then return new; end if;
  perform 1 from core.entity where id = business for update;
  today := date_trunc('day', clock_timestamp(), 'UTC');
  new.limit_cents := approved_limit;
  with accounts as (select id from core.account where entity_id = business),
  volume as (
    -- Carry open reservations across midnight. A completion counts on the
    -- day of settlement, including when a return has been requested.
    select w.amount from core.wire_transfer w join accounts a on w.originator->>'account_id' = a.id
      where w.status in ('pending_approval','submitted')
         or (w.status in ('settled','completed','return_requested','returned')
             and coalesce(w.synced_at,w.created_at) >= today)
    union all
    select t.amount from core.transfer t join accounts a on t.originator->>'account_id' = a.id
      where t.created_at >= today and t.status in ('pending_approval','submitted','settled','completed')
    union all
    select t.amount from core.ach_transfer t join accounts a on t.originator->>'account_id' = a.id
      where t.created_at >= today and t.status in ('pending_approval','submitted','settled','completed')
    union all
    select c.amount from core.card_authorization c join accounts a on c.originator->>'account_id' = a.id
      where c.created_at >= today and c.status in ('authorized','partially_captured','captured')
  )
  select coalesce(sum(amount),0) into new.business_prior_cents from volume;
  return new;
end
$$;
create trigger reserve_wire_volume before insert or update on core.wire_transfer
  for each row execute function core.reserve_wire_volume();
