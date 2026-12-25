-- The Summit sweep in the database: one approved demo business with two
-- owners, a signed instruction and $6,000,000. Every row is synthetic and
-- everything rolls back.
--
-- Not covered here: sign-in, the HTTP handlers and the ledger. Ids starting
-- with bal_ or txn_ stand for what Blnk would report.
begin;
select plan(17);

-- txn_ stand for what Blnk would report.
insert into core.partner(id,name,instance_id) values ('t06_p','summit test','t06_i');
insert into core.api_token(id,token_hash,token_prefix,actor_type,partner_id,instance_id) values
  ('t06_partner','t06h1','cass_test','partner','t06_p','t06_i'),
  ('t06_bank','t06h2','cass_test','cu_admin',null,'t06_i'),
  ('t06_ops','t06h3','cass_test','pynthia_ops',null,'t06_i');
insert into core.entity(id,partner_id,type,name,status,owners) values
  ('t06_dan','t06_p','person','T06 Dan','active',null),('t06_lily','t06_p','person','T06 Lily','active',null),
  ('t06_eve','t06_p','person','T06 Eve','active',null),
  ('t06_summit','t06_p','business','T06 Summit','active','[{"entity_id":"t06_dan"},{"entity_id":"t06_lily"}]');

-- Seats 1 and 2 sign the sweep. Seats 11 and 12 are their payment sign-ins,
-- and 21 and 22 are later ones. Seat 3 owns nothing.
create temp table seat(n int primary key,person text,role text,u uuid,s uuid);
insert into seat select n,p,r,md5('u'||p)::uuid,gen_random_uuid() from (values
  (1,'t06_dan','administrator'),(2,'t06_lily','approver'),(3,'t06_eve','approver'),
  (11,'t06_dan','administrator'),(12,'t06_lily','approver'),
  (21,'t06_dan','administrator'),(22,'t06_lily','approver')) v(n,p,r);
insert into auth.users(id,email) select distinct u,person||'@example.invalid' from seat;
insert into auth.mfa_factors(id,user_id,friendly_name,factor_type,status,created_at,updated_at)
  select distinct u,u,'t06','totp'::auth.factor_type,'verified'::auth.factor_status,now(),now() from seat;
insert into auth.sessions(id,user_id,factor_id,aal,created_at) select s,u,u,'aal2',now() from seat;

insert into core.account_opening(id,partner_id,entity_id,entity_name,account_type,submitted_by,provenance,entity_hash)
  values ('t06_acct','t06_p','t06_summit','T06 Summit','checking','t06_partner','demo','h');
alter table core.account_opening disable trigger business_opening_check_review;
update core.account_opening set status='approved',approved_by='t06_bank',approved_at=clock_timestamp(),
  reason='test',code='account.opening.approved' where id='t06_acct';
update core.account_opening set status='open',blnk_balance_id='bal_op',blnk_ledger_id='l',balance=0 where id='t06_acct';
alter table core.account_opening enable trigger business_opening_check_review;

create function pg_temp.signers(a int,b int) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('person_entity_id',person,'role',role,'auth_user_id',u) order by n)
  from seat where n in (a,b) $$;
create temp table made(k text primary key,id text);
insert into made select 'mandate',core.record_sweep_mandate('t06_bank','t06_i','t06_acct',now()-interval '1 day','Signed.',pg_temp.signers(1,2));
insert into made select 'claim'||n,core.claim_sweep_access('t06_partner','t06_i',(select id from made where k='mandate'),u,s,person,role)
  from seat where n in (1,2);
select core.approve_sweep_access('t06_bank','t06_i',id,'Matched.') from made where k in ('claim1','claim2');
select core.issue_sweep_session('t06_partner','t06_i','t06_summit',u,s,'t06_sw_'||n,'t06_hash_'||n,now()+interval '14 minutes')
  from seat where n in (1,2);
select core.sign_sweep_enrollment('t06_hash_1','t06_i','t06_acct',24000000,
  (select version from core.sweep_disclosure where current),'{"code":"sweep_enrollment.signed"}');
insert into core.sweep_balance(account_id,purpose,blnk_balance_id) values ('t06_acct','clearing','bal_clearing');
insert into core.sweep_balance(account_id,purpose,blnk_balance_id) select 't06_acct',program_bank,'bal_'||program_bank
  from core.sweep_disclosure_bank b join core.sweep_disclosure d on d.version=b.disclosure_version and d.current;

create function pg_temp.today() returns date language sql as $$ select (clock_timestamp() at time zone 'utc')::date $$;
create function pg_temp.begin_run(available bigint,lease uuid) returns jsonb language sql as $$
  select core.begin_sweep_run('t06_bank','t06_i','t06_acct',pg_temp.today(),available,
    (select id from core.sweep_run where account_id='t06_acct' and status<>'refused' order by created_at desc limit 1),
    lease,'{"code":"sweep_run.started"}') $$;

-- ------------------------------------- a refused run whose debit lands late
create temp table run as select pg_temp.begin_run(600000000,'00000000-0000-4000-8000-000000000001')->'run'->>'id' id;
create function pg_temp.close(debit text,back text,cents bigint,clearing text default 'bal_clearing') returns boolean language sql as $$
  select core.close_refused_sweep_run('t06_bank','t06_i',(select id from run),debit,back,'bal_op',clearing,cents,'{"code":"sweep_run.returned"}') $$;

select is((select amount_cents from core.sweep_run where id=(select id from run)),576000000::bigint,'the run plans everything above target');
select ok(not pg_temp.close(null,null,null),'a run that is still posting cannot be closed');
select ok(not core.refuse_sweep_run('t06_bank','t06_i',(select id from run),'00000000-0000-4000-8000-000000000002','{"code":"sweep_run.refused"}'),
  'only the driver holding the run can refuse it');
select ok(core.refuse_sweep_run('t06_bank','t06_i',(select id from run),'00000000-0000-4000-8000-000000000001','{"code":"sweep_run.refused"}'),
  'its driver refuses it');
select is((select core.refused_sweep_runs('t06_bank','t06_i','t06_acct')->0->>'settled'),'false','the ledger is not final yet');
select is(core.refused_sweep_runs('t06_partner','t06_i','t06_acct'),'[]'::jsonb,'only the bank may look');
update core.sweep_run set created_at=created_at-interval '1 hour',refused_at=refused_at-interval '11 minutes' where id=(select id from run);
select is((select core.refused_sweep_runs('t06_bank','t06_i','t06_acct')->0->>'settled'),'true','ten minutes later it is');

select throws_ok($$select core.record_sweep_posting('t06_bank','t06_i',(select id from run),null,'txn_late','bal_op','bal_clearing',576000000,'{}')$$,
  'P4009','sweep_posting_mismatch','a refused run cannot take the late debit as its own');
select throws_ok($$select pg_temp.close('txn_late',null,576000000)$$,'P4009','sweep_posting_mismatch','a debit needs its return');
select throws_ok($$select pg_temp.close('txn_late','txn_back',1)$$,'P4009','sweep_posting_mismatch','for the same amount');
select throws_ok($$select pg_temp.close('txn_late','txn_back',576000000,'bal_other')$$,'P4009','sweep_posting_mismatch','through the same clearing balance');
select ok(pg_temp.close('txn_late','txn_back',576000000),'the pair closes the run');
select ok(pg_temp.close('txn_late','txn_back',576000000),'a repeat changes nothing');
select is((select string_agg(direction||' '||transaction_id,', ' order by direction desc) from core.sweep_ledger_entry where run_id=(select id from run)),
  'debit txn_late, credit txn_back','both entries are kept once');
select is(core.refused_sweep_runs('t06_bank','t06_i','t06_acct'),'[]'::jsonb,'nothing is left to recover');
select is((select count(*)::int from core.event where resource_id=(select 'sweep_run:'||id from run) and code='sweep_run.returned'),1,'with one event');
select is(pg_temp.begin_run(600000000,'00000000-0000-4000-8000-000000000003')->>'outcome','posting','the same date can then run again');
select * from finish();
rollback;
