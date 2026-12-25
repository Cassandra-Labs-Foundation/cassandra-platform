-- A personal application signature is a receipt only. It cannot confer an
-- active role, mark an identity verified or change any account or opening.
create table "core"."opening_agreement" (
  "entity_id" text primary key references core.entity(id),
  "partner_id" text not null references core.partner(id),
  "person_entity_id" text not null references core.entity(id),
  "version" text not null,
  "consent_text" text not null,
  "access_reference" text not null,
  "consent_id" text not null unique references core.esign_consent(id),
  "consented_at" timestamptz not null,
  "consent_session_id" text not null references core.client_session(id),
  "delivery_id" text unique references core.disclosure_delivery(id),
  "delivered_at" timestamptz,
  "delivery_session_id" text references core.client_session(id),
  "content_text" text,
  "content_sha256" text,
  "signed_by" text references core.entity(id),
  "signed_at" timestamptz,
  "signature_session_id" text references core.client_session(id),
  "document_id" text unique references core.onboarding_document(id),
  "action_keys" jsonb not null,
  "provenance" text not null,
  check (num_nonnulls(delivery_id, delivered_at, delivery_session_id, content_text, content_sha256) in (0,5)),
  check (num_nonnulls(signed_by, signed_at, signature_session_id, document_id) in (0,4)),
  check (delivered_at > consented_at),
  check (signed_at is null or (delivered_at is not null and signed_at > delivered_at and signed_by = person_entity_id))
);
alter table core.opening_agreement enable row level security;
revoke all on core.opening_agreement from public, anon, authenticated, service_role;
grant select on core.opening_agreement to service_role;

alter table "core"."onboarding_document"
  add column "agreement_version" text,
  drop constraint onboarding_document_type_check,
  drop constraint onboarding_document_check,
  drop constraint onboarding_resolution_check,
  add constraint onboarding_document_type_check check (
    type in ('ownership_evidence','trust_certification','bo_certification','formation_document','board_resolution','signed_agreement')
  ),
  add constraint onboarding_document_check check (case
    when type = 'bo_certification' then
      certified_by is not null and certified_at is not null and cardinality(evidence_ids) > 0
      and parent_entity_id is null and owner_entity_id is null and percent is null
    when type in ('formation_document', 'board_resolution', 'signed_agreement') then
      parent_entity_id is null and owner_entity_id is null and percent is null
      and certified_by is null and certified_at is null and cardinality(evidence_ids) = 0
    else parent_entity_id is not null and owner_entity_id is not null and percent is not null
      and certified_by is null and certified_at is null and cardinality(evidence_ids) = 0 end),
  add constraint onboarding_resolution_check check (case
    when type = 'board_resolution' then
      signed_by is not null and signed_at is not null and signed_at <= created_at
      and cardinality(signer_ids) > 0 and signed_by = any(signer_ids)
    when type = 'signed_agreement' then
      signed_by is not null and signed_at is not null and signed_at <= created_at and cardinality(signer_ids) = 0
    else signed_by is null and signed_at is null and cardinality(signer_ids) = 0 end),
  add constraint onboarding_agreement_version check ((type='signed_agreement') = (agreement_version is not null));
create unique index signed_checking_copy on core.onboarding_document(subject_ref) where type='signed_agreement';

-- The service role can still insert ordinary exhibits. Only the privileged
-- transaction below may create an authenticated agreement on the file.
create function core.guard_signed_copy() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> pg_get_userbyid((select proowner from pg_proc where oid = 'core.guard_signed_copy()'::regprocedure)) then
    raise exception using errcode = 'P4003', message = 'applicant_required';
  end if;
  return new;
end
$$;
create trigger guard_signed_copy before insert on core.onboarding_document
  for each row when (new.type='signed_agreement') execute function core.guard_signed_copy();

-- One receipt per business in this first-checking-account flow. Lock the
-- business even before the receipt exists, so concurrent submissions cannot
-- swap signers or race an earlier step. The session itself is never returned.
create function core.record_opening_agreement(
  p_hash text, p_instance text, p_entity text, p_action text, p_key text, p_version text,
  p_statement text, p_notice text, p_access text, p_text text, p_event text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  actor record;
  file core.opening_agreement%rowtype;
  business_name text;
  person_name text;
  ref text;
  stamp timestamptz;
  terms text;
  subject_hash text := encode(sha256(convert_to(p_entity,'UTF8')),'hex');
begin
  -- Lock before checking live state so a waiting request sees any revocation.
  perform 1 from core.client_session where token_hash=p_hash for share;
  select name into business_name from core.entity where id=p_entity and type='business' for update;
  select * into actor from core.current_client_session(p_hash,p_instance)
    where entity_id=p_entity and role='administrator' and status='pending' and provenance='demo';
  if not found or business_name is null then
    raise exception using errcode='P4003', message='applicant_required';
  end if;
  select * into file from core.opening_agreement where entity_id=p_entity;
  if found then
    if file.partner_id<>actor.partner_id or file.person_entity_id<>actor.person_entity_id then
      raise exception using errcode='P4003', message='applicant_required';
    end if;
    if file.version<>p_version or
       (p_action='sign' and file.content_text is distinct from p_text) or
       (p_action='consent' and file.access_reference is distinct from p_access) then
      raise exception using errcode='P4009', message='agreement_mismatch';
    end if;
    if file.action_keys->>p_action=p_key then return; end if;
    if file.action_keys ? p_action or exists (
      select 1 from jsonb_each_text(file.action_keys) where value=p_key
    ) then
      raise exception using errcode='P4009', message='agreement_already_recorded';
    end if;
  end if;

  stamp := clock_timestamp();
  ref := gen_random_uuid()::text;
  if p_action='consent' and p_event='member.esign_consent.captured' then
    ref := 'app_consent_' || ref;
    insert into core.esign_consent(id,entity_ref,started_at,captured_at,demonstrated_access,provenance)
      values(ref,p_entity,stamp,stamp,true,actor.provenance);
    insert into core.opening_agreement(entity_id,partner_id,person_entity_id,version,consent_text,access_reference,
      consent_id,consented_at,consent_session_id,action_keys,provenance)
      values(p_entity,actor.partner_id,actor.person_entity_id,p_version,p_notice,p_access,
        ref,stamp,actor.session_id,jsonb_build_object(p_action,p_key),actor.provenance);
  elsif file.consent_id is null or not exists (
    select 1 from core.esign_consent where id=file.consent_id and entity_ref=p_entity
      and captured_at=file.consented_at and demonstrated_access and withdrawn_at is null
  ) then
    raise exception using errcode='P4009', message='consent_required';
  elsif p_action='deliver' and p_event='disclosure.account_opening.delivered' then
    select name into strict person_name from core.entity where id=actor.person_entity_id and partner_id=actor.partner_id;
    ref := 'app_delivery_' || ref;
    terms := format('Demo checking agreement %s. %s I, %s, accept these checking terms for %s (application %s). RiverBank must approve the application before opening an account. Only users approved by the bank may access the account or instruct payments. Signing this test copy grants no account access.',
      p_version,p_statement,person_name,business_name,p_entity);
    insert into core.disclosure_delivery(id,kind,member_ref,trigger_event,due_at,delivered_at,channel,
      member_delivery_channel,entity_esign_consent_id,account_account_type,provenance)
      values(ref,'account_agreement',p_entity,'application',stamp,stamp,'electronic',
        'electronic',file.consent_id,'checking',actor.provenance);
    update core.opening_agreement set delivery_id=ref, delivered_at=stamp, delivery_session_id=actor.session_id,
      content_text=terms, content_sha256=encode(sha256(convert_to(terms,'UTF8')),'hex'),
      action_keys=action_keys || jsonb_build_object(p_action,p_key) where entity_id=p_entity;
  elsif p_action='sign' and file.delivered_at is not null and p_event='document.onboarding.recorded' then
    ref := 'odoc_' || ref;
    -- The existing onboarding trigger emits the event in this transaction.
    insert into core.onboarding_document(id,subject_ref,partner_id,type,attached,content_text,content_sha256,
      signed_by,signed_at,agreement_version,recorded_by,code,entity_hash,provenance)
      values(ref,p_entity,file.partner_id,'signed_agreement','checking-agreement.txt',file.content_text,file.content_sha256,
        actor.person_entity_id,stamp,file.version,actor.session_id,p_event,subject_hash,actor.provenance);
    update core.opening_agreement set signed_by=actor.person_entity_id, signed_at=stamp,
      signature_session_id=actor.session_id, document_id=ref,
      action_keys=action_keys || jsonb_build_object(p_action,p_key) where entity_id=p_entity;
    return;
  else
    raise exception using errcode='P4009', message='agreement_out_of_order';
  end if;
  insert into core.event(id,code,type,resource_id,entity_hash,created_at,provenance,payload)
    values('evt_'||ref,p_event,case when p_action='consent' then 'esign_consent' else 'disclosure_delivery' end,
      ref,subject_hash,stamp,actor.provenance,jsonb_build_object('entity_ref',p_entity,
        'person_entity_id',actor.person_entity_id,'partner_id',actor.partner_id,'version',p_version,
        'recorded_by',actor.session_id));
end
$$;
revoke all on function core.record_opening_agreement(text,text,text,text,text,text,text,text,text,text,text)
  from public,anon,authenticated;
grant execute on function core.record_opening_agreement(text,text,text,text,text,text,text,text,text,text,text)
  to service_role;
