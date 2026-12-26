-- A summary and a working copy are different private objects. An incomplete
-- summary still has no deliverable, and keys for revisions 1/2 stay valid.
alter table core.exam_manifest drop constraint exam_manifest_revision,
  add constraint exam_manifest_revision check (revision in (1,3) or (revision=2 and document is null));

create table "core"."exam_working_copy" (
  "manifest_id" text primary key,
  "request_id" text not null,
  "manifest_sha256" text not null,
  "created_at" timestamptz not null default clock_timestamp(),
  "document" text not null,
  "sha256" text not null check (sha256=encode(sha256(convert_to(document,'UTF8')),'hex')),
  check ((document::jsonb#>>'{request,id}') is not distinct from request_id),
  foreign key (request_id,manifest_id,manifest_sha256) references core.exam_manifest(request_id,id,sha256),
  unique (request_id,manifest_id,sha256)
);
alter table core.exam_working_copy enable row level security;
revoke all on core.exam_working_copy from public,anon,authenticated,service_role;
grant select on core.exam_working_copy to service_role;
alter table "core"."exam_access" drop constraint exam_access_action_check,
  add column "copy_sha256" text,
  add check (action in ('inspect','review','release','download','working_copy')),
  add check ((action='working_copy')=(copy_sha256 is not null)),
  add foreign key (request_id,manifest_id,copy_sha256)
    references core.exam_working_copy(request_id,manifest_id,sha256);

-- A single snapshot, without REST pagination. Never infer ownership from
-- alert descriptions or customer names. No raw vendor, beneficiary,
-- routing, account-number, investigation narrative or SAR decision fields.
create function core.exam_bundle_records(r core.exam_request)
  returns jsonb language sql stable set search_path='' set timezone='UTC' as $$
  with business as (
    select e.id,case when e.updated_at<=r.window_end then e.name end as name
    from core.entity e join core.partner p on p.id=e.partner_id
    where p.id=r.partner_id and p.instance_id=r.instance_id and e.id=r.subject_ref
      and e.type='business' and e.created_at<=r.window_end and r.provenance='demo' and r.scope='full'
  ), checks as (
    select v.id,v.created_at,v.status,v.ofac_result,
      case when pg_input_is_valid(v.provider_result,'jsonb') then v.provider_result::jsonb end as proof,
      nullif(trim(to_jsonb(v)->>'screening_reference'),'') as screening_ref
    from core.verification v join business on business.id=v.entity_id
    where v.provenance=r.provenance and v.created_at<=r.window_end and v.updated_at<=r.window_end
  ), identity_receipts as (
    select id,created_at,status,proof->>'id' as provider_reference from checks
    where status='approved' and jsonb_typeof(proof->'id')='string' and trim(proof->>'id')<>''
      and not proof ?| array['simulated','attested_by','skipped']
  ), screening as (
    select id,created_at,screening_ref,ofac_result from checks
    where status='approved' and screening_ref is not null and ofac_result='clear'
  ), decisions as (
    select o.id as account_id,o.approved_by,o.approved_at,o.reason
    from core.account_opening o join business on business.id=o.entity_id
    where o.partner_id=r.partner_id and o.provenance=r.provenance and o.status in ('approved','open')
      and o.created_at<=r.window_end and o.approved_at between o.created_at and r.window_end
  ), accounts as (
    select a.id from core.account a join business on business.id=a.entity_id
    where a.partner_id=r.partner_id and a.created_at<=r.window_end
  ), movements as (
    -- On mutable sources a later edit cannot be passed off as the state at filing.
    select 'wire_transfer' as kind,w.id::text as id,a.id as account_id,w.amount as amount_cents,
      case when w.updated_at<=r.window_end then w.status end as status,w.created_at,w.updated_at
    from core.wire_transfer w join accounts a on a.id=w.originator->>'account_id'
    where w.partner_id=r.partner_id and w.created_at<=r.window_end
    union all
    select 'inbound_wire',i.id,a.id,i.amount_cents,
      case when i.credited_at>r.window_end then 'posting' when i.returned_at>r.window_end then 'in_review'
           else i.status end,i.created_at,
      greatest(i.created_at,case when i.credited_at<=r.window_end then i.credited_at end,
        case when i.returned_at<=r.window_end then i.returned_at end)
    from core.inbound_wire i join accounts a on a.id=i.account_id
    where i.partner_id=r.partner_id and i.entity_id=r.subject_ref and i.provenance=r.provenance
      and i.created_at<=r.window_end
    union all
    select 'ach_transfer',t.id::text,a.id,t.amount,case when t.updated_at<=r.window_end then t.status end,
      t.created_at,t.updated_at
    from core.ach_transfer t join accounts a on a.id=t.originator->>'account_id'
    where t.partner_id=r.partner_id and t.created_at<=r.window_end
    union all
    select 'transfer',t.id,a.id,t.amount,case when t.updated_at<=r.window_end then t.status end,
      t.created_at,t.updated_at
    from core.transfer t join accounts a on a.id in (t.originator->>'account_id',t.beneficiary->>'account_id')
    where t.partner_id=r.partner_id and t.created_at<=r.window_end
    union all
    select 'card_authorization',c.id::text,a.id,c.amount,case when c.updated_at<=r.window_end then c.status end,
      c.created_at,c.updated_at
    from core.card_authorization c join accounts a on a.id=c.originator->>'account_id'
    where c.partner_id=r.partner_id and c.created_at<=r.window_end
  ), verified as (
    -- Earlier payment tables do not carry provenance. Require a dated
    -- demo event on the same resource in addition to account ownership.
    select m.* from movements m where m.kind='inbound_wire' or exists (
      select from core.event e where e.resource_type=m.kind and e.resource_id in (m.kind||':'||m.id,m.id)
        and e.created_at<=r.window_end and e.provenance=r.provenance
    )
  ), linked as (
    select distinct m.kind,m.id as payment_id,b.id,b.alert_type,b.created_at,
      case when b.triaged_at>r.window_end then 'open' else b.status end as status,
      case when b.triaged_at<=r.window_end then b.triaged_at end as triaged_at,
      c.id as case_id,c.opened_at,
      case when c.decided_at<=r.window_end then c.decided_at end as closed_at
    from verified m join core.event e on e.resource_type=m.kind and e.resource_id=m.kind||':'||m.id
      and e.code='bsa_alert.created' and e.provenance=r.provenance and e.created_at<=r.window_end
    join core.bsa_alert b on b.event_id=e.id and b.provenance=r.provenance and b.created_at<=r.window_end
    left join core."case" c on c.alert_id=b.id and c.id=b.case_id and c.provenance=r.provenance
      and c.created_at<=r.window_end and c.opened_at<=r.window_end and b.triaged_at<=r.window_end
  ), payments as (
    select m.kind,m.id,m.account_id,m.amount_cents,m.status,m.created_at,
      m.created_at<r.window_start as older
    from verified m
    where m.created_at>=r.window_start or m.updated_at between r.window_start and r.window_end
      or m.status in ('pending_approval','submitted','return_requested','posting','in_review','authorized','held')
      or exists (select from linked l where l.payment_id=m.id and l.kind=m.kind and (
        l.status='open' or l.created_at>=r.window_start or l.triaged_at>=r.window_start
        or l.opened_at>=r.window_start or l.closed_at>=r.window_start
        or (l.case_id is not null and l.closed_at is null)))
  ), alerts as (
    select l.*,case when l.kind in ('wire_transfer','inbound_wire') then l.payment_id end as wire_id,
      l.created_at<r.window_start as older
    from linked l where exists (select from payments m where m.kind=l.kind and m.id=l.payment_id)
  ), contacts as (
    select c.id,c.created_at,c.created_by,c.subject_ref,c.message,c.channel
    from core.support_contact c join business on business.id=c.subject_ref
    where c.instance_id=r.instance_id and c.partner_id=r.partner_id and c.provenance=r.provenance
      and c.created_at<=r.window_end and (c.created_at>=r.window_start or exists (
        select from core.referral f where f.contact_id=c.id and f.provenance=r.provenance
          and f.created_at between r.window_start and r.window_end))
  ), referrals as (
    select f.id,f.created_at,f.created_by,f.subject_ref,f.contact_id,f.reason,f.destination
    from contacts c join core.referral f on f.contact_id=c.id
    where f.provenance=r.provenance and f.created_at between r.window_start and r.window_end
  )
  select jsonb_build_object(
    'request',jsonb_build_object('id',r.id,'scope',r.scope,'subject_ref',r.subject_ref,
      'requested_for',r.requested_for,'requested_by',r.requested_by,'requested_at',r.requested_at,
      'window_days',r.window_days,'window_start',r.window_start,'window_end',r.window_end),
    'client_file',jsonb_build_object('entity_id',business.id,'name',business.name,
      'verifications',coalesce((select jsonb_agg(i order by i.created_at,i.id) from identity_receipts i),'[]'),
      'screening',coalesce((select jsonb_agg(s order by s.created_at,s.id) from screening s),'[]')),
    'account_decisions',coalesce((select jsonb_agg(d order by d.approved_at,d.account_id) from decisions d),'[]'),
    'payments',coalesce((select jsonb_agg(p order by p.created_at,p.kind,p.id,p.account_id) from payments p),'[]'),
    'alerts',coalesce((select jsonb_agg(a order by a.created_at,a.id) from alerts a),'[]'),
    'support_contacts',coalesce((select jsonb_agg(c order by c.created_at,c.id) from contacts c),'[]'),
    'referrals',coalesce((select jsonb_agg(f order by f.created_at,f.id) from referrals f),'[]'),
    'ai_conversations',null)
  from business
$$;
revoke all on function core.exam_bundle_records(core.exam_request) from public,anon,authenticated,service_role;

-- Derive the inventory and the visible gaps from exactly the selected rows.
-- Coverage is a separate decision from presence. Win has no pilot source.
-- There is no input for a caller to certify a source or override a gap.
create function core.assemble_exam_bundle(r core.exam_request)
  returns core.exam_manifest language plpgsql set search_path='' set timezone='UTC' as $$
declare
  records jsonb := core.exam_bundle_records(r);
  findings jsonb;
  missing text[];
  document text;
  m core.exam_manifest;
begin
  if records is null then raise exception using errcode='P4009', message='missing_business'; end if;
  with inventory(section,n,detail) as (
    values
      ('entity',case when records#>>'{client_file,name}' is not null then 1 else 0 end,
        'Business record with a name at filing.'),
      ('identity',jsonb_array_length(records#>'{client_file,verifications}'),
        'Independent company verification receipts. Attempts do not qualify.'),
      ('screening',jsonb_array_length(records#>'{client_file,screening}'),
        'Independent screening receipts with a clear result.'),
      ('account_decisions',jsonb_array_length(records->'account_decisions'),
        'Approved openings at filing. Other decisions remain unchecked.'),
      ('payments',jsonb_array_length(records->'payments'),
        'Account-linked movements with dated demo evidence. Other payment history remains unchecked.'),
      ('alerts',jsonb_array_length(records->'alerts'),
        'Payment-linked alerts. Other alerts remain unchecked.'),
      ('support_contacts',jsonb_array_length(records->'support_contacts'),
        'Written questions, including earlier questions referred in the period. Other channels remain unchecked.'),
      ('referrals',jsonb_array_length(records->'referrals'),
        'Related referrals in the period. Other referrals remain unchecked.')
  )
  select jsonb_object_agg(section,jsonb_build_object(
      'status',case when n>0 then 'available' else 'missing' end,'count',n,'detail',detail))
    || jsonb_build_object(
      'ai_conversations',jsonb_build_object('status','unavailable','count',null,
        'detail','Win conversation history is unavailable for inspection.'),
      'older_activity',jsonb_build_object('status','unchecked','count',null,
        'detail','Older open and linked payments, alerts and questions checked within supported sources only.'))
    into findings from inventory;

  -- Never treat a nonempty collection as proof of full coverage. Until
  -- client evidence and source coverage are verified the file stays private.
  missing := array(select k from jsonb_each(findings) s(k,v) where v->>'status'<>'available' order by k);
  if missing && array['entity','identity','screening'] then
    missing := array_prepend('client_file',missing);
  end if;
  document := (records || jsonb_build_object('complete',cardinality(missing)=0,'missing',missing))::text;
  insert into core.exam_manifest(request_id,instance_id,partner_id,subject_ref,provenance,
    revision,findings,missing,document,sha256)
  values(r.id,r.instance_id,r.partner_id,r.subject_ref,r.provenance,3,findings,missing,
    case when cardinality(missing)=0 then document end,
    encode(sha256(convert_to(case when cardinality(missing)=0 then document else findings::text end,'UTF8')),'hex'))
  returning * into m;
  insert into core.exam_working_copy(request_id,manifest_id,manifest_sha256,document,sha256)
    values(r.id,m.id,m.sha256,document,encode(sha256(convert_to(document,'UTF8')),'hex'));
  return m;
end
$$;
revoke all on function core.assemble_exam_bundle(core.exam_request) from public,anon,authenticated,service_role;

-- A reviewed full request requires the same text and digest in both
-- stores, no gaps and explicit coverage for every source. Older summaries,
-- a partial working copy or a support document can never satisfy this.
create function core.require_exam_bundle() returns trigger
  language plpgsql set search_path='' set timezone='UTC' as $$
begin
  if new.scope='full' and new.status<>'pending' and not exists (
    select from core.exam_manifest m join core.exam_working_copy c
      on c.manifest_id=m.id and c.request_id=m.request_id and c.sha256=m.sha256 and c.document=m.document
    where m.request_id=new.id and m.id=new.manifest_id and m.sha256=new.sha256 and m.revision=3
      and m.subject_ref=new.subject_ref and m.partner_id=new.partner_id and m.instance_id=new.instance_id
      and m.provenance=new.provenance and m.missing='{}' and c.document::jsonb @>
        jsonb_build_object('complete',true,'missing','[]'::jsonb,'request',jsonb_build_object(
          'id',new.id,'scope',new.scope,'subject_ref',new.subject_ref,'requested_by',new.requested_by,
          'requested_for',new.requested_for,'requested_at',new.requested_at,'window_days',new.window_days,
          'window_start',new.window_start,'window_end',new.window_end))
      and c.document::jsonb#>>'{client_file,entity_id}'=new.subject_ref
      and jsonb_array_length(c.document::jsonb#>'{client_file,verifications}')>0
      and jsonb_array_length(c.document::jsonb#>'{client_file,screening}')>0
      and not exists (select from unnest(array['entity','identity','screening','account_decisions','payments',
        'alerts','support_contacts','referrals','ai_conversations','older_activity']) s
        where m.findings->s->>'status' is distinct from 'available')
      and not exists (select from unnest(array['account_decisions','payments','alerts','support_contacts',
        'referrals','ai_conversations']) s where coalesce(jsonb_array_length(c.document::jsonb->s),0)=0)
      and exists (select from core.exam_access a where a.request_id=new.id and a.manifest_id=m.id
        and a.actor_id=new.reviewed_by and a.action='working_copy' and a.copy_sha256=m.sha256)
  ) then raise exception using errcode='P4009', message='incomplete_file'; end if;
  return new;
end
$$;
revoke all on function core.require_exam_bundle() from public,anon,authenticated,service_role;
create trigger require_exam_bundle before update on core.exam_request
  for each row execute function core.require_exam_bundle();
alter table core.exam_request drop constraint exam_request_check2,
  add constraint exam_reviewed_file check (
    (status='pending' and num_nonnulls(manifest_id,sha256,reviewed_by,reviewed_at)=0)
    or (status<>'pending' and provenance='demo' and reviewed_by<>requested_by
      and num_nonnulls(manifest_id,sha256,reviewed_by,reviewed_at)=4 and reviewed_at>=requested_at));

-- A per-filing lock serializes inspection, review and delivery. A decision,
-- its timing, the original private receipt and its log commit together.
-- The service role cannot update the filing or write these tables directly.
create or replace function core.access_exam_file(
  p_actor text, p_instance text, p_partner text, p_subject text, p_request text,
  p_action text, p_key text, p_manifest text, p_sha256 text
) returns jsonb language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare
  r core.exam_request;
  m core.exam_manifest;
  prior core.exam_access;
  working core.exam_working_copy;
  receipt jsonb;
  stamp timestamptz;
  replay boolean := false;
begin
  if p_action is null or p_action not in ('inspect','working_copy','review','release','download')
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

  select * into prior from core.exam_access where actor_id=p_actor and request_key=p_key;
  if found then
    if prior.request_id<>r.id or prior.action<>p_action
      or (p_manifest is not null and prior.manifest_id<>p_manifest) then
      raise exception using errcode='P4009', message='key_reused';
    end if;
    replay := true;
  end if;

  -- A fresh full inspection uses the new inventory. Explicit reads and
  -- repeated keys continue to identify exactly the prior snapshot.
  select * into m from core.exam_manifest where request_id=r.id
    and case when replay then id=prior.manifest_id
             when p_manifest is not null then id=p_manifest
             when r.scope='full' then revision=3
             else revision=1 end;
  if not found then
    if replay or p_action<>'inspect' or p_manifest is not null or r.status<>'pending' then
      raise exception using errcode='P4009', message='inspection_required';
    end if;
    if r.scope='full' then
      m := core.assemble_exam_bundle(r);
    else
      m := core.assemble_exam_file(r);
    end if;
  end if;
  if row(m.instance_id,m.partner_id,m.subject_ref,m.provenance)
      is distinct from row(r.instance_id,r.partner_id,r.subject_ref,r.provenance)
    or (p_manifest is not null and p_manifest<>m.id)
    or (p_action in ('review','release') and (p_manifest is null or p_sha256 is distinct from m.sha256))
    or (p_action in ('review','release','download') and (m.document is null or
      (r.scope='full' and m.revision<>3)))
    or (p_action in ('release','download') and row(r.manifest_id,r.sha256) is distinct from row(m.id,m.sha256))
  then raise exception using errcode='P4009', message='wrong_file'; end if;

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
      'document',m.document);
    if m.revision=3 then
      receipt := receipt || jsonb_build_object('has_working_copy',true);
    end if;
    if m.revision>=2 then
      -- Existing clients display string summaries keyed by missing section.
      receipt := receipt || jsonb_build_object('sources',m.findings,'findings',
        (select jsonb_object_agg(k,v->>'detail') from jsonb_each(m.findings) s(k,v))
          || case when 'client_file'=any(m.missing)
            then jsonb_build_object('client_file','Complete client evidence has not been established.')
            else '{}'::jsonb end);
    else
      receipt := receipt || jsonb_build_object('findings',m.findings);
    end if;
  when 'working_copy' then
    if r.scope<>'full' or r.status<>'pending' or m.revision<>3 or p_manifest is null or not exists(
      select from core.exam_access where request_id=r.id and action='inspect' and actor_id=p_actor
        and manifest_id=m.id and sha256=m.sha256
    ) then raise exception using errcode='P4009', message='inspection_required'; end if;
    select * into working from core.exam_working_copy
      where request_id=r.id and manifest_id=m.id and manifest_sha256=m.sha256;
    if not found then raise exception using errcode='P4009', message='copy_unavailable'; end if;
    receipt := receipt || jsonb_build_object('sha256',working.sha256,'document',working.document);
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
    action,actor_id,requested_by,purpose,manifest_id,sha256,request_key,copy_sha256)
  values(r.id,r.instance_id,r.partner_id,r.subject_ref,r.provenance,stamp,
    p_action,p_actor,r.requested_by,r.requested_for,m.id,m.sha256,case when not replay then p_key end,working.sha256);
  return jsonb_build_object('body',receipt,'replay',replay);
end
$$;
revoke all on function core.access_exam_file(text,text,text,text,text,text,text,text,text)
  from public,anon,authenticated;
grant execute on function core.access_exam_file(text,text,text,text,text,text,text,text,text)
  to service_role;
