-- The investor cash view, exercised in the database. Hand-authored, like 05.
-- Everything rolls back.
--
-- Not covered here: Supabase sign-in, the HTTP handlers and the ledger's own
-- answer. As in 05, the identity hold on a business with nominated logins is
-- shown refusing first, then that one trigger is disabled to reach the code
-- behind it. A read racing a removal needs two sessions, so it is not here.
-- See core/discussion-log.md, 2026-12-25, for how that was checked.
begin;
select plan(79);

insert into core.partner(id,name,instance_id) values ('t07_p','cash view test','t07_i');
insert into core.api_token(id,token_hash,token_prefix,actor_type,partner_id,instance_id) values
  ('t07_partner','t07h1','t07','partner','t07_p','t07_i'),('t07_bank','t07h2','t07','cu_admin',null,'t07_i');
insert into core.entity(id,partner_id,type,name,status) values
  ('t07_bright','t07_p','business','T07 Bright','active'),('t07_rival','t07_p','business','T07 Rival','active'),
  ('t07_ana','t07_p','person','T07 Ana','active'),('t07_ben','t07_p','person','T07 Ben','active'),
  ('t07_kate','t07_p','person','T07 Kate','active'),('t07_eve','t07_p','person','T07 Eve','active'),
  ('t07_finn','t07_p','person','T07 Finn','active');
create temp table seat(n int primary key, person text, biz text, role text, u uuid, f uuid, s uuid) on commit drop;
insert into seat select n,p,b,r,gen_random_uuid(),gen_random_uuid(),gen_random_uuid() from (values
  (1,'t07_ana','t07_bright','administrator'),(2,'t07_ben','t07_bright','approver'),
  (3,'t07_kate','t07_bright','viewer'),(4,'t07_eve','t07_rival','administrator'),
  (5,'t07_finn','t07_rival','viewer')) v(n,p,b,r);
insert into auth.users(id,email) select u,'t07-'||n||'@example.invalid' from seat;
insert into auth.mfa_factors(id,user_id,friendly_name,factor_type,status,created_at,updated_at)
  select f,u,'t07','totp','verified',now(),now() from seat;
insert into auth.sessions(id,user_id,factor_id,aal,created_at) select s,u,f,'aal2',now() from seat;
insert into core.entity_role(id,partner_id,entity_id,person_entity_id,role,recorded_by,code,entity_hash,provenance,auth_user_id,status)
  select 't07_role_'||n,'t07_p',biz,person,role,'t07_partner','entity.role.added','h','demo',u,'pending' from seat;
insert into core.client_session(id,role_id,token_hash,issuer_token_id,auth_session_id,expires_at)
  select 't07_cs_'||n,'t07_role_'||n,'t07_hash_'||n,'t07_partner',s,now()+interval '10 minutes' from seat;
insert into core.account_opening(id,partner_id,entity_id,entity_name,account_type,submitted_by,provenance,entity_hash)
  values ('t07_acct','t07_p','t07_bright','T07 Bright','checking','t07_partner','demo','h'),
         ('t07_acct_r','t07_p','t07_rival','T07 Rival','checking','t07_partner','demo','h');

create function pg_temp.allow(who int,viewer text default 't07_kate',key text default 'g1',party text default 't07_oak',
  biz text default 't07_bright') returns text language sql as $$
  select (core.grant_cash_view('t07_hash_'||who,'t07_i',biz,party,viewer,key,'connection.consent.granted')).id $$;
create function pg_temp.remove(who int,id text) returns timestamptz language sql as $$
  select (core.revoke_cash_view('t07_hash_'||who,'t07_i',id,'connection.revoke.requested')).revoked_at $$;
create function pg_temp.opened(who int,biz text default 't07_bright') returns text[] language sql as $$
  select core.open_cash_view('t07_hash_'||who,'t07_i',biz) $$;
create function pg_temp.view(who int,biz text default 't07_bright',refs text[] default null) returns bigint language sql as $$
  select core.record_cash_view('t07_hash_'||who,'t07_i',biz,coalesce(refs,core.cash_balances(biz)),'connection.cash_view.viewed') $$;
create function pg_temp.views() returns int language sql as $$
  select count(*)::int from core.event where code='connection.cash_view.viewed' and resource_id like 'conn_%'
    and payload->>'entity_id' like 't07%' $$;

-- ---------------------------------------------------------- before opening
select throws_ok($$select pg_temp.allow(1)$$,'P4003','administrator_required','a pending administrator cannot grant');
select throws_ok($$select pg_temp.opened(3)$$,'P4003','cash_view_not_permitted','a pending viewer sees nothing');
select throws_ok($$update core.account_opening set status='approved',approved_by='t07_bank',approved_at=clock_timestamp(),
  reason='test',code='account.opening.approved' where id='t07_acct'$$,'P0001','independent_identity_required',
  'the identity hold still refuses a business with nominated logins');
alter table core.account_opening disable trigger business_opening_check_review;
update core.account_opening set status='approved',approved_by='t07_bank',approved_at=clock_timestamp(),reason='test',
  code='account.opening.approved' where id in ('t07_acct','t07_acct_r');
update core.account_opening set status='open',blnk_balance_id='bal_'||id,blnk_ledger_id='l',balance=0
  where id in ('t07_acct','t07_acct_r');

-- ------------------------------------------------------------------- grant
select throws_ok($$select pg_temp.opened(3)$$,'P4003','cash_view_not_permitted','an active viewer still sees nothing without a permission');
select throws_ok($$select pg_temp.allow(2)$$,'P4003','administrator_required','an approver cannot grant');
select throws_ok($$select pg_temp.allow(3)$$,'P4003','administrator_required','the viewer cannot grant to themself');
select throws_ok($$select pg_temp.allow(4)$$,'P4003','administrator_required','another company''s administrator cannot grant');
select throws_ok($$select core.grant_cash_view('t07h1','t07_i','t07_bright','t07_oak','t07_kate','g1','x')$$,'P4003',
  'administrator_required','a partner token cannot grant');
select throws_ok($$select core.grant_cash_view('t07h2','t07_i','t07_bright','t07_oak','t07_kate','g1','x')$$,'P4003',
  'administrator_required','nor a staff token');
select throws_ok($$select pg_temp.allow(1,'t07_ben')$$,'P4003','ineligible_viewer','an approver cannot be the viewer');
select throws_ok($$select pg_temp.allow(1,'t07_ana')$$,'P4003','ineligible_viewer','nor the administrator');
select throws_ok($$select pg_temp.allow(1,'t07_finn')$$,'P4003','ineligible_viewer','nor another company''s viewer');
select throws_ok($$select core.grant_cash_view('t07_hash_1','t07_i','t07_bright','t07_oak','t07_kate',null,'x')$$,'P4003',
  'administrator_required','a grant needs its key');
create temp table made(k text primary key,id text,at timestamptz) on commit drop;
insert into made select 'one',pg_temp.allow(1);
select results_eq($$select entity_id,party_id,viewer_id,scopes,granted_by,grant_session_id,status,token_id from core.connection
  where id=(select id from made where k='one')$$,
  $$values ('t07_bright','t07_oak','t07_kate',array['GET /entities/{id}/cash-view'],'t07_ana','t07_cs_1','active',null::text)$$,
  'the permission names the business, party, viewer, scope and who granted it');
select results_eq($$select code,created_at=(select consent_granted_at from core.connection c where c.id=resource_id),
    payload->>'granted_by',payload->>'viewer_id' from core.event where id=(select 'ev_'||id||'_consent' from made where k='one')$$,
  $$values ('connection.consent.granted',true,'t07_ana','t07_kate')$$,'and the grant event says the same');
select is(pg_temp.allow(1),(select id from made where k='one'),'a repeated grant returns the first');
select throws_ok($$select pg_temp.allow(1,party=>'t07_elm')$$,'P4009','idempotency_key_reused','a repeat cannot change the party');
select throws_ok($$select pg_temp.allow(1,key=>'g2')$$,'P4009','cash_view_already_granted','one live permission per viewer');
select is((select count(*)::int from core.entity_role where person_entity_id='t07_kate'),1,'the viewer gains no role');
select is((select count(*)::int from core.api_token where partner_id='t07_p'),1,'and no token is issued');

-- -------------------------------------------------------------------- view
select is(pg_temp.opened(3),array['bal_t07_acct'],'the viewer may look at the business''s own balance');
select is(pg_temp.views(),0,'opening is not yet a view');
select is(pg_temp.view(3),0::bigint,'no payments, no spend');
select is(pg_temp.views(),1,'a completed read is one view');
select results_eq($$select resource_id,payload,created_at<=clock_timestamp() from core.event
    where code='connection.cash_view.viewed' and payload->>'viewer_id'='t07_kate'$$,
  $$select id,'{"viewer_id":"t07_kate","entity_id":"t07_bright","party_id":"t07_oak"}'::jsonb,true from made where k='one'$$,
  'naming the viewer, the business and the time');
select throws_ok($$select pg_temp.view(1)$$,'P4003','cash_view_not_permitted','the administrator does not use the investor''s view');
select throws_ok($$select pg_temp.view(2)$$,'P4003','cash_view_not_permitted','nor the approver');
select throws_ok($$select pg_temp.view(5)$$,'P4003','cash_view_not_permitted','nor another company''s viewer');
select throws_ok($$select pg_temp.view(3,'t07_rival')$$,'P4003','cash_view_not_permitted','the viewer cannot see another company');
select throws_ok($$select core.record_cash_view('t07h1','t07_i','t07_bright',array['bal_t07_acct'],'x')$$,'P4003',
  'cash_view_not_permitted','nor a partner token');
select throws_ok($$select core.record_cash_view('t07_hash_3','elsewhere','t07_bright',array['bal_t07_acct'],'x')$$,'P4003',
  'cash_view_not_permitted','nor the viewer on another instance');
select throws_ok($$select pg_temp.view(3,refs=>array['bal_other'])$$,'P4009','accounts_changed','balances that changed meanwhile are refused');
select is(pg_temp.views(),1,'no refused read is a view');
create function pg_temp.lose_view() returns trigger language plpgsql as $$ begin raise exception 'event store down'; end $$;
create trigger t07_down before insert on core.event for each row when (new.code='connection.cash_view.viewed')
  execute function pg_temp.lose_view();
select throws_ok($$select pg_temp.view(3)$$,'P0001','event store down','a view that cannot be saved is a failed read');
drop trigger t07_down on core.event;

-- ------------------------------------------------------------------- spend
create function pg_temp.moved(id text,code text,cents bigint,days numeric,field text default 'amount_cents') returns void
  language sql as $$ insert into core.event(id,code,type,resource_id,provenance,created_at,payload)
    values ('evt_'||$1,$2,'x',regexp_replace($1,'_(completed|settled|captured_c\d+)$',''),'demo',
      clock_timestamp()-make_interval(secs=>($4*86400)::float8),jsonb_build_object($5,$3)) $$;
create function pg_temp.spend() returns bigint language sql as $$ select core.monthly_spend_cents('t07_bright',clock_timestamp()) $$;
-- Payments already final when filed. The wire rules are proved in 05.
set local session_replication_role = replica;
create function pg_temp.wire(n int,cents bigint,state text,payee jsonb default '{"account_number":"1","routing_number":"021000021"}')
  returns text language sql as $$ insert into core.wire_transfer(id,amount,originator,beneficiary,status,partner_id)
    values (('00000000-0000-4000-8000-0000000007'||lpad(n::text,2,'0'))::uuid,cents,'{"account_id":"t07_acct"}',payee,state,'t07_p')
    returning id::text $$;
create function pg_temp.ach(n int,cents bigint,state text) returns text language sql as $$
  insert into core.ach_transfer(id,amount,originator,counterparty,status,partner_id)
    values (('00000000-0000-4000-8000-0000000017'||lpad(n::text,2,'0'))::uuid,cents,'{"account_id":"t07_acct"}','{"name":"x"}',state,'t07_p')
    returning id::text $$;
create function pg_temp.book(id text,cents bigint,dest text,state text default 'settled') returns text language sql as $$
  insert into core.transfer(id,amount,originator,beneficiary,status,partner_id)
    values ($1,cents,'{"account_id":"t07_acct"}',jsonb_build_object('account_id',dest),state,'t07_p') returning id $$;

select pg_temp.moved(pg_temp.wire(1,10000,'completed')||'_completed','wire_transfer.completed',9000,2);
select is(pg_temp.spend(),9000::bigint,'a wire counts what it settled, not what it reserved');
select pg_temp.wire(2,5000,'submitted'),pg_temp.wire(3,5000,'pending_approval'),pg_temp.wire(4,5000,'canceled'),pg_temp.wire(5,5000,'rejected');
select is(pg_temp.spend(),9000::bigint,'unfinished and canceled wires are not spend');
select pg_temp.moved(pg_temp.wire(6,7000,'returned')||'_completed','wire_transfer.completed',7000,3);
select is(pg_temp.spend(),9000::bigint,'a returned wire counts as nothing');
select pg_temp.moved(pg_temp.wire(7,400,'return_requested')||'_completed','wire_transfer.completed',400,3);
select is(pg_temp.spend(),9400::bigint,'a return only requested has not brought the money back');
select pg_temp.moved(pg_temp.wire(8,800,'completed')||'_completed','wire_transfer.completed',800,30.01);
select is(pg_temp.spend(),9400::bigint,'older than 30 days is outside');
select pg_temp.moved(pg_temp.wire(9,60,'completed')||'_completed','wire_transfer.completed',60,29.99);
select is(pg_temp.spend(),9460::bigint,'just inside 30 days counts');
select pg_temp.moved(pg_temp.ach(1,300,'settled')||'_settled','ach_transfer.settled',300,1);
select pg_temp.moved(pg_temp.ach(2,900,'returned')||'_settled','ach_transfer.settled',900,1);
select is(pg_temp.spend(),9760::bigint,'a settled ACH payment counts and a returned one does not');

insert into core.account(id,entity_id,partner_id,account_type,status,lock_type,blnk_balance_id)
  values ('t07_save','t07_bright','t07_p','savings','open','none','bal_t07_save');
insert into core.account_number(id,account_id,routing_number,account_number,status) values ('t07_num','t07_save','123456780','100070700017','active');
select pg_temp.moved(pg_temp.book('t07_move',50000,'t07_save')||'_settled','transfer.settled',50000,1);
select is(pg_temp.spend(),9760::bigint,'moving money to its own savings is not spend');
select pg_temp.moved(pg_temp.wire(10,50000,'completed','{"account_number":"100070700017","routing_number":"123456780"}')||'_completed',
  'wire_transfer.completed',50000,1);
select is(pg_temp.spend(),9760::bigint,'nor is a wire to its own savings number');
select pg_temp.moved(pg_temp.book('t07_pay',40,'t07_acct_r')||'_settled','transfer.settled',40,1);
select is(pg_temp.spend(),9800::bigint,'paying another company here is');
select is(core.monthly_spend_cents('t07_rival',clock_timestamp()),0::bigint,'money received is not the receiver''s spend');

insert into core.card_authorization(id,amount,originator,status,blnk_committed_amount,partner_id)
  values ('t07_card',1000,'{"account_id":"t07_acct"}','partially_captured',200,'t07_p'),
         ('t07_held',1000,'{"account_id":"t07_acct"}','authorized',0,'t07_p');
select pg_temp.moved('t07_card_captured_c50','card_authorization.captured',50,31,'captured_cents');
select throws_ok($$select pg_temp.spend()$$,'P4009','payment_evidence_missing','a capture without its record is an error');
select pg_temp.moved('t07_card_captured_c200','card_authorization.captured',150,1,'captured_cents');
select is(pg_temp.spend(),9950::bigint,'card captures count when taken, and holds never do');

select pg_temp.wire(11,77,'completed');
select throws_ok($$select pg_temp.spend()$$,'P4009','payment_evidence_missing','a recent completed wire without its record is an error, not zero');
set local session_replication_role = origin;
select throws_ok($$select pg_temp.view(3)$$,'P4009','payment_evidence_missing','and the view fails');
select is(pg_temp.views(),1,'without being counted');
set local session_replication_role = replica;
update core.wire_transfer set synced_at=now()-interval '40 days' where amount=77;
select is(pg_temp.spend(),9950::bigint,'an old wire without its record does not block');
set local session_replication_role = origin;
select is(pg_temp.view(3),9950::bigint,'the view returns the spend');
select is(core.cash_balances('t07_bright'),array['bal_t07_acct','bal_t07_save'],'cash is every open account');
insert into core.account(id,entity_id,partner_id,account_type,status,lock_type)
  values ('t07_bare','t07_bright','t07_p','savings','open','none');
select is(core.cash_balances('t07_bright'),null,'an account with no ledger balance makes the total unknown');
select throws_ok($$select pg_temp.view(3)$$,'P4009','accounts_changed','and the view fails');
update core.account set status='closed' where id='t07_bare';
select is(core.cash_balances('t07_nobody'),null,'no account is unknown, not zero');

-- ----------------------------------------------------------- only this way
set local role service_role;
select throws_ok($$insert into core.connection(id,entity_id,party_id,viewer_id,scopes,granted_by,grant_session_id,grant_key,provenance)
  values ('conn_x','t07_bright','t07_oak','t07_kate',array['GET /entities/{id}/cash-view'],'t07_ana','t07_cs_1','kx','demo')$$,
  'P0001','personal_permission_is_protected','the API cannot write a permission directly');
select throws_ok($$update core.connection set status='revoked',revoked_at=now() where viewer_id='t07_kate'$$,
  'P0001','personal_permission_is_protected','nor end one, as an overstepping token would be');
select throws_ok($$delete from core.connection where viewer_id='t07_kate'$$,'P0001','personal_permission_is_protected','nor delete one');
select throws_ok($$update core.event set payload='{}' where code='connection.cash_view.viewed'$$,'P0001','sharing_history_is_final','a view cannot be rewritten');
select throws_ok($$delete from core.event where code='connection.consent.granted' and payload ? 'viewer_id'$$,'P0001','sharing_history_is_final','nor a grant removed');
select lives_ok($$update core.event set delivered_at=now() where code='connection.cash_view.viewed'$$,'delivery can still be marked');
select throws_ok($$select core.monthly_spend_cents('t07_bright',now())$$,'42501',null,'the API cannot read spend without a view');
-- Partner-held connections work as before.
select lives_ok($$insert into core.connection(id,entity_id,party_id,scopes,token_id) values ('conn_t07_old','t07_rival','app',array['GET /accounts'],'tok')
  on conflict (id) do update set party_id=excluded.party_id$$,'the API still writes a partner-held connection');
select lives_ok($$update core.connection set status='revoked',violation_count=1,suspended_at=now(),revoked_at=now() where id='conn_t07_old'$$,'and ends it');
select throws_ok($$insert into core.connection(id,entity_id,party_id,scopes) values ('conn_t07_bad','t07_rival','app',array['GET /accounts'])$$,
  '23514',null,'which still needs a token');
reset role;

-- ----------------------------------------------------------------- removal
select throws_ok($$select pg_temp.remove(3,(select id from made where k='one'))$$,'P4003','administrator_required','the viewer cannot remove it');
select throws_ok($$select pg_temp.remove(4,(select id from made where k='one'))$$,'P4003','administrator_required','nor another company');
select throws_ok($$select pg_temp.remove(1,'conn_t07_old')$$,'P4003','administrator_required','a partner-held connection is not removed here');
update made set at=pg_temp.remove(1,id) where k='one';
select results_eq($$select status,revoked_by,revocation_session_id,revoked_at from core.connection where viewer_id='t07_kate'$$,
  $$select 'revoked','t07_ana','t07_cs_1',at from made where k='one'$$,'the removal keeps who and when');
select throws_ok($$select pg_temp.opened(3)$$,'P4003','cash_view_not_permitted','the same open session is refused at once');
select throws_ok($$select pg_temp.view(3)$$,'P4003','cash_view_not_permitted','also for a view already begun');
select is(pg_temp.remove(1,(select id from made where k='one')),(select at from made where k='one'),'a second removal returns the first receipt');
select is((select count(*)::int from core.event e join made m on e.resource_id=m.id where e.code='connection.revoke.requested'),1,'and writes one event');
select is(pg_temp.allow(1),(select id from made where k='one'),'a late retry of the grant does not restore it');
select throws_ok($$select pg_temp.opened(3)$$,'P4003','cash_view_not_permitted','the viewer stays out');
insert into made select 'two',pg_temp.allow(1,key=>'g3');
select isnt((select id from made where k='two'),(select id from made where k='one'),'a new grant is a new permission');
select is(pg_temp.view(3),9950::bigint,'which works');
update core.client_session set revoked_at=clock_timestamp() where id='t07_cs_3';
select throws_ok($$select pg_temp.view(3)$$,'P4003','cash_view_not_permitted','until the viewer signs out');

select * from finish();
rollback;
