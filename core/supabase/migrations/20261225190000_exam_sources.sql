-- A first-generation full summary may already have been read. Its ID,
-- digest and every access entry must keep identifying the original text.
-- A support filing still has just one snapshot, always revision one.
alter table core.exam_manifest
  add column revision smallint not null default 1,
  add constraint exam_manifest_revision check (revision=1 or (revision=2 and document is null)),
  drop constraint exam_manifest_request_id_key,
  add unique (request_id,revision);

-- Count only records at the filing cutoff. Operational activity uses
-- the requested window. The business and its prerequisites may predate
-- it. One snapshot, no REST page limits and no raw provider data returned.
create function core.exam_sources(r core.exam_request)
  returns jsonb language sql stable set search_path='' as $$
  with checks as (
    select case when pg_input_is_valid(v.provider_result,'jsonb')
                then v.provider_result::jsonb end as proof,
           -- An OFAC result alone is not an independent screening receipt.
           -- Current verification rows do not carry a screening reference.
           nullif(trim(to_jsonb(v)->>'screening_reference'),'') as screening_ref,
           v.ofac_result
    from core.verification v
    where v.entity_id=r.subject_ref and v.provenance=r.provenance
      and v.created_at<=r.window_end and v.updated_at<=r.window_end and v.status='approved'
  ), orders as (
    select w.id from core.wire_transfer w join core.account a on a.id=w.originator->>'account_id'
    where w.partner_id=r.partner_id and a.partner_id=r.partner_id and a.entity_id=r.subject_ref
      and a.created_at<=r.window_end and w.created_at between r.window_start and r.window_end
  ), contacts as (
    select c.id from core.support_contact c
    where c.instance_id=r.instance_id and c.partner_id=r.partner_id and c.subject_ref=r.subject_ref
      and c.provenance=r.provenance and c.created_at between r.window_start and r.window_end
  ), inventory(section,n,detail) as (
    values
      ('entity',(select count(*) from core.entity e where e.id=r.subject_ref and e.partner_id=r.partner_id
        and e.type='business' and e.created_at<=r.window_end),'Business record at filing.'),
      ('identity',(select count(*) from checks where jsonb_typeof(proof->'id')='string'
        and trim(proof->>'id')<>'' and not proof ?| array['simulated','attested_by','skipped']),
        'Independent company verification receipts. A recorded attempt alone does not qualify.'),
      ('screening',(select count(*) from checks where screening_ref is not null and ofac_result='clear'),
        'Independent screening receipts with a clear result.'),
      ('account_decisions',(select count(*) from core.account_opening o
        where o.entity_id=r.subject_ref and o.partner_id=r.partner_id and o.provenance=r.provenance
          and o.status in ('approved','open') and o.approved_at<=r.window_end),
        'Approved openings at filing. Other decisions remain unchecked.'),
      ('payments',(select count(*) from orders),
        'Outgoing wire orders in the period. Other payments remain unchecked.'),
      ('alerts',(select count(*) from orders o
        join core.event e on e.resource_id='wire_transfer:'||o.id and e.code='bsa_alert.created'
          and e.resource_type='wire_transfer' and e.provenance=r.provenance
          and e.created_at between r.window_start and r.window_end
        join core.bsa_alert b on b.event_id=e.id and b.provenance=r.provenance
          and b.created_at between r.window_start and r.window_end),
        'Linked alerts in the period. Other alerts remain unchecked.'),
      ('support_contacts',(select count(*) from contacts),
        'Written support contacts in the period. Other channels remain unchecked.'),
      ('referrals',(select count(*) from contacts c join core.referral f on f.contact_id=c.id
        where f.provenance=r.provenance and f.created_at between r.window_start and r.window_end),
        'Linked referrals in the period. Other referrals remain unchecked.')
  )
  select jsonb_object_agg(section,jsonb_build_object(
      'status',case when n>0 then 'available' else 'missing' end,'count',n,'detail',detail))
    || jsonb_build_object(
      'ai_conversations',jsonb_build_object('status','unavailable','count',null,
        'detail','Win conversation history is unavailable for inspection.'),
      'older_activity',jsonb_build_object('status','unchecked','count',null,
        'detail','Older open or connected activity remains unchecked.'))
  from inventory
$$;
revoke all on function core.exam_sources(core.exam_request) from public,anon,authenticated,service_role;

create or replace function core.assemble_exam_file(r core.exam_request)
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
  if r.scope='full' then
    findings := core.exam_sources(r);
    -- A list of receipts cannot establish completeness of the client file.
    missing := array['client_file'] || array(
      select k from jsonb_each(findings) s(k,v) where v->>'status'<>'available' order by k);
    insert into core.exam_manifest(request_id,instance_id,partner_id,subject_ref,provenance,
      revision,findings,missing,sha256)
    values(r.id,r.instance_id,r.partner_id,r.subject_ref,r.provenance,
      2,findings,missing,encode(sha256(convert_to(findings::text,'UTF8')),'hex'))
    returning * into m;
    return m;
  end if;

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

  if findings='{}' and r.scope='written_support' then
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
create or replace function core.access_exam_file(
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
             when r.scope='full' then revision=2
             else revision=1 end;
  if not found then
    if replay or p_action<>'inspect' or p_manifest is not null or r.status<>'pending' then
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
    if m.revision=2 then
      -- Existing clients display string summaries keyed by missing section.
      receipt := receipt || jsonb_build_object('sources',m.findings,'findings',
        (select jsonb_object_agg(k,v->>'detail') from jsonb_each(m.findings) s(k,v))
          || jsonb_build_object('client_file','Complete client evidence has not been established.'));
    else
      receipt := receipt || jsonb_build_object('findings',m.findings);
    end if;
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
