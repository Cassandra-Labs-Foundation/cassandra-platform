-- The savings notes were served as a computed field on the application, which
-- cannot know who is reading. The shared demo credential authenticates as
-- operations, names no person and serves guests, so it read them.
--
-- The notes now need a named staff credential on the application's instance.
-- Returns one entry per application that has a savings state, by id.
create function core.savings_reviews(p_actor text,p_instance text,p_openings text[]) returns jsonb
  language sql stable security definer set search_path = '' as $$
    select coalesce(jsonb_object_agg(listed.id,listed.state) filter (where listed.state is not null),'{}'::jsonb)
    from (select o.id,core.savings_state(o) as state from core.account_opening o
      where o.id = any(p_openings) and (core.opening_staff(p_actor,p_instance,'pynthia_ops',o.id)
        or core.opening_staff(p_actor,p_instance,'cu_admin',o.id))) listed
$$;
revoke all on function core.savings_reviews(text,text,text[]) from public,anon,authenticated;
grant execute on function core.savings_reviews(text,text,text[]) to service_role;

-- The API can no longer read the notes without naming the reader.
revoke execute on function core.savings_state(core.account_opening) from service_role;
revoke select on core.savings_review from service_role;
