-- Client roles, personal wire authority and the payee callback, exercised in
-- the database. Hand-authored, like 04. Everything rolls back.
--
-- Not covered here: Supabase sign-in, the HTTP handlers, the ledger and the
-- identity decision. business_opening_check_review holds every business with
-- nominated logins until the bank releases it, so this file first shows the
-- hold refusing approval, then disables that one trigger to reach the code
-- behind it. Every callback row below is synthetic: no call was placed.
begin;
select plan(147);

insert into core.partner(id,name,instance_id) values ('t05_p','client wire test','t05_i');
insert into core.api_token(id,token_hash,token_prefix,actor_type,partner_id,instance_id) values
  ('t05_partner','t05h1','t05','partner','t05_p','t05_i'),
  ('t05_partner2','t05h2','t05','partner','t05_p','t05_i'),
  ('t05_ops','t05h3','t05','pynthia_ops',null,'t05_i'),
  ('t05_bank','t05h4','t05','cu_admin',null,'t05_i'),
  ('t05_other_ops','t05h5','t05','pynthia_ops',null,'t05_elsewhere');
insert into core.entity(id,partner_id,type,name,status) values
  ('t05_bright','t05_p','business','T05 Bright','active'),('t05_rival','t05_p','business','T05 Rival','active'),
  ('t05_plain','t05_p','business','T05 Plain','active'),
  ('t05_ana','t05_p','person','T05 Ana','active'),('t05_ben','t05_p','person','T05 Ben','active'),
  ('t05_kate','t05_p','person','T05 Kate','active'),('t05_eve','t05_p','person','T05 Eve','active'),
  ('t05_finn','t05_p','person','T05 Finn','active');

-- Four people with a second factor and a live sign-in.
create temp table seat(n int primary key, person text, biz text, role text, u uuid, f uuid, s uuid) on commit drop;
insert into seat select n,p,b,r,gen_random_uuid(),gen_random_uuid(),gen_random_uuid() from (values
  (1,'t05_ana','t05_bright','administrator'),(2,'t05_ben','t05_bright','approver'),
  (3,'t05_kate','t05_bright','viewer'),(4,'t05_eve','t05_rival','administrator'),
  (5,'t05_finn','t05_rival','approver')) v(n,p,b,r);
insert into auth.users(id,email) select u,'t05-'||n||'@example.invalid' from seat;
insert into auth.mfa_factors(id,user_id,friendly_name,factor_type,status,created_at,updated_at)
  select f,u,'t05','totp','verified',now(),now() from seat;
insert into auth.sessions(id,user_id,factor_id,aal,created_at) select s,u,f,'aal2',now() from seat;

insert into core.entity_role(id,partner_id,entity_id,person_entity_id,role,recorded_by,code,entity_hash,provenance,auth_user_id,status)
  select 't05_role_'||n,'t05_p',biz,person,role,'t05_partner','entity.role.added','h','demo',u,'pending' from seat;
insert into core.client_session(id,role_id,token_hash,issuer_token_id,auth_session_id,expires_at)
  select 't05_cs_'||n,'t05_role_'||n,'t05_hash_'||n,'t05_partner',s,now()+interval '10 minutes' from seat;

insert into core.account_opening(id,partner_id,entity_id,entity_name,account_type,submitted_by,provenance,entity_hash)
  values ('t05_acct','t05_p','t05_bright','T05 Bright','checking','t05_partner','demo','h'),
         ('t05_acct_r','t05_p','t05_rival','T05 Rival','checking','t05_partner','demo','h'),
         ('t05_acct_p','t05_p','t05_plain','T05 Plain','checking','t05_partner','demo','h');

create function pg_temp.approve(id text) returns void language sql as $$
  update core.account_opening set status='approved',approved_by='t05_bank',approved_at=clock_timestamp(),
    reason='test',code='account.opening.approved' where account_opening.id=$1 $$;
create function pg_temp.open(id text) returns void language sql as $$
  update core.account_opening set status='open',blnk_balance_id='bal_'||$1,blnk_ledger_id='l',balance=0
    where account_opening.id=$1 $$;

-- ------------------------------------------------------------ activation
select throws_ok($$select pg_temp.approve('t05_acct')$$,'P0001','independent_identity_required',
  'the identity hold still refuses a business with nominated logins');
select is((select status from core.current_client_session('t05_hash_1','t05_i')),'pending','Ana starts pending');
select is_empty($$select * from core.client_payment_access('t05_cs_1','t05_acct')$$,'pending gives no payment access');
select throws_ok($$update core.entity_role set status='active' where id='t05_role_1'$$,'23514',null,
  'a role cannot be active without the bank decision');
select ok(not has_table_privilege('service_role','core.entity_role','update,delete')
  and not has_column_privilege('service_role','core.entity_role','activated_at','insert')
  and has_column_privilege('service_role','core.entity_role','auth_user_id','insert'),'nor can the API write one');
alter table core.account_opening disable trigger business_opening_check_review;
select pg_temp.approve(id) from (values ('t05_acct'),('t05_acct_r'),('t05_acct_p')) v(id);
select is((select count(*)::int from core.entity_role where entity_id='t05_bright' and status='active'),0,
  'approved but not yet open activates nobody');
select pg_temp.open(id) from (values ('t05_acct'),('t05_acct_r'),('t05_acct_p')) v(id);
select is((select count(*)::int from core.entity_role r join seat s on s.person=r.person_entity_id and s.u=r.auth_user_id
  where r.entity_id='t05_bright' and r.status='active' and r.activated_by='t05_bank' and r.activation_opening_id='t05_acct'),3,
  'opening activates the same three people and logins');
select is((select count(*)::int from core.event where code='entity.role.activated' and resource_id='t05_bright'),3,
  'one event per activation');
select is((select status from core.current_client_session('t05_hash_1','t05_i')),'active','the session reads the live status');
select is((select role from core.client_payment_access('t05_cs_1','t05_acct')),'administrator','Ana may act');
select is_empty($$select * from core.client_payment_access('t05_cs_3','t05_acct')$$,'a viewer may not act');
select is_empty($$select * from core.client_payment_access('t05_cs_4','t05_acct')$$,'another company may not act');

-- ----------------------------------------------------------- preparation
create function pg_temp.wire(actor text,acct text,number text,claim text default null) returns uuid language plpgsql as $$
declare w uuid := gen_random_uuid();
begin
  insert into core.wire_transfer(id,amount,originator,beneficiary,status,partner_id,dual_control_status,created_by,
      created_at,prepared_by_person,prepared_by_role,beneficiary_screening)
    values (w,3800000,jsonb_build_object('account_id',acct),jsonb_build_object('name','T05  Maple Parts','country','US',
      'routing_number','021000021','account_number',number),'pending_approval','t05_p','required',actor,clock_timestamp(),
      claim,case when claim is not null then 'administrator' end,'{"result":"clear"}');
  update core.wire_transfer set status='submitted' where id=w;
  insert into core.payment_approval(id,resource_type,resource_id,created_by,basis)
    values ('appr_wire_transfer_'||w,'wire_transfer',w::text,actor,'test');
  return w;
end $$;
create function pg_temp.decide(session text,wire uuid,outcome text) returns jsonb language sql as $$
  select core.decide_client_wire($1,'t05_p',$2,$3,null,'demo','eps.wire.second_approval') $$;
select throws_ok($$select pg_temp.wire('t05_partner','t05_acct','44')$$,'P4003','payment_access_refused',
  'the partner cannot prepare for a business with personal roles');
select throws_ok($$select pg_temp.wire('t05_partner','t05_acct','44','t05_ana')$$,'P4003','payment_access_refused',
  'nor by naming Ana');
select throws_ok($$select pg_temp.wire('t05_cs_2','t05_acct','44')$$,'P4003','administrator_required','Ben cannot prepare');
select throws_ok($$select pg_temp.wire('t05_cs_3','t05_acct','44')$$,'P4003','payment_access_refused','Kate cannot prepare');
select throws_ok($$select pg_temp.wire('t05_cs_4','t05_acct','44')$$,'P4003','payment_access_refused',
  'another company cannot prepare');
select throws_ok($$select pg_temp.wire('t05_cs_1','t05_acct_p','44')$$,'P4003','payment_access_refused',
  'a client session cannot use an account outside its company');

-- The contact is verified before the first wire.
create temp table made(k text primary key, id text) on commit drop;
create function pg_temp.contact(actor text,phone text,key text) returns text language sql as $$
  select core.verify_beneficiary_contact($1,'t05_p','T05 Maple Parts',$2,'synthetic test row',$3,'demo',
    'beneficiary.contact.verified')->>'contact_id' $$;
create function pg_temp.call(contact text,ref text,number text,outcome text) returns text language sql as $$
  select core.record_beneficiary_call('t05_ops','t05_p',$1,$2,'021000021',$3,$4,'synthetic: no call placed',
    clock_timestamp(),'Synthetic test row. No call was placed.','k_'||$2,'demo','beneficiary.callback.filed')->>'callback_id' $$;
create function pg_temp.link(wire text,ref text,actor text default 't05_ops') returns jsonb language sql as $$
  select core.link_wire_callback($3,'t05_p',(select id::uuid from made where k=$1),$2,'demo','wire_transfer.callback.recorded') $$;
select throws_ok($$select pg_temp.contact('t05_partner','+14155550100','c0')$$,'P4003','operations_required',
  'a partner cannot file a verified contact');
select throws_ok($$select pg_temp.contact('t05_other_ops','+14155550100','c0')$$,'P4003','operations_required',
  'nor operations on another instance');
insert into made select 'contact',pg_temp.contact('t05_ops','+14155550100','c1');
select is(pg_temp.contact('t05_ops','+14155550100','c1'),(select id from made where k='contact'),'contact retry returns the original');
select throws_ok($$select pg_temp.contact('t05_ops','+14155550199','c1')$$,'P4009','idempotency_key_reused',
  'a retry cannot change the number');

insert into made select 'w1',pg_temp.wire('t05_cs_1','t05_acct','44');
select results_eq($$select prepared_by_person,prepared_by_role,created_by from core.wire_transfer where id=(select id::uuid from made where k='w1')$$,
  $$values ('t05_ana','administrator','t05_cs_1')$$,'person, role and session are stamped');
select is((select prepared_by_person from core.payment_approval where resource_id=(select id from made where k='w1')),'t05_ana',
  'the approval record names the preparer');
select throws_ok($$update core.wire_transfer set prepared_by_person='t05_ben' where id=(select id::uuid from made where k='w1')$$,
  'P0001','wire_preparer_is_final','the preparer cannot be rewritten');

-- -------------------------------------------------- approval and callback
create function pg_temp.d(session text,k text,outcome text) returns jsonb language sql as $$
  select pg_temp.decide($1,(select id::uuid from made where made.k=$2),$3) $$;
select throws_ok($$select pg_temp.d('t05_cs_1','w1','approve')$$,'P4009','dual_control_violation','Ana cannot approve her own');
select throws_ok($$select pg_temp.d('t05_cs_3','w1','approve')$$,'P4003','payment_access_refused','Kate cannot approve');
select throws_ok($$select pg_temp.d('t05_cs_5','w1','approve')$$,'P4003','payment_access_refused','another company''s approver cannot');
select throws_ok($$select pg_temp.d('t05_partner2','w1','approve')$$,'P4003','payment_access_refused','a partner token cannot');
select throws_ok($$update core.payment_approval set approved_by='t05_partner2',approved_at=now(),approved_by_person='t05_ben'
  where resource_id=(select id from made where k='w1')$$,'P4003','payment_access_refused','not even by writing the row and naming Ben');
select throws_ok($$update core.wire_transfer set dual_control_status='approved' where id=(select id::uuid from made where k='w1')$$,
  'P0001','personal_approval_required','the flag cannot be set without the approval');
select throws_ok($$select pg_temp.d('t05_cs_2','w1','approve')$$,'P4009','callback_required','Ben waits for the callback');

select throws_ok($$select pg_temp.link('w1','unknown')$$,'P4009','callback_evidence_not_found','an unknown reference is refused');
select lives_ok($$select pg_temp.call((select id from made where k='contact'),'r-other','45','confirmed')$$,'synthetic call, other account');
select throws_ok($$select pg_temp.link('w1','r-other')$$,'P4009','callback_details_mismatch','a call about other details is refused');
insert into made select 'late',pg_temp.contact('t05_ops','+14155550111','c2');
select lives_ok($$select pg_temp.call((select id from made where k='late'),'r-late','44','confirmed')$$,'synthetic call, late contact');
select throws_ok($$select pg_temp.link('w1','r-late')$$,'P4009','contact_verified_after_wire',
  'a contact added after the wire is refused');
select throws_ok($$select core.record_beneficiary_call('t05_ops','t05_p',(select id from made where k='contact'),'r-early',
  '021000021','44','confirmed','synthetic: no call placed',now()-interval '1 day','Synthetic.','k_early','demo','beneficiary.callback.filed')$$,
  'P4009','call_precedes_contact_verification','a call before the contact was verified is refused');
select lives_ok($$select pg_temp.call((select id from made where k='contact'),'r-1','44','confirmed')$$,'synthetic call, matching');
select throws_ok($$select pg_temp.link('w1','r-1','t05_partner')$$,'P4003','operations_required','a partner cannot attach it');
select is(pg_temp.link('w1','r-1')->>'replay','false','operations attach it');
select is(pg_temp.link('w1','r-1')->>'replay','true','a retry returns the original');
select is((select core.payee_check(w) from core.wire_transfer w where id=(select id::uuid from made where k='w1')),'confirmed','confirmed');
select throws_ok($$update core.beneficiary_callback set wire_id=null,linked_by=null$$,
  '23514',null,'a link cannot be half removed');

update core.client_session set revoked_at=now() where id='t05_cs_2';
select throws_ok($$select pg_temp.d('t05_cs_2','w1','approve')$$,'P4003','payment_access_refused','an ended session cannot approve');
update core.client_session set revoked_at=null where id='t05_cs_2';
insert into core.account_freeze(id,account_ref,authority,precedence,applied_at,applied_by) values ('t05_fz','t05_acct','fraud_hold',1,now(),'t05_bank');
select throws_ok($$select pg_temp.d('t05_cs_2','w1','approve')$$,'P4003','payment_access_refused','a frozen account refuses');
delete from core.account_freeze where id='t05_fz';
update core.account set restriction='deposit_only' where id='t05_acct';
select throws_ok($$select pg_temp.d('t05_cs_2','w1','approve')$$,'P4003','payment_access_refused','a restricted account refuses');
update core.account set restriction=null where id='t05_acct';
update auth.mfa_factors set status='unverified' where user_id=(select u from seat where n=2);
select throws_ok($$select pg_temp.d('t05_cs_2','w1','approve')$$,'P4003','payment_access_refused','a lost second factor refuses');
update auth.mfa_factors set status='verified' where user_id=(select u from seat where n=2);

select is(pg_temp.d('t05_cs_2','w1','approve')->>'approver_person','t05_ben','Ben approves');
select results_eq($$select prepared_by_person,approved_by_person,decided_by_role,approved_by from core.payment_approval
  where resource_id=(select id from made where k='w1')$$,$$values ('t05_ana','t05_ben','approver','t05_cs_2')$$,'both people are recorded');
select is(pg_temp.d('t05_cs_2','w1','approve')->>'replay','true','a repeat returns the original decision');
select throws_ok($$select pg_temp.d('t05_cs_2','w1','reject')$$,'P4009','decision_already_recorded','the decision is final');

-- --------------------------------------------------------------- release
-- The API claims the release, then asks the ledger to pay, then completes.
create function pg_temp.claim(actor text,k text,cents bigint default 3800000) returns text language sql as $$
  update core.wire_transfer set release_by=$1,release_amount_cents=$3,release_at=clock_timestamp()
    where id=(select id::uuid from made where made.k=$2) returning release_person $$;
create function pg_temp.mark(k text,st text) returns void language sql as $$
  update core.wire_transfer set status=$2 where id=(select id::uuid from made where made.k=$1) $$;
select throws_ok($$select pg_temp.mark('w1','completed')$$,'P4009','release_required','an approved wire cannot complete without a release');
select throws_ok($$select pg_temp.claim('t05_cs_1','w1')$$,'P4009','not_held','nothing to release before the ledger holds it');
update core.wire_transfer set blnk_transaction_id='hold_'||id where status='submitted';
select throws_ok($$select pg_temp.claim('t05_partner','w1')$$,'P4003','payment_access_refused','a partner token cannot release it');
select throws_ok($$select pg_temp.claim('t05_ops','w1')$$,'P4003','payment_access_refused','nor can staff');
select throws_ok($$select pg_temp.claim('t05_cs_2','w1')$$,'P4003','administrator_required','nor can the approver');
update core.client_session set revoked_at=now() where id='t05_cs_1';
select throws_ok($$select pg_temp.claim('t05_cs_1','w1')$$,'P4003','payment_access_refused','nor an administrator who has signed out');
update core.client_session set revoked_at=null where id='t05_cs_1';
insert into core.account_freeze(id,account_ref,authority,precedence,applied_at,applied_by) values ('t05_fz2','t05_acct','fraud_hold',1,now(),'t05_bank');
select throws_ok($$select pg_temp.claim('t05_cs_1','w1')$$,'P4003','payment_access_refused','nor anyone on a frozen account');
delete from core.account_freeze where id='t05_fz2';
select throws_ok($$select pg_temp.claim('t05_cs_1','w1',3800001)$$,'P4009','release_amount_is_final','nor for more than was approved');
select is(pg_temp.claim('t05_cs_1','w1'),'t05_ana','Ana releases it and is named by the database');
select throws_ok($$select pg_temp.claim('t05_cs_1','w1')$$,'P4009','release_in_progress','a second release waits for the first');
select throws_ok($$select pg_temp.mark('w1','canceled')$$,'P4009','release_in_progress','and so does a cancellation');
select throws_ok($$update core.wire_transfer set release_person='t05_ben' where release_by is not null$$,'P4009','release_required',
  'the releaser cannot be rewritten');
-- The money has moved. The record must be finished whatever happened since.
update core.client_session set revoked_at=now() where id='t05_cs_1';
update core.wire_transfer set blnk_transaction_id='child' where id=(select id::uuid from made where k='w1');
select lives_ok($$select pg_temp.mark('w1','completed')$$,'a claimed wire completes even after Ana signs out');
update core.client_session set revoked_at=null where id='t05_cs_1';
select is((select release_hold_id from core.wire_transfer where id=(select id::uuid from made where k='w1')),
  (select 'hold_'||id from made where k='w1'),'and still names its original hold');

-- ------------------------------------------- partner flow, repeat and change
insert into made select 'plain',pg_temp.wire('t05_partner','t05_acct_p','44','t05_ana');
select is((select prepared_by_person from core.wire_transfer where id=(select id::uuid from made where k='plain')),null,
  'a business without personal roles keeps the partner flow and records no person');
select lives_ok($$update core.payment_approval set approved_by='t05_partner2',approved_at=now()
  where resource_id=(select id from made where k='plain')$$,'where a second partner token still approves');
insert into made select 'w2',pg_temp.wire('t05_cs_1','t05_acct','44');
select is((select core.payee_check(w) from core.wire_transfer w where id=(select id::uuid from made where k='w2')),'known_payee',
  'a paid, confirmed payee is not new');
insert into made select 'w3',pg_temp.wire('t05_cs_1','t05_acct','46');
select is((select core.payee_check(w) from core.wire_transfer w where id=(select id::uuid from made where k='w3')),'unconfirmed',
  'a changed account number is a changed payee');
select throws_ok($$select pg_temp.d('t05_cs_2','w3','approve')$$,'P4009','callback_required','and needs its own callback');
select is(pg_temp.d('t05_cs_2','w3','reject')->>'approver_person','t05_ben','Ben can decline without one');

-- -------------------------------- a protected wire starts at the beginning
create function pg_temp.raw(actor text,acct text,st text,dual text,at timestamptz,number text default '77') returns uuid language sql as $$
  insert into core.wire_transfer(id,amount,originator,beneficiary,status,partner_id,dual_control_status,created_by,created_at,beneficiary_screening)
    values (gen_random_uuid(),3800000,jsonb_build_object('account_id',$2),jsonb_build_object('name','T05  Maple Parts','country','US',
      'routing_number','021000021','account_number',$6),$3,'t05_p',$4,$1,$5,'{"result":"clear"}') returning id $$;
select throws_ok(format($$select pg_temp.raw('t05_cs_1','t05_acct',%L,%L,now(),'44')$$,st,dual),'P4009','wire_must_start_unapproved',
  'a client wire cannot be inserted as '||st||', '||dual) from (values ('pending_approval','approved'),
  ('pending_approval','rejected'),('submitted','required'),('completed','approved'),('rejected','rejected')) v(st,dual);

insert into made select 'w4',pg_temp.wire('t05_cs_1','t05_acct','44');
update core.wire_transfer set blnk_transaction_id='hold_'||id where status='submitted';
select is(pg_temp.d('t05_cs_2','w4','approve')->>'approver_person','t05_ben','Ben approves a repeat payment');
select lives_ok($$select pg_temp.call((select id from made where k='late'),'r-no','44','not_confirmed')$$,'synthetic refusal');
select is((select core.payee_check(w) from core.wire_transfer w where id=(select id::uuid from made where k='w2')),'unconfirmed',
  'a contact who later rejects the details stops the known payee');
select throws_ok($$select pg_temp.claim('t05_cs_1','w4')$$,'P4009','callback_required',
  'and stops an approved wire before the ledger is asked');
select throws_ok($$select pg_temp.mark('w4','completed')$$,'P4009','release_required','which then cannot complete either');

-- ------------------------------ times and accounts are the database's own
insert into made select 'future',pg_temp.raw('t05_cs_1','t05_acct','pending_approval','required',now()+interval '1 day');
select ok((select created_at<=clock_timestamp() from core.wire_transfer where id=(select id::uuid from made where k='future')),
  'the database sets the time of a protected wire');
insert into made select 'after',pg_temp.contact('t05_ops','+14155550122','c3');
select lives_ok($$select pg_temp.call((select id from made where k='after'),'r-after','77','confirmed')$$,'synthetic call, later contact');
select pg_temp.mark('future','submitted');
select throws_ok($$select pg_temp.link('future','r-after')$$,'P4009','contact_verified_after_wire','so a later contact never qualifies');
select throws_ok($$update core.wire_transfer set originator='{"account_id":"t05_acct"}' where id=(select id::uuid from made where k='plain')$$,
  'P0001','wire_account_is_final','a partner wire cannot be moved onto a protected account');

-- The same rules on a partner wire under a bank-approved limit.
alter table core.account_opening disable trigger user;
update core.account_opening set wire_limit_cents=5000000 where id='t05_acct_p';
alter table core.account_opening enable trigger user;
insert into made select 'prof',pg_temp.wire('t05_partner','t05_acct_p','88');
select throws_ok($$update core.wire_transfer set dual_control_status='rejected' where id=(select id::uuid from made where k='prof')$$,
  'P0001','approval_record_required','nor decided without its approval row');
select throws_ok($$update core.wire_transfer set created_at=now()+interval '1 day' where id=(select id::uuid from made where k='prof')$$,
  'P0001','wire_created_at_is_final','nor have its time moved');
insert into made select 'c88',pg_temp.contact('t05_ops','+14155550133','c4');
update core.wire_transfer set blnk_transaction_id='hold_'||id where status='submitted';
insert into made select 'prof2',pg_temp.wire('t05_partner','t05_acct_p','88');
update core.wire_transfer set blnk_transaction_id='hold_'||id where status='submitted' and blnk_transaction_id is null;
select lives_ok($$select pg_temp.call((select id from made where k='c88'),'r-88','88','confirmed')$$,'synthetic call for the profiled wire');
select is(pg_temp.link('prof2','r-88')->>'replay','false','operations attach it');
update core.payment_approval set approved_by='t05_partner2',approved_at=now() where resource_id=(select id from made where k='prof2');
update core.wire_transfer set dual_control_status='approved' where id=(select id::uuid from made where k='prof2');
select throws_ok($$select pg_temp.mark('prof2','completed')$$,'P4009','release_required','a profiled wire also needs its release');
select is(pg_temp.claim('t05_partner','prof2',1000000),null,'the partner releases part of it, with no person to name');
update core.wire_transfer set status='completed' where id=(select id::uuid from made where k='prof2');
select lives_ok($$select pg_temp.mark('prof2','return_requested')$$,'a completed wire can be returned');
select lives_ok($$select pg_temp.mark('prof2','completed')$$,'and a refused return completes it again');
select throws_ok($$select pg_temp.raw('t05_partner','t05_acct_p','pending_approval','approved',now(),'88')$$,'P4009','wire_must_start_unapproved',
  'a profiled wire cannot be inserted approved, even to a payee already paid');

-- --------------------------- an ordinary partner wire is sent or closed once
-- Its own account, so nothing here is protected.
insert into core.account(id,partner_id,entity_id,status,account_type,balance)
  select 't05_acct_o','t05_p',entity_id,'open','checking',0 from core.account where id='t05_acct_p';
create function pg_temp.ordinary(k text,dual text,hold boolean default true) returns void language plpgsql as $$
declare w uuid;
begin
  w := pg_temp.raw('t05_partner','t05_acct_o','pending_approval',dual,now(),'99');
  insert into made values (k,w);
  update core.wire_transfer set status='submitted',blnk_transaction_id=case when hold then 'hold_'||w end where id=w;
end $$;
create function pg_temp.close(k text,how text) returns void language sql as $$
  update core.wire_transfer set closing_as=$2,closing_by='t05_partner',closing_at=now() where id=(select id::uuid from made where made.k=$1) $$;
create function pg_temp.age(k text,how interval) returns void language plpgsql as $$ begin
  alter table core.wire_transfer disable trigger user;
  update core.wire_transfer set release_at=release_at-how where id=(select id::uuid from made where made.k=$1);
  alter table core.wire_transfer enable trigger user;
end $$;
select pg_temp.ordinary('o1','approved');
select is((select prepared_by_person is null and business_prior_cents is null from core.wire_transfer where id=(select id::uuid from made where k='o1')),
  true,'an ordinary wire has neither protection');
select throws_ok($$select pg_temp.mark('o1','completed')$$,'P4009','release_required','and still completes only through a release');
select lives_ok($$select pg_temp.claim('t05_partner','o1',1000)$$,'the partner claims a partial release');
select throws_ok($$select pg_temp.claim('t05_partner','o1',1000)$$,'P4009','release_in_progress','a second one waits');
select throws_ok($$select pg_temp.close('o1','canceled')$$,'P4009','release_in_progress','and so does a cancel');
select throws_ok($$select pg_temp.mark('o1','canceled')$$,'P4009','release_in_progress','however it is written');
select pg_temp.age('o1','2 minutes');
select throws_ok($$select pg_temp.claim('t05_partner','o1',1000)$$,'P4009','release_in_progress','a partial release waits longer than a full one');
select pg_temp.age('o1','9 minutes');
select throws_ok($$select pg_temp.claim('t05_partner','o1',2000)$$,'P4009','release_amount_is_final','a repeat cannot change the amount');
select lives_ok($$select pg_temp.claim('t05_partner','o1',1000)$$,'but can send the same one');
select throws_ok($$update core.wire_transfer set release_amount_cents=2000 where id=(select id::uuid from made where k='o1')$$,
  'P4009','release_required','which nobody can rewrite');
update core.wire_transfer set blnk_transaction_id='child' where id=(select id::uuid from made where k='o1');
select is((select release_hold_id from core.wire_transfer where id=(select id::uuid from made where k='o1')),
  (select 'hold_'||id from made where k='o1'),'the hold survives the webhook');
select lives_ok($$select pg_temp.mark('o1','completed')$$,'a claimed wire completes');
select throws_ok(format($$select pg_temp.mark('o1',%L)$$,st),'P4009','invalid_state','a completed wire cannot become '||st)
  from unnest(array['canceled','rejected','submitted','pending_approval','returned']) st;
select throws_ok($$select pg_temp.close('o1','canceled')$$,'P4009','invalid_state','or be closed');
select lives_ok($$select pg_temp.mark('o1','return_requested')$$,'it can be returned');
select lives_ok($$select pg_temp.mark('o1','returned')$$,'once');
select throws_ok($$select pg_temp.mark('o1','completed')$$,'P4009','invalid_state','and that is the end');

select pg_temp.ordinary('o2','not_required');
select lives_ok($$select pg_temp.claim('t05_partner','o2')$$,'not_required is still enough for an ordinary wire');
select pg_temp.ordinary('o3','required');
select throws_ok($$select pg_temp.claim('t05_partner','o3')$$,'P4009','dual_control_required','an unapproved one is refused');
select throws_ok($$select pg_temp.mark('o3','canceled')$$,'P4009','wire_closing_required','canceled needs the decision first');
select lives_ok($$select pg_temp.close('o3','canceled')$$,'which needs no approval');
select throws_ok($$select pg_temp.close('o3','rejected')$$,'P4009','wire_closing','and is final');
select throws_ok($$select pg_temp.mark('o3','rejected')$$,'P4009','wire_closing_required','for that outcome only');
update core.wire_transfer set dual_control_status='approved' where id=(select id::uuid from made where k='o3');
select throws_ok($$select pg_temp.claim('t05_partner','o3')$$,'P4009','wire_closing','no release can start after it');
select lives_ok($$select pg_temp.mark('o3','canceled')$$,'and the wire closes');
select throws_ok(format($$select pg_temp.mark('o3',%L)$$,st),'P4009','invalid_state','a canceled wire cannot become '||st)
  from unnest(array['submitted','completed','rejected']) st;
select pg_temp.ordinary('o4','approved',false);
select throws_ok($$select pg_temp.claim('t05_partner','o4')$$,'P4009','not_held','nothing is sent before the ledger holds it');
-- Money paid under a claim is recorded even if a cancel was decided later.
select pg_temp.ordinary('o5','approved');
select pg_temp.claim('t05_partner','o5');
select pg_temp.age('o5','2 minutes');
select lives_ok($$select pg_temp.close('o5','canceled')$$,'an old unanswered release can be closed');
select lives_ok($$select pg_temp.mark('o5','completed')$$,'unless the ledger turns out to have paid it');
-- The preparation steps every rail check uses keep working.
insert into made select 'o6',pg_temp.raw('t05_partner','t05_acct_o','pending_approval','required',now(),'99');
select lives_ok(format($$select pg_temp.mark('o6',%L)$$,st),'before submission a wire can go to '||st)
  from unnest(array['in_review','pending_approval','rejected']) st;

-- ------------------------------------- an entry belongs to the account's owner
insert into core.partner(id,name,instance_id,status) values ('t05_p2','other partner test','t05_i','offboarded');
create function pg_temp.ach(partner text, acct text) returns uuid language sql as $$
  insert into core.ach_transfer(id,partner_id,originator,amount,status,created_by)
    values (gen_random_uuid(),partner,jsonb_build_object('account_id',acct),100,'pending_approval','t05_ops') returning id $$;
select throws_ok($$select pg_temp.ach('t05_p2','t05_acct_p')$$,'P4004','account not found',
  'a partner cannot record an ACH from an account another partner owns');
select lives_ok($$select pg_temp.ach('t05_p','t05_acct_p')$$,'the owner''s entry is accepted, also from staff');
select throws_ok($$update core.ach_transfer set partner_id='t05_p2' where partner_id='t05_p'$$,'P4004','account not found',
  'and it cannot be handed to another partner');
select throws_ok($$insert into core.card_authorization(id,partner_id,originator,amount,status)
  values ('t05_card','t05_p2','{"account_id":"t05_acct_p"}',100,'authorized')$$,'P4004','account not found',
  'nor can a card authorization');

-- ------------------------- other rails have no personal approval, so are shut
create function pg_temp.pay(rail text,actor text,source text,dest text default null) returns void language plpgsql as $$ begin
  if rail='ach' then
    insert into core.ach_transfer(id,partner_id,originator,amount,status,created_by)
      values (gen_random_uuid(),'t05_p',jsonb_build_object('account_id',source),100,'pending_approval',actor);
  else
    insert into core.transfer(id,partner_id,originator,beneficiary,amount,status,created_by)
      values ('t05_'||gen_random_uuid(),'t05_p',jsonb_build_object('account_id',source),jsonb_build_object('account_id',dest),100,'pending_approval',actor);
  end if; end $$;
insert into core.account(id,partner_id,entity_id,status,account_type,balance) values ('t05_acct_own','t05_p','t05_bright','open','checking',0);
select throws_ok($$select pg_temp.pay('ach','t05_partner','t05_acct')$$,'P4003','personal_approval_required','a partner cannot send Bright''s money by ACH');
select throws_ok($$select pg_temp.pay('ach',null,'t05_acct')$$,'P4003','personal_approval_required','nor without saying who it is');
select throws_ok($$select pg_temp.pay('ach','t05_cs_1','t05_acct')$$,'P4003','personal_approval_required','nor by naming a client session');
select throws_ok($$select pg_temp.pay('book','t05_partner','t05_acct','t05_acct_p')$$,'P4003','personal_approval_required','nor to another business by transfer');
select lives_ok($$select pg_temp.pay('book','t05_partner','t05_acct','t05_acct_own')$$,'moving it between Bright''s own accounts is allowed');
select throws_ok($$update core.transfer set beneficiary='{"account_id":"t05_acct_p"}' where beneficiary->>'account_id'='t05_acct_own'$$,
  'P4003','personal_approval_required','and cannot be redirected afterwards');
select lives_ok($$select pg_temp.pay(rail,'t05_ops','t05_acct','t05_acct_p') from (values ('ach'),('book')) v(rail)$$,'staff entries are unchanged');
select lives_ok($$select pg_temp.pay(rail,'t05_partner','t05_acct_p','t05_acct') from (values ('ach'),('book')) v(rail)$$,
  'and so is a business without personal roles');

select is((select count(*)::int from pg_class c where relname in ('beneficiary_contact','beneficiary_callback') and relrowsecurity
  and not has_table_privilege('anon',c.oid,'select') and not has_table_privilege('authenticated',c.oid,'select')
  and not has_table_privilege('service_role',c.oid,'insert,update,delete')),2,'new tables have row security and no direct writes');
select is((select count(*)::int from pg_proc p where p.pronamespace='core'::regnamespace
  and p.proname in ('personal_payments_required','client_payment_access','verify_beneficiary_contact','record_beneficiary_call',
    'payee_check','link_wire_callback','decide_client_wire','activate_client_roles','guard_wire_preparer','guard_wire_approval',
    'guard_wire_release','guard_personal_rails')
  and p.prosecdef and 'search_path=""' = any(p.proconfig)
  and not has_function_privilege('anon',p.oid,'execute') and not has_function_privilege('authenticated',p.oid,'execute')),12,
  'definer functions pin the search path and are closed to clients');
select * from finish();
rollback;
