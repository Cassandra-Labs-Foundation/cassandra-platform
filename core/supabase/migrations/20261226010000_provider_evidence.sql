-- Real provider evidence on a verification. The simulators, a partner's
-- attestation and CIP forms keep writing rows without any of these columns.
-- No existing row changes, and none can be promoted to provider evidence.

-- The Treasury publication a screen actually read. Older screens could not
-- name their list and stay that way.
alter table "core"."ofac_screen" add column "list_published_at" timestamptz;

alter table "core"."verification"
  add column "environment" text check ("environment" in ('test','live')),
  add column "provider_reference" text,
  add column "provider_checked_at" timestamptz,
  add column "subject_read_at" timestamptz,
  add column "raw_sha256" text,
  add column "screening_reference" text references core.ofac_screen(id),
  add constraint verification_provider_evidence check (
    (num_nonnulls(environment,provider_reference,provider_checked_at,subject_read_at,raw_sha256) = 0)
    or (num_nonnulls(environment,provider_reference,provider_checked_at,subject_read_at,raw_sha256,
          screening_reference,entity_id,provider) = 8
      and length(btrim(provider_reference)) between 1 and 200 and raw_sha256 ~ '^[a-f0-9]{64}$'
      -- A test environment can never supply production evidence.
      and provenance = case environment when 'live' then 'production' else 'demo' end)
  );
-- One provider decision belongs to one subject, once.
create unique index verification_provider_reference
  on core.verification (provider,environment,provider_reference) where environment is not null;

-- Only record_provider_verification below may create this evidence, and
-- nothing may edit it afterwards. The service role can still write every
-- other kind of verification and release an ordinary sanctions hold.
create function core.guard_provider_evidence() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if current_user <> pg_get_userbyid((select proowner from pg_proc
         where oid = 'core.guard_provider_evidence()'::regprocedure)) then
      raise exception using errcode = 'P4003', message = 'provider_evidence_required';
    end if;
  elsif tg_table_name = 'ofac_screen' then
    if (to_jsonb(new) - array['hold_released_at','released_by','escalated_at'])
       is distinct from (to_jsonb(old) - array['hold_released_at','released_by','escalated_at'])
    then raise exception using errcode = 'P4009', message = 'provider_evidence_is_final'; end if;
  elsif (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
    raise exception using errcode = 'P4009', message = 'provider_evidence_is_final';
  end if;
  return new;
end
$$;
create trigger guard_provider_evidence_insert before insert on core.verification
  for each row when (num_nonnulls(new.environment,new.screening_reference) > 0)
  execute function core.guard_provider_evidence();
create trigger guard_provider_evidence_update before update on core.verification
  for each row when (num_nonnulls(old.environment,new.environment,old.screening_reference,new.screening_reference) > 0)
  execute function core.guard_provider_evidence();
create trigger guard_provider_evidence_insert before insert on core.ofac_screen
  for each row when (new.list_published_at is not null)
  execute function core.guard_provider_evidence();
create trigger guard_provider_evidence_update before update on core.ofac_screen
  for each row when (num_nonnulls(old.list_published_at,new.list_published_at) > 0)
  execute function core.guard_provider_evidence();

-- What kind of evidence a verification is, in one place, so a simulated
-- approval always reads as simulated. A PostgREST computed field.
create function core.evidence_kind(core.verification) returns text
  language sql stable security invoker set search_path = '' as $$
    select case
      when ($1).environment is not null then 'provider'
      when ($1).provider_result like '%"attested_by":%' then 'partner_attested'
      when ($1).provider_result like '%"simulated":%' then 'simulated'
      when ($1).provider_result like '%"skipped":%' then 'sanctions_stop'
      else 'no_provider' end
$$;
revoke all on function core.evidence_kind(core.verification) from public,anon,authenticated;
grant execute on function core.evidence_kind(core.verification) to service_role;

-- Read the subject under a lock that waits for any edit in flight, and date
-- the reading. A check is only ever as fresh as the details it was run on.
create function core.identity_subject(p_entity text) returns jsonb
  language sql volatile security invoker set search_path = '' as $$
  select jsonb_build_object('id',s.id,'type',s.type,'name',s.name,'date_of_birth',s.date_of_birth,
      'tin',s.tin,'address',s.address,'jurisdiction',s.jurisdiction,
      'business_type',s.business_type,'status',s.status,'read_at',now())
  from (select * from core.entity where id = p_entity for share) s
$$;
revoke all on function core.identity_subject(text) from public,anon,authenticated;
grant execute on function core.identity_subject(text) to service_role;

-- The screen, its control result, the check and its event commit together.
-- A retry after a lost response finds the original record by its id.
create function core.record_provider_verification(p_id text,p_entity text,p_provider text,
  p_provenance text,p_entity_hash text,p_read_at timestamptz,p_screening jsonb,p_receipt jsonb,
  p_event text,p_hold_event text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  screen text := 'ofacs_sdn_' || p_id;
  matched boolean := jsonb_array_length(p_screening->'matches') > 0;
  outcome text := case when matched then 'denied' else p_receipt->>'status' end;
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
    or (p_receipt->>'checked_at')::timestamptz > clock_timestamp() + interval '5 minutes'
  then raise exception using errcode = 'P4003', message = 'provider_evidence_required'; end if;

  insert into core.ofac_screen(id,subject_kind,subject_ref,screened_name,list_version,list_published_at,
      verdict,screened_at,hold_placed_at,escalated_at,provenance)
    values(screen,'entity',p_entity,p_screening->>'name',p_screening->>'list_version',
      (p_screening->>'published_at')::timestamptz,
      case when matched then 'potential_match' else 'clear' end,(p_screening->>'checked_at')::timestamptz,
      case when matched then clock_timestamp() end,case when matched then clock_timestamp() end,p_provenance);
  insert into core.control_result(id,provenance,control_id,decision,event,subject_ref)
    values('cr_'||p_id,p_provenance,'CG-OFAC-01',case when matched then 'reject' else 'pass' end,p_id,p_entity);
  insert into core.verification(id,entity_id,type,provider,status,ofac_result,match_status,provenance,
      screening_reference,environment,provider_reference,provider_checked_at,subject_read_at,raw_sha256,provider_result)
    values(p_id,p_entity,'kyc',p_provider,outcome,case when matched then 'hit' else 'clear' end,
      case when matched then 'match' else 'no_match' end,p_provenance,screen,
      p_receipt->>'environment',p_receipt->>'id',(p_receipt->>'checked_at')::timestamptz,
      case when matched then null else p_read_at end,p_receipt->>'raw_sha256',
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
revoke all on function core.record_provider_verification(text,text,text,text,text,timestamptz,jsonb,jsonb,text,text)
  from public,anon,authenticated;
grant execute on function core.record_provider_verification(text,text,text,text,text,timestamptz,jsonb,jsonb,text,text)
  to service_role;
