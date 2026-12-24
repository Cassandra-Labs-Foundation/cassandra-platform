-- Onboarding evidence is append-only. A later submission does not change
-- the specific documents that a prior certification covered.
create table "core"."onboarding_document" (
  "id" text primary key,
  "subject_ref" text not null references core.entity(id),
  "partner_id" text not null references core.partner(id),
  "type" text not null check (type in ('ownership_evidence','trust_certification','bo_certification')),
  "attached" text not null,
  "content_text" text not null check (octet_length(content_text) between 1 and 32768),
  "content_sha256" text not null,
  "parent_entity_id" text references core.entity(id),
  "owner_entity_id" text references core.entity(id),
  "percent" numeric,
  "certified_by" text references core.entity(id),
  "certified_at" timestamptz,
  "evidence_ids" text[] not null default '{}',
  "created_at" timestamptz not null default clock_timestamp(),
  "recorded_by" text not null,
  "request_key" text unique,
  "code" text not null check (code = 'document.onboarding.recorded'),
  "entity_hash" text not null,
  "provenance" text not null,
  check (case when type = 'bo_certification'
    then certified_by is not null and certified_at is not null and cardinality(evidence_ids) > 0
      and parent_entity_id is null and owner_entity_id is null and percent is null
    else parent_entity_id is not null and owner_entity_id is not null and percent is not null
      and certified_by is null and certified_at is null and cardinality(evidence_ids) = 0 end)
);
alter table core.onboarding_document enable row level security;
revoke all on core.onboarding_document from anon, authenticated, service_role;
grant select,insert on core.onboarding_document to service_role;
create unique index onboarding_document_page on core.onboarding_document(subject_ref, created_at desc);

-- Read the chart and bind the evidence in the same statement as the insert.
-- Direct edges are used because a holder can occur through several parents.
create function core.validate_ownership_document() returns trigger
  language plpgsql set search_path = '' as $$
declare
  chart_ok boolean;
  matches integer;
begin
  if new.type = 'bo_certification' then
    if not exists (
      select 1 from core.entity_role r join core.entity p on p.id = r.person_entity_id
      where r.entity_id = new.subject_ref and r.partner_id = new.partner_id
        and r.role = 'controlling_person' and r.status = 'active'
        and p.id = new.certified_by and p.partner_id = new.partner_id and p.type = 'person'
        and p.status not in ('archived','disabled')
    ) then
      raise exception using errcode = 'P4001', message = 'control_person_required';
    end if;
    new.certified_at := new.created_at;
  end if;

  with recursive companies(id, owners, depth) as (
    select id, owners, 0 from core.entity where id = new.subject_ref
      and partner_id = new.partner_id and type = 'business'
    union
    select child.id, child.owners, c.depth+1 from companies c
      cross join lateral jsonb_array_elements(c.owners) o
      join core.entity child on child.id = o->>'entity_id' and child.partner_id = new.partner_id
    where c.depth < 10 and child.type = 'business' and jsonb_array_length(child.owners) > 0
  ), edges as (
    select c.id as parent, ord, o->>'entity_id' as holder, e.type as holder_type,
      (o->>'percent')::numeric as pct, c.depth
    from companies c cross join lateral jsonb_array_elements(c.owners) with ordinality as x(o, ord)
    left join core.entity e on e.id = o->>'entity_id' and e.partner_id = new.partner_id
  ), chart as (
    select parent, holder, holder_type, pct, max(depth) as depth
    from edges group by parent, holder, holder_type, pct, ord
  ), linked as (
    select chart.*, sum(pct) over (partition by parent) as total, (
      select d.id from core.onboarding_document d where d.subject_ref = new.subject_ref
        and d.partner_id = new.partner_id and d.parent_entity_id = chart.parent
        and d.owner_entity_id = chart.holder and d.percent = chart.pct
      order by d.created_at desc limit 1
    ) as exhibit from chart
  )
  select bool_and(total = 100 and holder_type is not null and depth < 10 and exhibit is not null)
      and count(*) = count(distinct (parent, holder)),
    array_agg(exhibit order by parent, holder),
    count(*) filter (where parent = new.parent_entity_id and holder = new.owner_entity_id
      and holder_type is not null and (holder_type = 'trust') = (new.type = 'trust_certification')),
    max(pct) filter (where parent = new.parent_entity_id and holder = new.owner_entity_id)
  into chart_ok, new.evidence_ids, matches, new.percent from linked;

  if new.type = 'bo_certification' then
    if chart_ok is not true then
      raise exception using errcode = 'P4002', message = 'complete_documented_chart_required';
    end if;
  else
    new.evidence_ids := '{}';
    if matches <> 1 then
      raise exception using errcode = 'P4003', message = 'ownership_line_required';
    end if;
  end if;
  return new;
end
$$;
create trigger validate_ownership_document before insert on core.onboarding_document
  for each row execute function core.validate_ownership_document();

create function core.record_onboarding_document_event() returns trigger
  language plpgsql set search_path = '' as $$
begin
  insert into core.event (id, code, type, resource_id, entity_hash, created_at, provenance, payload)
  values ('evt_' || new.id, new.code, 'entity', new.subject_ref, new.entity_hash, new.created_at, new.provenance,
    jsonb_build_object('document_id',new.id, 'document_type',new.type, 'content_sha256',new.content_sha256,
      'certified_by',new.certified_by, 'recorded_by',new.recorded_by));
  return new;
end
$$;
create trigger record_onboarding_document_event after insert on core.onboarding_document
  for each row execute function core.record_onboarding_document_event();
