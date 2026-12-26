-- An existing intake always means full. Only a distinct demo support
-- request can ever leave pending. Preserve the original filing fields.
alter table "core"."exam_request"
  drop constraint exam_request_status_check,
  drop constraint exam_request_fulfilled_at_check,
  add column "scope" text not null default 'full' check ("scope" in ('full','written_support')),
  add column "manifest_id" text,
  add column "sha256" text,
  add column "reviewed_by" text references core.api_token(id),
  add column "reviewed_at" timestamptz,
  add column "released_by" text references core.api_token(id),
  add column "released_at" timestamptz,
  add column "elapsed_ms" bigint,
  add check ("status" in ('pending','reviewed','released')),
  add check (scope='full' or provenance='demo'),
  add check ((status='pending' and num_nonnulls(manifest_id,sha256,reviewed_by,reviewed_at)=0)
    or (status<>'pending' and scope='written_support' and reviewed_by<>requested_by
      and num_nonnulls(manifest_id,sha256,reviewed_by,reviewed_at)=4 and reviewed_at>=requested_at)),
  add check ((status<>'released' and num_nonnulls(released_by,released_at,fulfilled_at,elapsed_ms)=0)
    or (status='released' and num_nonnulls(released_by,released_at,fulfilled_at,elapsed_ms)=4
      and released_at>=reviewed_at and fulfilled_at=released_at and released_by=reviewed_by
      and elapsed_ms=floor(extract(epoch from released_at)*1000)-floor(extract(epoch from requested_at)*1000)));
grant insert(scope) on core.exam_request to service_role;

-- Serialize filing against the FOR SHARE entity locks held by in-flight
-- support submissions. Stamp the cutoff after all earlier writers commit.
create or replace function core.file_exam_request() returns trigger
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
    for share of t,p for no key update of e;
  if not found then
    raise exception using errcode='P4004', message='business_unavailable';
  end if;

  new.requested_at := clock_timestamp();
  new.window_end := new.requested_at;
  new.window_start := new.window_end - interval '2160 hours';

  return new;
end
$$;

-- No bytes for an incomplete inspection. Only the transaction below can
-- create private snapshots or history. Nothing enters the public outbox.
create table "core"."exam_manifest" (
  "id" text primary key default ('manifest_' || gen_random_uuid()),
  "request_id" text not null unique references core.exam_request(id),
  "instance_id" text not null,
  "partner_id" text not null,
  "subject_ref" text not null,
  "provenance" text not null check (provenance='demo'),
  "created_at" timestamptz not null default clock_timestamp(),
  "findings" jsonb not null,
  "missing" text[] not null,
  "document" text,
  "sha256" text not null,
  check ((document is not null) = (cardinality(missing)=0)),
  check (sha256=encode(sha256(convert_to(coalesce(document,findings::text),'UTF8')),'hex')),
  unique (request_id,id,sha256)
);
alter table core.exam_request add foreign key (id,manifest_id,sha256)
  references core.exam_manifest(request_id,id,sha256);

create table "core"."exam_access" (
  "id" text primary key default ('access_' || gen_random_uuid()),
  "request_id" text not null,
  "instance_id" text not null,
  "partner_id" text not null,
  "subject_ref" text not null,
  "provenance" text not null check (provenance='demo'),
  "created_at" timestamptz not null,
  "action" text not null check (action in ('inspect','review','release','download')),
  "actor_id" text not null references core.api_token(id),
  "requested_by" text not null references core.api_token(id),
  "purpose" text not null,
  "manifest_id" text not null,
  "sha256" text not null,
  "request_key" text,
  foreign key (request_id,manifest_id,sha256) references core.exam_manifest(request_id,id,sha256),
  unique (actor_id,request_key)
);
create unique index exam_single_decision on core.exam_access(request_id,action) where action in ('review','release');
create index exam_access_case on core.exam_access(request_id,actor_id,action);
alter table core.exam_manifest enable row level security;
alter table core.exam_access enable row level security;
revoke all on core.exam_manifest,core.exam_access from public,anon,authenticated,service_role;
grant select on core.exam_manifest,core.exam_access to service_role;

-- Enumerate every row in one snapshot, independent of REST pagination.
-- The support sources are insert-only. Both sides of a referral must be
-- in the period. A later handoff on an earlier question is omitted.
create function core.assemble_exam_file(r core.exam_request)
  returns core.exam_manifest language plpgsql set search_path='' set timezone='UTC' as $$
declare
  contacts jsonb;
  referrals jsonb;
  mixed boolean;
  findings jsonb := '{}';
  missing text[];
  document text;
  m core.exam_manifest;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
      'id',c.id,'created_at',c.created_at,'created_by',c.created_by,'subject_ref',c.subject_ref,
      'message',c.message,'channel',c.channel) order by c.created_at,c.id),'[]'),
    coalesce(jsonb_agg(jsonb_build_object(
      'id',f.id,'created_at',f.created_at,'created_by',f.created_by,'subject_ref',f.subject_ref,
      'contact_id',f.contact_id,'reason',f.reason,'destination',f.destination)
      order by f.created_at,f.id) filter(where f.id is not null),'[]'),
    bool_or(c.provenance<>r.provenance or (f.id is not null and f.provenance<>r.provenance))
  into contacts,referrals,mixed
  from core.support_contact c
  left join core.referral f on f.contact_id=c.id and f.created_at between r.window_start and r.window_end
  where c.instance_id=r.instance_id and c.partner_id=r.partner_id and c.subject_ref=r.subject_ref
    and c.created_at between r.window_start and r.window_end;

  if mixed then
    findings := jsonb_build_object('support_contacts','Sources outside the demo cannot be released.');
  elsif contacts='[]' then
    findings := jsonb_build_object('support_contacts','No written questions in the requested period.');
  end if;

  if r.scope='full' then
    -- Presence alone cannot establish complete history or identity.
    -- Distinguish what is on file from coverage we cannot yet certify.
    findings := findings || jsonb_build_object(
      'client_file',case when exists(select from core.verification v
        where v.entity_id=r.subject_ref and v.created_at<=r.window_end and v.provenance=r.provenance)
        then 'Verification on file. Independent identity evidence has not been established.'
        else 'No identity verification on file at the cutoff.' end,
      'account_decisions',case when exists(select from core.account_opening o
        where o.entity_id=r.subject_ref and o.partner_id=r.partner_id and o.provenance=r.provenance
          and o.approved_at<=r.window_end)
        then 'Approval on file. Complete decision history has not been established.'
        else 'No bank approval on file at the cutoff.' end,
      'ai_conversations','Win conversation history is unavailable for inspection.');
    with orders as (
      select w.id from core.wire_transfer w join core.account a on a.id=w.originator->>'account_id'
      where w.partner_id=r.partner_id and a.partner_id=r.partner_id and a.entity_id=r.subject_ref
        and a.created_at<=r.window_end and w.created_at between r.window_start and r.window_end
    )
    select findings || jsonb_build_object(
      'payments',case when exists(select from orders) then 'Outgoing orders found.'
        else 'No outgoing orders found in the period.' end || ' Complete payment history is unverified.',
      'alerts',case when exists(select from orders o
        join core.event e on e.resource_id='wire_transfer:'||o.id and e.code='bsa_alert.created'
          and e.resource_type='wire_transfer' and e.created_at between r.window_start and r.window_end
        join core.bsa_alert b on b.event_id=e.id and b.created_at between r.window_start and r.window_end)
        then 'Linked alerts found.' else 'No linked wire alerts found in the period.' end
        || ' Complete alert history is unverified.')
    into findings;
    if not mixed and contacts<>'[]' then
      findings := findings || jsonb_build_object('support_contacts',
        'Written questions found. Coverage of other service channels is unverified.');
    end if;
    findings := findings || jsonb_build_object('referrals',case when referrals='[]'
      then 'No linked referrals in the period.' else 'Linked referrals found.' end
      || ' Other referral history is unverified.');
  elsif findings='{}' and r.scope='written_support' then
    document := jsonb_build_object(
      'request',jsonb_build_object('id',r.id,'scope',r.scope,'subject_ref',r.subject_ref,
        'requested_for',r.requested_for,'requested_by',r.requested_by,'requested_at',r.requested_at,
        'window_days',r.window_days,'window_start',r.window_start,'window_end',r.window_end),
      'support_contacts',contacts,'referrals',referrals)::text;
  end if;
  missing := array(select jsonb_object_keys(findings));
  insert into core.exam_manifest(request_id,instance_id,partner_id,subject_ref,provenance,
    findings,missing,document,sha256)
  values(r.id,r.instance_id,r.partner_id,r.subject_ref,r.provenance,
    findings,missing,document,encode(sha256(convert_to(coalesce(document,findings::text),'UTF8')),'hex'))
  returning * into m;
  return m;
end
$$;
revoke all on function core.assemble_exam_file(core.exam_request) from public,anon,authenticated,service_role;

-- A per-filing lock serializes inspection, review and delivery. A decision,
-- its timing, the original private receipt and its log commit together.
-- The service role cannot update the filing or write these tables directly.
create function core.access_exam_file(
  p_actor text, p_instance text, p_partner text, p_subject text, p_request text,
  p_action text, p_key text, p_manifest text, p_sha256 text
) returns jsonb language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare
  r core.exam_request;
  m core.exam_manifest;
  prior core.exam_access;
  receipt jsonb;
  stamp timestamptz;
  replay boolean := false;
begin
  if p_action is null or p_action not in ('inspect','review','release','download')
    or (p_action<>'download' and p_key is null) then
    raise exception using errcode='P4009', message='invalid_action';
  end if;
  select q.* into r
    from core.exam_request q
    join core.partner p on p.id=q.partner_id and p.instance_id=q.instance_id and p.status='active'
    join core.entity e on e.id=q.subject_ref and e.partner_id=p.id and e.type='business'
    join core.api_token t on t.id=p_actor and t.instance_id=q.instance_id and t.partner_id is null
    where q.id=p_request and q.partner_id=p_partner and q.instance_id=p_instance and q.subject_ref=p_subject
      and q.provenance='demo' and t.token_prefix='cass_test' and t.status='active'
      and (t.expires_at is null or t.expires_at>clock_timestamp())
      and ((p_action='download' and t.actor_type='cu_admin' and 'bsa_officer'=any(t.roles) and t.id=q.requested_by)
        or (p_action<>'download' and t.actor_type='pynthia_ops' and 'bsa_investigator'=any(t.roles)
          and t.id<>q.requested_by))
    for update of q for share of p,e,t;
  if not found then
    raise exception using errcode='P4004', message='filing_unavailable';
  end if;

  select * into m from core.exam_manifest where request_id=r.id;
  if not found then
    if p_action<>'inspect' or p_manifest is not null or r.status<>'pending' then
      raise exception using errcode='P4009', message='inspection_required';
    end if;
    m := core.assemble_exam_file(r);
  end if;
  if row(m.instance_id,m.partner_id,m.subject_ref,m.provenance)
      is distinct from row(r.instance_id,r.partner_id,r.subject_ref,r.provenance)
    or (p_manifest is not null and p_manifest<>m.id)
    or (p_action in ('review','release') and (p_manifest is null or p_sha256 is distinct from m.sha256))
    or (p_action<>'inspect' and (r.scope<>'written_support' or m.document is null))
    or (p_action in ('release','download') and row(r.manifest_id,r.sha256) is distinct from row(m.id,m.sha256))
  then raise exception using errcode='P4009', message='wrong_file'; end if;

  select * into prior from core.exam_access where actor_id=p_actor and request_key=p_key;
  if found then
    if prior.request_id<>r.id or prior.action<>p_action then
      raise exception using errcode='P4009', message='key_reused';
    end if;
    replay := true;
  end if;
  receipt := jsonb_build_object('request_id',r.id,'manifest_id',m.id,'sha256',m.sha256);
  if p_action in ('review','release') then
    receipt := receipt || jsonb_build_object('status',case when p_action='review' then 'reviewed' else 'released' end);
    if replay then
      return jsonb_build_object('body',receipt || jsonb_build_object('created_at',prior.created_at),'replay',true);
    end if;
  end if;

  stamp := clock_timestamp();
  case p_action
  when 'inspect' then
    if r.status<>'pending' then raise exception using errcode='P4009', message='already_reviewed'; end if;
    receipt := receipt || jsonb_build_object('complete',m.document is not null,'missing',m.missing,
      'findings',m.findings,'document',m.document);
  when 'review' then
    if r.status<>'pending' or not exists(
      select from core.exam_access where request_id=r.id and action='inspect' and actor_id=p_actor
        and manifest_id=m.id and sha256=m.sha256
    ) then raise exception using errcode='P4009', message='inspection_required'; end if;
    update core.exam_request set status='reviewed',reviewed_at=stamp,reviewed_by=p_actor,
      manifest_id=m.id,sha256=m.sha256 where id=r.id;
    receipt := receipt || jsonb_build_object('created_at',stamp);
  when 'release' then
    if r.status<>'reviewed' or r.reviewed_by is distinct from p_actor
    then raise exception using errcode='P4009', message='review_required'; end if;
    update core.exam_request set status='released',released_at=stamp,released_by=p_actor,fulfilled_at=stamp,
      elapsed_ms=floor(extract(epoch from stamp)*1000)-floor(extract(epoch from requested_at)*1000)
    where id=r.id;
    receipt := receipt || jsonb_build_object('created_at',stamp);
  when 'download' then
    if r.status<>'released' then raise exception using errcode='P4009', message='release_required'; end if;
    receipt := jsonb_build_object('document',m.document);
  end case;

  -- Inspections expose content even on a repeated key. Record every read.
  insert into core.exam_access(request_id,instance_id,partner_id,subject_ref,provenance,created_at,
    action,actor_id,requested_by,purpose,manifest_id,sha256,request_key)
  values(r.id,r.instance_id,r.partner_id,r.subject_ref,r.provenance,stamp,
    p_action,p_actor,r.requested_by,r.requested_for,m.id,m.sha256,case when not replay then p_key end);
  return jsonb_build_object('body',receipt,'replay',replay);
end
$$;
revoke all on function core.access_exam_file(text,text,text,text,text,text,text,text,text)
  from public,anon,authenticated;
grant execute on function core.access_exam_file(text,text,text,text,text,text,text,text,text)
  to service_role;

-- Preserve the existing direct G16 views only for pending full requests.
-- A support-only filing never opens direct history, even before review.
create or replace function core.exam_wire_records(
  p_reader text, p_instance text, p_partner text, p_request text,
  p_account text, p_section text, p_after text, p_limit integer
) returns jsonb language sql stable security invoker set search_path = '' as $$
  select (
    with orders as (
      select w.id::text as wire_id, w.amount, w.status, w.created_at
      from core.wire_transfer w
      where w.partner_id = r.partner_id and w.originator->>'account_id' = a.id
        and w.created_at between r.window_start and r.window_end
    ), records as (
      select o.wire_id as id, jsonb_build_object(
        'id', o.wire_id, 'account_id', a.id, 'amount_cents', o.amount,
        'status', o.status, 'created_at', o.created_at
      ) as item
      from orders o where p_section = 'wire'
      union all
      select b.id, jsonb_build_object(
        'id', b.id, 'wire_id', o.wire_id, 'alert_type', b.alert_type,
        'status', b.status, 'created_at', b.created_at
      )
      from orders o
      join core.event e on e.resource_id = 'wire_transfer:' || o.wire_id
        and e.resource_type = 'wire_transfer' and e.code = 'bsa_alert.created'
      join core.bsa_alert b on b.event_id = e.id
      where p_section = 'alert'
        and e.created_at between r.window_start and r.window_end
        and b.created_at between r.window_start and r.window_end
    )
    select coalesce(jsonb_agg(page.item order by page.id collate "C"), '[]'::jsonb)
    from (
      -- Both IDs are unique. Ties in created_at never lose a record.
      select id, item from records
      where p_after is null or id collate "C" > p_after
      order by id collate "C"
      limit p_limit + 1
    ) page
  )
  from core.exam_request r
  join core.partner p on p.id = r.partner_id and p.instance_id = r.instance_id and p.status = 'active'
  join core.entity c on c.id = r.subject_ref and c.partner_id = p.id and c.type = 'business'
  join core.account a on a.entity_id = c.id and a.partner_id = p.id and a.created_at <= r.window_end
  join core.api_token t on t.id = p_reader and t.instance_id = r.instance_id
  where r.id = p_request and r.status = 'pending' and r.scope = 'full' and r.instance_id = p_instance
    and r.partner_id = p_partner and a.id = p_account
    and t.partner_id is null and t.status = 'active' and (t.expires_at is null or t.expires_at > now())
    and ((t.actor_type = 'cu_admin' and 'bsa_officer' = any(t.roles))
      or (t.actor_type = 'pynthia_ops' and 'bsa_investigator' = any(t.roles)))
    and p_section in ('wire', 'alert') and p_limit between 1 and 200
$$;

create or replace function core.support_history(
  p_reader text, p_instance text, p_partner text, p_subject text,
  p_request text, p_section text, p_after text, p_limit integer
) returns jsonb language sql stable security invoker set search_path = '' as $$
  select (
    select coalesce(jsonb_agg(page.item order by page.id collate "C"), '[]'::jsonb)
    from (
      select case when p_section='referrals' then f.id else c.id end as id,
        case when p_section='referrals' then jsonb_build_object(
          'id',f.id,'created_at',f.created_at,'created_by',f.created_by,'subject_ref',f.subject_ref,
          'contact_id',f.contact_id,'reason',f.reason,'destination',f.destination)
        else jsonb_build_object(
          'id',c.id,'created_at',c.created_at,'created_by',c.created_by,'subject_ref',c.subject_ref,
          'message',c.message,'channel',c.channel)
          || case when p_section='inbox' then jsonb_build_object('referral_id',f.id,'destination',f.destination)
                  else '{}'::jsonb end
        end as item
      from core.support_contact c
      left join core.referral f on f.contact_id=c.id
      where c.instance_id=p.instance_id and c.partner_id=p.id and c.subject_ref=e.id
        and (p_section='inbox' or c.created_at between r.window_start and r.window_end)
        and (p_section<>'referrals' or f.created_at between r.window_start and r.window_end)
        and (p_after is null or (case when p_section='referrals' then f.id else c.id end) collate "C" > p_after)
      order by (case when p_section='referrals' then f.id else c.id end) collate "C"
      limit p_limit + 1
    ) page
  )
  from core.partner p
  join core.entity e on e.partner_id=p.id and e.id=p_subject and e.type='business'
  join core.api_token t on t.id=p_reader and t.instance_id=p.instance_id
  left join core.exam_request r on r.id=p_request and r.status='pending' and r.scope='full'
    and r.instance_id=p.instance_id and r.partner_id=p.id and r.subject_ref=e.id
  where p.id=p_partner and p.instance_id=p_instance and p.status='active'
    and t.partner_id is null and t.status='active' and (t.expires_at is null or t.expires_at>now())
    and p_limit between 1 and 200
    and ((p_section='inbox' and p_request is null and t.actor_type='pynthia_ops' and cardinality(t.roles)=0)
      or (p_section in ('contacts','referrals') and r.id is not null
        and ((t.actor_type='cu_admin' and 'bsa_officer'=any(t.roles))
          or (t.actor_type='pynthia_ops' and 'bsa_investigator'=any(t.roles)))))
$$;
