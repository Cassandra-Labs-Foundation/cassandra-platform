-- The approved state reserves this business across the external ledger call.
-- Both directions take the business lock before testing the other side. If
-- provisioning fails, the reservation survives even an expired worker lease.
create function core.guard_opening_intake() returns trigger
  language plpgsql set search_path = '' as $$
declare
  business text;
begin
  if tg_table_name = 'onboarding_document' then
    business := new.subject_ref;
  else
    business := new.entity_id;
  end if;
  perform 1 from core.entity where id = business for update;
  if exists (select 1 from core.account_opening
             where entity_id = business and status in ('approved','open')) then
    raise exception using errcode = 'P4009', message = 'opening_already_decided';
  end if;
  return new;
end
$$;

-- Only initial account evidence is affected. Trustee/control records and
-- beneficial ownership exhibits remain independent diligence records.
create trigger guard_opening_intake before insert on core.entity_role
  for each row when (new.auth_user_id is not null)
  execute function core.guard_opening_intake();
create trigger guard_opening_intake before insert on core.onboarding_document
  for each row when (new.type in ('formation_document','board_resolution','signed_agreement'))
  execute function core.guard_opening_intake();
create trigger guard_opening_intake before insert or update on core.opening_agreement
  for each row execute function core.guard_opening_intake();
create trigger business_opening_check_intake before update on core.account_opening
  for each row when (old.status = 'pending' and new.status = 'pending')
  execute function core.guard_opening_intake();

create or replace function core.business_opening_review() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if new.entity_id is distinct from old.entity_id or new.partner_id is distinct from old.partner_id then
    raise exception 'opening_applicant_is_final';
  end if;
  if old.status in ('pending','approved') then
    -- Serialize concurrent reviews and decisions across sibling applications.
    -- This lock also waits for pending role and exhibit inserts on the entity.
    perform 1 from core.entity where id = old.entity_id for update;
    if old.status = 'pending' and new.status = 'pending' then
      if old.recommended_by is not null or new.recommended_by is null
        or new.code is distinct from 'account.opening.reviewed'
        or (to_jsonb(new) - array['recommendation','recommendation_reason','recommended_by','code'])
            is distinct from (to_jsonb(old) - array['recommendation','recommendation_reason','recommended_by','code'])
        or not exists (select 1 from core.api_token where id = new.recommended_by
                       and actor_type = 'pynthia_ops' and status = 'active')
      then raise exception 'invalid_opening_review'; end if;
      new.recommended_at := clock_timestamp();
      insert into core.event (id,code,type,resource_id,entity_hash,created_at,provenance,payload)
        values ('evt_review_' || new.id,new.code,'account',new.id,new.entity_hash,new.recommended_at,
          case when new.provenance = 'demo' or exists (select 1 from core.api_token
               where id = new.recommended_by and token_prefix = 'cass_test')
               then 'demo' else new.provenance end,'{}'::jsonb);
      return new;
    end if;
    -- This also runs on a lease reclaim, balance attachment and the final
    -- approved-to-open transition. Never resume a conflicting legacy decision.
    -- The current provider adapters cannot verify these applicants. Do not
    -- infer release from a login, exhibit, analyst note, or simulated check.
    -- A later bank-controlled identity release must cover the whole business.
    if exists (select 1 from core.opening_agreement where entity_id = old.entity_id)
      or exists (select 1 from core.entity_role where entity_id = old.entity_id and auth_user_id is not null)
      or exists (select 1 from core.onboarding_document where subject_ref = old.entity_id
                 and type in ('formation_document','board_resolution','signed_agreement'))
      or exists (select 1 from core.account_opening where entity_id = old.entity_id and recommended_by is not null)
    then raise exception 'independent_identity_required'; end if;
  end if;
  if row(new.recommendation,new.recommendation_reason,new.recommended_by,new.recommended_at)
     is distinct from row(old.recommendation,old.recommendation_reason,old.recommended_by,old.recommended_at)
  then raise exception 'opening_review_is_final'; end if;
  return new;
end
$$;
