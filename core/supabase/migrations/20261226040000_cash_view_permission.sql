-- One named investor may see one business's cash, and nothing else. The
-- business's active administrator grants it and takes it back. A personal
-- permission carries no token: the viewer signs in as themself, and every
-- request checks the permission again. Partner-held connections, which do
-- carry a token, keep their columns, privileges and behavior.
alter table "core"."connection"
  alter column "token_id" drop not null,
  drop constraint connection_status_check,
  add constraint ck_connection_status check ("status" in ('active','suspended','revoked')),
  add column "viewer_id" text references core.entity(id),
  add column "granted_by" text references core.entity(id),
  add column "grant_session_id" text references core.client_session(id),
  add column "grant_key" text unique,
  add column "revoked_by" text references core.entity(id),
  add column "revocation_session_id" text references core.client_session(id),
  add constraint connection_holder check (
    (viewer_id is null and token_id is not null
      and num_nonnulls(granted_by,grant_session_id,grant_key,revoked_by,revocation_session_id)=0)
    or (viewer_id is not null and token_id is null
      and num_nonnulls(granted_by,grant_session_id,grant_key)=3 and granted_by<>viewer_id
      and scopes=array['GET /entities/{id}/cash-view'] and provenance='demo'
      and violation_count=0 and suspended_at is null and status in ('active','revoked')
      and num_nonnulls(revoked_by,revocation_session_id,revoked_at)=case when status='revoked' then 3 else 0 end
      and (revoked_at is null or revoked_at>=consent_granted_at))
  );
create unique index connection_one_live_viewer on core.connection(entity_id,viewer_id)
  where viewer_id is not null and status='active';
create index connection_by_business on core.connection(entity_id) where viewer_id is not null;

-- The API's role still writes partner-held connections directly. A personal
-- permission is written only by the functions below, and changes once.
create function core.protect_personal_connection() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if current_user <> (select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid)
    then raise exception 'personal_permission_is_protected'; end if;
  if tg_op='DELETE' then raise exception 'personal_permission_is_final'; end if;
  if tg_op='UPDATE' and (old.status<>'active' or new.status<>'revoked'
      or (to_jsonb(new)-array['status','revoked_by','revocation_session_id','revoked_at'])
        is distinct from (to_jsonb(old)-array['status','revoked_by','revocation_session_id','revoked_at']))
    then raise exception 'personal_permission_is_final'; end if;
  return coalesce(new,old);
end
$$;
create trigger protect_personal_connection_insert before insert on core.connection
  for each row when (new.viewer_id is not null) execute function core.protect_personal_connection();
create trigger protect_personal_connection_update before update on core.connection
  for each row when (old.viewer_id is not null or new.viewer_id is not null) execute function core.protect_personal_connection();
create trigger protect_personal_connection_delete before delete on core.connection
  for each row when (old.viewer_id is not null) execute function core.protect_personal_connection();
revoke truncate on core.connection from service_role;

-- The grant, each view and the removal are history. Only delivery marks change.
create trigger protect_cash_view_event before update or delete on core.event
  for each row when (old.code='connection.cash_view.viewed'
    or (old.code in ('connection.consent.granted','connection.revoke.requested') and old.payload ? 'viewer_id'))
  execute function core.protect_sharing_event();

-- The permission this session may use now, or no row.
create function core.live_cash_view(p_hash text,p_instance text,p_entity text)
returns setof core.connection language sql stable security definer set search_path = '' as $$
  select c.* from core.connection c
  join core.current_client_session(p_hash,p_instance) s
    on s.entity_id=c.entity_id and s.person_entity_id=c.viewer_id
  where c.entity_id=p_entity and c.status='active' and s.role='viewer' and s.status='active'
    and s.provenance='demo' and s.expires_at>clock_timestamp()
$$;

-- Every ledger balance that is this business's cash: its accounts, and the
-- money its sweep holds at other banks. Null when any account has no ledger
-- balance, because a total without it would be wrong.
create function core.cash_balances(p_entity text) returns text[]
  language sql stable security definer set search_path = '' as $$
  select case when bool_or(ref is null) then null else array_agg(ref order by ref) end from (
    select a.blnk_balance_id ref from core.account a
      where a.entity_id=p_entity and a.status is distinct from 'closed'
    union all
    select b.blnk_balance_id from core.sweep_balance b join core.account a on a.id=b.account_id
      where a.entity_id=p_entity) held
$$;

-- Payments completed to others in the 30 days before p_at. A returned payment
-- counts as nothing. A payment moved between the business's own accounts is
-- not spend. Amount and time come from the completion event, because a wire
-- can settle for less than it reserved. A completed payment that may fall in
-- the window without that event is an error, never a smaller total.
create function core.monthly_spend_cents(p_entity text,p_at timestamptz) returns bigint
  language plpgsql stable security definer set search_path = '' as $$
declare
  since timestamptz := p_at-interval '30 days';
  total numeric;
  gaps bigint;
begin
  with own as (select id from core.account where entity_id=p_entity),
  paid as (
    select 'evt_'||w.id||'_completed' evidence,'wire_transfer.completed' code,w.beneficiary payee,
      coalesce(w.synced_at,w.updated_at) touched
      from own join core.wire_transfer w on w.originator @> jsonb_build_object('account_id',own.id)
      where w.status in ('completed','return_requested')
    union all
    select 'evt_'||t.id||'_settled','ach_transfer.settled',t.counterparty,coalesce(t.synced_at,t.updated_at)
      from own join core.ach_transfer t on t.originator @> jsonb_build_object('account_id',own.id)
      where t.status='settled'
    union all
    select 'evt_'||t.id||'_settled','transfer.settled',t.beneficiary,coalesce(t.synced_at,t.updated_at)
      from own join core.transfer t on t.originator @> jsonb_build_object('account_id',own.id)
      where t.status='settled'
  ), outside as (
    select p.* from paid p
      where not exists (select from own where own.id=p.payee->>'account_id')
        and not exists (select from own join core.account_number n on n.account_id=own.id
          where n.account_number=p.payee->>'account_number' and n.routing_number=p.payee->>'routing_number')
  ), settled as (
    select o.touched,e.created_at at,
      case when jsonb_typeof(e.payload->'amount_cents')='number' then (e.payload->>'amount_cents')::numeric end cents
      from outside o left join core.event e on e.id=o.evidence and e.code=o.code
  ), cards as (
    select coalesce(c.synced_at,c.updated_at) touched,c.blnk_committed_amount taken,
      (select coalesce(sum((e.payload->>'captured_cents')::numeric),0) from core.event e
        where e.resource_id=c.id and e.code='card_authorization.captured') shown,
      (select coalesce(sum((e.payload->>'captured_cents')::numeric),0) from core.event e
        where e.resource_id=c.id and e.code='card_authorization.captured'
          and e.created_at>since and e.created_at<=p_at) cents
      from own join core.card_authorization c on c.originator @> jsonb_build_object('account_id',own.id)
      where c.blnk_committed_amount>0
  )
  select coalesce((select sum(cents) from settled where at>since and at<=p_at),0)
      +coalesce((select sum(cents) from cards),0),
    (select count(*) from settled where (at is null and touched>since) or (at>since and (cents is null or cents<=0)))
      +(select count(*) from cards where shown<>taken and touched>since)
    into total,gaps;
  if gaps>0 then raise exception using errcode='P4009',message='payment_evidence_missing'; end if;
  return total::bigint;
end
$$;

-- Lock the session, then the business, so two grants cannot both succeed.
create function core.grant_cash_view(p_hash text,p_instance text,p_entity text,p_party text,p_viewer text,p_key text,p_event text)
returns core.connection language plpgsql security definer set search_path = '' as $$
declare
  actor record;
  permission core.connection;
begin
  perform 1 from core.client_session where token_hash=p_hash for share;
  perform 1 from core.entity where id=p_entity and type='business' for update;
  select * into actor from core.current_client_session(p_hash,p_instance)
    where entity_id=p_entity and role='administrator' and status='active' and provenance='demo'
      and expires_at>clock_timestamp();
  if not found or p_key is null then
    raise exception using errcode='P4003',message='administrator_required';
  end if;
  select * into permission from core.connection where grant_key=p_key;
  if found then
    if row(permission.entity_id,permission.party_id,permission.viewer_id) is distinct from row(p_entity,p_party,p_viewer)
      then raise exception using errcode='P4009',message='idempotency_key_reused'; end if;
    return permission;
  end if;
  -- The bank activated this person as a viewer of this business. The party is
  -- the administrator's own statement. Nothing here proves the affiliation.
  if not exists (select from core.entity_role r join core.entity e on e.id=r.person_entity_id
      where r.entity_id=p_entity and r.partner_id=actor.partner_id and r.person_entity_id=p_viewer
        and r.role='viewer' and r.status='active' and r.auth_user_id is not null and r.provenance='demo'
        and e.type='person' and e.partner_id=actor.partner_id and e.status in ('pending','active')) then
    raise exception using errcode='P4003',message='ineligible_viewer';
  end if;
  if exists (select from core.connection where entity_id=p_entity and viewer_id=p_viewer and status='active') then
    raise exception using errcode='P4009',message='cash_view_already_granted';
  end if;
  insert into core.connection(id,entity_id,party_id,viewer_id,scopes,granted_by,grant_session_id,grant_key,
      consent_granted_at,provenance)
    values ('conn_'||gen_random_uuid(),p_entity,p_party,p_viewer,array['GET /entities/{id}/cash-view'],
      actor.person_entity_id,actor.session_id,p_key,clock_timestamp(),'demo') returning * into permission;
  insert into core.event(id,code,type,resource_id,entity_hash,created_at,provenance,payload)
    values ('ev_'||permission.id||'_consent',p_event,'connection',permission.id,
      encode(sha256(convert_to(p_entity,'UTF8')),'hex'),permission.consent_granted_at,'demo',
      jsonb_build_object('granted_by',permission.granted_by,'viewer_id',p_viewer,'entity_id',p_entity,
        'party_id',p_party,'scopes',permission.scopes));
  return permission;
end
$$;

-- Any active administrator of the business may remove it. A second removal
-- returns the first receipt and writes nothing.
create function core.revoke_cash_view(p_hash text,p_instance text,p_id text,p_event text)
returns core.connection language plpgsql security definer set search_path = '' as $$
declare
  actor record;
  permission core.connection;
begin
  perform 1 from core.client_session where token_hash=p_hash for share;
  select * into permission from core.connection where id=p_id and viewer_id is not null for update;
  select * into actor from core.current_client_session(p_hash,p_instance)
    where entity_id=permission.entity_id and role='administrator' and status='active' and expires_at>clock_timestamp();
  if not found then raise exception using errcode='P4003',message='administrator_required'; end if;
  if permission.status='revoked' then return permission; end if;
  update core.connection set status='revoked',revoked_by=actor.person_entity_id,
    revocation_session_id=actor.session_id,revoked_at=clock_timestamp() where id=p_id returning * into permission;
  insert into core.event(id,code,type,resource_id,entity_hash,created_at,provenance,payload)
    values ('ev_'||p_id||'_revoke',p_event,'connection',p_id,
      encode(sha256(convert_to(permission.entity_id,'UTF8')),'hex'),permission.revoked_at,'demo',
      jsonb_build_object('revoked_by',permission.revoked_by,'viewer_id',permission.viewer_id,
        'entity_id',permission.entity_id,'party_id',permission.party_id));
  return permission;
end
$$;

-- First half of a view: may this session look, and at which ledger balances?
create function core.open_cash_view(p_hash text,p_instance text,p_entity text)
returns text[] language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select from core.live_cash_view(p_hash,p_instance,p_entity)) then
    raise exception using errcode='P4003',message='cash_view_not_permitted';
  end if;
  return core.cash_balances(p_entity);
end
$$;

-- Second half, after the ledger answered. The share locks make a removal or a
-- sign-out wait for this view, or this view wait and then be refused. The
-- figures leave only if the view is saved in the same transaction.
create function core.record_cash_view(p_hash text,p_instance text,p_entity text,p_balances text[],p_event text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  permission core.connection;
  stamp timestamptz;
  spend bigint;
begin
  perform 1 from core.client_session where token_hash=p_hash for share;
  perform 1 from core.connection where entity_id=p_entity and viewer_id is not null and status='active' for share;
  select * into permission from core.live_cash_view(p_hash,p_instance,p_entity);
  if not found then raise exception using errcode='P4003',message='cash_view_not_permitted'; end if;
  -- An account or a sweep opened while the ledger was being read.
  if core.cash_balances(p_entity) is distinct from p_balances or p_balances is null then
    raise exception using errcode='P4009',message='accounts_changed';
  end if;
  stamp := clock_timestamp();
  spend := core.monthly_spend_cents(p_entity,stamp);
  insert into core.event(id,code,type,resource_id,entity_hash,created_at,provenance,payload)
    values ('ev_'||permission.id||'_view_'||gen_random_uuid(),p_event,'connection',permission.id,
      encode(sha256(convert_to(p_entity,'UTF8')),'hex'),stamp,'demo',
      jsonb_build_object('viewer_id',permission.viewer_id,'entity_id',p_entity,'party_id',permission.party_id));
  return spend;
end
$$;

revoke all on function core.protect_personal_connection(),core.live_cash_view(text,text,text),core.cash_balances(text),
  core.monthly_spend_cents(text,timestamptz),core.grant_cash_view(text,text,text,text,text,text,text),
  core.revoke_cash_view(text,text,text,text),core.open_cash_view(text,text,text),
  core.record_cash_view(text,text,text,text[],text) from public,anon,authenticated,service_role;
grant execute on function core.grant_cash_view(text,text,text,text,text,text,text),core.revoke_cash_view(text,text,text,text),
  core.open_cash_view(text,text,text),core.record_cash_view(text,text,text,text[],text) to service_role;
notify pgrst, 'reload schema';
