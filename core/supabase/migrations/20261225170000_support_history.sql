-- Partner submissions and internal handoffs are separate, immutable receipts.
-- No caller supplies a time, channel, destination or receipt identifier.
create table "core"."support_contact" (
  "id" text primary key default ('contact_' || gen_random_uuid()),
  "partner_id" text not null references core.partner(id),
  "instance_id" text not null,
  "subject_ref" text not null references core.entity(id),
  "created_by" text not null references core.api_token(id),
  "created_at" timestamptz not null,
  "message" text not null check (length(message) <= 4000 and message ~ '[^[:space:]]'),
  "channel" text not null default 'in_app' check ("channel" in ('in_app')),
  "code" text not null check (code='support_contact.received'),
  "provenance" text not null check (provenance in ('production','demo')),
  "request_key" text not null,
  unique (created_by, request_key),
  unique (instance_id, partner_id, subject_ref, id)
);

create table "core"."referral" (
  "id" text primary key default ('ref_' || gen_random_uuid()),
  "partner_id" text not null references core.partner(id),
  "instance_id" text not null,
  "subject_ref" text not null references core.entity(id),
  "created_by" text not null references core.api_token(id),
  "created_at" timestamptz not null,
  "contact_id" text not null unique,
  "reason" text not null check (length(reason) <= 4000 and reason ~ '[^[:space:]]'),
  "destination" text not null default 'tfe_compliance' check ("destination" in ('tfe_compliance')),
  "code" text not null check (code='referral.created'),
  "provenance" text not null check (provenance in ('production','demo')),
  "request_key" text not null,
  unique (created_by, request_key),
  foreign key (instance_id, partner_id, subject_ref, contact_id)
    references core.support_contact(instance_id, partner_id, subject_ref, id)
);
create index referral_business on core.referral(instance_id, partner_id, subject_ref, id);

alter table core.support_contact enable row level security;
alter table core.referral enable row level security;
revoke all on core.support_contact, core.referral from public, anon, authenticated, service_role;
grant select, insert (partner_id,instance_id,subject_ref,created_by,message,code,provenance,request_key)
  on core.support_contact to service_role;
grant select, insert (partner_id,instance_id,subject_ref,created_by,contact_id,reason,code,provenance,request_key)
  on core.referral to service_role;

-- Verify the writer and current owner again under lock. A foreign contact
-- must fail before checking uniqueness, even if it already has a referral.
create function core.validate_support_record() returns trigger
  language plpgsql set search_path = '' as $$
begin
  perform 1 from core.api_token t
    join core.partner p on p.instance_id=t.instance_id
    join core.entity e on e.partner_id=p.id
    where t.id=new.created_by and t.instance_id=new.instance_id
      and t.status='active' and (t.expires_at is null or t.expires_at>clock_timestamp())
      and ((tg_table_name='support_contact' and t.actor_type='partner' and t.partner_id=p.id)
        or (tg_table_name='referral' and t.actor_type='pynthia_ops' and t.partner_id is null and cardinality(t.roles)=0))
      and p.id=new.partner_id and p.status='active'
      and e.id=new.subject_ref and e.type='business'
    for share of t,p,e;
  if not found then
    raise exception using errcode='P4004', message='business_unavailable';
  end if;
  if tg_table_name='referral' then
    perform 1 from core.support_contact c
      where c.instance_id=new.instance_id and c.partner_id=new.partner_id
        and c.subject_ref=new.subject_ref and c.id=new.contact_id;
    if not found then
      raise exception using errcode='P4004', message='contact_unavailable';
    end if;
  end if;
  new.created_at := clock_timestamp();
  return new;
end
$$;
create trigger validate_support_contact before insert on core.support_contact
  for each row execute function core.validate_support_record();
create trigger validate_referral before insert on core.referral
  for each row execute function core.validate_support_record();

-- Audit the source atomically. The private resource reference is the only
-- link. Neither the free text nor either party appears in the payload.
create function core.record_support_event() returns trigger
  language plpgsql set search_path = '' as $$
begin
  insert into core.event (id,code,type,resource_id,created_at,provenance,payload)
    values ('evt_' || gen_random_uuid(),new.code,tg_table_name,new.id,new.created_at,new.provenance,'{}'::jsonb);
  return new;
end
$$;
create trigger record_support_contact after insert on core.support_contact
  for each row execute function core.record_support_event();
create trigger record_referral after insert on core.referral
  for each row execute function core.record_support_event();
create trigger protect_support_event before update or delete on core.event
  for each row when (old.code in ('support_contact.received','referral.created'))
  execute function core.protect_exam_request_event();

-- Authorize the reader and select the page in one snapshot. NULL denotes
-- an unavailable subject or request. [] is an authorized empty page.
create function core.support_history(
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
  left join core.exam_request r on r.id=p_request and r.status='pending'
    and r.instance_id=p.instance_id and r.partner_id=p.id and r.subject_ref=e.id
  where p.id=p_partner and p.instance_id=p_instance and p.status='active'
    and t.partner_id is null and t.status='active' and (t.expires_at is null or t.expires_at>now())
    and p_limit between 1 and 200
    and ((p_section='inbox' and p_request is null and t.actor_type='pynthia_ops' and cardinality(t.roles)=0)
      or (p_section in ('contacts','referrals') and r.id is not null
        and ((t.actor_type='cu_admin' and 'bsa_officer'=any(t.roles))
          or (t.actor_type='pynthia_ops' and 'bsa_investigator'=any(t.roles)))))
$$;
revoke all on function core.support_history(text,text,text,text,text,text,text,integer)
  from public, anon, authenticated;
grant execute on function core.support_history(text,text,text,text,text,text,text,integer)
  to service_role;
