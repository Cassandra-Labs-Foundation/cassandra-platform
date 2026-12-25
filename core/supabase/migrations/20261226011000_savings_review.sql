-- A savings request on a business whose first bank decision fixed a wire
-- limit. That frozen limit only marks the cohort. It is not proof of anyone's
-- identity, consent or authority. Businesses without one, other products and
-- anything already decided keep their existing rules.
--
-- The answer is the decided application the request follows, or null. The
-- hold needs identity evidence AND signed savings terms. Nothing records
-- signed savings terms yet, so no route in this file or the next lifts it.
create function core.savings_follows(core.account_opening) returns text
  language sql stable security invoker set search_path = '' as $$
    select first.id from core.account_opening first
    where ($1).status = 'pending' and ($1).account_type = 'savings'
      and first.entity_id = ($1).entity_id and first.id <> ($1).id
      and first.status in ('approved','open') and first.wire_limit_cents is not null
    order by first.approved_at, first.id limit 1
$$;

-- Only a request filed after checking was fully open can be reviewed. One
-- filed earlier, or while checking was being provisioned, stays ineligible.
create function core.savings_reviewable(core.account_opening) returns text
  language sql stable security invoker set search_path = '' as $$
    select checking.id from core.account_opening checking
    join core.account a on a.id = checking.id and a.entity_id = checking.entity_id
    where checking.id = core.savings_follows($1) and checking.account_type = 'checking'
      and checking.status = 'open' and a.created_at < ($1).created_at and ($1).recommended_by is null
$$;

-- Internal advice and one follow-up on one request. Both are permanent.
-- Neither is an approval, a client contact or evidence of identity.
create table "core"."savings_review" (
  "opening_id" text primary key references core.account_opening(id),
  "checking_id" text not null references core.account_opening(id),
  "recommendation_reason" text not null check (length(btrim(recommendation_reason)) between 1 and 2000),
  "recommended_by" text not null references core.api_token(id),
  "recommended_at" timestamptz not null,
  "follow_up_reason" text check (length(btrim(follow_up_reason)) between 1 and 2000),
  "follow_up_by" text references core.api_token(id),
  "follow_up_at" timestamptz,
  check (num_nonnulls(follow_up_reason,follow_up_by,follow_up_at) in (0,3)),
  check (follow_up_by <> recommended_by and follow_up_at >= recommended_at),
  check (opening_id <> checking_id)
);
alter table core.savings_review enable row level security;
revoke all on core.savings_review from public,anon,authenticated,service_role;
grant select on core.savings_review to service_role;

-- PostgREST computed field for staff queue reads. Null outside this case.
create function core.savings_state(core.account_opening) returns jsonb
  language sql stable security invoker set search_path = '' as $$
    select jsonb_build_object('checking_id',coalesce(r.checking_id,f.id),
      'can_recommend',r.opening_id is null and core.savings_reviewable($1) is not null,
      'recommendation_reason',r.recommendation_reason,'recommended_by',r.recommended_by,'recommended_at',r.recommended_at,
      'follow_up_reason',r.follow_up_reason,'follow_up_by',r.follow_up_by,'follow_up_at',r.follow_up_at)
    from (select core.savings_follows($1) as id) f
    left join core.savings_review r on r.opening_id = ($1).id
    where f.id is not null or r.opening_id is not null
$$;

-- An active staff credential of one actor type on the application's instance.
-- The shared demo credential also authenticates as operations. It names no
-- person and serves guests, so it neither reads nor records a review.
create function core.opening_staff(p_actor text,p_instance text,p_type text,p_opening text)
returns boolean language sql stable set search_path = '' as $$
  select exists (select from core.api_token t
    join core.account_opening o on o.id = p_opening
    join core.partner p on p.id = o.partner_id and p.instance_id = t.instance_id
    where t.id = p_actor and t.id <> 'tok_demo_bootstrap' and t.instance_id = p_instance and t.actor_type = p_type and t.status = 'active'
      and t.partner_id is null and (t.expires_at is null or t.expires_at > now()))
$$;

create function core.record_savings_review(p_actor text,p_instance text,p_opening text,
  p_action text,p_reason text,p_event text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o core.account_opening;
  at_time timestamptz;
begin
  if p_action not in ('recommend','follow_up') or not core.opening_staff(p_actor,p_instance,
      case p_action when 'recommend' then 'pynthia_ops' else 'cu_admin' end,p_opening) then return null; end if;
  -- The business lock orders this against approvals and other reviews.
  perform 1 from core.entity e join core.account_opening a on a.entity_id = e.id
    where a.id = p_opening for update of e;
  select * into o from core.account_opening where id = p_opening;
  at_time := clock_timestamp();
  if p_action = 'recommend' then
    if exists (select from core.savings_review where opening_id = o.id) then
      raise exception using errcode = 'P4009', message = 'savings_review_is_final';
    end if;
    if o.submitted_by = p_actor or core.savings_reviewable(o) is null then
      raise exception using errcode = 'P4009', message = 'savings_not_reviewable';
    end if;
    insert into core.savings_review(opening_id,checking_id,recommendation_reason,recommended_by,recommended_at)
      values(o.id,core.savings_reviewable(o),p_reason,p_actor,at_time);
  else
    update core.savings_review set follow_up_reason = p_reason, follow_up_by = p_actor, follow_up_at = at_time
      where opening_id = o.id and follow_up_at is null and o.status = 'pending';
    if not found then
      raise exception using errcode = 'P4009', message = case
        when exists (select from core.savings_review where opening_id = o.id) then 'savings_review_is_final'
        else 'savings_advice_required' end;
    end if;
  end if;
  -- The event says that a review happened. The notes stay on the staff record.
  insert into core.event(id,code,type,resource_id,entity_hash,created_at,provenance,payload)
    values('evt_savings_'||p_action||'_'||o.id,p_event,'account',o.id,o.entity_hash,at_time,
      case when o.provenance = 'demo' or exists (select from core.api_token
        where id = p_actor and token_prefix = 'cass_test') then 'demo' else o.provenance end,'{}'::jsonb);
  return core.savings_state(o);
end
$$;
revoke all on function core.savings_follows(core.account_opening),core.savings_reviewable(core.account_opening),
  core.savings_state(core.account_opening),core.opening_staff(text,text,text,text),
  core.record_savings_review(text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function core.savings_follows(core.account_opening),core.savings_reviewable(core.account_opening),
  core.savings_state(core.account_opening),core.record_savings_review(text,text,text,text,text,text) to service_role;
