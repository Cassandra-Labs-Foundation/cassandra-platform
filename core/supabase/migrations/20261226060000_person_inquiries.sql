-- A person's check at a provider that decides later. The person fills in the
-- provider's form, so one inquiry stays open until it is decided or expires.

-- An inquiry that ran out of time is neither a decision nor still waiting.
alter table "core"."verification"
  drop constraint "verification_status_check",
  add constraint "verification_status_check" check ("status" in ('pending','approved','denied','expired')),
  -- Whether the name and birth date the provider decided on are ours. Null
  -- when nothing was compared.
  add column "details_match" boolean,
  -- Nobody is approved in live on somebody else's details.
  add constraint "verification_live_details" check ("environment" is distinct from 'live'
    or "status" is distinct from 'approved' or "details_match" is true);

-- One open inquiry per person, provider and environment. The id is the
-- reference the provider holds for it, and the key it was started with.
create table "core"."provider_inquiry" (
  "id" text primary key,
  "entity_id" text not null references core.entity(id),
  "provider" text not null,
  "environment" text not null check ("environment" in ('test','live')),
  -- Counts the keys used. A provider repeats a refusal under the same key.
  "attempt" integer not null default 1,
  "provider_reference" text,
  "started_at" timestamptz not null default now(),
  "closed_at" timestamptz,
  check ("closed_at" is null or "provider_reference" is not null)
);
create unique index provider_inquiry_open on core.provider_inquiry (entity_id,provider,environment)
  where closed_at is null;
create unique index provider_inquiry_reference on core.provider_inquiry (provider,environment,provider_reference);
alter table core.provider_inquiry enable row level security;
revoke all on core.provider_inquiry from public,anon,authenticated,service_role;
grant select, update ("attempt","started_at") on core.provider_inquiry to service_role;

-- The inquiry this request is about: the open one, else the last one, else a
-- new one. p_new asks for a new one, which an open one refuses. Two requests
-- at once wait here for each other and leave with the same inquiry.
create function core.open_provider_inquiry(p_id text,p_entity text,p_provider text,p_environment text,p_new boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare inquiry core.provider_inquiry;
begin
  perform 1 from core.entity where id = p_entity for no key update;
  select * into inquiry from core.provider_inquiry
    where entity_id = p_entity and provider = p_provider and environment = p_environment
    -- A retry of the request that opened one finds it again, open or closed.
    order by closed_at is null desc, id = p_id desc, started_at desc limit 1;
  if inquiry.id is null or (p_new and inquiry.id <> p_id and inquiry.closed_at is not null) then
    insert into core.provider_inquiry(id,entity_id,provider,environment)
      values(p_id,p_entity,p_provider,p_environment) returning * into inquiry;
  elsif p_new and inquiry.id <> p_id then
    raise exception using errcode = 'P4009', message = 'verification_still_open';
  end if;
  return to_jsonb(inquiry);
end
$$;
revoke all on function core.open_provider_inquiry(text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function core.open_provider_inquiry(text,text,text,text,boolean) to service_role;

-- As 20261226022100, plus the inquiry behind the answer, the comparison, and
-- `result` when the provider no longer has the inquiry (inquiry_missing). That
-- one is filed as expired: nobody decided and nobody can.
create or replace function core.record_provider_verification(p_id text,p_entity text,p_provider text,
  p_provenance text,p_entity_hash text,p_read_at timestamptz,p_screening jsonb,p_receipt jsonb,
  p_event text,p_hold_event text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  screen text := 'ofacs_sdn_' || p_id;
  matched boolean := jsonb_array_length(p_screening->'matches') > 0;
  outcome text := case when matched then 'denied' else p_receipt->>'status' end;
  read_at timestamptz := p_read_at;
  latest timestamptz := clock_timestamp() + interval '5 minutes';
  earlier core.verification;
  opened core.provider_inquiry;
  saved core.verification;
begin
  -- Two deliveries of one retry must not both record it.
  perform pg_advisory_xact_lock(hashtextextended(p_id,0));
  select * into saved from core.verification where id = p_id;
  if found then
    if saved.entity_id is distinct from p_entity or saved.screening_reference is distinct from screen then
      raise exception using errcode = 'P4009', message = 'verification_conflict';
    end if;
    return to_jsonb(saved);
  end if;
  -- A match stops before the provider is asked. A clear screen needs a receipt.
  if matched is null or matched <> (p_receipt is null) or outcome is null
    or not isfinite((p_screening->>'published_at')::timestamptz)
    or coalesce(p_screening->>'list_version','') !~ '^OFAC-SDN:[a-f0-9]{64}:[a-f0-9]{64}$'
    or (p_receipt->>'checked_at')::timestamptz > latest
    -- A date in the future would never grow old.
    or coalesce((p_screening->>'checked_at')::timestamptz > latest,true) or p_read_at > latest
  then raise exception using errcode = 'P4003', message = 'provider_evidence_required'; end if;
  -- An approval holds this record still. A new answer lands before or after
  -- that decision, never unseen beside it.
  perform 1 from core.entity where id = p_entity for no key update;

  if not matched then
    select v.* into earlier from core.verification v where v.provider = p_provider
      and v.environment = p_receipt->>'environment' and v.provider_reference = p_receipt->>'id'
      order by v.status = 'pending' limit 1;
    if found then
      if earlier.status <> 'pending' or outcome = 'pending' or earlier.entity_id is distinct from p_entity then
        raise exception using errcode = '23505', message = 'provider_reference_reused';
      end if;
      -- The provider decided on the details it was given at the start, so the
      -- final answer is only as fresh as those.
      read_at := least(p_read_at,earlier.subject_read_at);
    end if;
    -- An answer from an inquiry must be about the person it was opened for. A
    -- final one closes it, in the same commit that files the answer.
    if p_receipt ? 'inquiry' then
      update core.provider_inquiry set provider_reference = p_receipt->>'id',
          closed_at = case when outcome <> 'pending' then clock_timestamp() end
        where id = p_receipt->>'inquiry' and entity_id = p_entity and provider = p_provider
          and environment = p_receipt->>'environment' and closed_at is null
          and coalesce(provider_reference,p_receipt->>'id') = p_receipt->>'id'
        returning * into opened;
      if not found then raise exception using errcode = 'P4009', message = 'verification_conflict'; end if;
      read_at := least(read_at,opened.started_at);
    end if;
  end if;

  insert into core.ofac_screen(id,subject_kind,subject_ref,screened_name,list_version,list_published_at,
      verdict,screened_at,hold_placed_at,escalated_at,provenance)
    values(screen,'entity',p_entity,p_screening->>'name',p_screening->>'list_version',
      (p_screening->>'published_at')::timestamptz,
      case when matched then 'potential_match' else 'clear' end,(p_screening->>'checked_at')::timestamptz,
      case when matched then clock_timestamp() end,case when matched then clock_timestamp() end,p_provenance);
  insert into core.control_result(id,provenance,control_id,decision,event,subject_ref)
    values('cr_'||p_id,p_provenance,'CG-OFAC-01',case when matched then 'reject' else 'pass' end,p_id,p_entity);
  insert into core.verification(id,entity_id,type,provider,status,ofac_result,match_status,provenance,
      screening_reference,environment,provider_reference,provider_checked_at,subject_read_at,raw_sha256,details_match,
      result,provider_result)
    values(p_id,p_entity,'kyc',p_provider,outcome,case when matched then 'hit' else 'clear' end,
      case when matched then 'match' else 'no_match' end,p_provenance,screen,
      p_receipt->>'environment',p_receipt->>'id',(p_receipt->>'checked_at')::timestamptz,
      case when matched then null else read_at end,p_receipt->>'raw_sha256',
      (p_receipt->>'details_match')::boolean,
      -- Why there is no decision, when the provider's status does not say it.
      p_receipt->>'result',
      case when matched then '{"skipped":"Treasury SDN name match, provider not asked"}'
           else p_receipt::text end)
    returning * into saved;
  insert into core.event(id,code,type,resource_id,entity_hash,created_at,provenance,payload)
    values('evt_'||p_id,p_event,'verification',p_id,p_entity_hash,clock_timestamp(),p_provenance,
      jsonb_build_object('entity_id',p_entity,'provider',p_provider,'ofac_result',saved.ofac_result,
        'environment',saved.environment));
  if matched then
    insert into core.event(id,code,type,resource_id,entity_hash,created_at,provenance,payload)
      values('evt_hold_'||p_id,p_hold_event,'ofac_screen',screen,p_entity_hash,clock_timestamp(),p_provenance,
        jsonb_build_object('ofac.subject_ref',p_entity,'verdict','potential_match'));
  end if;
  return to_jsonb(saved);
end
$$;

-- As 20261226022000, plus the comparison.
create or replace function core.identity_evidence_view(v core.verification) returns jsonb
  language sql stable security invoker set search_path = '' as $$
    select jsonb_build_object('id',v.id,'evidence_kind',core.evidence_kind(v),'provider',v.provider,
      'environment',v.environment,'provider_reference',v.provider_reference,'status',v.status,'details_match',v.details_match,
      'checked_at',coalesce(v.provider_checked_at,v.created_at),'recorded_at',v.created_at,'ofac_result',v.ofac_result,
      'check_is_old',coalesce(least(v.subject_read_at,v.provider_checked_at),v.created_at)
        < now() - make_interval(days => l.identity_check_days),
      'screening_reference',v.screening_reference,'list_version',s.list_version,
      'list_published_at',s.list_published_at,'screened_at',s.screened_at,
      'list_read_is_old',s.screened_at < now() - make_interval(days => l.sanctions_list_days))
    from core.provisional_identity_limits() l
      left join core.ofac_screen s on s.id = v.screening_reference where v.id is not null
$$;
