-- Extend the insert-only exhibit archive without changing opening evidence.
-- At most one original per instruction. No correction policy is implied.
alter table "core"."onboarding_document"
  add column "wire_id" uuid unique references core.wire_transfer(id),
  drop constraint onboarding_document_type_check,
  drop constraint onboarding_document_check,
  add constraint onboarding_document_type_check check (
    type in ('ownership_evidence','trust_certification','bo_certification','formation_document','board_resolution','signed_agreement','invoice')
  ),
  add constraint onboarding_invoice_ref check ((type='invoice') = (wire_id is not null)),
  add constraint onboarding_document_check check (case
    when type = 'bo_certification' then
      certified_by is not null and certified_at is not null and cardinality(evidence_ids) > 0
      and parent_entity_id is null and owner_entity_id is null and percent is null
    when type in ('formation_document', 'board_resolution', 'signed_agreement', 'invoice') then
      parent_entity_id is null and owner_entity_id is null and percent is null
      and certified_by is null and certified_at is null and cardinality(evidence_ids) = 0
    else parent_entity_id is not null and owner_entity_id is not null and percent is not null
      and certified_by is null and certified_at is null and cardinality(evidence_ids) = 0 end);

-- The account on the held instruction determines the business. Never trust a
-- subject supplied by the partner without binding it to that same account.
create function core.validate_wire_invoice() returns trigger
  language plpgsql set search_path = '' as $$
begin
  perform 1 from core.wire_transfer w
    join core.account a on a.id = w.originator->>'account_id' and a.partner_id = w.partner_id
    join core.entity e on e.id = a.entity_id and e.partner_id = a.partner_id
    where w.id = new.wire_id and w.status = 'in_review'
      and w.partner_id = new.partner_id and e.id = new.subject_ref and e.type = 'business'
    for update of w;
  if not found then
    raise exception using errcode = 'P4005', message = 'held_wire_required';
  end if;
  return new;
end
$$;
create trigger validate_wire_invoice before insert on core.onboarding_document
  for each row when (new.type='invoice') execute function core.validate_wire_invoice();
