-- Demo application instructions are deliberately outside the connection and
-- credential tables. No approved/active state exists, even after an opening.
create table "core"."sharing_proposal" (
  "id" text primary key,
  "entity_id" text not null unique references core.entity(id),
  "partner_id" text not null references core.partner(id),
  "proposed_by" text not null references core.entity(id),
  "proposal_session_id" text not null references core.client_session(id),
  "proposed_at" timestamptz not null default clock_timestamp(),
  "proposal_key" text not null unique,
  "party_id" text not null check (party_id in ('oak_ventures')),
  "viewer_id" text not null references core.entity(id),
  "scopes" text[] not null check (scopes=array['GET /entities/{id}/cash-view']),
  "status" text not null default 'pending' check (status in ('pending','revoked')),
  "revoked_by" text references core.entity(id),
  "revocation_session_id" text references core.client_session(id),
  "revoked_at" timestamptz,
  "revocation_key" text unique,
  "provenance" text not null default 'demo' check (provenance='demo'),
  check (proposed_by <> viewer_id),
  check (revoked_by = proposed_by and revoked_at >= proposed_at and revocation_key <> proposal_key),
  check (num_nonnulls(revoked_by,revocation_session_id,revoked_at,revocation_key) =
    case when status='pending' then 0 else 4 end)
);
alter table core.sharing_proposal enable row level security;
revoke all on core.sharing_proposal from public, anon, authenticated, service_role;
grant select on core.sharing_proposal to service_role;

-- Only delivery metadata can change on an existing audit event.
create function core.protect_sharing_event() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if tg_op='DELETE' or row(old.id,old.code,old.type,old.resource_id,old.entity_hash,old.created_at,old.provenance,old.payload)
      is distinct from row(new.id,new.code,new.type,new.resource_id,new.entity_hash,new.created_at,new.provenance,new.payload)
    then raise exception 'sharing_history_is_final'; end if;
  return new;
end
$$;
create trigger protect_sharing_event before update or delete on core.event
  for each row when (old.code in ('connection.sharing.proposed','connection.sharing.revoked'))
  execute function core.protect_sharing_event();

-- Only this transaction can write either receipt. Lock the session and the
-- business before checking live authority, eligibility or an earlier retry.
create function core.record_sharing_proposal(
  p_hash text, p_instance text, p_entity text, p_key text, p_event text, p_id text,
  p_party text, p_viewer text, p_scopes text[]
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor record;
  proposal core.sharing_proposal%rowtype;
  stamp timestamptz;
  history jsonb;
  replay boolean := false;
begin
  perform 1 from core.client_session where token_hash=p_hash for share;
  perform 1 from core.entity where id=p_entity and type='business' for update;
  if not found or p_key is null then
    raise exception using errcode='P4003', message='applicant_required';
  end if;
  select * into actor from core.current_client_session(p_hash,p_instance)
    where entity_id=p_entity and role='administrator' and status='pending' and provenance='demo'
      and expires_at>clock_timestamp();
  if not found then
    raise exception using errcode='P4003', message='applicant_required';
  end if;
  select * into proposal from core.sharing_proposal where entity_id=p_entity;
  if found and (proposal.proposed_by<>actor.person_entity_id or proposal.partner_id<>actor.partner_id) then
    raise exception using errcode='P4003', message='applicant_required';
  end if;
  if p_event='connection.sharing.proposed' and p_id is null then
    if proposal.id is not null then
      if proposal.status<>'pending' or proposal.proposal_key<>p_key
        or row(proposal.party_id,proposal.viewer_id,proposal.scopes) is distinct from row(p_party,p_viewer,p_scopes)
      then raise exception using errcode='P4009', message='proposal_already_recorded'; end if;
      replay := true;
    else
      -- A nomination never proves Oak affiliation. Refuse ambiguous files.
      if not exists (select 1 from core.account_opening where entity_id=p_entity
            and partner_id=actor.partner_id and account_type='checking' and status='pending' and provenance='demo')
        or exists (select 1 from core.account_opening where entity_id=p_entity and status<>'pending')
        or exists (select 1 from core.entity_role where entity_id=p_entity and
            ((role='administrator' and person_entity_id<>actor.person_entity_id)
            or (role='viewer' and person_entity_id<>p_viewer)))
        or not exists (select 1 from core.entity_role r join core.entity e on e.id=r.person_entity_id
            where r.entity_id=p_entity and r.partner_id=actor.partner_id and r.person_entity_id=p_viewer
            and r.role='viewer' and r.status='pending' and r.provenance='demo'
            and e.partner_id=r.partner_id and e.type='person' and e.status in ('pending','active'))
      then raise exception using errcode='P4003', message='ineligible_application'; end if;
      insert into core.sharing_proposal(id,entity_id,partner_id,proposed_by,proposal_session_id,
        proposal_key,party_id,viewer_id,scopes)
        values ('proposal_' || gen_random_uuid(),p_entity,actor.partner_id,actor.person_entity_id,
          actor.session_id,p_key,p_party,p_viewer,p_scopes) returning * into proposal;
      stamp := proposal.proposed_at;
      history := jsonb_build_object('proposed_by',proposal.proposed_by,'viewer_id',proposal.viewer_id,
        'party_id',proposal.party_id,'scopes',proposal.scopes);
    end if;
  elsif p_event='connection.sharing.revoked' and proposal.id=p_id then
    -- Do not require the viewer or the opening to remain eligible to withdraw.
    if proposal.proposal_key=p_key then
      raise exception using errcode='P4009', message='idempotency_key_reused';
    end if;
    if proposal.status='revoked' then
      if proposal.revocation_key<>p_key then
        raise exception using errcode='P4009', message='proposal_already_revoked';
      end if;
      replay := true;
    else
      update core.sharing_proposal set status='revoked', revoked_by=actor.person_entity_id,
        revocation_session_id=actor.session_id, revoked_at=clock_timestamp(), revocation_key=p_key
        where id=p_id returning * into proposal;
      stamp := proposal.revoked_at;
      history := jsonb_build_object('revoked_by',proposal.revoked_by);
    end if;
  else
    raise exception using errcode='P4003', message='applicant_required';
  end if;
  if not replay then
    insert into core.event (id,code,type,resource_id,entity_hash,created_at,provenance,payload)
      values ('evt_' || proposal.id || '_' || proposal.status,p_event,'connection',proposal.id,
        encode(sha256(convert_to(p_entity,'UTF8')),'hex'),stamp,'demo',history);
  end if;
  return jsonb_build_object('id',proposal.id,'replay',replay);
end
$$;
revoke all on function core.record_sharing_proposal(text,text,text,text,text,text,text,text,text[])
  from public,anon,authenticated;
grant execute on function core.record_sharing_proposal(text,text,text,text,text,text,text,text,text[])
  to service_role;
