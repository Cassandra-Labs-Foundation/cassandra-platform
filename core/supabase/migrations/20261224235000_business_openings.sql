-- An application deliberately has no account row. Even a rail that forgets
-- to check status cannot book a movement or issue credentials against it.
create table "core"."account_opening" (
  "id" text primary key,
  "partner_id" text not null references core.partner(id),
  "entity_id" text not null references core.entity(id),
  "entity_name" text not null,
  "account_type" text not null,
  "opening_deposit_cents" bigint check (opening_deposit_cents > 0),
  "status" text not null default 'pending' check (status in ('pending','approved','open')),
  "created_at" timestamptz not null default clock_timestamp(),
  "submitted_by" text not null,
  "approved_by" text,
  "approved_at" timestamptz,
  "reason" text,
  "provenance" text not null,
  "entity_hash" text not null,
  "code" text check (code = 'account.opening.approved'),
  "lease" text,
  "lease_until" timestamptz,
  "blnk_balance_id" text unique,
  "blnk_ledger_id" text,
  "balance" bigint,
  check (approved_by is null or approved_by <> submitted_by),
  check (status = 'pending' or (approved_by is not null and approved_at is not null
    and code is not null and reason is not null and length(trim(reason)) > 0)),
  check (status <> 'open' or (blnk_balance_id is not null and balance is not null))
);
alter table core.account_opening enable row level security;
revoke all on core.account_opening from anon, authenticated;
grant select,insert,update on core.account_opening to service_role;
create index account_opening_queue on core.account_opening (status,created_at desc);
create index account_opening_entity on core.account_opening (entity_id,created_at desc);

create function core.business_opening_decision() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if old.status = 'pending' and new.status = 'approved' then
    -- Lock existing reviews through the approval. A reopened EDD file also
    -- has to be signed again, even if an earlier cycle was complete.
    perform 1 from core.edd_profile where entity_ref = new.entity_id for update;
    if exists (select 1 from core.edd_profile where entity_ref = new.entity_id
        and (completed_at is null or (senior_approval_required and approver_id is null))) then
      raise exception 'outstanding_edd';
    end if;
    new.approved_at := clock_timestamp();
    insert into core.event (id,code,type,resource_id,entity_hash,created_at,provenance,payload)
      values ('evt_open_' || new.id,new.code,'account',new.id,new.entity_hash,new.approved_at,new.provenance,
        jsonb_build_object('approved_by',new.approved_by,'reason',new.reason,'approved_at',new.approved_at,
          'entity_id',new.entity_id,'account_type',new.account_type,'submitted_by',new.submitted_by));
  elsif old.status = 'approved' and new.status in ('approved','open') then
    if row(new.approved_by,new.approved_at,new.reason,new.entity_id,new.partner_id,new.account_type,new.opening_deposit_cents)
       is distinct from row(old.approved_by,old.approved_at,old.reason,old.entity_id,old.partner_id,old.account_type,old.opening_deposit_cents)
    then raise exception 'approval_is_final'; end if;
    if new.status = 'open' then
      -- Commit the usable account and the completed state together.
      insert into core.account (id,entity_id,partner_id,account_type,status,lock_type,balance,
        blnk_balance_id,blnk_ledger_id,balance_synced_at,created_at)
      values (new.id,new.entity_id,new.partner_id,new.account_type,'open','none',new.balance,
        new.blnk_balance_id,new.blnk_ledger_id,clock_timestamp(),clock_timestamp());
    end if;
  else
    raise exception 'invalid_opening_transition';
  end if;
  return new;
end
$$;
create trigger business_opening_decision before update on core.account_opening
  for each row execute function core.business_opening_decision();
