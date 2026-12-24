-- These are due diligence records only. They convey no signing or login authority.
create table if not exists "core"."entity_role" (
  "id" text primary key,
  "partner_id" text not null references core.partner(id),
  "entity_id" text not null references core.entity(id),
  "person_entity_id" text not null references core.entity(id),
  "verification_id" text not null references core.verification(id),
  "role" text not null check ("role" in ('trustee','controlling_person')),
  "title" text,
  "status" text not null default 'active' check ("status" in ('active')),
  "granted_at" timestamptz not null default clock_timestamp(),
  "recorded_by" text not null,
  "request_key" text unique,
  "code" text not null check (code = 'entity.role.added'),
  "entity_hash" text not null,
  "provenance" text not null,
  unique (entity_id, person_entity_id, role),
  check (entity_id <> person_entity_id)
);
alter table core.entity_role enable row level security;
revoke all on core.entity_role from anon, authenticated;
grant select,insert on core.entity_role to service_role;
create unique index if not exists entity_role_one_controller
  on core.entity_role (entity_id) where role = 'controlling_person';
create index if not exists entity_role_by_entity on core.entity_role (entity_id, granted_at desc);

-- The grant and its audit record commit together, including on a racing retry.
create or replace function core.record_entity_role_event() returns trigger
  language plpgsql set search_path = '' as $$
begin
  insert into core.event (id, code, type, resource_id, entity_hash, created_at, provenance, payload)
  values ('evt_' || new.id, new.code, 'entity', new.entity_id, new.entity_hash, new.granted_at, new.provenance,
    jsonb_build_object('role_id',new.id, 'role',new.role, 'person_entity_id',new.person_entity_id,
      'verification_id',new.verification_id, 'recorded_by',new.recorded_by));
  return new;
end
$$;
create or replace trigger entity_role_evidence after insert on core.entity_role
  for each row execute function core.record_entity_role_event();
