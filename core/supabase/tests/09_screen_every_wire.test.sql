-- Every wire needs a clear sanctions comparison of its payee, whatever its
-- profile (20270102000000_screen_every_wire.sql). Hand-authored, like 04 and
-- 05. Everything rolls back.
--
-- These wires are outside the bank profile: no bank-approved business limit
-- and no personal preparer. 05 and 06 cover wires under the profile. The
-- comparisons below are rows written by this test. No name was sent anywhere
-- and Treasury was not asked: what is tested is what the database refuses
-- when a comparison is missing, not the comparison itself.
begin;
select plan(24);

insert into core.partner(id,name,instance_id) values ('t09_p','screen every wire test','t09_i');

create temp table made(k text primary key, id uuid) on commit drop;
-- An ordinary wire as the prepare endpoint first saves it.
create function pg_temp.wire(k text, screening jsonb default null) returns uuid language plpgsql as $$
declare w uuid := gen_random_uuid();
begin
  insert into core.wire_transfer(id,amount,originator,beneficiary,status,partner_id,dual_control_status,created_by,beneficiary_screening)
    values (w,10000,'{"account_id":"t09_acct"}','{"name":"T09 Maple Parts","country":"US","routing_number":"021000021"}',
      'pending_approval','t09_p','required','t09_partner',screening);
  insert into made values (k,w);
  return w;
end $$;
create function pg_temp.set(k text, col text, val text) returns void language plpgsql as $$
begin
  execute format('update core.wire_transfer set %I=%L where id=%L',col,val,(select id from made where made.k=$1));
end $$;

select lives_ok($$select pg_temp.wire('none')$$,'a wire can be saved before its payee is compared');
select is((select business_prior_cents is null and prepared_by_person is null from core.wire_transfer
  where id=(select id from made where k='none')),true,'and it is outside the bank profile');

-- ------------------------------------------------ no comparison, no way on
select throws_ok($$select pg_temp.set('none','status','submitted')$$,'P0001','beneficiary_screening_required',
  'a wire with no comparison cannot be submitted');
select throws_ok($$select pg_temp.set('none','status','in_review')$$,'P0001','beneficiary_screening_required',
  'nor parked for a limit exception');
select throws_ok($$select pg_temp.set('none','dual_control_status','approved')$$,'P4009','beneficiary_screening_required',
  'nor approved');
select throws_ok($$select pg_temp.set('none','dual_control_status','not_required')$$,'P4009','beneficiary_screening_required',
  'nor excused from approval');
select throws_ok($$insert into core.wire_transfer(id,amount,originator,beneficiary,status,partner_id,dual_control_status,created_by)
    values (gen_random_uuid(),10000,'{"account_id":"t09_acct"}','{"name":"T09 Maple Parts"}','submitted','t09_p','required','t09_partner')$$,
  'P0001','beneficiary_screening_required','nor inserted as already submitted');
select lives_ok($$select pg_temp.set('none','status','rejected')$$,'it can still be rejected');

-- --------------------------------------------------- a match stops it too
select lives_ok($$select pg_temp.wire('match','{"result":"potential_match"}')$$,'a wire can carry a match');
select throws_ok($$select pg_temp.set('match','status','submitted')$$,'P0001','beneficiary_screening_required',
  'a matched wire cannot be submitted');
select throws_ok($$select pg_temp.set('match','dual_control_status','approved')$$,'P4009','beneficiary_screening_required',
  'nor approved');
select throws_ok($$update core.wire_transfer set beneficiary_screening='{"result":"clear"}'
    where id=(select id from made where k='match')$$,'P0001','wire_beneficiary_is_final','and its comparison cannot be rewritten');

-- ------------------------------------------------------- a clear one goes on
select lives_ok($$select pg_temp.wire('late')$$,'a second wire, not yet compared');
select lives_ok($$update core.wire_transfer set beneficiary_screening='{"result":"clear"}'
    where id=(select id from made where k='late')$$,'the comparison is saved once');
select throws_ok($$update core.wire_transfer set beneficiary='{"name":"T09 Someone Else"}'
    where id=(select id from made where k='late')$$,'P0001','wire_beneficiary_is_final',
  'the payee it speaks for cannot change afterwards');
select throws_ok($$update core.wire_transfer set beneficiary_screening=null
    where id=(select id from made where k='late')$$,'P0001','wire_beneficiary_is_final','nor can the comparison be removed');
select lives_ok($$select pg_temp.set('late','status','submitted')$$,'a clear wire is submitted');
select lives_ok($$select pg_temp.set('late','dual_control_status','approved')$$,'and approved');
select is((select status||'/'||dual_control_status from core.wire_transfer where id=(select id from made where k='late')),
  'submitted/approved','it waits for release, approved');

-- ------------------------------ a wire submitted before every wire was screened
-- Such rows exist only from before this rule. Put one in place with the guard
-- off, then turn it back on.
alter table core.wire_transfer disable trigger wire_beneficiary_guard;
select pg_temp.wire('old');
update core.wire_transfer set status='submitted',dual_control_status='approved',blnk_transaction_id='t09_hold'
  where id=(select id from made where k='old');
alter table core.wire_transfer enable trigger wire_beneficiary_guard;
select throws_ok($$update core.wire_transfer set release_by='t09_partner',release_amount_cents=10000,release_at=clock_timestamp()
    where id=(select id from made where k='old')$$,'P4009','beneficiary_screening_required',
  'an approved wire with no comparison cannot claim its release');
select is((select release_by from core.wire_transfer where id=(select id from made where k='old')),null,
  'so nothing is released');
select lives_ok($$update core.wire_transfer set closing_as='canceled',closing_by='t09_partner',closing_at=clock_timestamp()
    where id=(select id from made where k='old')$$,'it can still be closed');
select lives_ok($$select pg_temp.set('old','status','canceled')$$,'and canceled');

-- The clear wire's release claim is not stopped by this guard.
update core.wire_transfer set blnk_transaction_id='t09_hold2' where id=(select id from made where k='late');
select lives_ok($$update core.wire_transfer set release_by='t09_partner',release_amount_cents=10000,release_at=clock_timestamp()
    where id=(select id from made where k='late')$$,'a clear, approved wire claims its release');

select * from finish();
rollback;
