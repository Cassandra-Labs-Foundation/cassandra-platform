-- Reviewed sweep findings.
--
-- The operating debit is now a ledger hold first. The driver reads what is
-- left with the hold in place and only then commits or voids it, so a payment
-- in between can no longer take operating below the signed target.
--
-- A run can still be refused while an earlier request is on its way to the
-- ledger. That request then leaves a hold on operating or, for a run started
-- before this change, money in clearing. Every refused run therefore stays
-- open here until the ledger has been checked after such a request could
-- still arrive. Money found in clearing goes back to operating.
alter table "core"."sweep_run" add column "refused_at" timestamptz;
alter table "core"."sweep_run" add column "closed_at" timestamptz;
update core.sweep_run set refused_at=created_at where status='refused';
alter table "core"."sweep_run" add constraint sweep_run_refusal check
  ((status='refused') = (refused_at is not null) and (closed_at is null or closed_at>=refused_at));

create or replace function core.refuse_sweep_run(p_actor text,p_instance text,p_run text,p_lease uuid,p_event jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare r core.sweep_run;
begin
  if not core.sweep_actor(p_actor,p_instance,null) then return false; end if;
  update core.sweep_run x set status='refused',refused_at=clock_timestamp() from core.sweep_mandate m
    where x.id=p_run and x.lease=p_lease and x.status='posting' and x.transaction_id is null
      and m.account_id=x.account_id and m.instance_id=p_instance returning x.* into r;
  if not found then return false; end if;
  perform core.sweep_event('evt_'||r.id||'_refused',p_event,'sweep_run',r.id,r.account_id,
    jsonb_build_object('as_of',r.as_of));
  return true;
end
$$;

-- `settled` means ten minutes have passed, far beyond any request timeout, so
-- an empty answer from the ledger is final.
create function core.refused_sweep_runs(p_actor text,p_instance text,p_account text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'amount_cents',r.amount_cents,
    'settled',r.refused_at<clock_timestamp()-interval '10 minutes') order by r.created_at),'[]'::jsonb)
  from core.sweep_run r join core.sweep_mandate m on m.account_id=r.account_id and m.instance_id=p_instance
  where r.account_id=p_account and r.status='refused' and r.closed_at is null
    and core.sweep_actor(p_actor,p_instance,null)
$$;

-- p_debit null: the ledger holds nothing for this run, or only a voided hold.
-- Otherwise the debit reached clearing and p_return brought it back. Both are
-- saved as this run's operating pair, and the run stays refused.
create function core.close_refused_sweep_run(p_actor text,p_instance text,p_run text,p_debit text,p_return text,
  p_operating text,p_clearing text,p_amount bigint,p_event jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare r core.sweep_run;
begin
  if not core.sweep_actor(p_actor,p_instance,null) then return false; end if;
  select x.* into r from core.sweep_run x join core.sweep_mandate m on m.account_id=x.account_id
    and m.instance_id=p_instance where x.id=p_run for update of x;
  if not found or r.status<>'refused' then return false; end if;
  if r.closed_at is not null then return true; end if;
  if (p_debit is null) <> (p_return is null) then
    raise exception using errcode='P4009',message='sweep_posting_mismatch'; end if;
  if p_debit is not null then
    if p_amount is distinct from r.amount_cents
      or p_operating is distinct from (select blnk_balance_id from core.account where id=r.account_id)
      or p_clearing is distinct from (select blnk_balance_id from core.sweep_balance
        where account_id=r.account_id and purpose='clearing')
    then raise exception using errcode='P4009',message='sweep_posting_mismatch'; end if;
    insert into core.sweep_ledger_entry(run_id,account_id,program_bank,direction,amount_cents,transaction_id)
      values(r.id,r.account_id,null,'debit',r.amount_cents,p_debit),(r.id,r.account_id,null,'credit',r.amount_cents,p_return);
    perform core.sweep_event('evt_'||r.id||'_returned',p_event,'sweep_run',r.id,r.account_id,
      jsonb_build_object('as_of',r.as_of,'amount_cents',r.amount_cents,'transaction_id',p_return));
  end if;
  update core.sweep_run set closed_at=clock_timestamp() where id=r.id;
  return true;
end
$$;
revoke all on function core.refused_sweep_runs(text,text,text),
  core.close_refused_sweep_run(text,text,text,text,text,text,text,bigint,jsonb) from public,anon,authenticated;
grant execute on function core.refused_sweep_runs(text,text,text),
  core.close_refused_sweep_run(text,text,text,text,text,text,text,bigint,jsonb) to service_role;
