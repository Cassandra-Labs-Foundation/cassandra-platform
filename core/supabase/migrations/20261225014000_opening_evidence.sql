-- Existing free-text descriptions remain JSON strings, including strings
-- that happen to resemble JSON. Structured assessments use JSON objects.
alter table "core"."cdd_profile"
  alter column "expected_activity" type jsonb using to_jsonb(expected_activity),
  add column "per_wire_limit_cents" bigint check (per_wire_limit_cents > 0),
  add constraint cdd_activity_check check (
    (per_wire_limit_cents is null and (expected_activity is null or jsonb_typeof(expected_activity) = 'string'))
    or (per_wire_limit_cents is not null and expected_activity is not null
      and jsonb_typeof(expected_activity) = 'object'
      and expected_activity ?& array['funding_round_cents','monthly_payroll_cents','vendors']
      and nullif(btrim(entity_id), '') is not null and nullif(btrim(reasons), '') is not null)
  );
alter table "sim"."cdd_profile"
  alter column "expected_activity" type jsonb using to_jsonb(expected_activity),
  add column "per_wire_limit_cents" bigint check (per_wire_limit_cents > 0);

-- Keep earlier ownership snapshots intact. Formation and resolution exhibits
-- have no ownership edge and cannot satisfy an ownership certification.
alter table "core"."onboarding_document"
  add column "signed_by" text references core.entity(id),
  add column "signed_at" timestamptz,
  add column "signer_ids" text[] not null default '{}',
  drop constraint onboarding_document_type_check,
  drop constraint onboarding_document_check,
  add constraint onboarding_document_type_check check (
    type in ('ownership_evidence','trust_certification','bo_certification','formation_document','board_resolution')
  ),
  add constraint onboarding_document_check check (case
    when type = 'bo_certification' then
      certified_by is not null and certified_at is not null and cardinality(evidence_ids) > 0
      and parent_entity_id is null and owner_entity_id is null and percent is null
    when type in ('formation_document', 'board_resolution') then
      parent_entity_id is null and owner_entity_id is null and percent is null
      and certified_by is null and certified_at is null and cardinality(evidence_ids) = 0
    else parent_entity_id is not null and owner_entity_id is not null and percent is not null
      and certified_by is null and certified_at is null and cardinality(evidence_ids) = 0 end),
  add constraint onboarding_resolution_check check (case when type = 'board_resolution' then
    signed_by is not null and signed_at is not null and signed_at <= created_at
      and cardinality(signer_ids) > 0 and signed_by = any(signer_ids)
    else signed_by is null and signed_at is null and cardinality(signer_ids) = 0 end);

drop trigger validate_ownership_document on core.onboarding_document;
create trigger validate_ownership_document before insert on core.onboarding_document
  for each row when (new.type in ('ownership_evidence','trust_certification','bo_certification'))
  execute function core.validate_ownership_document();

-- Bind each declared signer to a distinct active person on the same partner's
-- current ownership chart. This only records the evidence, never authority.
create function core.validate_application_exhibit() returns trigger
  language plpgsql set search_path = '' as $$
declare
  holders jsonb;
begin
  select owners into holders from core.entity where id = new.subject_ref
    and partner_id = new.partner_id and type = 'business'
    and status not in ('disabled','archived') for share;
  if not found then
    raise exception using errcode = 'P4004', message = 'active_business_required';
  end if;
  if new.type = 'board_resolution' then
    if not exists (
      select 1 from core.entity_role
      where entity_id = new.subject_ref and partner_id = new.partner_id
        and person_entity_id = new.signed_by and role = 'controlling_person' and status = 'active'
    ) then
      raise exception using errcode = 'P4001', message = 'control_person_required';
    end if;
    if (select count(distinct p.id) from jsonb_array_elements(holders) edge
        join core.entity p on p.id = edge->>'entity_id' and p.type = 'person'
        where p.partner_id = new.partner_id and p.status not in ('disabled','archived')
          and (edge->>'percent')::numeric > 0 and p.id = any(new.signer_ids)
    ) <> cardinality(new.signer_ids) then
      raise exception using errcode = 'P4005', message = 'related_signers_required';
    end if;
  end if;
  return new;
end
$$;
create trigger validate_application_exhibit before insert on core.onboarding_document
  for each row when (new.type in ('formation_document', 'board_resolution'))
  execute function core.validate_application_exhibit();
