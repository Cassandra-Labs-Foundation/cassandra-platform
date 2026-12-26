-- A recommendation belongs to a single pending application. The analyst's
-- note remains private even though review event timestamps are public.
alter table "core"."account_opening"
  add column "recommendation" text check (recommendation in ('approve')),
  add column "recommendation_reason" text,
  add column "recommended_by" text references core.api_token(id),
  add column "recommended_at" timestamptz,
  drop constraint account_opening_code_check,
  add constraint account_opening_code_check check (code in ('account.opening.approved','account.opening.reviewed')),
  add constraint opening_recommendation_complete check (
    (num_nonnulls(recommendation,recommendation_reason,recommended_by,recommended_at) = 0 and
      code is distinct from 'account.opening.reviewed')
    or (num_nonnulls(recommendation,recommendation_reason,recommended_by,recommended_at) = 4
      and length(trim(recommendation_reason)) between 1 and 2000
      and recommended_by <> submitted_by and recommended_by is distinct from approved_by
      and recommended_at >= created_at
      and (status <> 'pending' or code is not distinct from 'account.opening.reviewed'))
  );

create function core.business_opening_review() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if old.status = 'pending' then
    -- Serialize concurrent reviews and decisions across sibling applications.
    -- This lock also waits for pending role and exhibit inserts on the entity.
    perform 1 from core.entity where id = old.entity_id for update;
    if new.status = 'pending' then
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
    -- The current provider adapters cannot verify these applicants. Do not
    -- infer release from a login, exhibit, analyst note, or simulated check.
    -- A later bank-controlled identity release must cover the whole business.
    if exists (select 1 from core.entity_role where entity_id = old.entity_id and auth_user_id is not null)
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

-- PostgreSQL runs the review guard before the existing decision trigger by
-- name. Only a pending-to-pending review skips the decision state machine.
create trigger business_opening_check_review before update on core.account_opening
  for each row execute function core.business_opening_review();
drop trigger business_opening_decision on core.account_opening;
create trigger business_opening_decision before update on core.account_opening
  for each row when (old.status <> 'pending' or new.status <> 'pending')
  execute function core.business_opening_decision();
