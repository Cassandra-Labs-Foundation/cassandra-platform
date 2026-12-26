-- SET LOCAL harbor.card_id to the retained demo business authorization.
-- Test the persisted nonterminal status independently of export eligibility.
do $check$
declare
  bounds core.exam_request;
  card core.card_authorization;
  selected jsonb;
begin
  if current_setting('transaction_read_only') <> 'on' then
    raise exception 'Read-only transaction required';
  end if;
  select * into strict card from core.card_authorization
    where id::text=current_setting('harbor.card_id') and partner_id='ptnr_demo'
      and status='partially_captured' and blnk_committed_amount<amount
      and updated_at<transaction_timestamp();
  select e.id,p.id,p.instance_id into strict bounds.subject_ref,bounds.partner_id,bounds.instance_id
    from core.account a
    join core.entity e on e.id=a.entity_id and e.partner_id=a.partner_id
    join core.partner p on p.id=e.partner_id
    where a.id=card.originator->>'account_id' and a.partner_id=card.partner_id and e.type='business';

  -- The rule must recognize the recorded nonterminal status. This
  -- comparison uses the real row even when attribution evidence is absent.
  if core.exam_payment_open('card_authorization',card.status) is distinct from true then
    raise exception 'partially_captured is a nonterminal status';
  end if;

  -- Current retained business card has no qualifying demo event. It
  -- must stay private even after the open-state rule is corrected.
  bounds.scope:='full';
  bounds.provenance:='demo';
  bounds.window_end:=transaction_timestamp();
  bounds.window_start:=bounds.window_end;
  if exists(select from core.event e where e.resource_type='card_authorization'
    and e.resource_id in ('card_authorization:'||card.id,card.id::text)
    and e.created_at<=bounds.window_end and e.provenance=bounds.provenance)
  then raise exception 'Need the original negative control with absent attribution'; end if;
  selected:=core.exam_bundle_records(bounds);
  if selected#>>'{client_file,entity_id}' is distinct from bounds.subject_ref
    or jsonb_typeof(selected->'payments') is distinct from 'array'
    or exists(select from jsonb_array_elements(selected->'payments') v where v->>'id'=card.id::text)
  then raise exception 'Unattributed card must be withheld'; end if;
  raise notice 'Recorded partial status classified as open and excluded from the copy for missing demo evidence';
end $check$;
