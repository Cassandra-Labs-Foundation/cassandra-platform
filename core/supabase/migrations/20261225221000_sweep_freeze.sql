-- A frozen account is held. Suspend sweep mandates, claims, approvals and
-- sessions while any account or institution freeze is live. The bank's saved
-- mandate and decisions are untouched, so access resumes only on release.
create or replace function core.sweep_eligible(p_account text,p_instance text)
returns table (entity_id text,partner_id text,owners jsonb)
language sql stable set search_path = '' as $$
  select b.id,p.id,b.owners
  from core.account_opening o
  join core.account a on a.id=o.id and a.entity_id=o.entity_id and a.partner_id=o.partner_id
  join core.entity b on b.id=a.entity_id and b.partner_id=a.partner_id and b.type='business'
  join core.partner p on p.id=a.partner_id and p.instance_id=p_instance and p.status='active'
  join core.api_token t on t.id=o.approved_by and t.actor_type='cu_admin' and t.instance_id=p_instance
  where o.id=p_account and o.provenance='demo' and o.status='open' and o.approved_at is not null
    and o.account_type='checking' and a.account_type='checking' and a.status='open' and a.lock_type='none'
    and a.restriction is null and a.blnk_balance_id=o.blnk_balance_id and b.status in ('pending','active')
    and a.debits_blocked is not true
    and not exists (select from core.account_freeze f where f.account_ref=a.id and f.released_at is null)
    and not exists (select from core.institution_freeze i where i.activated_at is not null and i.released_at is null)
    and not core.identity_hold(o)
    and not exists (select from core.account_opening s where s.entity_id=b.id and s.status<>'open')
$$;
revoke all on function core.sweep_eligible(text,text) from public,anon,authenticated,service_role;
