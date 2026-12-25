-- PR-11 and TIS-01. The checking agreement and general delivery both
-- capture E-SIGN evidence. Only the latter records general permission.
-- Validate it as part of the receipt write, including retries. Lock the
-- consent through the write so a concurrent withdrawal cannot slip past.
create function core.check_delivery_consent() returns trigger
  language plpgsql security invoker set search_path = '' as $$
declare
  recipient text;
  consent_ref text;
begin
  if tg_table_name = 'privacy_notice_delivery' then
    recipient := new.entity_ref;
    consent_ref := new.esign_consent_id;
  else
    consent_ref := new.entity_esign_consent_id;
    if new.kind = 'account_agreement' then
      -- record_opening_agreement has already checked the authenticated
      -- applicant, exact consent and version. No staff disclosure may
      -- impersonate that transaction or reuse its consent.
      if new.channel = 'electronic' and starts_with(new.id, 'app_delivery_')
          and exists (select 1 from core.opening_agreement a
            where a.entity_id = new.member_ref and a.consent_id = consent_ref
              and a.provenance = new.provenance and a.delivery_id is null) then
        return new;
      end if;
      raise exception using errcode = 'P4009', message = 'esign_consent_invalid';
    end if;
  end if;

  if new.channel in ('mail','in_branch') and consent_ref is null then
    return new;
  end if;
  if new.channel is null or new.channel not in ('esign','email','electronic') then
    raise exception using errcode = 'P4009', message = 'esign_consent_invalid';
  end if;
  if consent_ref is null then
    raise exception using errcode = 'P4009', message = 'esign_consent_missing';
  end if;

  if tg_table_name = 'disclosure_delivery' then
    select m.entity_ref into recipient from core.membership m
      where m.id = new.member_ref and m.provenance = new.provenance
        and (new.account_ref is null or exists (
          select 1 from core.account a where a.id = new.account_ref and a.entity_id = m.entity_ref
        ))
      for share;
  end if;

  perform 1 from core.esign_consent c
    where c.id = consent_ref and c.entity_ref = recipient and c.provenance = new.provenance
      and c.captured_at is not null and c.demonstrated_access and c.withdrawn_at is null
      and exists (select 1 from core.event e
        where e.resource_id = 'esign_consent:' || c.id
          and e.code = 'privacy.esign_consent.recorded'
          and e.provenance = c.provenance and e.payload->>'entity_ref' = recipient)
    for share;
  if not found then
    raise exception using errcode = 'P4009', message = 'esign_consent_invalid';
  end if;
  return new;
end
$$;

revoke all on function core.check_delivery_consent() from public, anon, authenticated;
create trigger check_delivery_consent before insert or update on core.privacy_notice_delivery
  for each row execute function core.check_delivery_consent();
create trigger check_delivery_consent before insert or update on core.disclosure_delivery
  for each row execute function core.check_delivery_consent();
