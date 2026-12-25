-- Read-only selector check on the separate D23 invoice business.
-- Pass the test-owned $90,000 order via SET LOCAL harbor.wire_id.
-- This projection is not a filing. Supply only real scope and event times,
-- leave request ID, requester and purpose unset, and never write a row.
do $check$
declare
  bounds core.exam_request;
  w core.wire_transfer;
  held_at timestamptz;
  reviewed_at timestamptz;
  decided_at timestamptz;
  selected jsonb;
  item jsonb;
begin
  if current_setting('transaction_read_only') <> 'on' then
    raise exception 'Read-only transaction required';
  end if;
  select * into strict w from core.wire_transfer
    where id::text=current_setting('harbor.wire_id') and amount=9000000 and status='rejected';
  select e.id,p.id,p.instance_id,o.provenance
    into strict bounds.subject_ref,bounds.partner_id,bounds.instance_id,bounds.provenance
    from core.account a
    join core.entity e on e.id=a.entity_id and e.partner_id=a.partner_id
    join core.partner p on p.id=e.partner_id
    join core.account_opening o on o.id=a.id and o.entity_id=e.id and o.partner_id=p.id
    where a.id=w.originator->>'account_id' and a.partner_id=w.partner_id
      and e.type='business' and e.name like 'E2E invoice review ct%' and o.provenance='demo';
  select max(created_at) filter(where code='wire_transfer.held'),
         max(created_at) filter(where code='wire_transfer.limit_exception.reviewed'),
         max(created_at) filter(where code='wire_transfer.limit_exception.decided')
    into held_at,reviewed_at,decided_at
    from core.event where resource_type='wire_transfer' and resource_id='wire_transfer:'||w.id
      and provenance='demo';
  if (w.created_at<held_at and held_at<reviewed_at and reviewed_at<decided_at
      and decided_at<=w.updated_at and w.updated_at<transaction_timestamp()) is not true
     or exists(select from core.event where resource_id='wire_transfer:'||w.id and code='bsa_alert.created')
  then raise exception 'Need actual held, reviewed, then rejected order without a linked alert'; end if;

  -- The order predates the lower boundary. It was still in review when
  -- the recommendation arrived. No current status or alert can rescue it.
  bounds.scope:='full';
  bounds.window_start:=held_at;
  bounds.window_end:=reviewed_at;
  selected:=core.exam_bundle_records(bounds);
  if selected#>>'{client_file,entity_id}' is distinct from bounds.subject_ref then
    raise exception 'Wrong owner or unavailable source';
  end if;
  select v into strict item from jsonb_array_elements(selected->'payments') v
    where v->>'kind'='wire_transfer' and v->>'id'=w.id::text;
  if not (item @> jsonb_build_object('older',true,'account_id',w.originator->>'account_id','amount_cents',w.amount))
    or (item->>'created_at')::timestamptz is distinct from w.created_at then
    raise exception 'Must retain exactly the older order with its original receipt';
  end if;
  if item->>'status' is distinct from 'in_review'
    and not (item @> '{"status":null,"status_uncertain":true}'::jsonb) then
    raise exception 'State at cutoff must be supported or explicitly unknown. Do not expose later rejection';
  end if;

  -- The same closed order is unrelated once the window starts after
  -- the decision and update. Keeping all older activity is not a fix.
  bounds.window_start:=transaction_timestamp();
  bounds.window_end:=bounds.window_start;
  selected:=core.exam_bundle_records(bounds);
  if selected#>>'{client_file,entity_id}' is distinct from bounds.subject_ref
    or jsonb_typeof(selected->'payments') is distinct from 'array'
    or exists(select from jsonb_array_elements(selected->'payments') v where v->>'id'=w.id::text)
  then raise exception 'An older, known closed, unrelated order must be excluded'; end if;
  raise notice 'Older order present at review, later rejection withheld, unrelated closed order excluded';
end $check$;
