-- A receipt for an officer's request, with no fulfillment or export state yet.
create table "core"."exam_request" (
  "id" text primary key default ('exam_' || gen_random_uuid()),
  "partner_id" text not null references core.partner(id),
  "instance_id" text not null,
  "subject_ref" text not null references core.entity(id),
  "requested_by" text not null references core.api_token(id),
  "requested_for" text not null check (length(btrim(requested_for)) between 1 and 2000),
  "requested_at" timestamptz not null,
  "window_days" integer not null check (window_days=90),
  "window_start" timestamptz not null,
  "window_end" timestamptz not null,
  "status" text not null default 'pending' check (status in ('pending')),
  "fulfilled_at" timestamptz check (fulfilled_at is null),
  "request_key" text not null,
  "code" text not null check (code='exam_request.requested'),
  "provenance" text not null check (provenance in ('production','demo')),
  check (window_end=requested_at and window_start=window_end - interval '2160 hours'),
  unique (requested_by, request_key),
  unique (instance_id, partner_id, subject_ref, requested_at)
);
alter table core.exam_request enable row level security;
revoke all on core.exam_request from public, anon, authenticated, service_role;
grant select, insert (partner_id,instance_id,subject_ref,requested_by,requested_for,window_days,request_key,code,provenance)
  on core.exam_request to service_role;

-- Validate the current authority and ownership under lock. A lost response
-- can be recovered by key, but a second receipt or audit event cannot commit.
create function core.file_exam_request() returns trigger
  language plpgsql set search_path = '' as $$
begin
  perform 1 from core.api_token t
    join core.partner p on p.instance_id=t.instance_id
    join core.entity e on e.partner_id=p.id
    where t.id=new.requested_by and t.instance_id=new.instance_id
      and t.actor_type='cu_admin' and t.partner_id is null and 'bsa_officer'=any(t.roles)
      and t.status='active' and (t.expires_at is null or t.expires_at>clock_timestamp())
      and p.id=new.partner_id and p.status='active'
      and e.id=new.subject_ref and e.type='business'
    for share of t,p,e;
  if not found then
    raise exception using errcode='P4004', message='business_unavailable';
  end if;

  new.requested_at := clock_timestamp();
  new.window_end := new.requested_at;
  new.window_start := new.window_end - interval '2160 hours';

  return new;
end
$$;
create trigger file_exam_request before insert on core.exam_request
  for each row execute function core.file_exam_request();

create function core.record_exam_request() returns trigger
  language plpgsql set search_path = '' as $$
begin
  -- Never publish a business identifier or purpose in the outbox. Only
  -- the private audit row links this event to the receipt and officer.
  insert into core.event (id,code,type,resource_id,created_at,provenance,payload)
    values ('evt_' || gen_random_uuid(),new.code,'exam_request',new.id,new.requested_at,
      new.provenance,jsonb_build_object('requested_by',new.requested_by));
  return new;
end
$$;
create trigger record_exam_request after insert on core.exam_request
  for each row execute function core.record_exam_request();

-- Delivery updates remain possible. The officer and the receipt link stay fixed.
create function core.protect_exam_request_event() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if tg_op='DELETE' or row(old.id,old.code,old.type,old.resource_id,old.entity_hash,old.created_at,old.provenance,old.payload)
      is distinct from row(new.id,new.code,new.type,new.resource_id,new.entity_hash,new.created_at,new.provenance,new.payload)
    then raise exception 'exam_request_history_is_final'; end if;
  return new;
end
$$;
create trigger protect_exam_request_event before update or delete on core.event
  for each row when (old.code='exam_request.requested')
  execute function core.protect_exam_request_event();
