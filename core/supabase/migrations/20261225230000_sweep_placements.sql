-- Demo and post-pilot only. The end-of-day sweep for one signed account.
--
-- Blnk is the system of record for the money. These tables hold what the
-- customer signed, what a run planned and which ledger transactions Blnk
-- confirmed. No row here can move or invent a balance.
--
-- Money path: operating -> the account's own clearing balance (one debit),
-- then clearing -> one balance per program bank. A crash between the two
-- leaves the money in clearing, still counted as the customer's, and the same
-- run finishes it. Every posting has a fixed reference, so repeating it can
-- never post twice.

create table "core"."sweep_disclosure" (
  "version" text primary key,
  "text" text not null check (length(btrim(text)) > 0),
  "current" boolean not null,
  "published_at" timestamptz not null default clock_timestamp()
);
create unique index sweep_disclosure_current on core.sweep_disclosure(current) where current;

create table "core"."sweep_disclosure_bank" (
  "disclosure_version" text not null references core.sweep_disclosure(version),
  "program_bank" text not null,
  "position" integer not null check (position > 0),
  "name" text not null,
  "amount_limit_cents" bigint not null check (amount_limit_cents > 0),
  primary key (disclosure_version,program_bank),
  unique (disclosure_version,position)
);

create table "core"."sweep_enrollment" (
  "id" text primary key default 'swe_'||gen_random_uuid(),
  "account_id" text not null unique references core.sweep_mandate(account_id),
  "disclosure_version" text not null references core.sweep_disclosure(version),
  "disclosure_sha256" text not null,
  "target_balance_cents" bigint not null check (target_balance_cents >= 0),
  "signed_by" text not null references core.entity(id),
  "session_id" text not null references core.sweep_session(id),
  "signed_at" timestamptz not null default clock_timestamp(),
  unique (id,disclosure_version)
);

create table "core"."sweep_exclusion" (
  "enrollment_id" text not null,
  "disclosure_version" text not null,
  "program_bank" text not null,
  "reason" text not null check (length(btrim(reason)) between 1 and 1024),
  "excluded_by" text not null references core.entity(id),
  "session_id" text not null references core.sweep_session(id),
  "excluded_at" timestamptz not null default clock_timestamp(),
  primary key (enrollment_id,program_bank),
  foreign key (enrollment_id,disclosure_version) references core.sweep_enrollment(id,disclosure_version),
  foreign key (disclosure_version,program_bank) references core.sweep_disclosure_bank(disclosure_version,program_bank)
);

-- purpose is 'clearing' or a program bank. One ledger balance each, so a later
-- reconciliation or return can read a bank's position from the ledger itself.
create table "core"."sweep_balance" (
  "account_id" text not null references core.account(id),
  "purpose" text not null,
  "blnk_balance_id" text not null unique,
  "created_at" timestamptz not null default clock_timestamp(),
  primary key (account_id,purpose)
);

create table "core"."sweep_run" (
  "id" text primary key default 'swr_'||gen_random_uuid(),
  "account_id" text not null references core.account(id),
  "enrollment_id" text not null references core.sweep_enrollment(id),
  "as_of" date not null,
  "amount_cents" bigint not null check (amount_cents > 0),
  "available_cents" bigint not null,
  "status" text not null default 'posting' check (status in ('posting','posted','refused')),
  "started_by" text not null references core.api_token(id),
  "created_at" timestamptz not null default clock_timestamp(),
  "lease" uuid not null,
  "lease_until" timestamptz not null,
  "transaction_id" text unique,
  "posted_by" text references core.api_token(id),
  "posted_at" timestamptz,
  "provenance" text not null default 'demo' check (provenance = 'demo'),
  check ((status = 'posted') = (posted_at is not null) and (posted_at is null) = (posted_by is null)),
  check (status <> 'posted' or transaction_id is not null),
  check (status <> 'refused' or transaction_id is null)
);
-- One run per account and date, and never two unfinished runs. A run Blnk
-- refused before any money moved does not use up the date.
create unique index sweep_run_date on core.sweep_run(account_id,as_of) where status <> 'refused';
create unique index sweep_run_unfinished on core.sweep_run(account_id) where status = 'posting';

create table "core"."sweep_placement" (
  "id" text primary key default 'swp_'||gen_random_uuid(),
  "run_id" text not null references core.sweep_run(id),
  "disclosure_version" text not null,
  "program_bank" text not null,
  "amount_cents" bigint not null check (amount_cents > 0),
  unique (run_id,program_bank),
  foreign key (disclosure_version,program_bank) references core.sweep_disclosure_bank(disclosure_version,program_bank)
);
comment on table core.sweep_placement is 'What a run allots. Proof that it posted is the matching sweep_ledger_entry.';

-- One row per Blnk transaction, written only after it reads back APPLIED. The
-- other side of every row is the account's clearing balance, which nets to
-- zero once the run is posted.
create table "core"."sweep_ledger_entry" (
  "id" text primary key default 'sle_'||gen_random_uuid(),
  "run_id" text not null references core.sweep_run(id),
  "account_id" text not null references core.account(id),
  "program_bank" text,
  "direction" text not null check (direction in ('debit','credit')),
  "amount_cents" bigint not null check (amount_cents > 0),
  "transaction_id" text not null unique,
  "posted_at" timestamptz not null default clock_timestamp(),
  "provenance" text not null default 'demo' check (provenance = 'demo')
);
create unique index sweep_entry_once on core.sweep_ledger_entry(run_id,coalesce(program_bank,''),direction);
create index sweep_entry_position on core.sweep_ledger_entry(account_id,program_bank);

alter table core.sweep_disclosure enable row level security;
alter table core.sweep_disclosure_bank enable row level security;
alter table core.sweep_enrollment enable row level security;
alter table core.sweep_exclusion enable row level security;
alter table core.sweep_balance enable row level security;
alter table core.sweep_run enable row level security;
alter table core.sweep_placement enable row level security;
alter table core.sweep_ledger_entry enable row level security;
revoke all on core.sweep_disclosure,core.sweep_disclosure_bank,core.sweep_enrollment,core.sweep_exclusion,
  core.sweep_balance,core.sweep_run,core.sweep_placement,core.sweep_ledger_entry
  from public,anon,authenticated,service_role;
-- Evidence reads only. Every write goes through a function below.
grant select on core.sweep_run,core.sweep_placement,core.sweep_ledger_entry to service_role;

insert into core.sweep_disclosure(version,current,text) values ('sweep-demo-2026-12-25',true,
'Example sweep disclosure for a post-pilot demo. These terms are illustrative and have not been approved by a bank or by counsel.

What happens. At the end of the day the bank keeps the target amount you choose in your operating account and records the rest at the program banks listed with this disclosure, up to the limit shown for each one. Program Bank 1 to Program Bank 25 are invented examples. There is no agreement with any actual bank, no money leaves the demo ledger, and nothing here is a statement that your deposits are insured.

How FDIC insurance works. The FDIC limit applies per depositor, per bank, per ownership category. All the deposits your company holds at the same bank in the same ownership category are combined and count together toward one limit, including deposits you opened there yourself. If you already have deposits at a program bank, you can exclude it. The bank and TFE do not know about your other deposits and will not exclude a bank for you.

When the money comes back. In this example, money you need is returned to your operating account the same business day when the request arrives before a 2:00 p.m. Eastern Time cutoff, and the next business day after that. The cutoff and timing are examples and no return has been built yet.

Who does what. The bank runs the sweep and applies these limits and your exclusions. TFE is not a bank and does not provide insurance. TFE cannot move this money, choose the program banks or sign for you.');

insert into core.sweep_disclosure_bank(disclosure_version,program_bank,position,name,amount_limit_cents)
  select 'sweep-demo-2026-12-25','program_bank_'||n,n,'Program Bank '||n,24000000 from generate_series(1,25) n;

-- What was published and signed stays as it was. Only the current flag moves.
create function core.keep_sweep_evidence() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='UPDATE' and tg_table_name='sweep_disclosure'
    and to_jsonb(old)-'current' = to_jsonb(new)-'current' then return new; end if;
  raise exception using errcode='P4009',message='immutable_sweep_evidence';
end
$$;
revoke all on function core.keep_sweep_evidence() from public,anon,authenticated,service_role;
create trigger keep_sweep_evidence before update or delete on core.sweep_disclosure
  for each row execute function core.keep_sweep_evidence();
create trigger keep_sweep_evidence before update or delete on core.sweep_disclosure_bank
  for each row execute function core.keep_sweep_evidence();
create trigger keep_sweep_evidence before update or delete on core.sweep_enrollment
  for each row execute function core.keep_sweep_evidence();
create trigger keep_sweep_evidence before update or delete on core.sweep_exclusion
  for each row execute function core.keep_sweep_evidence();
create trigger keep_sweep_evidence before update or delete on core.sweep_placement
  for each row execute function core.keep_sweep_evidence();
create trigger keep_sweep_evidence before update or delete on core.sweep_ledger_entry
  for each row execute function core.keep_sweep_evidence();

------------------------------------------------------------ private helpers

-- sweep_eligible is the access rule and covers account and institution
-- freezes. Money also stops for a sanctions hold on the owner or safe mode,
-- as on every other rail.
create function core.sweep_movable(p_account text,p_instance text)
returns boolean language sql stable set search_path = '' as $$
  select exists (select from core.sweep_eligible(p_account,p_instance) b
    where not exists (select from core.ofac_screen s where s.subject_kind='entity' and s.subject_ref=b.entity_id
      and s.hold_placed_at is not null and s.hold_released_at is null))
    and not exists (select from core.safe_mode where status='active')
$$;

-- Net confirmed position at one program bank. A later return is a debit.
create function core.sweep_placed(p_account text,p_bank text)
returns bigint language sql stable set search_path = '' as $$
  select coalesce(sum(case direction when 'credit' then amount_cents else -amount_cents end),0)::bigint
  from core.sweep_ledger_entry where account_id=p_account and program_bank=p_bank
$$;

-- The public event feed gets progress and amounts, never a reason or signer.
create function core.sweep_event(p_id text,p_event jsonb,p_type text,p_resource text,p_account text,p_payload jsonb)
returns void language sql volatile set search_path = '' as $$
  insert into core.event(id,code,type,resource_type,resource_id,created_at,entity_hash,provenance,payload)
  select p_id,p_event->>'code',p_type,p_type,p_type||':'||p_resource,clock_timestamp(),
    (select o.entity_hash from core.account_opening o where o.id=p_account),'demo',p_payload
  on conflict (id) do nothing
$$;

create function core.sweep_run_json(r core.sweep_run)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id',r.id,'account_id',r.account_id,'as_of',r.as_of,'status',r.status,
    'amount_cents',r.amount_cents,'transaction_id',r.transaction_id,'posted_at',r.posted_at)
$$;
revoke all on function core.sweep_movable(text,text),core.sweep_placed(text,text),
  core.sweep_event(text,jsonb,text,text,text,jsonb),core.sweep_run_json(core.sweep_run)
  from public,anon,authenticated,service_role;

------------------------------------------------------------ customer actions

create function core.sign_sweep_enrollment(p_hash text,p_instance text,p_account text,p_target bigint,
  p_version text,p_event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s record;
  e core.sweep_enrollment;
  fresh boolean := false;
begin
  select * into s from core.current_sweep_session(p_hash,p_instance);
  if not found or s.account_id is distinct from p_account or s.role<>'administrator' then return null; end if;
  perform 1 from core.account where id=p_account for update;
  select * into e from core.sweep_enrollment where account_id=p_account;
  if not found then
    insert into core.sweep_enrollment(account_id,disclosure_version,disclosure_sha256,target_balance_cents,signed_by,session_id)
      select p_account,d.version,encode(sha256(convert_to(jsonb_build_object('text',d.text,'banks',
          (select jsonb_agg(jsonb_build_array(b.program_bank,b.name,b.amount_limit_cents) order by b.position)
           from core.sweep_disclosure_bank b where b.disclosure_version=d.version))::text,'UTF8')),'hex'),
        p_target,s.person_entity_id,s.session_id
      from core.sweep_disclosure d where d.version=p_version and d.current
      returning * into e;
    if not found then raise exception using errcode='P4003',message='sweep_disclosure_changed'; end if;
    fresh := true;
    perform core.sweep_event('evt_'||e.id||'_signed',p_event,'sweep_enrollment',e.id,p_account,
      jsonb_build_object('disclosure_version',e.disclosure_version));
  elsif e.signed_by<>s.person_entity_id or e.disclosure_version<>p_version or e.target_balance_cents<>p_target then
    raise exception using errcode='P4009',message='sweep_already_signed';
  end if;
  return jsonb_build_object('fresh',fresh,'id',e.id,'account_id',e.account_id,'target_balance_cents',e.target_balance_cents,
    'disclosure_version',e.disclosure_version,'signed_by',e.signed_by,'signed_at',e.signed_at);
end
$$;

-- Locks the instruction, as a starting run does. A run therefore either sees
-- the exclusion or finishes first. It can never place at a bank after its
-- exclusion was recorded.
create function core.exclude_sweep_bank(p_hash text,p_instance text,p_enrollment text,p_bank text,
  p_reason text,p_event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s record;
  e core.sweep_enrollment;
  x core.sweep_exclusion;
  fresh boolean := false;
begin
  select * into s from core.current_sweep_session(p_hash,p_instance);
  if not found or s.role<>'administrator' then return null; end if;
  select * into e from core.sweep_enrollment where id=p_enrollment and account_id=s.account_id
    and signed_by=s.person_entity_id for update;
  if not found then return null; end if;
  select * into x from core.sweep_exclusion where enrollment_id=e.id and program_bank=p_bank;
  if not found then
    if not exists (select from core.sweep_disclosure_bank b
      where b.disclosure_version=e.disclosure_version and b.program_bank=p_bank)
    then raise exception using errcode='P4003',message='unknown_program_bank'; end if;
    if exists (select from core.sweep_run where account_id=e.account_id and status='posting')
    then raise exception using errcode='P4010',message='sweep_run_in_progress'; end if;
    insert into core.sweep_exclusion(enrollment_id,disclosure_version,program_bank,reason,excluded_by,session_id)
      values(e.id,e.disclosure_version,p_bank,p_reason,s.person_entity_id,s.session_id) returning * into x;
    fresh := true;
    perform core.sweep_event('evt_'||e.id||'_exclusion_'||p_bank,p_event,'sweep_exclusion',e.id,e.account_id,'{}');
  elsif x.reason<>p_reason then
    raise exception using errcode='P4009',message='sweep_bank_already_excluded';
  end if;
  return jsonb_build_object('fresh',fresh,'program_bank',x.program_bank,'reason',x.reason,
    'excluded_by',x.excluded_by,'excluded_at',x.excluded_at);
end
$$;

-- The caller is either the session (p_hash) or the bank (p_actor). A freeze
-- suspends the session, while the bank can still read what was recorded.
-- blnk identifiers are for the handler and are not returned to a caller.
create function core.read_sweep(p_actor text,p_hash text,p_instance text,p_account text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('account_id',m.account_id,'entity_id',m.entity_id,
    'operating_ref',a.blnk_balance_id,
    'balances',coalesce((select jsonb_object_agg(b.purpose,b.blnk_balance_id) from core.sweep_balance b
      where b.account_id=m.account_id),'{}'::jsonb),
    'run',(select core.sweep_run_json(r) from core.sweep_run r where r.account_id=m.account_id and r.status<>'refused'
      order by r.created_at desc limit 1),
    'credited_cents',(select coalesce(sum(l.amount_cents),0) from core.sweep_ledger_entry l
      join core.sweep_run r on r.id=l.run_id and r.status='posting'
      where l.account_id=m.account_id and l.direction='credit' and l.program_bank is not null),
    'placements',(select coalesce(jsonb_agg(jsonb_build_object('program_bank',q.program_bank,'name',q.name,
        'amount_cents',q.cents) order by q.position),'[]'::jsonb)
      from (select b.program_bank,b.name,b.position,core.sweep_placed(m.account_id,b.program_bank) cents
        from core.sweep_disclosure_bank b where b.disclosure_version=d.version) q where q.cents<>0),
    'enrollment',case when e.id is null then null else jsonb_build_object('id',e.id,
      'target_balance_cents',e.target_balance_cents,'disclosure_version',e.disclosure_version,'signed_by',e.signed_by,
      'signed_by_name',(select g.name from core.sweep_signer g where g.mandate_id=m.id and g.person_entity_id=e.signed_by),
      'signed_at',e.signed_at,
      'exclusions',(select coalesce(jsonb_agg(jsonb_build_object('program_bank',x.program_bank,'reason',x.reason,
        'excluded_by',x.excluded_by,'excluded_at',x.excluded_at) order by x.excluded_at),'[]'::jsonb)
        from core.sweep_exclusion x where x.enrollment_id=e.id)) end,
    'disclosure',jsonb_build_object('version',d.version,'text',d.text,
      'program_banks',(select jsonb_agg(jsonb_build_object('program_bank',b.program_bank,'name',b.name,
        'amount_limit_cents',b.amount_limit_cents) order by b.position)
        from core.sweep_disclosure_bank b where b.disclosure_version=d.version)))
  from core.sweep_mandate m
  join core.account a on a.id=m.account_id
  left join core.sweep_enrollment e on e.account_id=m.account_id
  join core.sweep_disclosure d on case when e.id is null then d.current else d.version=e.disclosure_version end
  where m.account_id=p_account and m.instance_id=p_instance
    and case when p_hash is null then core.sweep_actor(p_actor,p_instance,null)
      else exists (select from core.current_sweep_session(p_hash,p_instance) s where s.account_id=m.account_id) end
$$;

------------------------------------------------------------ the bank's run

-- Start, resume or report the run. p_seen is the latest run the caller saw
-- before reading p_available from the ledger, so a balance read before another
-- run finished can never size a new one.
create function core.begin_sweep_run(p_actor text,p_instance text,p_account text,p_as_of date,
  p_available bigint,p_seen text,p_lease uuid,p_event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e core.sweep_enrollment;
  r core.sweep_run;
  latest text;
  plan jsonb;
  total bigint;
begin
  if not core.sweep_actor(p_actor,p_instance,null)
    or not exists (select from core.sweep_mandate where account_id=p_account and instance_id=p_instance)
  then return null; end if;
  select * into e from core.sweep_enrollment where account_id=p_account for update;
  if not found then return jsonb_build_object('outcome','unsigned'); end if;

  select * into r from core.sweep_run where account_id=p_account and status='posting' for update;
  if found then
    if r.as_of<>p_as_of then return jsonb_build_object('outcome','unfinished','run',core.sweep_run_json(r)); end if;
    if r.lease_until>clock_timestamp() then return jsonb_build_object('outcome','in_progress'); end if;
    update core.sweep_run set lease=p_lease,lease_until=clock_timestamp()+interval '60 seconds' where id=r.id;
    return jsonb_build_object('outcome','posting','run',core.sweep_run_json(r));
  end if;
  select * into r from core.sweep_run where account_id=p_account and as_of=p_as_of and status='posted';
  if found then return jsonb_build_object('outcome','posted','run',core.sweep_run_json(r)); end if;

  if p_as_of<>(clock_timestamp() at time zone 'utc')::date then return jsonb_build_object('outcome','wrong_date'); end if;
  if not core.sweep_movable(p_account,p_instance) then return jsonb_build_object('outcome','restricted'); end if;
  select x.id into latest from core.sweep_run x where x.account_id=p_account and x.status<>'refused'
    order by x.created_at desc limit 1;
  if latest is distinct from p_seen then return jsonb_build_object('outcome','in_progress'); end if;

  -- Fill the signed list in order, each bank up to its limit less what is
  -- already there. What does not fit stays in operating.
  select jsonb_object_agg(z.program_bank,z.cents),sum(z.cents) into plan,total
  from (select q.program_bank,least(q.room,greatest(p_available-e.target_balance_cents-q.filled,0)) cents
    from (select c.program_bank,c.room,coalesce(sum(c.room) over (order by c.position
            rows between unbounded preceding and 1 preceding),0) filled
      from (select b.program_bank,b.position,
              greatest(b.amount_limit_cents-core.sweep_placed(p_account,b.program_bank),0) room
            from core.sweep_disclosure_bank b where b.disclosure_version=e.disclosure_version
              and not exists (select from core.sweep_exclusion x
                where x.enrollment_id=e.id and x.program_bank=b.program_bank)) c) q) z
  where z.cents>0;
  if total is null then return jsonb_build_object('outcome','nothing'); end if;
  insert into core.sweep_run(account_id,enrollment_id,as_of,amount_cents,available_cents,started_by,lease,lease_until)
    values(p_account,e.id,p_as_of,total,p_available,p_actor,p_lease,clock_timestamp()+interval '60 seconds')
    returning * into r;
  insert into core.sweep_placement(run_id,disclosure_version,program_bank,amount_cents)
    select r.id,e.disclosure_version,key,value::bigint from jsonb_each_text(plan);
  perform core.sweep_event('evt_'||r.id||'_started',p_event,'sweep_run',r.id,p_account,
    jsonb_build_object('as_of',r.as_of,'amount_cents',r.amount_cents));
  return jsonb_build_object('outcome','posting','run',core.sweep_run_json(r));
end
$$;

-- Asked immediately before each posting. p_bank null is the operating debit
-- and returns every planned placement. A freeze, hold or lost lease stops the
-- posting here. The first stop leaves one dated event for the bank.
create function core.authorize_sweep_posting(p_actor text,p_instance text,p_run text,p_lease uuid,p_bank text,p_event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r core.sweep_run;
  movable boolean;
begin
  if not core.sweep_actor(p_actor,p_instance,null) then return null; end if;
  select x.* into r from core.sweep_run x join core.sweep_mandate m on m.account_id=x.account_id
    and m.instance_id=p_instance where x.id=p_run for update of x;
  if not found or r.status<>'posting' or r.lease<>p_lease or (p_bank is null) <> (r.transaction_id is null)
  then return jsonb_build_object('outcome','lost'); end if;
  movable := core.sweep_movable(r.account_id,p_instance);
  if movable then
    update core.sweep_run set lease_until=clock_timestamp()+interval '60 seconds' where id=r.id;
  else
    perform core.sweep_event('evt_'||r.id||'_held',p_event,'sweep_run',r.id,r.account_id,
      jsonb_build_object('as_of',r.as_of,'debited',r.transaction_id is not null));
  end if;
  return jsonb_build_object('outcome',case when movable then 'ready' else 'restricted' end,
    'target_cents',(select target_balance_cents from core.sweep_enrollment where id=r.enrollment_id),
    'placements',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'program_bank',p.program_bank,
        'amount_cents',p.amount_cents,'limit_cents',b.amount_limit_cents,
        'placed_cents',core.sweep_placed(r.account_id,p.program_bank),
        'excluded',exists (select from core.sweep_exclusion x
          where x.enrollment_id=r.enrollment_id and x.program_bank=p.program_bank)) order by b.position),'[]'::jsonb)
      from core.sweep_placement p join core.sweep_disclosure_bank b
        on b.disclosure_version=p.disclosure_version and b.program_bank=p.program_bank
      where p.run_id=r.id and (p_bank is null or p.program_bank=p_bank)
        and not exists (select from core.sweep_ledger_entry l where l.run_id=r.id and l.program_bank=p.program_bank)));
end
$$;

-- Unposted placements of a debited run, for the driver's loop.
create function core.pending_sweep_placements(p_actor text,p_instance text,p_run text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(p.program_bank order by b.position),'[]'::jsonb)
  from core.sweep_placement p
  join core.sweep_run r on r.id=p.run_id
  join core.sweep_mandate m on m.account_id=r.account_id and m.instance_id=p_instance
  join core.sweep_disclosure_bank b on b.disclosure_version=p.disclosure_version and b.program_bank=p.program_bank
  where p.run_id=p_run and core.sweep_actor(p_actor,p_instance,null)
    and not exists (select from core.sweep_ledger_entry l where l.run_id=r.id and l.program_bank=p.program_bank)
$$;

-- The first balance saved for a purpose wins. A racing extra stays empty.
create function core.link_sweep_balance(p_actor text,p_instance text,p_account text,p_purpose text,p_balance text)
returns text language plpgsql security definer set search_path = '' as $$
declare saved text;
begin
  if not core.sweep_actor(p_actor,p_instance,null) or not exists (select from core.sweep_enrollment e
      join core.sweep_mandate m on m.account_id=e.account_id and m.instance_id=p_instance
      where e.account_id=p_account and (p_purpose='clearing' or exists (select from core.sweep_disclosure_bank b
        where b.disclosure_version=e.disclosure_version and b.program_bank=p_purpose)))
  then return null; end if;
  insert into core.sweep_balance(account_id,purpose,blnk_balance_id) values(p_account,p_purpose,p_balance)
    on conflict (account_id,purpose) do nothing;
  select blnk_balance_id into saved from core.sweep_balance where account_id=p_account and purpose=p_purpose;
  return saved;
end
$$;

-- Save a transaction Blnk reports as APPLIED. It needs no lease or
-- eligibility, because the money has already moved. The amount and both
-- balances must match the plan. The last placement completes the run.
create function core.record_sweep_posting(p_actor text,p_instance text,p_run text,p_bank text,p_transaction text,
  p_source text,p_destination text,p_amount bigint,p_event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r core.sweep_run;
  clearing text;
  expected bigint;
  known text;
begin
  if not core.sweep_actor(p_actor,p_instance,null) then return null; end if;
  select x.* into r from core.sweep_run x join core.sweep_mandate m on m.account_id=x.account_id
    and m.instance_id=p_instance where x.id=p_run for update of x;
  if not found then return null; end if;
  select transaction_id into known from core.sweep_ledger_entry where run_id=r.id and program_bank is not distinct from p_bank;
  if found then
    if known<>p_transaction then raise exception using errcode='P4009',message='sweep_posting_mismatch'; end if;
    return core.sweep_run_json(r);
  end if;
  select blnk_balance_id into clearing from core.sweep_balance where account_id=r.account_id and purpose='clearing';
  if p_bank is null then
    expected := r.amount_cents;
    if r.status<>'posting' or p_destination is distinct from clearing
      or p_source is distinct from (select blnk_balance_id from core.account where id=r.account_id)
    then raise exception using errcode='P4009',message='sweep_posting_mismatch'; end if;
  else
    select amount_cents into expected from core.sweep_placement where run_id=r.id and program_bank=p_bank;
    if r.status<>'posting' or r.transaction_id is null or p_source is distinct from clearing
      or p_destination is distinct from (select blnk_balance_id from core.sweep_balance
        where account_id=r.account_id and purpose=p_bank)
    then raise exception using errcode='P4009',message='sweep_posting_mismatch'; end if;
  end if;
  if expected is distinct from p_amount then raise exception using errcode='P4009',message='sweep_posting_mismatch'; end if;
  insert into core.sweep_ledger_entry(run_id,account_id,program_bank,direction,amount_cents,transaction_id)
    values(r.id,r.account_id,p_bank,case when p_bank is null then 'debit' else 'credit' end,p_amount,p_transaction);
  if p_bank is null then
    update core.sweep_run set transaction_id=p_transaction where id=r.id returning * into r;
  elsif not exists (select from core.sweep_placement p where p.run_id=r.id
      and not exists (select from core.sweep_ledger_entry l where l.run_id=r.id and l.program_bank=p.program_bank)) then
    update core.sweep_run set status='posted',posted_by=p_actor,posted_at=clock_timestamp() where id=r.id returning * into r;
    perform core.sweep_event('evt_'||r.id||'_posted',p_event,'sweep_run',r.id,r.account_id,
      jsonb_build_object('as_of',r.as_of,'amount_cents',r.amount_cents,'transaction_id',r.transaction_id));
  end if;
  return core.sweep_run_json(r);
end
$$;

-- Only while no operating debit is recorded and only for the current driver.
-- The handler first establishes that Blnk holds no debit for this run.
create function core.refuse_sweep_run(p_actor text,p_instance text,p_run text,p_lease uuid,p_event jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare r core.sweep_run;
begin
  if not core.sweep_actor(p_actor,p_instance,null) then return false; end if;
  update core.sweep_run x set status='refused' from core.sweep_mandate m
    where x.id=p_run and x.lease=p_lease and x.status='posting' and x.transaction_id is null
      and m.account_id=x.account_id and m.instance_id=p_instance returning x.* into r;
  if not found then return false; end if;
  perform core.sweep_event('evt_'||r.id||'_refused',p_event,'sweep_run',r.id,r.account_id,
    jsonb_build_object('as_of',r.as_of));
  return true;
end
$$;

revoke all on function core.sign_sweep_enrollment(text,text,text,bigint,text,jsonb),
  core.exclude_sweep_bank(text,text,text,text,text,jsonb), core.read_sweep(text,text,text,text),
  core.begin_sweep_run(text,text,text,date,bigint,text,uuid,jsonb),
  core.authorize_sweep_posting(text,text,text,uuid,text,jsonb), core.pending_sweep_placements(text,text,text),
  core.link_sweep_balance(text,text,text,text,text),
  core.record_sweep_posting(text,text,text,text,text,text,text,bigint,jsonb),
  core.refuse_sweep_run(text,text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function core.sign_sweep_enrollment(text,text,text,bigint,text,jsonb),
  core.exclude_sweep_bank(text,text,text,text,text,jsonb), core.read_sweep(text,text,text,text),
  core.begin_sweep_run(text,text,text,date,bigint,text,uuid,jsonb),
  core.authorize_sweep_posting(text,text,text,uuid,text,jsonb), core.pending_sweep_placements(text,text,text),
  core.link_sweep_balance(text,text,text,text,text),
  core.record_sweep_posting(text,text,text,text,text,text,text,bigint,jsonb),
  core.refuse_sweep_run(text,text,text,uuid,jsonb) to service_role;
