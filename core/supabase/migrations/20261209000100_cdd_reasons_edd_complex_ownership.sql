-- Scenario 2 (Cedar Health) and scenario 1 step 6.
--
-- 1. The CDD profile keeps WHY a client has its risk tier and what it expects
--    to do, not only the tier (CDD-1, ONB-5). The spec's CddProfile already
--    named expected_activity and source_of_funds; reasons is new.
-- 2. EDD gains a category for a layered ownership structure (companies or a
--    trust between the client and its owners). It needs the bank's BSA
--    officer's sign-off, like pep. Opening these under pep mislabelled the
--    evidence.
--
-- sim.* tables were created `like core.* including all`, so each carries its
-- own copy of the columns and checks and is migrated in step.

alter table "core"."cdd_profile" add column if not exists "expected_activity" text;
alter table "core"."cdd_profile" add column if not exists "source_of_funds" text;
alter table "core"."cdd_profile" add column if not exists "reasons" text;
alter table "sim"."cdd_profile" add column if not exists "expected_activity" text;
alter table "sim"."cdd_profile" add column if not exists "source_of_funds" text;
alter table "sim"."cdd_profile" add column if not exists "reasons" text;

-- The category check was declared inline, so its name is generated: find it
-- by what it checks rather than by name.
do $$
declare r record;
begin
  for r in
    select n.nspname as schema_name, c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where t.relname = 'edd_profile' and n.nspname in ('core', 'sim') and c.contype = 'c'
      and pg_get_constraintdef(c.oid) like '%category%' and pg_get_constraintdef(c.oid) like '%msb%'
  loop
    execute format('alter table %I.edd_profile drop constraint %I', r.schema_name, r.conname);
  end loop;
end $$;

alter table "core"."edd_profile" add constraint "ck_edd_profile_category" check ("category" in
  ('msb', 'correspondent', 'pep', 'cash_intensive', 'nonresident_alien', 'privately_owned_atm', 'complex_ownership'));
alter table "sim"."edd_profile" add constraint "ck_sim_edd_profile_category" check ("category" in
  ('msb', 'correspondent', 'pep', 'cash_intensive', 'nonresident_alien', 'privately_owned_atm', 'complex_ownership'));

create index if not exists "ix_edd_profile_entity" on "core"."edd_profile" ("entity_ref", "opened_at" desc);
create index if not exists "ix_cdd_profile_entity" on "core"."cdd_profile" ("entity_id", "updated_at" desc);

notify pgrst, 'reload schema';
