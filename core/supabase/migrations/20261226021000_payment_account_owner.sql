-- An ACH entry or card authorization belongs to the partner that owns the account
-- it debits. Fires only on new rows and ownership changes, so older rows stand.
create function core.guard_payment_owner() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from core.account a
      where a.id = new.originator->>'account_id' and a.partner_id = new.partner_id) then
    raise exception 'account not found' using errcode='P4004';
  end if;
  return new;
end $$;
revoke all on function core.guard_payment_owner() from public, anon, authenticated;
grant execute on function core.guard_payment_owner() to service_role;

create trigger ach_account_owner before insert or update of originator, partner_id on core.ach_transfer
  for each row execute function core.guard_payment_owner();
create trigger card_account_owner before insert or update of originator, partner_id on core.card_authorization
  for each row execute function core.guard_payment_owner();
