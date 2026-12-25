-- Demo only. The bank's separate decision that an existing customer's own
-- people may pay from one account. It mirrors sweep access and shares its
-- account rule, so a freeze suspends both, but the mandate, claims, bank
-- decisions and sessions are its own. Neither grant implies the other.
-- An administrator can only prepare, an approver can only decide.
create table "core"."payment_mandate" (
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

-- A mandate fixes two login/person/role triples. The role fixes the scope.
-- Neither an ownership link nor the assignment alone is a grant. Only the two write-once transitions
-- below can add the MFA claim and then a separate bank decision.
create table "core"."payment_signer" (
  "mandate_id" text not null references core.payment_mandate(id),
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

create table "core"."payment_session" (
  "id" text primary key,
  "claim_id" text not null references core.payment_signer(claim_id),
  "issuer_token_id" text not null references core.api_token(id),
  "auth_session_id" uuid not null,
  "token_hash" text not null unique,
  "created_at" timestamptz not null default now(),
  "expires_at" timestamptz not null,
  "revoked_at" timestamptz,
  unique (claim_id,auth_session_id),
  check (expires_at > created_at and expires_at <= created_at + interval '15 minutes')
);
alter table core.payment_mandate enable row level security;
alter table core.payment_signer enable row level security;
alter table core.payment_session enable row level security;
revoke all on core.payment_mandate,core.payment_signer,core.payment_session from public,anon,authenticated,service_role;
-- Revoke only a still-live session, with no route for clearing a timestamp.
create function core.revoke_payment_session(p_id text,p_hash text)
returns timestamptz language sql security definer set search_path = '' as $$
  update core.payment_session set revoked_at=clock_timestamp()
  where id=p_id and token_hash=p_hash and revoked_at is null returning revoked_at
$$;
revoke all on function core.revoke_payment_session(text,text) from public,anon,authenticated;
grant execute on function core.revoke_payment_session(text,text) to service_role;

create function core.payment_scope(p_role text) returns text language sql immutable set search_path = '' as $$
  select case p_role when 'administrator' then 'wire_prepare' when 'approver' then 'wire_approve' end
$$;
revoke all on function core.payment_scope(text) from public,anon,authenticated,service_role;

create function core.record_payment_mandate(p_actor text,p_instance text,p_account text,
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
  insert into core.payment_mandate(account_id,entity_id,partner_id,instance_id,signed_at,content_text,recorded_by)
    values(p_account,b.entity_id,b.partner_id,p_instance,p_signed,p_copy,p_actor) returning id into mandate;
  for item in select * from jsonb_array_elements(p_signers) loop
    owner_name := core.sweep_owner(item->>'person_entity_id',b.partner_id,b.owners);
    if owner_name is null or not exists (select from auth.users u
      where u.id=(item->>'auth_user_id')::uuid and u.deleted_at is null
        and (u.banned_until is null or u.banned_until<=now()))
    then raise exception using errcode='P4003',message='invalid_signer'; end if;
    insert into core.payment_signer(mandate_id,person_entity_id,name,role,auth_user_id)
      values(mandate,item->>'person_entity_id',owner_name,item->>'role',(item->>'auth_user_id')::uuid);
  end loop;
  return mandate;
end
$$;

create function core.claim_payment_access(p_actor text,p_instance text,p_mandate text,
  p_user uuid,p_session uuid,p_person text,p_role text)
returns text language sql security definer set search_path = '' as $$
  update core.payment_signer s set claim_id=gen_random_uuid()::text,claimed_at=clock_timestamp(),
    claimed_by=p_actor,auth_session_id=p_session
  from core.payment_mandate m cross join lateral core.sweep_eligible(m.account_id,p_instance) b
  where m.id=p_mandate and m.id=s.mandate_id and m.instance_id=p_instance
    and b.partner_id=m.partner_id and b.entity_id=m.entity_id and core.sweep_actor(p_actor,p_instance,m.partner_id)
    and s.claim_id is null and s.person_entity_id=p_person and s.role=p_role and s.auth_user_id=p_user
    and core.sweep_owner(p_person,m.partner_id,b.owners)=s.name and core.client_mfa_live(p_user,p_session)
  returning s.claim_id
$$;

create function core.approve_payment_access(p_actor text,p_instance text,p_claim text,p_reason text)
returns text language sql security definer set search_path = '' as $$
  update core.payment_signer s set approved_by=p_actor,approved_at=clock_timestamp(),reason=p_reason
  from core.payment_mandate m cross join lateral core.sweep_eligible(m.account_id,p_instance) b
  where s.claim_id=p_claim and s.approved_at is null and s.mandate_id=m.id
    and m.instance_id=p_instance and b.partner_id=m.partner_id and b.entity_id=m.entity_id
    and core.sweep_owner(s.person_entity_id,m.partner_id,b.owners)=s.name
    and core.sweep_actor(p_actor,p_instance,null)
    and not exists (select from core.payment_signer other where other.mandate_id=m.id
      and (strpos(lower(p_reason),other.auth_user_id::text)>0 or strpos(lower(p_reason),other.auth_session_id::text)>0))
  returning s.claim_id
$$;

create function core.read_payment_access(p_actor text,p_instance text,p_account text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('account_id',m.account_id,'entity_id',m.entity_id,
    'mandate',jsonb_build_object('id',m.id,'content_text',m.content_text,'signed_at',m.signed_at,
      'signers',jsonb_agg(jsonb_build_object('person_entity_id',s.person_entity_id,'role',s.role,
        'name',s.name) order by s.role)),
    'claims',coalesce(jsonb_agg(jsonb_build_object('id',s.claim_id,'mandate_id',m.id,
      'person_entity_id',s.person_entity_id,'role',s.role,'scope',core.payment_scope(s.role),'approved_by',s.approved_by,
      'approved_at',s.approved_at,'reason',s.reason,
      'status',case when s.approved_at is null then 'pending' else 'active' end)
      order by s.role) filter(where s.claim_id is not null),'[]'::jsonb))
  from core.payment_mandate m join core.payment_signer s on s.mandate_id=m.id
  join core.partner p on p.id=m.partner_id and p.instance_id=m.instance_id
  where m.account_id=p_account and m.instance_id=p_instance and core.sweep_actor(p_actor,p_instance,null)
  group by m.id
$$;

-- The caller names the scope. Asking for the other person's scope is refused
-- like any missing grant, and leaves the sign-in unused.
create function core.issue_payment_session(p_actor text,p_instance text,p_business text,p_user uuid,
  p_session uuid,p_id text,p_hash text,p_expires timestamptz,p_scope text)
returns jsonb language sql security definer set search_path = '' as $$
  with grant_row as (
    select s.claim_id,s.person_entity_id,s.role,m.account_id from core.payment_mandate m
    join core.payment_signer s on s.mandate_id=m.id and s.auth_user_id=p_user
    cross join lateral core.sweep_eligible(m.account_id,p_instance) b
    where m.entity_id=p_business and m.instance_id=p_instance and s.approved_at is not null
      and core.payment_scope(s.role)=p_scope
      and b.partner_id=m.partner_id and b.entity_id=m.entity_id and core.sweep_actor(p_actor,p_instance,m.partner_id)
      and core.sweep_owner(s.person_entity_id,m.partner_id,b.owners)=s.name
      and core.client_mfa_live(p_user,p_session)
  ), issued as (
    insert into core.payment_session(id,claim_id,issuer_token_id,auth_session_id,token_hash,expires_at)
      select p_id,claim_id,p_actor,p_session,p_hash,p_expires from grant_row returning claim_id
  )
  select jsonb_build_object('role',role,'person_entity_id',person_entity_id,'account_id',account_id)
    from grant_row join issued using(claim_id)
$$;

create function core.current_payment_session(p_hash text,p_instance text)
returns table(session_id text,partner_id text,entity_id text,person_entity_id text,role text,
              status text,expires_at timestamptz,provenance text,account_id text,scope text)
language sql stable security definer set search_path = '' as $$
  select t.id,m.partner_id,m.entity_id,s.person_entity_id,s.role,'active',t.expires_at,'demo',m.account_id,core.payment_scope(s.role)
  from core.payment_session t join core.payment_signer s on s.claim_id=t.claim_id
  join core.payment_mandate m on m.id=s.mandate_id
  cross join lateral core.sweep_eligible(m.account_id,p_instance) b
  where t.token_hash=p_hash and t.revoked_at is null and t.expires_at>now() and s.approved_at is not null
    and m.instance_id=p_instance and b.partner_id=m.partner_id and b.entity_id=m.entity_id
    and core.sweep_actor(t.issuer_token_id,p_instance,m.partner_id)
    and core.sweep_owner(s.person_entity_id,m.partner_id,b.owners)=s.name
    and core.client_mfa_live(s.auth_user_id,t.auth_session_id)
$$;

revoke all on function core.record_payment_mandate(text,text,text,timestamptz,text,jsonb),
  core.claim_payment_access(text,text,text,uuid,uuid,text,text), core.approve_payment_access(text,text,text,text),
  core.read_payment_access(text,text,text), core.issue_payment_session(text,text,text,uuid,uuid,text,text,timestamptz,text),
  core.current_payment_session(text,text) from public,anon,authenticated;
grant execute on function core.record_payment_mandate(text,text,text,timestamptz,text,jsonb),
  core.claim_payment_access(text,text,text,uuid,uuid,text,text), core.approve_payment_access(text,text,text,text),
  core.read_payment_access(text,text,text), core.issue_payment_session(text,text,text,uuid,uuid,text,text,timestamptz,text),
  core.current_payment_session(text,text) to service_role;

------------------------------------------------------------ wire authority

-- An approved payment grant counts exactly as an activated role does. From
-- then on the business's wires need those people, also during a freeze.
create or replace function core.personal_payments_required(p_entity text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from core.entity_role where entity_id=p_entity and auth_user_id is not null
    and status='active' and role in ('administrator','approver'))
  or exists (select 1 from core.payment_mandate m join core.payment_signer s on s.mandate_id=m.id
    where m.entity_id=p_entity and s.approved_at is not null)
$$;

create or replace function core.client_payment_access(p_session text,p_account text)
returns table (entity_id text,person_entity_id text,role text)
language sql stable security definer set search_path = '' as $$
  select r.entity_id,r.person_entity_id,r.role
  from core.client_session s
  join core.entity_role r on r.id=s.role_id and r.status='active' and r.auth_user_id is not null
    and r.role in ('administrator','approver')
  join core.entity b on b.id=r.entity_id and b.partner_id=r.partner_id and b.status in ('pending','active')
  join core.entity e on e.id=r.person_entity_id and e.partner_id=r.partner_id and e.status in ('pending','active')
  join core.partner p on p.id=r.partner_id and p.status='active'
  join core.api_token t on t.id=s.issuer_token_id and t.partner_id=p.id and t.instance_id=p.instance_id
    and t.status='active' and t.actor_type='partner' and (t.expires_at is null or t.expires_at>clock_timestamp())
  join core.account a on a.id=p_account and a.entity_id=r.entity_id and a.partner_id=r.partner_id
  join core.account_opening o on o.id=a.id and o.entity_id=a.entity_id and o.status='open' and o.approved_at is not null
  where s.id=p_session and s.revoked_at is null and s.expires_at>clock_timestamp()
    and a.status='open' and coalesce(a.lock_type,'none')='none' and coalesce(a.restriction,'none')='none'
    and a.debits_blocked is not true
    and not exists (select 1 from core.account_freeze f where f.account_ref=a.id and f.released_at is null)
    and not exists (select 1 from core.institution_freeze i where i.activated_at is not null and i.released_at is null)
    and core.client_mfa_live(r.auth_user_id,s.auth_session_id)
  union all
  -- current_payment_session holds every condition of a grant session: the
  -- approved claim, live MFA, the issuing credential, the account and freezes.
  select g.entity_id,g.person_entity_id,g.role
  from core.payment_session s
  join core.payment_signer x on x.claim_id=s.claim_id
  join core.payment_mandate m on m.id=x.mandate_id and m.account_id=p_account
  cross join lateral core.current_payment_session(s.token_hash,m.instance_id) g
  where s.id=p_session and g.account_id=p_account
$$;

-- Every payment decision waits for a concurrent sign-out of either kind of session.
create or replace function core.lock_payment_session(p_session text) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from core.client_session where id=p_session for share;
  perform 1 from core.payment_session where id=p_session for share;
end
$$;

create or replace function core.guard_wire_preparer() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  source text := new.originator->>'account_id';
  actor record;
begin
  if tg_op='UPDATE' then
    if row(new.prepared_by_person,new.prepared_by_role)
        is distinct from row(old.prepared_by_person,old.prepared_by_role)
      or (old.prepared_by_person is not null
        and row(new.created_by,new.created_at) is distinct from row(old.created_by,old.created_at))
    then raise exception 'wire_preparer_is_final'; end if;
    -- The approval record carries the person. The wire's flag follows it.
    if new.prepared_by_person is not null and new.dual_control_status is distinct from old.dual_control_status
      and not exists (select 1 from core.payment_approval p
        where p.resource_type='wire_transfer' and p.resource_id=new.id::text
          and case new.dual_control_status when 'approved' then p.approved_by_person is not null
            when 'rejected' then p.rejected_by_person is not null else false end)
    then raise exception 'personal_approval_required'; end if;
    return new;
  end if;

  new.prepared_by_person := null;
  new.prepared_by_role := null;
  if not exists (select 1 from core.account where id=source
      and core.personal_payments_required(entity_id)) then
    if exists (select 1 from core.client_session where id=new.created_by)
      or exists (select 1 from core.payment_session where id=new.created_by) then
      raise exception using errcode='P4003', message='payment_access_refused';
    end if;
    return new;
  end if;
  -- Wait for a concurrent sign-out or account restriction, then read again.
  perform core.lock_payment_session(new.created_by);
  perform 1 from core.account where id=source for share;
  select * into actor from core.client_payment_access(new.created_by,source);
  if not found then
    raise exception using errcode='P4003', message='payment_access_refused';
  end if;
  if actor.role<>'administrator' then
    raise exception using errcode='P4003', message='administrator_required';
  end if;
  new.prepared_by_person := actor.person_entity_id;
  new.prepared_by_role := actor.role;
  return new;
end
$$;
