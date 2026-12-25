-- PAY-2. A payee contact that operations verified independently, and the
-- calls placed to it. Rows are written once and never edited: a changed
-- number is a new contact with its own verification time. Nothing in this
-- schema creates a call. Only a named operator's filing with retained
-- evidence does, and it stays an attestation by that operator.
create function core.payee_key(p_name text) returns text
  language sql immutable set search_path = '' as $$
  select lower(regexp_replace(btrim(p_name),'\s+',' ','g'))
$$;

create table "core"."beneficiary_contact" (
  "id" text primary key default 'bcon_' || gen_random_uuid(),
  "partner_id" text not null references core.partner(id),
  "name" text not null check (length(btrim(name)) between 1 and 256),
  "phone" text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  "verification_method" text not null check (length(btrim(verification_method)) between 1 and 1000),
  "verified_by" text not null references core.api_token(id),
  "verified_at" timestamptz not null default clock_timestamp(),
  "request_key" text not null unique,
  "provenance" text not null
);
create index beneficiary_contact_payee on core.beneficiary_contact (partner_id,core.payee_key(name),verified_at desc);

create table "core"."beneficiary_callback" (
  "id" text primary key default 'bcall_' || gen_random_uuid(),
  "partner_id" text not null references core.partner(id),
  "contact_id" text not null references core.beneficiary_contact(id),
  "contact_verified_at" timestamptz not null,
  "reference" text not null check (length(btrim(reference)) between 1 and 200),
  "routing_number" text not null check (routing_number ~ '^[0-9]{9}$'),
  "account_number" text not null check (account_number ~ '^[0-9]{1,17}$'),
  "outcome" text not null check ("outcome" in ('confirmed','not_confirmed','no_answer')),
  "performed_by" text not null check (length(btrim(performed_by)) between 1 and 200),
  "performed_at" timestamptz not null,
  "evidence_text" text not null check (length(btrim(evidence_text)) between 1 and 20000),
  "evidence_sha256" text not null,
  "recorded_by" text not null references core.api_token(id),
  "recorded_at" timestamptz not null default clock_timestamp(),
  "wire_id" uuid references core.wire_transfer(id),
  "linked_by" text references core.api_token(id),
  "linked_at" timestamptz,
  "request_key" text not null unique,
  "provenance" text not null,
  unique (partner_id,reference),
  check (performed_at > contact_verified_at and performed_at <= recorded_at),
  check (num_nonnulls(wire_id,linked_by,linked_at) in (0,3))
);
create unique index beneficiary_callback_one_confirmation on core.beneficiary_callback (wire_id)
  where outcome='confirmed';
create index beneficiary_callback_wire on core.beneficiary_callback (wire_id,performed_at desc);
create index beneficiary_callback_destination on core.beneficiary_callback (partner_id,routing_number,account_number);

alter table core.beneficiary_contact enable row level security;
alter table core.beneficiary_callback enable row level security;
revoke all on core.beneficiary_contact,core.beneficiary_callback from public,anon,authenticated,service_role;
grant select on core.beneficiary_contact,core.beneficiary_callback to service_role;

-- A dedicated operations credential on this partner's instance.
create function core.callback_operator(p_actor text,p_partner text) returns boolean
  language sql stable set search_path = '' as $$
  select exists (select 1 from core.api_token t join core.partner p on p.id=p_partner
    and p.instance_id=t.instance_id and p.status='active'
    where t.id=p_actor and t.actor_type='pynthia_ops' and t.partner_id is null and t.status='active'
      and (t.expires_at is null or t.expires_at>clock_timestamp()))
$$;
revoke all on function core.callback_operator(text,text) from public,anon,authenticated,service_role;

-- verified_at is this database's clock, so a contact cannot be backdated to
-- before a wire that is already waiting.
create function core.verify_beneficiary_contact(p_actor text,p_partner text,p_name text,p_phone text,
  p_method text,p_key text,p_provenance text,code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  saved core.beneficiary_contact%rowtype;
begin
  if not core.callback_operator(p_actor,p_partner) or code is distinct from 'beneficiary.contact.verified' then
    raise exception using errcode='P4003', message='operations_required';
  end if;
  insert into core.beneficiary_contact(partner_id,name,phone,verification_method,verified_by,request_key,provenance)
    values (p_partner,btrim(p_name),p_phone,btrim(p_method),p_actor,p_key,p_provenance)
    on conflict (request_key) do nothing returning * into saved;
  if not found then
    select * into saved from core.beneficiary_contact where request_key=p_key;
    if row(saved.partner_id,saved.name,saved.phone,saved.verification_method)
      is distinct from row(p_partner,btrim(p_name),p_phone,btrim(p_method)) then
      raise exception using errcode='P4009', message='idempotency_key_reused';
    end if;
    return jsonb_build_object('contact_id',saved.id,'replay',true);
  end if;
  -- The public trace can show an event. Never put the number in one.
  insert into core.event(id,code,resource_type,resource_id,created_at,provenance,payload)
    values ('evt_' || saved.id,code,'beneficiary_contact',saved.id,saved.verified_at,p_provenance,'{}'::jsonb);
  return jsonb_build_object('contact_id',saved.id,'replay',false);
end
$$;

create function core.record_beneficiary_call(p_actor text,p_partner text,p_contact text,p_reference text,
  p_routing text,p_account text,p_outcome text,p_performed_by text,p_performed_at timestamptz,
  p_evidence text,p_key text,p_provenance text,code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  contact core.beneficiary_contact%rowtype;
  saved core.beneficiary_callback%rowtype;
begin
  if not core.callback_operator(p_actor,p_partner) or code is distinct from 'beneficiary.callback.filed' then
    raise exception using errcode='P4003', message='operations_required';
  end if;
  select * into contact from core.beneficiary_contact where id=p_contact and partner_id=p_partner;
  if not found then raise exception using errcode='P4004', message='contact_not_found'; end if;
  select * into saved from core.beneficiary_callback where request_key=p_key;
  if not found then
    if p_performed_at<=contact.verified_at then
      raise exception using errcode='P4009', message='call_precedes_contact_verification';
    elsif p_performed_at>clock_timestamp() then
      raise exception using errcode='P4009', message='call_in_future';
    end if;
    begin
      insert into core.beneficiary_callback(partner_id,contact_id,contact_verified_at,reference,routing_number,
        account_number,outcome,performed_by,performed_at,evidence_text,evidence_sha256,recorded_by,request_key,provenance)
        values (p_partner,p_contact,contact.verified_at,btrim(p_reference),p_routing,p_account,p_outcome,
          btrim(p_performed_by),p_performed_at,p_evidence,encode(sha256(convert_to(p_evidence,'UTF8')),'hex'),
          p_actor,p_key,p_provenance) returning * into saved;
      insert into core.event(id,code,resource_type,resource_id,created_at,provenance,payload)
        values ('evt_' || saved.id,code,'beneficiary_contact',saved.contact_id,saved.recorded_at,p_provenance,
          jsonb_build_object('callback_id',saved.id,'outcome',saved.outcome));
      return jsonb_build_object('callback_id',saved.id,'replay',false);
    exception when unique_violation then
      -- A concurrent retry of this filing, or a reference already used.
      select * into saved from core.beneficiary_callback where request_key=p_key;
      if not found then raise exception using errcode='P4009', message='callback_reference_reused'; end if;
    end;
  end if;
  if row(saved.partner_id,saved.contact_id,saved.reference,saved.routing_number,saved.account_number,saved.outcome,
      saved.performed_by,saved.performed_at,saved.evidence_text)
    is distinct from row(p_partner,p_contact,btrim(p_reference),p_routing,p_account,p_outcome,
      btrim(p_performed_by),p_performed_at,p_evidence) then
    raise exception using errcode='P4009', message='idempotency_key_reused';
  end if;
  return jsonb_build_object('callback_id',saved.id,'replay',true);
end
$$;

-- Does this wire's exact payee, routing number and account number have a
-- completed confirmation? A repeat payment by the same business to the same
-- destination, already confirmed and paid, is not a new or changed payee. A
-- later call in which the contact did not confirm the details overrides both.
-- Null means neither payee protection applies. PostgREST serves it as a column.
create function core.payee_check(core.wire_transfer) returns text
  language sql stable security definer set search_path = '' as $$
  with calls as (
    select c.id,c.wire_id,c.outcome,c.performed_at
    from core.beneficiary_callback c join core.beneficiary_contact k on k.id=c.contact_id
    where c.partner_id=($1).partner_id and c.routing_number=($1).beneficiary->>'routing_number'
      and c.account_number=($1).beneficiary->>'account_number'
      and core.payee_key(k.name)=core.payee_key(($1).beneficiary->>'name')
  ), good as (
    select * from calls c where outcome='confirmed' and wire_id is not null
      and not exists (select 1 from calls n where n.outcome='not_confirmed' and n.performed_at>=c.performed_at)
  )
  select case
    when ($1).business_prior_cents is null and ($1).prepared_by_person is null then null
    when exists (select 1 from good where wire_id=($1).id) then 'confirmed'
    when exists (select 1 from good g join core.wire_transfer w on w.id=g.wire_id and w.status='completed'
      join core.account paid on paid.id=w.originator->>'account_id'
      join core.account here on here.id=($1).originator->>'account_id' and here.entity_id=paid.entity_id)
      then 'known_payee'
    else 'unconfirmed' end
$$;

-- Attach one filed call to one waiting wire. The contact must have been on
-- file, and current, before the wire existed.
create function core.link_wire_callback(p_actor text,p_partner text,p_wire uuid,p_reference text,
  p_provenance text,code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  w core.wire_transfer%rowtype;
  filed core.beneficiary_callback%rowtype;
  contact core.beneficiary_contact%rowtype;
begin
  if not core.callback_operator(p_actor,p_partner) or code is distinct from 'wire_transfer.callback.recorded' then
    raise exception using errcode='P4003', message='operations_required';
  end if;
  select * into w from core.wire_transfer where id=p_wire and partner_id=p_partner for update;
  if not found or (w.business_prior_cents is null and w.prepared_by_person is null) then
    raise exception using errcode='P4004', message='wire_not_found';
  end if;
  select * into filed from core.beneficiary_callback
    where partner_id=p_partner and reference=btrim(p_reference) for update;
  if not found then raise exception using errcode='P4009', message='callback_evidence_not_found'; end if;
  if filed.wire_id=w.id then return jsonb_build_object('callback_id',filed.id,'replay',true); end if;
  if filed.wire_id is not null then
    raise exception using errcode='P4009', message='callback_already_used';
  end if;
  if w.status is distinct from 'submitted' or w.dual_control_status is distinct from 'required'
    or w.created_by=p_actor or w.beneficiary_screening->>'result' is distinct from 'clear' then
    raise exception using errcode='P4009', message='invalid_state';
  end if;
  select * into contact from core.beneficiary_contact where id=filed.contact_id;
  if contact.verified_at>=w.created_at then
    raise exception using errcode='P4009', message='contact_verified_after_wire';
  end if;
  if exists (select 1 from core.beneficiary_contact n where n.partner_id=p_partner and n.id<>contact.id
      and core.payee_key(n.name)=core.payee_key(contact.name)
      and n.verified_at>contact.verified_at and n.verified_at<w.created_at) then
    raise exception using errcode='P4009', message='contact_superseded';
  end if;
  if core.payee_key(contact.name) is distinct from core.payee_key(w.beneficiary->>'name')
    or filed.routing_number is distinct from w.beneficiary->>'routing_number'
    or filed.account_number is distinct from w.beneficiary->>'account_number' then
    raise exception using errcode='P4009', message='callback_details_mismatch';
  end if;
  if exists (select 1 from core.beneficiary_callback where wire_id=w.id and outcome='confirmed') then
    raise exception using errcode='P4009', message='callback_already_recorded';
  end if;
  update core.beneficiary_callback set wire_id=w.id,linked_by=p_actor,linked_at=clock_timestamp()
    where id=filed.id returning * into filed;
  insert into core.event(id,code,resource_type,resource_id,created_at,provenance,payload)
    values ('evt_' || filed.id || '_linked',code,'wire_transfer','wire_transfer:' || w.id,filed.linked_at,
      p_provenance,jsonb_build_object('callback_id',filed.id,'contact_id',filed.contact_id,'outcome',filed.outcome));
  return jsonb_build_object('callback_id',filed.id,'replay',false);
end
$$;

-- The gate now has a source of evidence. A protected wire is approved only
-- with one, and is completed only after that approval.
create or replace function core.guard_wire_beneficiary() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if new.business_prior_cents is null and new.prepared_by_person is null then return new; end if;
  if tg_op = 'UPDATE' then
    if row(new.id,new.originator,new.beneficiary,new.amount,new.partner_id)
        is distinct from row(old.id,old.originator,old.beneficiary,old.amount,old.partner_id)
      or (old.beneficiary_screening is not null and new.beneficiary_screening is distinct from old.beneficiary_screening)
      or (old.callback is not null and row(new.callback,new.callback_key_hash)
        is distinct from row(old.callback,old.callback_key_hash))
    then raise exception 'wire_beneficiary_is_final'; end if;
    if old.callback is null and new.callback is not null
      and exists (select 1 from core.beneficiary_callback c where c.wire_id=new.id and c.outcome='confirmed')
    then raise exception using errcode='P4009', message='callback_already_recorded'; end if;
  end if;
  if new.dual_control_status = 'not_required' and (tg_op='INSERT' or old.dual_control_status is distinct from 'not_required')
  then raise exception 'callback_required'; end if;
  if new.dual_control_status = 'approved' and (tg_op='INSERT' or old.dual_control_status is distinct from 'approved')
    and core.payee_check(new) = 'unconfirmed'
  then raise exception 'callback_required'; end if;
  -- The ledger has already moved the funds when this row is marked. Rely on
  -- the approval, so a call filed in between cannot split the two records.
  if new.status in ('completed','settled') and (tg_op='INSERT' or new.status is distinct from old.status)
    and new.dual_control_status is distinct from 'approved'
  then raise exception 'callback_required'; end if;
  if new.status in ('in_review','submitted') and (tg_op='INSERT' or new.status is distinct from old.status)
    and (new.beneficiary_screening->>'result') is distinct from 'clear'
  then raise exception 'beneficiary_screening_required'; end if;
  return new;
end
$$;

-- Every writer of an approval passes here, including service_role. On a wire
-- a client prepared, the decision must come from a live approver session of
-- that business, and the person is read from it.
create or replace function core.guard_wire_approval() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  w core.wire_transfer%rowtype;
  wire_id uuid;
  actor record;
  decided boolean := new.approved_at is not null or new.approved_by is not null
    or new.rejected_at is not null or new.rejected_by is not null;
begin
  new.prepared_by_person := null;
  if new.resource_type = 'wire_transfer' then
    begin
      wire_id := new.resource_id::uuid;
    exception when invalid_text_representation then
      wire_id := null;
    end;
    select * into w from core.wire_transfer where id = wire_id;
  end if;
  if w.prepared_by_person is null then
    new.approved_by_person := null;
    new.rejected_by_person := null;
    new.decided_by_role := null;
  else
    new.prepared_by_person := w.prepared_by_person;
    if tg_op='UPDATE' then
      if old.approved_at is not null or old.rejected_at is not null or new.created_by is distinct from old.created_by
      then raise exception using errcode='P4009', message='decision_is_final'; end if;
    end if;
    new.approved_by_person := null;
    new.rejected_by_person := null;
    new.decided_by_role := null;
    if decided then
      select * into actor from core.client_payment_access(
        coalesce(new.approved_by,new.rejected_by),w.originator->>'account_id');
      if not found then
        raise exception using errcode='P4003', message='payment_access_refused';
      elsif actor.person_entity_id=w.prepared_by_person then
        raise exception using errcode='P4009', message='dual_control_violation';
      elsif actor.role<>'approver' then
        raise exception using errcode='P4003', message='approver_required';
      elsif w.status is distinct from 'submitted' or w.dual_control_status is distinct from 'required' then
        raise exception using errcode='P4009', message='invalid_state';
      end if;
      if new.approved_at is not null then new.approved_by_person := actor.person_entity_id; end if;
      if new.rejected_at is not null then new.rejected_by_person := actor.person_entity_id; end if;
      new.decided_by_role := actor.role;
    end if;
  end if;
  if (new.approved_at is not null or new.approved_by is not null) and core.payee_check(w) = 'unconfirmed'
  then raise exception 'callback_required'; end if;
  return new;
end
$$;

-- One client decision: the approval, the wire's flag and the audit event
-- commit together under the wire's lock, so a racing decision or withdrawal
-- sees the finished state. A repeat by the same person returns the original.
create function core.decide_client_wire(p_session text,p_partner text,p_wire uuid,p_outcome text,p_note text,
  p_provenance text,code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  w core.wire_transfer%rowtype;
  a core.payment_approval%rowtype;
  actor record;
  stamp timestamptz;
begin
  if p_outcome not in ('approve','reject') or p_outcome is null or code is distinct from 'eps.wire.second_approval' then
    raise exception using errcode='P4009', message='invalid_decision';
  end if;
  select * into w from core.wire_transfer where id=p_wire and partner_id=p_partner for update;
  if not found then raise exception using errcode='P4004', message='wire_not_found'; end if;
  perform 1 from core.client_session where id=p_session for share;
  perform 1 from core.account where id=w.originator->>'account_id' for share;
  select * into actor from core.client_payment_access(p_session,w.originator->>'account_id');
  if not found or w.prepared_by_person is null then
    raise exception using errcode='P4003', message='payment_access_refused';
  elsif actor.person_entity_id=w.prepared_by_person then
    raise exception using errcode='P4009', message='dual_control_violation';
  elsif actor.role<>'approver' then
    raise exception using errcode='P4003', message='approver_required';
  elsif w.status='in_review' then
    raise exception using errcode='P4009', message='review_required';
  end if;
  -- Submission opens this record in a separate request. Recover it here if
  -- that request was lost, with the wire's own preparer.
  insert into core.payment_approval(id,resource_type,resource_id,created_by,basis,provenance)
    values ('appr_wire_transfer_' || w.id,'wire_transfer',w.id::text,w.created_by,
      'EPS-06: wire dual control is required unconditionally',p_provenance)
    on conflict do nothing;
  select * into a from core.payment_approval
    where resource_type='wire_transfer' and resource_id=w.id::text for update;
  if a.approved_at is not null or a.rejected_at is not null then
    if (p_outcome='approve' and a.approved_by_person=actor.person_entity_id)
      or (p_outcome='reject' and a.rejected_by_person=actor.person_entity_id) then
      return jsonb_build_object('approval_id',a.id,'decided_at',coalesce(a.approved_at,a.rejected_at),
        'originator_person',a.prepared_by_person,'approver_person',actor.person_entity_id,'replay',true);
    end if;
    raise exception using errcode='P4009', message='decision_already_recorded';
  end if;
  if w.status is distinct from 'submitted' or w.dual_control_status is distinct from 'required' then
    raise exception using errcode='P4009', message='invalid_state';
  end if;
  if p_outcome='approve' and core.payee_check(w)='unconfirmed' then
    raise exception using errcode='P4009', message='callback_required';
  end if;
  stamp := clock_timestamp();
  if p_outcome='approve' then
    update core.payment_approval set approved_by=p_session,approved_at=stamp,decision_note=p_note where id=a.id;
    update core.wire_transfer set dual_control_status='approved' where id=w.id;
  else
    update core.payment_approval set rejected_by=p_session,rejected_at=stamp,decision_note=p_note where id=a.id;
    update core.wire_transfer set dual_control_status='rejected' where id=w.id;
  end if;
  insert into core.event(id,code,resource_type,resource_id,created_at,provenance,payload)
    values ('evt_' || a.id || '_' || p_outcome,code,'wire_transfer','wire_transfer:' || w.id,stamp,p_provenance,
      jsonb_build_object('outcome',p_outcome,'approver',p_session,'originator',w.created_by,
        'approver_person',actor.person_entity_id,'originator_person',w.prepared_by_person,
        'approver_role',actor.role,'basis',a.basis));
  return jsonb_build_object('approval_id',a.id,'decided_at',stamp,
    'originator_person',w.prepared_by_person,'approver_person',actor.person_entity_id,'replay',false);
end
$$;

revoke all on function core.verify_beneficiary_contact(text,text,text,text,text,text,text,text),
  core.record_beneficiary_call(text,text,text,text,text,text,text,text,timestamptz,text,text,text,text),
  core.payee_check(core.wire_transfer),core.payee_key(text),
  core.link_wire_callback(text,text,uuid,text,text,text),
  core.decide_client_wire(text,text,uuid,text,text,text,text),core.guard_wire_approval() from public,anon,authenticated;
grant execute on function core.verify_beneficiary_contact(text,text,text,text,text,text,text,text),
  core.record_beneficiary_call(text,text,text,text,text,text,text,text,timestamptz,text,text,text,text),
  core.payee_check(core.wire_transfer),core.payee_key(text),
  core.link_wire_callback(text,text,uuid,text,text,text),
  core.decide_client_wire(text,text,uuid,text,text,text,text) to service_role;
