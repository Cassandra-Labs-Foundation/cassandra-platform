-- A provider can answer "pending" and decide later under the same reference.
-- Both answers are kept as their own permanent rows: at most one pending and
-- one final per reference. Nothing about a filed row changes.
drop index core.verification_provider_reference;
create unique index verification_provider_pending on core.verification (provider,environment,provider_reference)
  where environment is not null and status = 'pending';
create unique index verification_provider_final on core.verification (provider,environment,provider_reference)
  where environment is not null and status <> 'pending';

-- As 20261226010000, except for the reference rules, the bounds on both
-- reading times, and the lock an approval in progress waits on.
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
      screening_reference,environment,provider_reference,provider_checked_at,subject_read_at,raw_sha256,provider_result)
    values(p_id,p_entity,'kyc',p_provider,outcome,case when matched then 'hit' else 'clear' end,
      case when matched then 'match' else 'no_match' end,p_provenance,screen,
      p_receipt->>'environment',p_receipt->>'id',(p_receipt->>'checked_at')::timestamptz,
      case when matched then null else read_at end,p_receipt->>'raw_sha256',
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

-- Provider evidence and the screen behind it stay on file. No role can delete
-- them, the owner included. Other verifications and screens are unaffected.
create function core.keep_provider_evidence() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE'
    or (tg_table_name = 'verification' and exists (select from core.verification
        where num_nonnulls(environment,screening_reference) > 0))
    or (tg_table_name = 'ofac_screen' and exists (select from core.ofac_screen where list_published_at is not null))
  then raise exception using errcode = 'P4009', message = 'provider_evidence_is_final'; end if;
  return null;
end
$$;
create trigger keep_provider_evidence before delete on core.verification
  for each row when (num_nonnulls(old.environment,old.screening_reference) > 0)
  execute function core.keep_provider_evidence();
create trigger keep_provider_evidence before delete on core.ofac_screen
  for each row when (old.list_published_at is not null)
  execute function core.keep_provider_evidence();
create trigger keep_provider_evidence_all before truncate on core.verification
  for each statement execute function core.keep_provider_evidence();
create trigger keep_provider_evidence_all before truncate on core.ofac_screen
  for each statement execute function core.keep_provider_evidence();
