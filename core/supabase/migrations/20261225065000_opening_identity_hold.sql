-- A PostgREST computed field for staff queue reads. Evaluate the same four
-- markers as business_opening_review across the business, even if a sibling
-- is outside this page. Never use a read snapshot to authorize a decision.
-- The write trigger still checks under the business lock.
create function core.identity_hold(core.account_opening) returns boolean
  language sql stable security invoker set search_path = '' as $$
    select exists (select 1 from core.opening_agreement where entity_id = ($1).entity_id)
      or exists (select 1 from core.entity_role
                 where entity_id = ($1).entity_id and auth_user_id is not null)
      or exists (select 1 from core.onboarding_document where subject_ref = ($1).entity_id
                 and type in ('formation_document','board_resolution','signed_agreement'))
      or exists (select 1 from core.account_opening
                 where entity_id = ($1).entity_id and recommended_by is not null)
$$;
revoke all on function core.identity_hold(core.account_opening) from public, anon, authenticated;
grant execute on function core.identity_hold(core.account_opening) to service_role;
