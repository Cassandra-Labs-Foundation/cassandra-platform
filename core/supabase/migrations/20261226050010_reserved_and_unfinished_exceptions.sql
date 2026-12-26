-- Two repairs from the review of wires paid from swept money.
--
-- 1. An approved limit exception whose reservation failed stayed "prepared"
--    for good: no approval, cancel or rejection was accepted. The attempt is
--    now dated, so a failed one goes back to review and one that died there
--    can be taken over once no request can still be running.
alter table "core"."wire_transfer" add column "exception_attempt_at" timestamptz;

-- 2. As before, but "reserved" now also counts wires that operating pays
--    alone. Their hold is one ledger entry on the wire itself, not a row in
--    wire_reservation. And the wire's own balance is read from the ledger
--    while the bank undoes a release, as it is during the release.
create or replace function core.read_sweep(p_actor text,p_hash text,p_instance text,p_account text)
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
        'amount_cents',q.cents,'reserved_cents',coalesce(q.held,0),'wires',coalesce(q.wires,'[]'::jsonb)) order by q.position),'[]'::jsonb)
      from (select b.program_bank,b.name,b.position,core.sweep_placed(m.account_id,b.program_bank) cents,h.held,h.wires
        from core.sweep_disclosure_bank b left join lateral (select sum(w.amount_cents)::bigint held,
            jsonb_agg(distinct w.wire_id) wires
          from core.wire_reservation w join core.wire_funding f on f.wire_id=w.wire_id and f.account_id=m.account_id
          where w.program_bank=b.program_bank and w.outcome is null) h on true
        where b.disclosure_version=d.version) q where q.cents<>0),
    'operating_reserved_cents',(select coalesce(sum(w.amount_cents),0) from core.wire_reservation w
      join core.wire_funding f on f.wire_id=w.wire_id and f.account_id=m.account_id
      where w.program_bank is null and w.outcome is null)
      + (select coalesce(sum(t.amount),0) from core.wire_transfer t
        where t.originator->>'account_id'=m.account_id and t.status='submitted' and t.blnk_transaction_id is not null
          and not exists (select from core.wire_funding f where f.wire_id=t.id)),
    -- Money of a wire in release moves between balances before it is saved
    -- here, so the handler reads those from the ledger.
    'releasing',(select coalesce(jsonb_agg('wire:'||f.wire_id),'[]'::jsonb) from core.wire_funding f
      where f.account_id=m.account_id and (f.state='releasing' or f.state='undoing' and f.undo_reason='interrupted')),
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
