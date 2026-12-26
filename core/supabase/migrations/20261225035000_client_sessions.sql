-- A client nomination is not due diligence evidence. Only a verified
-- control person or trustee can be active. Client roles cannot activate here.
alter table "core"."entity_role"
  drop constraint entity_role_role_check,
  drop constraint entity_role_status_check,
  alter column "verification_id" drop not null,
  add column "auth_user_id" uuid,
  add constraint entity_role_role_check check ("role" in ('trustee','controlling_person','administrator','approver','viewer')),
  add constraint entity_role_status_check check ("status" in ('active','pending')),
  add constraint entity_role_binding check (
    (role in ('trustee','controlling_person') and status='active' and verification_id is not null and auth_user_id is null)
    or (role in ('administrator','approver','viewer') and status='pending' and verification_id is null and auth_user_id is not null)
  );
create unique index entity_role_client_person on core.entity_role(entity_id,person_entity_id)
  where auth_user_id is not null;
create unique index entity_role_client_login on core.entity_role(entity_id,auth_user_id)
  where auth_user_id is not null;

create or replace function core.record_entity_role_event() returns trigger
  language plpgsql set search_path = '' as $$
begin
  insert into core.event (id, code, type, resource_id, entity_hash, created_at, provenance, payload)
  values ('evt_' || new.id, new.code, 'entity', new.entity_id, new.entity_hash, new.granted_at, new.provenance,
    jsonb_build_object('role_id',new.id, 'role',new.role, 'person_entity_id',new.person_entity_id,
      'verification_id',new.verification_id, 'recorded_by',new.recorded_by, 'status',new.status));
  return new;
end
$$;

-- A one-way hash authenticates this short-lived capability. Never store the
-- access token or the TOTP secret. Retain the exchange after revocation so
-- the same Auth sign-in cannot be replayed against the same assignment.
create table "core"."client_session" (
  "id" text primary key,
  "role_id" text not null references core.entity_role(id),
  "token_hash" text not null unique,
  "issuer_token_id" text not null references core.api_token(id),
  "auth_session_id" uuid not null,
  "created_at" timestamptz not null default now(),
  "expires_at" timestamptz not null,
  "revoked_at" timestamptz,
  unique(role_id,auth_session_id),
  check (expires_at > created_at and expires_at <= created_at + interval '15 minutes')
);
alter table core.client_session enable row level security;
revoke all on core.client_session from public,anon,authenticated,service_role;
grant select,insert,update(revoked_at) on core.client_session to service_role;

-- Supabase Auth validates the signed JWT at the edge. Also check the
-- underlying session on every use, including after logout or factor removal.
-- Only this narrowly scoped predicate reads the private Auth schema.
create function core.client_mfa_live(p_user uuid,p_session uuid) returns boolean
  language plpgsql stable security definer set search_path = '' as $$
begin
  return exists (
    select 1 from auth.sessions s
    join auth.users u on u.id=s.user_id and u.deleted_at is null
    join auth.mfa_factors f on f.user_id=s.user_id and f.id=s.factor_id
    where s.id=p_session and s.user_id=p_user and s.aal='aal2'
      and (s.not_after is null or s.not_after>now())
      and (u.banned_until is null or u.banned_until<=now())
      and f.status='verified'
  );
end
$$;
revoke all on function core.client_mfa_live(uuid,uuid) from public,anon,authenticated;
grant execute on function core.client_mfa_live(uuid,uuid) to service_role;

create function core.current_client_session(p_hash text,p_instance text)
returns table (session_id text,partner_id text,entity_id text,person_entity_id text,
               role text,status text,expires_at timestamptz,provenance text)
language sql stable security invoker set search_path = '' as $$
  select s.id,r.partner_id,r.entity_id,r.person_entity_id,r.role,r.status,s.expires_at,r.provenance
  from core.client_session s
  join core.entity_role r on r.id=s.role_id and r.status='pending'
  join core.entity b on b.id=r.entity_id and b.partner_id=r.partner_id
  join core.entity e on e.id=r.person_entity_id and e.partner_id=r.partner_id
  join core.partner p on p.id=r.partner_id and p.status='active' and p.instance_id=p_instance
  join core.api_token t on t.id=s.issuer_token_id and t.partner_id=p.id and t.instance_id=p_instance
  where s.token_hash=p_hash and s.revoked_at is null and s.expires_at>now()
    and t.status='active' and t.actor_type='partner' and (t.expires_at is null or t.expires_at>now())
    and b.status in ('pending','active') and e.status in ('pending','active')
    and core.client_mfa_live(r.auth_user_id,s.auth_session_id)
$$;
revoke all on function core.current_client_session(text,text) from public,anon,authenticated;
grant execute on function core.current_client_session(text,text) to service_role;
