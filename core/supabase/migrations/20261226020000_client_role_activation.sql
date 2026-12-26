-- The bank's opening decision covers the client roles nominated on the
-- application. Activate them in the transaction that opens the account, for
-- the same person and login. business_opening_review still decides whether a
-- business with nominated logins may be approved at all. Nothing here lifts
-- that identity hold.
alter table "core"."entity_role"
  drop constraint entity_role_binding,
  add column "activated_at" timestamptz,
  add column "activated_by" text references core.api_token(id),
  add column "activation_opening_id" text references core.account_opening(id),
  add constraint entity_role_binding check (
    (role in ('trustee','controlling_person') and status='active' and verification_id is not null
      and auth_user_id is null and num_nonnulls(activated_at,activated_by,activation_opening_id)=0)
    or (role in ('administrator','approver','viewer') and verification_id is null and auth_user_id is not null
      and num_nonnulls(activated_at,activated_by,activation_opening_id) = case when status='active' then 3 else 0 end)
  );

-- Default privileges left the API's role able to update or delete these rows,
-- which would let it activate anyone. The API only reads and inserts them.
-- This trigger becomes the only writer of an active client role, and accepts
-- only a bank reviewer's decision.
revoke insert,update,delete,truncate on core.entity_role from service_role;
grant insert (id,partner_id,entity_id,person_entity_id,verification_id,role,title,status,granted_at,recorded_by,
  request_key,code,entity_hash,provenance,auth_user_id) on core.entity_role to service_role;
create function core.activate_client_roles() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  granted core.entity_role%rowtype;
begin
  if not exists (select 1 from core.api_token where id=new.approved_by and actor_type='cu_admin') then
    return new;
  end if;
  for granted in
    update core.entity_role r set status='active',activated_at=clock_timestamp(),
      activated_by=new.approved_by,activation_opening_id=new.id
    from core.entity p
    where r.entity_id=new.entity_id and r.partner_id=new.partner_id and r.status='pending'
      and r.auth_user_id is not null and p.id=r.person_entity_id and p.status in ('pending','active')
    returning r.*
  loop
    insert into core.event (id,code,type,resource_id,entity_hash,created_at,provenance,payload)
      values ('evt_' || granted.id || '_activated','entity.role.activated','entity',granted.entity_id,
        granted.entity_hash,granted.activated_at,granted.provenance,
        jsonb_build_object('role_id',granted.id,'role',granted.role,'person_entity_id',granted.person_entity_id,
          'account_opening_id',new.id));
  end loop;
  return new;
end
$$;
revoke all on function core.activate_client_roles() from public,anon,authenticated;
create trigger business_opening_activate_roles after update on core.account_opening
  for each row when (old.status = 'approved' and new.status = 'open' and new.approved_at is not null)
  execute function core.activate_client_roles();

-- Report the role's live status. A session exchanged while the role was
-- pending gains nothing until the bank's decision, and every payment also
-- passes client_payment_access below. All other conditions are unchanged.
create or replace function core.current_client_session(p_hash text,p_instance text)
returns table (session_id text,partner_id text,entity_id text,person_entity_id text,
               role text,status text,expires_at timestamptz,provenance text)
language sql stable security invoker set search_path = '' as $$
  select s.id,r.partner_id,r.entity_id,r.person_entity_id,r.role,r.status,s.expires_at,r.provenance
  from core.client_session s
  join core.entity_role r on r.id=s.role_id and r.auth_user_id is not null and r.status in ('pending','active')
  join core.entity b on b.id=r.entity_id and b.partner_id=r.partner_id
  join core.entity e on e.id=r.person_entity_id and e.partner_id=r.partner_id
  join core.partner p on p.id=r.partner_id and p.status='active' and p.instance_id=p_instance
  join core.api_token t on t.id=s.issuer_token_id and t.partner_id=p.id and t.instance_id=p_instance
  where s.token_hash=p_hash and s.revoked_at is null and s.expires_at>now()
    and t.status='active' and t.actor_type='partner' and (t.expires_at is null or t.expires_at>now())
    and b.status in ('pending','active') and e.status in ('pending','active')
    and core.client_mfa_live(r.auth_user_id,s.auth_session_id)
$$;

-- An administrator could withdraw a sharing instruction after the account
-- opened, while roles stayed pending forever. Keep that right once active.
-- Filing a new instruction still requires a pending application role.
create or replace function core.record_sharing_proposal(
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
    where entity_id=p_entity and role='administrator' and provenance='demo'
      and (status='pending' or p_event='connection.sharing.revoked')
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
