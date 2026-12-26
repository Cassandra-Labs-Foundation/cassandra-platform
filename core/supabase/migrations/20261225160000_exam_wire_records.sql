-- A single snapshot binds a pending request, its current owner and the
-- account. NULL means unavailable. [] means an authorized empty page.
create function core.exam_wire_records(
  p_reader text, p_instance text, p_partner text, p_request text,
  p_account text, p_section text, p_after text, p_limit integer
) returns jsonb language sql stable security invoker set search_path = '' as $$
  select (
    with orders as (
      select w.id::text as wire_id, w.amount, w.status, w.created_at
      from core.wire_transfer w
      where w.partner_id = r.partner_id and w.originator->>'account_id' = a.id
        and w.created_at between r.window_start and r.window_end
    ), records as (
      select o.wire_id as id, jsonb_build_object(
        'id', o.wire_id, 'account_id', a.id, 'amount_cents', o.amount,
        'status', o.status, 'created_at', o.created_at
      ) as item
      from orders o where p_section = 'wire'
      union all
      select b.id, jsonb_build_object(
        'id', b.id, 'wire_id', o.wire_id, 'alert_type', b.alert_type,
        'status', b.status, 'created_at', b.created_at
      )
      from orders o
      join core.event e on e.resource_id = 'wire_transfer:' || o.wire_id
        and e.resource_type = 'wire_transfer' and e.code = 'bsa_alert.created'
      join core.bsa_alert b on b.event_id = e.id
      where p_section = 'alert'
        and e.created_at between r.window_start and r.window_end
        and b.created_at between r.window_start and r.window_end
    )
    select coalesce(jsonb_agg(page.item order by page.id collate "C"), '[]'::jsonb)
    from (
      -- Both IDs are unique. Ties in created_at never lose a record.
      select id, item from records
      where p_after is null or id collate "C" > p_after
      order by id collate "C"
      limit p_limit + 1
    ) page
  )
  from core.exam_request r
  join core.partner p on p.id = r.partner_id and p.instance_id = r.instance_id and p.status = 'active'
  join core.entity c on c.id = r.subject_ref and c.partner_id = p.id and c.type = 'business'
  join core.account a on a.entity_id = c.id and a.partner_id = p.id and a.created_at <= r.window_end
  join core.api_token t on t.id = p_reader and t.instance_id = r.instance_id
  where r.id = p_request and r.status = 'pending' and r.instance_id = p_instance
    and r.partner_id = p_partner and a.id = p_account
    and t.partner_id is null and t.status = 'active' and (t.expires_at is null or t.expires_at > now())
    and ((t.actor_type = 'cu_admin' and 'bsa_officer' = any(t.roles))
      or (t.actor_type = 'pynthia_ops' and 'bsa_investigator' = any(t.roles)))
    and p_section in ('wire', 'alert') and p_limit between 1 and 200
$$;

revoke all on function core.exam_wire_records(text,text,text,text,text,text,text,integer)
  from public, anon, authenticated;
grant execute on function core.exam_wire_records(text,text,text,text,text,text,text,integer)
  to service_role;
