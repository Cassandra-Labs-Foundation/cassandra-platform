-- A bank reviewer can release the identity hold on one application, naming
-- the provider record relied on for the business and for each person.
-- Release never opens an account. The ordinary approval still follows.

-- When the facts behind an identity check last changed. Existing rows take
-- the time of this migration, so nothing earlier can count as fresh.
alter table "core"."entity" add column "identity_changed_at" timestamptz not null default now();

-- Dated after the row lock is held, so a change that waited for a release
-- is always later than that release. No caller can choose the time.
create function core.stamp_identity_change() returns trigger
  language plpgsql set search_path = '' as $$
declare
  closed text[] := array['disabled','archived'];
begin
  if (to_jsonb(new) - array['identity_changed_at','updated_at'])
     is not distinct from (to_jsonb(old) - array['identity_changed_at','updated_at'])
     and new.identity_changed_at is distinct from old.identity_changed_at then
    -- A role moved, not this record. Leave its own edit time alone.
    new.identity_changed_at := clock_timestamp();
    new.updated_at := old.updated_at;
  elsif row(new.name,new.type,new.date_of_birth,new.tin,new.address,new.jurisdiction,new.business_type,new.owners,
            new.partner_id,new.status = any(closed))
     is distinct from row(old.name,old.type,old.date_of_birth,old.tin,old.address,old.jurisdiction,old.business_type,old.owners,
            old.partner_id,old.status = any(closed)) then
    new.identity_changed_at := clock_timestamp();
  else
    new.identity_changed_at := old.identity_changed_at;
  end if;
  return new;
end
$$;
-- By name this runs after set_updated_at.
create trigger stamp_identity_change before update on core.entity
  for each row execute function core.stamp_identity_change();

-- Adding, replacing or ending a role changes the file. The bank turning a
-- pending role on does not: the person, role and login are the ones reviewed.
create function core.stamp_role_change() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and row(new.entity_id,new.person_entity_id,new.role,new.auth_user_id)
       is not distinct from row(old.entity_id,old.person_entity_id,old.role,old.auth_user_id)
     and (new.status = old.status or (old.status = 'pending' and new.status = 'active')) then
    return null;
  end if;
  -- The entity trigger replaces this placeholder with the time of the change.
  if tg_op <> 'DELETE' then
    update core.entity set identity_changed_at = 'infinity' where id = new.entity_id;
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and new.entity_id <> old.entity_id) then
    update core.entity set identity_changed_at = 'infinity' where id = old.entity_id;
  end if;
  return null;
end
$$;
create trigger stamp_role_change after insert or update or delete on core.entity_role
  for each row execute function core.stamp_role_change();

-- Every record the ownership and roles reach: the business, its owners
-- through each layer, the trustee of any trust, and everyone holding a role
-- on the business. The union ends on a loop. An owner with no record is kept.
create function core.identity_chain(p_entity text) returns table(id text)
  language sql stable security invoker set search_path = '' as $$
  with recursive chain(id) as (
    select p_entity
    union
    select next.id from chain c cross join lateral (
      select o->>'entity_id' as id from core.entity e
        cross join lateral jsonb_array_elements(
          case when jsonb_typeof(e.owners) = 'array' then e.owners else '[]'::jsonb end) o
        where e.id = c.id
      union all
      select r.person_entity_id from core.entity_role r
        where r.entity_id = c.id and (c.id = p_entity or r.role = 'trustee')
          and r.status in ('pending','active')
    ) next where next.id is not null
  )
  select chain.id from chain
$$;

-- The records whose identity must be proved, and why each is on the file.
-- Companies and trusts between the business and a person are traced, and
-- date the file, but the check is on the business and on people.
create function core.identity_subjects(p_entity text)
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
            and (r.entity_id = p_entity or r.role = 'trustee')) end,
    -- Null when an owner on the file has no record to check.
    case when c.identity_changed_at is not null then greatest(c.identity_changed_at,file.at) end
  from chain c cross join file
  where c.id = p_entity or c.type = 'person' or c.type is null
$$;

-- Why one record cannot be relied on for one subject, or null when it can.
create function core.identity_problem(v core.verification,p_subject text,p_changed_at timestamptz,p_provenance text)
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
  end
$$;

create table "core"."identity_release" (
  "id" text primary key,
  "opening_id" text not null references core.account_opening(id),
  "entity_id" text not null references core.entity(id),
  "released_by" text not null references core.api_token(id),
  "released_at" timestamptz not null,
  "reason" text not null check (length(btrim(reason)) between 1 and 2000),
  "provenance" text not null
);
create index identity_release_opening on core.identity_release(opening_id,released_at desc);
create table "core"."identity_release_evidence" (
  "release_id" text not null references core.identity_release(id),
  "subject_id" text not null references core.entity(id),
  "name" text not null,
  "basis" text[] not null,
  "verification_id" text not null references core.verification(id),
  primary key (release_id,subject_id)
);
alter table core.identity_release enable row level security;
alter table core.identity_release_evidence enable row level security;
revoke all on core.identity_release,core.identity_release_evidence from public,anon,authenticated,service_role;
grant select on core.identity_release,core.identity_release_evidence to service_role;

-- A release stands only while every record it named would still be accepted
-- for the file as it is now. Any later change to an owner, role or identity
-- detail makes them stale. Re-evaluated on every use, never cached.
create function core.identity_release_stands(r core.identity_release) returns boolean
  language sql stable security invoker set search_path = '' as $$
    select not exists (select from core.identity_subjects(r.entity_id) s
      left join core.identity_release_evidence ev on ev.release_id = r.id and ev.subject_id = s.entity_id
      left join core.verification v on v.id = ev.verification_id
      where core.identity_problem(v,s.entity_id,s.changed_at,r.provenance) is not null)
$$;

-- The same four markers as before.
create function core.identity_marked(p_entity text) returns boolean
  language sql stable security invoker set search_path = '' as $$
    select exists (select from core.opening_agreement where entity_id = p_entity)
      or exists (select from core.entity_role where entity_id = p_entity and auth_user_id is not null)
      or exists (select from core.onboarding_document where subject_ref = p_entity
                 and type in ('formation_document','board_resolution','signed_agreement'))
      or exists (select from core.account_opening where entity_id = p_entity and recommended_by is not null)
$$;
create or replace function core.identity_hold(core.account_opening) returns boolean
  language sql stable security invoker set search_path = '' as $$
    select core.savings_follows($1) is not null or (core.identity_marked(($1).entity_id)
      and not exists (select from core.identity_release r
        where r.opening_id = ($1).id and r.entity_id = ($1).entity_id and core.identity_release_stands(r)))
$$;
revoke all on function core.identity_hold(core.account_opening) from public,anon,authenticated;
grant execute on function core.identity_hold(core.account_opening) to service_role;

-- As 20261225061000, except that the hold is asked for by name so that a
-- standing release lifts it. Still evaluated here, under the business lock,
-- on the approval, every lease reclaim and the final opening.
create or replace function core.business_opening_review() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if new.entity_id is distinct from old.entity_id or new.partner_id is distinct from old.partner_id then
    raise exception 'opening_applicant_is_final';
  end if;
  if old.status in ('pending','approved') then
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
    if core.savings_follows(old) is not null then raise exception 'savings_terms_required'; end if;
    if core.identity_hold(old) then raise exception 'independent_identity_required'; end if;
  end if;
  if row(new.recommendation,new.recommendation_reason,new.recommended_by,new.recommended_at)
     is distinct from row(old.recommendation,old.recommendation_reason,old.recommended_by,old.recommended_at)
  then raise exception 'opening_review_is_final'; end if;
  return new;
end
$$;

-- Whoever advised on or filed anything for this business cannot release it.
create function core.identity_reviewer_conflict(p_actor text,p_entity text) returns boolean
  language sql stable security invoker set search_path = '' as $$
    select exists (select from core.account_opening o left join core.savings_review s on s.opening_id = o.id
      where o.entity_id = p_entity and p_actor in (o.submitted_by,o.recommended_by,s.recommended_by))
$$;

create function core.release_identity_hold(p_actor text,p_instance text,p_opening text,p_reason text,
  p_verifications text[],p_event text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  o core.account_opening;
  standing core.identity_release;
  locked text[];
  problems jsonb;
  release text := 'idrel_' || gen_random_uuid();
  at_time timestamptz;
begin
  if not core.opening_staff(p_actor,p_instance,'cu_admin',p_opening) then return null; end if;
  perform 1 from core.entity e join core.account_opening a on a.entity_id = e.id
    where a.id = p_opening for update of e;
  -- Wait for any edit in flight on an owner or role holder, then hold those
  -- records still. A chain that moved while waiting needs a fresh reading.
  select array_agg(c.id order by c.id) into locked from core.account_opening a
    cross join lateral core.identity_chain(a.entity_id) c where a.id = p_opening;
  perform 1 from core.entity where id = any(locked) order by id for share;
  select * into o from core.account_opening where id = p_opening;
  if locked is distinct from (select array_agg(c.id order by c.id) from core.identity_chain(o.entity_id) c) then
    raise exception using errcode = 'P4009', message = 'identity_file_changed';
  end if;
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

  -- Exactly one named record per subject, and no record about anyone else.
  select jsonb_agg(p) into problems from (
    select jsonb_build_object('entity_id',s.entity_id,'name',s.name,'verification_id',v.id,'problem',
        core.identity_problem(v,s.entity_id,s.changed_at,o.provenance)) as p
      from core.identity_subjects(o.entity_id) s
      left join core.verification v on v.id = any(p_verifications) and v.entity_id = s.entity_id
      where core.identity_problem(v,s.entity_id,s.changed_at,o.provenance) is not null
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
  insert into core.identity_release(id,opening_id,entity_id,released_by,released_at,reason,provenance)
    values(release,o.id,o.entity_id,p_actor,at_time,p_reason,o.provenance);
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

-- What a verification shows a reviewer. No raw provider payload.
create function core.identity_evidence_view(v core.verification) returns jsonb
  language sql stable security invoker set search_path = '' as $$
    select jsonb_build_object('id',v.id,'evidence_kind',core.evidence_kind(v),'provider',v.provider,
      'environment',v.environment,'provider_reference',v.provider_reference,'status',v.status,
      'checked_at',coalesce(v.provider_checked_at,v.created_at),'recorded_at',v.created_at,'ofac_result',v.ofac_result,
      'screening_reference',v.screening_reference,'list_version',s.list_version,
      'list_published_at',s.list_published_at,'screened_at',s.screened_at)
    from (select 1) one left join core.ofac_screen s on s.id = v.screening_reference where v.id is not null
$$;

-- One application's identity file for staff: what holds it, the newest
-- provider record per subject (or the newest attempt of another kind, with
-- its problem), and every release with the records it relied on.
create function core.identity_review(p_actor text,p_instance text,p_opening text) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('opening_id',o.id,'entity_id',o.entity_id,'status',o.status,
    'identity_hold',core.identity_hold(o),
    'savings_terms_required',core.savings_follows(o) is not null,
    'control_person_recorded',exists (select from core.entity_role where entity_id = o.entity_id
      and role = 'controlling_person' and status = 'active'),
    'separate_reviewer',not core.identity_reviewer_conflict(p_actor,o.entity_id),
    'subjects',(select jsonb_agg(jsonb_build_object('entity_id',s.entity_id,'name',s.name,'type',s.type,'basis',s.basis,
        'facts_changed_at',s.changed_at,'problem',core.identity_problem(v,s.entity_id,s.changed_at,o.provenance),
        'verification',core.identity_evidence_view(v)) order by s.entity_id <> o.entity_id, s.name, s.entity_id)
      from core.identity_subjects(o.entity_id) s left join lateral (select x.* from core.verification x
        where x.entity_id = s.entity_id order by (x.environment is not null) desc, x.created_at desc limit 1) v on true),
    'releases',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'released_by',r.released_by,
        'released_at',r.released_at,'reason',r.reason,'stands',core.identity_release_stands(r),
        'evidence',(select jsonb_agg(jsonb_build_object('entity_id',ev.subject_id,'name',ev.name,'basis',ev.basis,
            'verification',core.identity_evidence_view(v)) order by ev.subject_id <> r.entity_id, ev.name, ev.subject_id)
          from core.identity_release_evidence ev join core.verification v on v.id = ev.verification_id
          where ev.release_id = r.id)) order by r.released_at desc)
      from core.identity_release r where r.opening_id = o.id),'[]'::jsonb))
  from core.account_opening o
  where o.id = p_opening and (core.opening_staff(p_actor,p_instance,'cu_admin',o.id)
    or core.opening_staff(p_actor,p_instance,'pynthia_ops',o.id))
$$;

revoke all on function core.identity_chain(text),core.identity_subjects(text),
  core.identity_problem(core.verification,text,timestamptz,text),core.identity_release_stands(core.identity_release),
  core.identity_marked(text),core.identity_reviewer_conflict(text,text),
  core.release_identity_hold(text,text,text,text,text[],text),core.identity_evidence_view(core.verification),
  core.identity_review(text,text,text) from public,anon,authenticated;
grant execute on function core.identity_chain(text),core.identity_subjects(text),
  core.identity_problem(core.verification,text,timestamptz,text),core.identity_release_stands(core.identity_release),
  core.identity_marked(text),core.release_identity_hold(text,text,text,text,text[],text),
  core.identity_review(text,text,text) to service_role;
