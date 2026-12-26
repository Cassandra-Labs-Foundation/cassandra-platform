-- A receipt reserves business-wide capacity before Blnk is called. The same
-- receipt owns the only permitted ledger reference, even after a timeout.
create table "core"."inbound_wire" (
  "id" text primary key,
  "reference" text not null unique,
  "partner_id" text not null references core.partner(id),
  "account_id" text not null references core.account(id),
  "entity_id" text not null references core.entity(id),
  "destination" text not null,
  "amount_cents" bigint not null check (amount_cents > 0),
  "originator" jsonb not null,
  "received_by" text not null references core.api_token(id),
  "status" text not null check (status in ('posting','credited','in_review','returned')),
  "screening" jsonb not null,
  "screening_reference" text not null,
  "ofac_result" text not null check (ofac_result in ('clear','potential_match')),
  "reviewed_at" timestamptz not null default clock_timestamp(),
  "cdd_profile_id" text not null references core.cdd_profile(id),
  "round_cents" bigint not null,
  "prior_cents" bigint not null,
  "activity_result" text not null check (activity_result in ('within_expectation','above_expectation')),
  "rule_set" text not null,
  "alert_id" text unique references core.bsa_alert(id),
  "triage_due_at" timestamptz,
  "transaction_id" text unique,
  "credited_at" timestamptz,
  "return_reason" text,
  "returned_at" timestamptz,
  "returned_by" text references core.api_token(id),
  "created_at" timestamptz not null default clock_timestamp(),
  "code" text,
  "provenance" text not null default 'demo' check (provenance = 'demo'),
  check ((activity_result = 'within_expectation') = (prior_cents + amount_cents <= round_cents)),
  check ((status in ('posting','credited')) = (activity_result = 'within_expectation' and ofac_result = 'clear')),
  check ((status = 'credited') = (transaction_id is not null) and (status = 'credited') = (credited_at is not null)),
  check ((status in ('in_review','returned')) = (alert_id is not null)),
  check (status <> 'returned' or (ofac_result = 'clear' and returned_by is not null
    and returned_at is not null and length(trim(return_reason)) > 0))
);
create index inbound_round on core.inbound_wire(entity_id) where status in ('posting','credited');
alter table core.inbound_wire enable row level security;
revoke all on core.inbound_wire from public, anon, authenticated;
grant select,insert,update on core.inbound_wire to service_role;

-- Only the same partner's demo business opening and one unambiguous,
-- current structured CDD profile qualify. A person, seeded application,
-- frozen account or active safe mode is outside this narrow receipt flow.
create function core.inbound_context(p_account text,p_partner text) returns jsonb
language sql volatile security invoker set search_path = '' as $$
  select jsonb_build_object(
    'entity_id',a.entity_id,'destination',a.blnk_balance_id,'cdd_profile_id',c.id,
    'round_cents',c.expected_activity->'funding_round_cents',
    'prior_cents',(select coalesce(sum(w.amount_cents),0) from core.inbound_wire w
                   where w.entity_id=a.entity_id and w.status in ('posting','credited')))
  from core.account a
  join core.account_opening o on o.id=a.id and o.partner_id=a.partner_id and o.entity_id=a.entity_id
  join core.entity e on e.id=a.entity_id and e.partner_id=a.partner_id and e.type='business'
  join core.cdd_profile c on c.entity_id=a.entity_id
  where a.id=p_account and a.partner_id=p_partner and a.status='open' and a.lock_type='none'
    and a.account_type='checking' and a.blnk_balance_id=o.blnk_balance_id
    and o.status='open' and o.approved_by is not null and o.provenance='demo'
    and o.opening_deposit_cents is null and not core.identity_hold(o)
    and c.provenance='demo' and c.refresh_due_at>clock_timestamp()
    and jsonb_typeof(c.expected_activity->'funding_round_cents')='number'
    and not exists (select 1 from core.cdd_profile q where q.entity_id=a.entity_id and q.id<>c.id)
    and not exists (select 1 from core.ofac_screen where subject_kind='entity' and subject_ref=a.entity_id
                    and hold_placed_at is not null and hold_released_at is null)
    and not exists (select 1 from core.account_freeze where account_ref=a.id and blocks_credits and released_at is null)
    and not exists (select 1 from core.institution_freeze where activated_at is not null and released_at is null)
    and not exists (select 1 from core.safe_mode where status='active')
$$;
revoke all on function core.inbound_context(text,text) from public,anon,authenticated;
grant execute on function core.inbound_context(text,text) to service_role;

-- Recheck under the company lock. Two racing requests cannot both rely on
-- the same remaining capacity. A stale snapshot requires a fresh decision.
create function core.file_inbound_wire() returns trigger
language plpgsql set search_path = '' as $$
declare
  owner_hash text;
  resource text := 'inbound_wire:'||new.id;
  explanation text;
  at_time timestamptz;
begin
  if tg_op='INSERT' then
    perform 1 from core.entity where id=new.entity_id for update;
    perform 1 from core.account where id=new.account_id for update;
    perform 1 from core.cdd_profile where id=new.cdd_profile_id for update;
    if core.inbound_context(new.account_id,new.partner_id) is distinct from jsonb_build_object(
        'entity_id',new.entity_id,'destination',new.destination,'cdd_profile_id',new.cdd_profile_id,
        'round_cents',new.round_cents,'prior_cents',new.prior_cents)
    then raise exception 'stale_inbound_context' using errcode='P4009'; end if;
    new.reviewed_at:=clock_timestamp();
    if new.status='posting' and new.code is null then return new; end if;
    if new.status<>'in_review' or new.code is distinct from 'inbound_wire.held' or new.triage_due_at is null
    then raise exception 'invalid_receipt'; end if;
    at_time:=new.reviewed_at;
  else
    if (to_jsonb(old)-array['status','transaction_id','code','return_reason','returned_by'])
      is distinct from (to_jsonb(new)-array['status','transaction_id','code','return_reason','returned_by'])
    then raise exception 'immutable_receipt'; end if;
    at_time:=clock_timestamp();
    if old.status='posting' and new.status='credited' and new.code='inbound_wire.credited' then
      new.credited_at:=at_time;
    elsif old.status='in_review' and new.status='returned' and new.code='inbound_wire.returned' then
      new.returned_at:=at_time;
    else raise exception 'invalid_receipt_transition'; end if;
  end if;
  select entity_hash into owner_hash from core.account_opening where id=new.account_id;
  if new.status='in_review' then
    explanation:=case when new.ofac_result='potential_match' then 'SDN name match requires investigation'
                      else 'Receipt exceeds expected round' end;
    insert into core.event(id,code,resource_type,resource_id,created_at,entity_hash,provenance,payload)
      values ('evt_'||new.alert_id,'bsa_alert.created','inbound_wire',resource,at_time,owner_hash,'demo',
        jsonb_build_object('alert_type','inbound_wire','details',explanation)),
        ('evt_'||new.alert_id||'_triage_timer','bsa_alert.triage.timer','bsa_alert','bsa_alert:'||new.alert_id,
         at_time,owner_hash,'demo',jsonb_build_object('due_at',new.triage_due_at,'business_days',2));
    insert into core.bsa_alert(id,alert_type,entity_hash,event_id,details,status,requires_lookback,triage_due_at,provenance)
      values (new.alert_id,'inbound_wire',owner_hash,'evt_'||new.alert_id,explanation,'open','true',new.triage_due_at,'demo');
  end if;
  insert into core.event(id,code,resource_type,resource_id,created_at,entity_hash,provenance,payload)
    values ('evt_'||new.id||'_'||new.status,new.code,'inbound_wire',resource,at_time,owner_hash,'demo',
      jsonb_build_object('amount_cents',new.amount_cents,'transaction_id',new.transaction_id,'rule_set',new.rule_set));
  return new;
end
$$;
create trigger file_inbound_wire before insert or update on core.inbound_wire
  for each row execute function core.file_inbound_wire();

create or replace function "aggregator".is_money_code(c text) returns boolean
language sql immutable as $$
  select c in ('transfer.settled', 'wire_transfer.completed', 'ach_transfer.settled',
               'card_authorization.captured', 'ach_pull.settled', 'inbound_wire.credited')
$$;
