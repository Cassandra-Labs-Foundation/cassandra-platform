-- Demo access to an existing account only. Keep mandate, claims and sessions
-- out of onboarding roles, payment authority and the general token registry.
create table "core"."sweep_mandate" (
  "id" text primary key default gen_random_uuid()::text,
  "account_id" text not null unique references core.account(id),
  "entity_id" text not null unique references core.entity(id),
  "partner_id" text not null references core.partner(id),
  "instance_id" text not null,
  "signed_at" timestamptz not null,
  "content_text" text not null check (length(btrim(content_text)) between 1 and 20000),
  "recorded_by" text not null references core.api_token(id),
  "created_at" timestamptz not null default clock_timestamp(),
  check (isfinite(signed_at) and signed_at <= created_at)
);

-- A mandate fixes two login/person/role triples. Neither an ownership link
-- nor the assignment alone is a grant. Only the two write-once transitions
-- below can add the MFA claim and then a separate bank decision.
create table "core"."sweep_signer" (
  "mandate_id" text not null references core.sweep_mandate(id),
  "person_entity_id" text not null references core.entity(id),
  "name" text not null,
  "role" text not null check ("role" in ('administrator','approver')),
  "auth_user_id" uuid not null,
  "claim_id" text unique,
  "claimed_at" timestamptz,
  "claimed_by" text references core.api_token(id),
  "auth_session_id" uuid,
  "approved_by" text references core.api_token(id),
  "approved_at" timestamptz,
  "reason" text,
  primary key (mandate_id,person_entity_id),
  unique (mandate_id,auth_user_id),
  unique (mandate_id,role),
  check (num_nonnulls(claim_id,claimed_at,claimed_by,auth_session_id) in (0,4)),
  check (num_nonnulls(approved_by,approved_at,reason) in (0,3)),
  check (approved_at is null or (claimed_at is not null and claimed_at <= approved_at
    and approved_by <> claimed_by and length(btrim(reason)) between 1 and 1024))
);

create table "core"."sweep_session" (
  "id" text primary key,
  "claim_id" text not null references core.sweep_signer(claim_id),
  "issuer_token_id" text not null references core.api_token(id),
  "auth_session_id" uuid not null,
  "token_hash" text not null unique,
  "created_at" timestamptz not null default now(),
  "expires_at" timestamptz not null,
  "revoked_at" timestamptz,
  unique (claim_id,auth_session_id),
  check (expires_at > created_at and expires_at <= created_at + interval '15 minutes')
);
alter table core.sweep_mandate enable row level security;
alter table core.sweep_signer enable row level security;
alter table core.sweep_session enable row level security;
revoke all on core.sweep_mandate,core.sweep_signer,core.sweep_session from public,anon,authenticated,service_role;
-- Revoke only a still-live session, with no route for clearing a timestamp.
create function core.revoke_sweep_session(p_id text,p_hash text)
returns timestamptz language sql security definer set search_path = '' as $$
  update core.sweep_session set revoked_at=clock_timestamp()
  where id=p_id and token_hash=p_hash and revoked_at is null returning revoked_at
$$;
revoke all on function core.revoke_sweep_session(text,text) from public,anon,authenticated;
grant execute on function core.revoke_sweep_session(text,text) to service_role;

-- These private predicates are shared by every activation and use. Even a
-- bank credential cannot turn an applicant into an existing customer.
create function core.sweep_eligible(p_account text,p_instance text)
returns table (entity_id text,partner_id text,owners jsonb)
language sql stable set search_path = '' as $$
  select b.id,p.id,b.owners
  from core.account_opening o
  join core.account a on a.id=o.id and a.entity_id=o.entity_id and a.partner_id=o.partner_id
  join core.entity b on b.id=a.entity_id and b.partner_id=a.partner_id and b.type='business'
  join core.partner p on p.id=a.partner_id and p.instance_id=p_instance and p.status='active'
  join core.api_token t on t.id=o.approved_by and t.actor_type='cu_admin' and t.instance_id=p_instance
  where o.id=p_account and o.provenance='demo' and o.status='open' and o.approved_at is not null
    and o.account_type='checking' and a.account_type='checking' and a.status='open' and a.lock_type='none'
    and a.restriction is null and a.blnk_balance_id=o.blnk_balance_id and b.status in ('pending','active')
    and not core.identity_hold(o)
    and not exists (select from core.account_opening s where s.entity_id=b.id and s.status<>'open')
$$;

create function core.sweep_actor(p_actor text,p_instance text,p_partner text)
returns boolean language sql stable set search_path = '' as $$
  select exists (select from core.api_token t
    where t.id=p_actor and t.instance_id=p_instance and t.status='active' and t.token_prefix='cass_test'
      and (t.expires_at is null or t.expires_at>now())
      and t.partner_id is not distinct from p_partner
      and t.actor_type=case when p_partner is null then 'cu_admin' else 'partner' end)
$$;

create function core.sweep_owner(p_person text,p_partner text,p_owners jsonb)
returns text language sql stable set search_path = '' as $$
  select e.name from core.entity e where e.id=p_person and e.partner_id=p_partner
    and e.type='person' and e.status in ('pending','active')
    and p_owners @> jsonb_build_array(jsonb_build_object('entity_id',p_person))
$$;
revoke all on function core.sweep_eligible(text,text), core.sweep_actor(text,text,text),
  core.sweep_owner(text,text,jsonb) from public,anon,authenticated,service_role;

create function core.record_sweep_mandate(p_actor text,p_instance text,p_account text,
  p_signed timestamptz,p_copy text,p_signers jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  b record;
  item jsonb;
  mandate text;
  owner_name text;
begin
  if not core.sweep_actor(p_actor,p_instance,null) then return null; end if;
  perform 1 from core.account a join core.entity e on e.id=a.entity_id where a.id=p_account for share;
  select * into b from core.sweep_eligible(p_account,p_instance);
  if not found or jsonb_array_length(p_signers) is distinct from 2 then return null; end if;
  insert into core.sweep_mandate(account_id,entity_id,partner_id,instance_id,signed_at,content_text,recorded_by)
    values(p_account,b.entity_id,b.partner_id,p_instance,p_signed,p_copy,p_actor) returning id into mandate;
  for item in select * from jsonb_array_elements(p_signers) loop
    owner_name := core.sweep_owner(item->>'person_entity_id',b.partner_id,b.owners);
    if owner_name is null or not exists (select from auth.users u
      where u.id=(item->>'auth_user_id')::uuid and u.deleted_at is null
        and (u.banned_until is null or u.banned_until<=now()))
    then raise exception using errcode='P4003',message='invalid_signer'; end if;
    insert into core.sweep_signer(mandate_id,person_entity_id,name,role,auth_user_id)
      values(mandate,item->>'person_entity_id',owner_name,item->>'role',(item->>'auth_user_id')::uuid);
  end loop;
  return mandate;
end
$$;

create function core.claim_sweep_access(p_actor text,p_instance text,p_mandate text,
  p_user uuid,p_session uuid,p_person text,p_role text)
returns text language sql security definer set search_path = '' as $$
  update core.sweep_signer s set claim_id=gen_random_uuid()::text,claimed_at=clock_timestamp(),
    claimed_by=p_actor,auth_session_id=p_session
  from core.sweep_mandate m cross join lateral core.sweep_eligible(m.account_id,p_instance) b
  where m.id=p_mandate and m.id=s.mandate_id and m.instance_id=p_instance
    and b.partner_id=m.partner_id and b.entity_id=m.entity_id and core.sweep_actor(p_actor,p_instance,m.partner_id)
    and s.claim_id is null and s.person_entity_id=p_person and s.role=p_role and s.auth_user_id=p_user
    and core.sweep_owner(p_person,m.partner_id,b.owners)=s.name and core.client_mfa_live(p_user,p_session)
  returning s.claim_id
$$;

create function core.approve_sweep_access(p_actor text,p_instance text,p_claim text,p_reason text)
returns text language sql security definer set search_path = '' as $$
  update core.sweep_signer s set approved_by=p_actor,approved_at=clock_timestamp(),reason=p_reason
  from core.sweep_mandate m cross join lateral core.sweep_eligible(m.account_id,p_instance) b
  where s.claim_id=p_claim and s.approved_at is null and s.mandate_id=m.id
    and m.instance_id=p_instance and b.partner_id=m.partner_id and b.entity_id=m.entity_id
    and core.sweep_owner(s.person_entity_id,m.partner_id,b.owners)=s.name
    and core.sweep_actor(p_actor,p_instance,null)
    and not exists (select from core.sweep_signer other where other.mandate_id=m.id
      and (strpos(lower(p_reason),other.auth_user_id::text)>0 or strpos(lower(p_reason),other.auth_session_id::text)>0))
  returning s.claim_id
$$;

create function core.read_sweep_access(p_actor text,p_instance text,p_account text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('account_id',m.account_id,'entity_id',m.entity_id,
    'mandate',jsonb_build_object('id',m.id,'content_text',m.content_text,'signed_at',m.signed_at,
      'signers',jsonb_agg(jsonb_build_object('person_entity_id',s.person_entity_id,'role',s.role,
        'name',s.name) order by s.role)),
    'claims',coalesce(jsonb_agg(jsonb_build_object('id',s.claim_id,'mandate_id',m.id,
      'person_entity_id',s.person_entity_id,'role',s.role,'approved_by',s.approved_by,
      'approved_at',s.approved_at,'reason',s.reason,
      'status',case when s.approved_at is null then 'pending' else 'active' end)
      order by s.role) filter(where s.claim_id is not null),'[]'::jsonb))
  from core.sweep_mandate m join core.sweep_signer s on s.mandate_id=m.id
  join core.partner p on p.id=m.partner_id and p.instance_id=m.instance_id
  where m.account_id=p_account and m.instance_id=p_instance and core.sweep_actor(p_actor,p_instance,null)
  group by m.id
$$;

-- Separate from current_client_session, which is consumed by application
-- disclosure and privacy procedures. No sweep credential can match there.
create function core.issue_sweep_session(p_actor text,p_instance text,p_business text,p_user uuid,
  p_session uuid,p_id text,p_hash text,p_expires timestamptz)
returns jsonb language sql security definer set search_path = '' as $$
  with grant_row as (
    select s.claim_id,s.person_entity_id,s.role,m.account_id from core.sweep_mandate m
    join core.sweep_signer s on s.mandate_id=m.id and s.auth_user_id=p_user
    cross join lateral core.sweep_eligible(m.account_id,p_instance) b
    where m.entity_id=p_business and m.instance_id=p_instance and s.approved_at is not null
      and b.partner_id=m.partner_id and b.entity_id=m.entity_id and core.sweep_actor(p_actor,p_instance,m.partner_id)
      and core.sweep_owner(s.person_entity_id,m.partner_id,b.owners)=s.name
      and core.client_mfa_live(p_user,p_session)
  ), issued as (
    insert into core.sweep_session(id,claim_id,issuer_token_id,auth_session_id,token_hash,expires_at)
      select p_id,claim_id,p_actor,p_session,p_hash,p_expires from grant_row returning claim_id
  )
  select jsonb_build_object('role',role,'person_entity_id',person_entity_id,'account_id',account_id)
    from grant_row join issued using(claim_id)
$$;

create function core.current_sweep_session(p_hash text,p_instance text)
returns table(session_id text,partner_id text,entity_id text,person_entity_id text,role text,
              status text,expires_at timestamptz,provenance text,account_id text,scope text)
language sql stable security definer set search_path = '' as $$
  select t.id,m.partner_id,m.entity_id,s.person_entity_id,s.role,'active',t.expires_at,'demo',m.account_id,'sweep'
  from core.sweep_session t join core.sweep_signer s on s.claim_id=t.claim_id
  join core.sweep_mandate m on m.id=s.mandate_id
  cross join lateral core.sweep_eligible(m.account_id,p_instance) b
  where t.token_hash=p_hash and t.revoked_at is null and t.expires_at>now() and s.approved_at is not null
    and m.instance_id=p_instance and b.partner_id=m.partner_id and b.entity_id=m.entity_id
    and core.sweep_actor(t.issuer_token_id,p_instance,m.partner_id)
    and core.sweep_owner(s.person_entity_id,m.partner_id,b.owners)=s.name
    and core.client_mfa_live(s.auth_user_id,t.auth_session_id)
$$;

revoke all on function core.record_sweep_mandate(text,text,text,timestamptz,text,jsonb),
  core.claim_sweep_access(text,text,text,uuid,uuid,text,text), core.approve_sweep_access(text,text,text,text),
  core.read_sweep_access(text,text,text), core.issue_sweep_session(text,text,text,uuid,uuid,text,text,timestamptz),
  core.current_sweep_session(text,text) from public,anon,authenticated;
grant execute on function core.record_sweep_mandate(text,text,text,timestamptz,text,jsonb),
  core.claim_sweep_access(text,text,text,uuid,uuid,text,text), core.approve_sweep_access(text,text,text,text),
  core.read_sweep_access(text,text,text), core.issue_sweep_session(text,text,text,uuid,uuid,text,text,timestamptz),
  core.current_sweep_session(text,text) to service_role;
