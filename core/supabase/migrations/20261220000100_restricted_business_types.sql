-- TFE scenario 1 step 1 (framework v0.6 ONB-1): "TFE screens eligibility and
-- restricted business types before the application. RiverBank sets both lists."
--
-- 1. An entity can say what the business does (business_type, optional).
-- 2. The bank's list of types it does not accept. POST /entities refuses a
--    business_type that is on it and creates nothing.
--
-- The three rows below are the types the framework draft names as excluded
-- ("money services businesses, third-party payment processors,
-- cannabis-related businesses and types RiverBank restricts"). RiverBank has
-- not yet supplied its own list (open decision Q11); its types are added here
-- as rows when it does.
--
-- sim.* holds copies of only some core tables (cdd_profile and others, not
-- entity), so there is nothing in sim to migrate here: entities are created in
-- core, and the list is read from core.

alter table "core"."entity" add column if not exists "business_type" text;

create table if not exists "core"."restricted_business_type" (
  "code" text primary key check ("code" ~ '^[a-z0-9_]+$'),
  "label" text not null,
  "source" text not null,
  "created_at" timestamptz not null default now()
);

alter table "core"."restricted_business_type" enable row level security;

insert into "core"."restricted_business_type" ("code", "label", "source") values
  ('money_services_business', 'Money services business', 'TFE framework v0.6 draft, eligible clients; not yet confirmed by RiverBank'),
  ('third_party_payment_processor', 'Third-party payment processor', 'TFE framework v0.6 draft, eligible clients; not yet confirmed by RiverBank'),
  ('cannabis_related_business', 'Cannabis-related business', 'TFE framework v0.6 draft, eligible clients; not yet confirmed by RiverBank')
on conflict ("code") do nothing;
