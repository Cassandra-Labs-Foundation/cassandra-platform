-- ACH and book transfers have no personal approval yet. Once the bank has
-- activated an administrator or approver on a business, a partner token cannot
-- send that business's money to anyone else on those rails either. Transfers
-- between the business's own accounts, and staff entries, stay as they were.
alter table "core"."transfer" add column "created_by" text;

create function core.guard_personal_rails() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  payer text;
begin
  select entity_id into payer from core.account where id=new.originator->>'account_id';
  if payer is null or not core.personal_payments_required(payer) then return new; end if;
  -- Nested, because an ACH row has no beneficiary column to read.
  if tg_table_name='transfer' then
    if exists (select 1 from core.account where id=new.beneficiary->>'account_id' and entity_id=payer)
      then return new; end if;
  end if;
  -- An entry that does not name its staff token counts as the partner's.
  if new.created_by='tok_demo_bootstrap' or exists (select 1 from core.api_token
      where id=new.created_by and actor_type in ('cu_admin','pynthia_ops')) then return new; end if;
  raise exception using errcode='P4003', message='personal_approval_required';
end
$$;
revoke all on function core.guard_personal_rails() from public,anon,authenticated;
create trigger personal_payment_rail before insert or update of originator,created_by on core.ach_transfer
  for each row execute function core.guard_personal_rails();
create trigger personal_payment_rail before insert or update of originator,beneficiary,created_by on core.transfer
  for each row execute function core.guard_personal_rails();
