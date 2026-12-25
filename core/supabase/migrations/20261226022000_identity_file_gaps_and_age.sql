-- Four repairs to the identity release: an owner that leads to nobody, checks
-- that never grew old, a business with no owners on file, and a decision that
-- did not wait for an edit to a person.

-- PROVISIONAL. The bank has to confirm both numbers.
-- No policy sets an age for a check relied on before an account opens.
-- BSA-03 and BSA-05 ask for the check before activation and give no age.
-- BSA-04 refreshes existing clients every 12 to 36 months, and BSA-05
-- re-screens existing members within one business day of a new list.
create function core.provisional_identity_limits()
returns table(identity_check_days integer,sanctions_list_days integer)
  language sql immutable set search_path = '' as $$ select 90,7 $$;

-- The one calculation of who holds what share of a business. The API's trace
-- (beneficial_owners.ts) and the release below both read it. Shares multiply
-- through each layer, rounded to two places, and add across paths. A company
-- with owners is looked through. The trace stops at a person, a trust, a
-- company with no owners, an unreadable record, a loop or ten layers.
--
-- "material" is the CDD rule's 25% line (31 CFR 1010.230), measured where a
-- party is first reached. A missing or impossible percentage has a null share
-- and is material. p_partner hides other partners' records.
create function core.ownership_trace(p_entity text,p_partner text default null)
returns table(entity_id text,name text,type text,has_owners boolean,effective_percent numeric,
  material boolean,stops boolean,paths jsonb)
language sql stable security invoker set search_path = '' as $$
  with recursive walk(id,name,type,has_owners,share,via,self,seen,place,repeated,onward) as (
    select p_entity,null::text,null::text,true,100::numeric,'[]'::jsonb,null::jsonb,array[p_entity],
      array[]::bigint[],false,true
    union all
    select x.id,coalesce(e.name,case when x.id is null then x.label end),e.type,x.has_owners,
      round(w.share * x.given / 100,2),x.via,
      jsonb_build_object('entity_id',x.id,'name',e.name,'percent',x.given),w.seen || x.id,w.place || x.n,
      coalesce(x.id = any(w.seen),false),
      coalesce(e.type = 'business' and x.has_owners and x.id <> all(w.seen),false) and jsonb_array_length(x.via) < 10
    from walk w join core.entity p on p.id = w.id
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(p.owners) = 'array' then p.owners else '[]'::jsonb end) with ordinality o(item,n)
      left join core.entity e on e.id = o.item->>'entity_id' and (p_partner is null or e.partner_id = p_partner)
      cross join lateral (select o.item->>'entity_id' as id,o.n,coalesce(o.item->>'name',o.item #>> '{}') as label,
        coalesce(jsonb_typeof(e.owners) = 'array' and e.owners <> '[]'::jsonb,false) as has_owners,
        case when w.self is null then w.via else w.via || w.self end as via,
        case when jsonb_typeof(o.item->'percent') = 'number' and (o.item->>'percent')::numeric > 0
          and (o.item->>'percent')::numeric <= 100 then (o.item->>'percent')::numeric end as given) x
    where w.onward
  ),
  party as (select w.id,w.name,w.type,w.has_owners,bool_or(not w.onward) as stops,min(w.place) as place,
      case when bool_and(w.share is not null) filter (where not w.repeated)
        then sum(w.share) filter (where not w.repeated) end as reached,
      bool_or(not w.repeated) as first_reached,
      case when bool_and(w.share is not null) filter (where not w.onward)
        then sum(w.share) filter (where not w.onward) end as stopped,
      jsonb_agg(jsonb_build_object('via',w.via,'percent',w.share) order by w.place)
        filter (where not w.onward) as paths
    from walk w where w.place <> array[]::bigint[] group by w.id,w.name,w.type,w.has_owners)
  select id,name,type,has_owners,case when stops then stopped else reached end,
    coalesce(case when first_reached then reached else stopped end >= 25,true),stops,coalesce(paths,'[]'::jsonb)
  from party order by place
$$;

-- As 20261226012000, and also the control person of a company holding 25% or
-- more, so a company with no owners can still lead to who controls it.
create or replace function core.identity_chain(p_entity text) returns table(id text)
  language sql stable security invoker set search_path = '' as $$
  with recursive material as materialized (
    select t.entity_id from core.ownership_trace(p_entity) t where t.material),
  chain(id) as (
    select p_entity
    union
    select next.id from chain c cross join lateral (
      select o->>'entity_id' as id from core.entity e
        cross join lateral jsonb_array_elements(
          case when jsonb_typeof(e.owners) = 'array' then e.owners else '[]'::jsonb end) o
        where e.id = c.id
      union all
      select r.person_entity_id from core.entity_role r
        where r.entity_id = c.id and (c.id = p_entity or r.role = 'trustee'
            or (r.role = 'controlling_person' and c.id in (select m.entity_id from material m)))
          and r.status in ('pending','active')
    ) next where next.id is not null
  )
  select chain.id from chain
$$;

create or replace function core.identity_subjects(p_entity text)
returns table(entity_id text,name text,type text,basis text[],changed_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  with chain as materialized (select c.id,e.name,e.type,e.owners,e.identity_changed_at
    from core.identity_chain(p_entity) c left join core.entity e on e.id = c.id),
  file as (select max(identity_changed_at) as at from chain where type is distinct from 'person')
  select c.id,c.name,c.type,
    case when c.id = p_entity then array['business'] else
      array(select 'owner' where exists (select from chain p where jsonb_typeof(p.owners) = 'array'
              and p.owners @> jsonb_build_array(jsonb_build_object('entity_id',c.id)))
        union all select distinct r.role from core.entity_role r join chain p on p.id = r.entity_id
          where r.person_entity_id = c.id and r.status in ('pending','active')
            and (r.entity_id = p_entity or r.role = 'trustee' or (r.role = 'controlling_person'
              and exists (select from core.ownership_trace(p_entity) t where t.entity_id = r.entity_id and t.material)))) end,
    -- Null when an owner on the file has no record to check.
    case when c.identity_changed_at is not null then greatest(c.identity_changed_at,file.at) end
  from chain c cross join file
  where c.id = p_entity or c.type = 'person' or c.type is null
$$;

-- Where the trace stops without reaching a person: a trust with no trustee, a
-- company with no owner or control person, a loop, or an owner known only by
-- name. At 25% or more it refuses the release. Below that nobody through it
-- can reach 25%, so it is shown and kept on the release with the reason. An
-- owner with no record always refuses, because it may be a person, and every
-- person is checked.
create function core.identity_dead_ends(p_entity text)
returns table(entity_id text,name text,type text,effective_percent numeric,problem text,refuses boolean,reason text)
language sql stable security invoker set search_path = '' as $$
  select t.entity_id,t.name,t.type,t.effective_percent,x.problem,x.refuses,
    case when not x.refuses then 'holds ' || trim_scale(t.effective_percent) || '% of ' || b.name || ', below 25%, '
      || case x.problem when 'no_trustee' then 'and no trustee is on file'
           when 'ownership_loop' then 'and its owners lead round in a loop or past ten layers'
           else 'so no one owning it can reach 25% through it' end end
  from core.ownership_trace(p_entity) t join core.entity b on b.id = p_entity
    cross join lateral (select t.material or t.entity_id is null as refuses,
      case when t.entity_id is null then 'no_record_of_subject'
        when t.type = 'trust' and not exists (select from core.entity_role r where r.entity_id = t.entity_id
          and r.role = 'trustee' and r.status = 'active') then 'no_trustee'
        when t.type = 'business' and t.has_owners then 'ownership_loop'
        when t.type not in ('person','trust') and not (t.material and exists (select from core.entity_role r
          where r.entity_id = t.entity_id and r.role = 'controlling_person' and r.status = 'active'))
          then 'no_owner_or_control_person' end as problem) x
  where t.stops and x.problem is not null
$$;
create function core.identity_notes(p_entity text) returns jsonb
  language sql stable security invoker set search_path = '' as $$
    select coalesce(jsonb_agg(jsonb_build_object('entity_id',d.entity_id,'name',d.name,'type',d.type,
      'effective_percent',d.effective_percent,'reason',d.reason) order by d.effective_percent desc,d.name),'[]'::jsonb)
    from core.identity_dead_ends(p_entity) d where not d.refuses
$$;

-- Whether a business has any owner on file. Null for anything but a business.
-- Whether the bank may release without one is open (scenario decision Q4), so
-- this is shown and recorded, never enforced.
create function core.identity_owners_recorded(p_entity text) returns boolean
  language sql stable security invoker set search_path = '' as $$
    select case when e.type = 'business'
      then jsonb_typeof(e.owners) = 'array' and e.owners <> '[]'::jsonb end
    from core.entity e where e.id = p_entity
$$;
-- Null on releases recorded before this was asked, and on trusts.
alter table "core"."identity_release" add column "owners_recorded" boolean,
  -- Where the trace stopped below 25%, as it stood at the release.
  add column "ownership_notes" jsonb;

-- As 20261226012000, plus the two provisional ages, measured at p_as_of.
drop function core.identity_problem(core.verification,text,timestamptz,text);
create function core.identity_problem(v core.verification,p_subject text,p_changed_at timestamptz,
  p_provenance text,p_as_of timestamptz)
returns text language sql stable security invoker set search_path = '' as $$
  select case
    when p_changed_at is null then 'no_record_of_subject'
    when v.id is null then 'missing'
    when v.entity_id is distinct from p_subject then 'another_subject'
    when v.status = 'denied' or v.ofac_result is distinct from 'clear' then 'denied'
    when core.evidence_kind(v) <> 'provider' then core.evidence_kind(v)
    when v.status is distinct from 'approved' then 'undecided'
    when v.environment <> 'live' and p_provenance is distinct from 'demo' then 'test_environment'
    when not exists (select from core.ofac_screen s where s.id = v.screening_reference
        and s.subject_kind = 'entity' and s.subject_ref = p_subject and s.verdict = 'clear'
        and s.list_version is not null and s.list_published_at is not null) then 'not_screened'
    when exists (select from core.ofac_screen s where s.subject_kind = 'entity' and s.subject_ref = p_subject
        and s.hold_placed_at is not null and s.hold_released_at is null) then 'sanctions_hold'
    when exists (select from core.verification later where later.entity_id = p_subject
        and later.created_at > v.created_at and (later.status = 'denied' or later.ofac_result = 'hit')) then 'denied_since'
    when least(v.subject_read_at,v.provider_checked_at) <= p_changed_at then 'stale'
    when least(v.subject_read_at,v.provider_checked_at) < p_as_of
        - make_interval(days => (select identity_check_days from core.provisional_identity_limits())) then 'check_too_old'
    when exists (select from core.ofac_screen s where s.id = v.screening_reference and s.screened_at < p_as_of
        - make_interval(days => (select sanctions_list_days from core.provisional_identity_limits()))) then 'list_read_too_old'
  end
$$;

-- Ages count until the account opens, then stop at that moment. Keeping an
-- open client's file fresh is the periodic review, not this hold.
create or replace function core.identity_release_stands(r core.identity_release) returns boolean
  language sql stable security invoker set search_path = '' as $$
    select not exists (select from core.identity_dead_ends(r.entity_id) d where d.refuses)
      and not exists (select from core.identity_subjects(r.entity_id) s
        left join core.identity_release_evidence ev on ev.release_id = r.id and ev.subject_id = s.entity_id
        left join core.verification v on v.id = ev.verification_id
        where core.identity_problem(v,s.entity_id,s.changed_at,r.provenance,
          coalesce((select a.created_at from core.account a where a.id = r.opening_id),now())) is not null)
$$;

-- Wait for any edit in flight on the business, an owner or a role holder,
-- then hold those records still until the decision commits. Every caller
-- takes the locks in id order, so two decisions cannot deadlock, even when
-- each business owns part of the other.
create function core.lock_identity_file(p_entity text) returns void
  language plpgsql set search_path = '' as $$
declare
  file text[];
  one text;
begin
  select array_agg(c.id order by c.id) into file from core.identity_chain(p_entity) c;
  foreach one in array file loop
    if one = p_entity then perform 1 from core.entity where id = one for update;
    else perform 1 from core.entity where id = one for share; end if;
  end loop;
  -- A file that moved while waiting needs a fresh reading.
  if file is distinct from (select array_agg(c.id order by c.id) from core.identity_chain(p_entity) c) then
    raise exception using errcode = 'P4009', message = 'identity_file_changed';
  end if;
end
$$;

-- As 20261226012000, except that a business under the hold has its whole file
-- locked, not only its own record. Other businesses take the lock they took.
create or replace function core.business_opening_review() returns trigger
  language plpgsql set search_path = '' as $$
declare
  marked boolean := false;
begin
  if new.entity_id is distinct from old.entity_id or new.partner_id is distinct from old.partner_id then
    raise exception 'opening_applicant_is_final';
  end if;
  if old.status in ('pending','approved') then
    marked := new.status <> 'pending' and core.identity_marked(old.entity_id);
    if marked then perform core.lock_identity_file(old.entity_id);
    else perform 1 from core.entity where id = old.entity_id for update; end if;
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
    if core.savings_follows(old) is not null then raise exception 'savings_terms_required'; end if;
    -- A business that came under the hold during the wait has no locked file.
    if core.identity_hold(old) or (not marked and core.identity_marked(old.entity_id)) then
      raise exception 'independent_identity_required';
    end if;
  end if;
  if row(new.recommendation,new.recommendation_reason,new.recommended_by,new.recommended_at)
     is distinct from row(old.recommendation,old.recommendation_reason,old.recommended_by,old.recommended_at)
  then raise exception 'opening_review_is_final'; end if;
  return new;
end
$$;

create or replace function core.release_identity_hold(p_actor text,p_instance text,p_opening text,p_reason text,
  p_verifications text[],p_event text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  o core.account_opening;
  standing core.identity_release;
  problems jsonb;
  release text := 'idrel_' || gen_random_uuid();
  at_time timestamptz;
begin
  if not core.opening_staff(p_actor,p_instance,'cu_admin',p_opening) then return null; end if;
  -- The business on an application never changes.
  perform core.lock_identity_file(entity_id) from core.account_opening where id = p_opening;
  select * into o from core.account_opening where id = p_opening;
  if core.identity_reviewer_conflict(p_actor,o.entity_id) then
    raise exception using errcode = 'P4003', message = 'separate_reviewer_required';
  end if;
  if core.savings_follows(o) is not null then
    raise exception using errcode = 'P4009', message = 'savings_terms_required';
  end if;
  if not core.identity_marked(o.entity_id) then
    raise exception using errcode = 'P4009', message = 'no_identity_hold';
  end if;
  select r.* into standing from core.identity_release r
    where r.opening_id = o.id and core.identity_release_stands(r) order by r.released_at desc limit 1;
  if found then
    -- The same decision sent again after a lost response is that decision.
    if standing.released_by = p_actor and standing.reason = p_reason
      and (select array_agg(verification_id order by verification_id) from core.identity_release_evidence
           where release_id = standing.id) = (select array_agg(v order by v) from unnest(p_verifications) v)
    then return standing.id; end if;
    raise exception using errcode = 'P4009', message = 'identity_already_released';
  end if;
  if not exists (select from core.entity_role where entity_id = o.entity_id
      and role = 'controlling_person' and status = 'active') then
    raise exception using errcode = 'P4009', message = 'control_person_required';
  end if;

  -- Nobody missing from the file, exactly one named record per subject, and
  -- no record about anyone else.
  select jsonb_agg(p) into problems from (
    select jsonb_build_object('entity_id',g.entity_id,'name',g.name,'problem',g.problem) as p
      from core.identity_dead_ends(o.entity_id) g where g.refuses
    union all
    select jsonb_build_object('entity_id',s.entity_id,'name',s.name,'verification_id',v.id,'problem',
        core.identity_problem(v,s.entity_id,s.changed_at,o.provenance,now()))
      from core.identity_subjects(o.entity_id) s
      left join core.verification v on v.id = any(p_verifications) and v.entity_id = s.entity_id
      where core.identity_problem(v,s.entity_id,s.changed_at,o.provenance,now()) is not null
    union all
    select jsonb_build_object('verification_id',named.id,'problem',
        case when v.id is null then 'missing' else 'another_subject' end)
      from unnest(p_verifications) named(id) left join core.verification v on v.id = named.id
      where v.id is null or v.entity_id is null
        or v.entity_id not in (select s.entity_id from core.identity_subjects(o.entity_id) s)
    union all
    select jsonb_build_object('entity_id',v.entity_id,'problem','more_than_one_record')
      from unnest(p_verifications) named(id) join core.verification v on v.id = named.id
      group by v.entity_id having count(*) > 1
  ) found_problems;
  if problems is not null then
    raise exception using errcode = 'P4009', message = 'identity_evidence_incomplete', detail = problems::text;
  end if;

  at_time := clock_timestamp();
  insert into core.identity_release(id,opening_id,entity_id,released_by,released_at,reason,provenance,
      owners_recorded,ownership_notes)
    values(release,o.id,o.entity_id,p_actor,at_time,p_reason,o.provenance,
      core.identity_owners_recorded(o.entity_id),core.identity_notes(o.entity_id));
  insert into core.identity_release_evidence(release_id,subject_id,name,basis,verification_id)
    select release,s.entity_id,s.name,s.basis,v.id from core.identity_subjects(o.entity_id) s
      join core.verification v on v.id = any(p_verifications) and v.entity_id = s.entity_id;
  -- Who decided and why stays on the staff record, not on the public feed.
  insert into core.event(id,code,type,resource_id,entity_hash,created_at,provenance,payload)
    values('evt_'||release,p_event,'account',o.id,o.entity_hash,at_time,
      case when o.provenance = 'demo' or exists (select from core.api_token
        where id = p_actor and token_prefix = 'cass_test') then 'demo' else o.provenance end,'{}'::jsonb);
  return release;
end
$$;

-- As 20261226012000, plus whether each date is past its provisional limit now.
create or replace function core.identity_evidence_view(v core.verification) returns jsonb
  language sql stable security invoker set search_path = '' as $$
    select jsonb_build_object('id',v.id,'evidence_kind',core.evidence_kind(v),'provider',v.provider,
      'environment',v.environment,'provider_reference',v.provider_reference,'status',v.status,
      'checked_at',coalesce(v.provider_checked_at,v.created_at),'recorded_at',v.created_at,'ofac_result',v.ofac_result,
      'check_is_old',coalesce(least(v.subject_read_at,v.provider_checked_at),v.created_at)
        < now() - make_interval(days => l.identity_check_days),
      'screening_reference',v.screening_reference,'list_version',s.list_version,
      'list_published_at',s.list_published_at,'screened_at',s.screened_at,
      'list_read_is_old',s.screened_at < now() - make_interval(days => l.sanctions_list_days))
    from core.provisional_identity_limits() l
      left join core.ofac_screen s on s.id = v.screening_reference where v.id is not null
$$;

create or replace function core.identity_review(p_actor text,p_instance text,p_opening text) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('opening_id',o.id,'entity_id',o.entity_id,'status',o.status,
    'identity_hold',core.identity_hold(o),
    'savings_terms_required',core.savings_follows(o) is not null,
    'control_person_recorded',exists (select from core.entity_role where entity_id = o.entity_id
      and role = 'controlling_person' and status = 'active'),
    'owners_recorded',core.identity_owners_recorded(o.entity_id),
    'ownership_notes',core.identity_notes(o.entity_id),
    'provisional_limits',(select to_jsonb(l) from core.provisional_identity_limits() l),
    'separate_reviewer',not core.identity_reviewer_conflict(p_actor,o.entity_id),
    -- What is missing comes before who was checked.
    'subjects',(select jsonb_agg(item order by place, item->>'name', item->>'entity_id') from (
      select 1 as place,jsonb_build_object('entity_id',g.entity_id,'name',g.name,'type',g.type,'basis',array['owner'],
          'facts_changed_at',null,'problem',g.problem,'verification',null) as item
        from core.identity_dead_ends(o.entity_id) g where g.refuses
      union all
      select case when s.entity_id = o.entity_id then 0 else 2 end,
          jsonb_build_object('entity_id',s.entity_id,'name',s.name,'type',s.type,'basis',s.basis,
          'facts_changed_at',s.changed_at,
          'problem',core.identity_problem(v,s.entity_id,s.changed_at,o.provenance,now()),
          'verification',core.identity_evidence_view(v))
        from core.identity_subjects(o.entity_id) s left join lateral (select x.* from core.verification x
          where x.entity_id = s.entity_id
          order by (x.environment is not null) desc, x.created_at desc, x.status = 'pending' limit 1) v on true
      ) listed),
    'releases',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'released_by',r.released_by,
        'released_at',r.released_at,'reason',r.reason,'owners_recorded',r.owners_recorded,
        'ownership_notes',coalesce(r.ownership_notes,'[]'::jsonb),
        'stands',core.identity_release_stands(r),
        'evidence',(select jsonb_agg(jsonb_build_object('entity_id',ev.subject_id,'name',ev.name,'basis',ev.basis,
            'verification',core.identity_evidence_view(v)) order by ev.subject_id <> r.entity_id, ev.name, ev.subject_id)
          from core.identity_release_evidence ev join core.verification v on v.id = ev.verification_id
          where ev.release_id = r.id)) order by r.released_at desc)
      from core.identity_release r where r.opening_id = o.id),'[]'::jsonb))
  from core.account_opening o
  where o.id = p_opening and (core.opening_staff(p_actor,p_instance,'cu_admin',o.id)
    or core.opening_staff(p_actor,p_instance,'pynthia_ops',o.id))
$$;

-- identity_hold runs as the caller, so the service role needs what it calls.
revoke all on function core.provisional_identity_limits(),core.ownership_trace(text,text),
  core.identity_dead_ends(text),core.identity_notes(text),core.identity_owners_recorded(text),
  core.identity_problem(core.verification,text,timestamptz,text,timestamptz),core.lock_identity_file(text)
  from public,anon,authenticated;
grant execute on function core.provisional_identity_limits(),core.ownership_trace(text,text),
  core.identity_dead_ends(text),core.identity_notes(text),core.identity_owners_recorded(text),
  core.identity_problem(core.verification,text,timestamptz,text,timestamptz),core.lock_identity_file(text) to service_role;
