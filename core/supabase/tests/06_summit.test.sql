-- The Summit sweep in the database: one approved demo business with two
-- owners, a signed instruction and $6,000,000. Every row is synthetic and
-- everything rolls back.
--
-- Not covered here: sign-in, the HTTP handlers and the ledger. Ids starting
-- with bal_ or txn_ stand for what Blnk would report.
begin;
select plan(172);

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

-- ----------------------------------------------------------- payment access
select core.record_sweep_posting('t06_bank','t06_i',(select id from core.sweep_run where status='posting'),null,'txn_debit','bal_op','bal_clearing',576000000,'{}');
select core.record_sweep_posting('t06_bank','t06_i',r.id,b.program_bank,'txn_'||b.program_bank,'bal_clearing','bal_'||b.program_bank,p.amount_cents,'{"code":"sweep_run.posted"}')
  from core.sweep_run r join core.sweep_placement p on p.run_id=r.id join core.sweep_disclosure_bank b on b.program_bank=p.program_bank
  and b.disclosure_version=p.disclosure_version where r.status='posting' order by b.position;
select is((select count(*)::int from core.sweep_ledger_entry l join core.sweep_run r on r.id=l.run_id and r.status='posted'),25,'the run is posted at 24 banks');

create function pg_temp.wire(actor text,cents bigint) returns uuid language plpgsql as $$
declare w uuid := gen_random_uuid();
begin
  insert into core.wire_transfer(id,amount,originator,beneficiary,status,partner_id,dual_control_status,created_by,created_at,beneficiary_screening)
    values (w,cents,'{"account_id":"t06_acct"}','{"name":"T06 Delta","country":"US","routing_number":"021000021","account_number":"77"}',
      'pending_approval','t06_p','required',actor,clock_timestamp(),'{"result":"clear"}');
  insert into core.payment_approval(id,resource_type,resource_id,created_by,basis) values ('appr_wire_transfer_'||w,'wire_transfer',w::text,actor,'test');
  return w;
end $$;
create function pg_temp.issue(seat int,scope text,suffix text default '') returns text language sql as $$
  select core.issue_payment_session('t06_partner','t06_i','t06_summit',u,s,'t06_pay_'||n||suffix,'t06_ph_'||n||suffix,now()+interval '14 minutes',scope)->>'role'
  from seat where n=$1 $$;

select ok(not core.personal_payments_required('t06_summit'),'signing the sweep does not change who may pay');
select is_empty($$select * from core.client_payment_access('t06_sw_1','t06_acct')$$,'a sweep session has no payment access');
select throws_ok($$select core.record_payment_mandate('t06_bank','t06_i','t06_acct',now()-interval '1 hour','Pay.',pg_temp.signers(1,3))$$,
  'P4003',null,'a signer must own the business');
select is(core.record_payment_mandate('t06_partner','t06_i','t06_acct',now()-interval '1 hour','Pay.',pg_temp.signers(1,2)),null,'only the bank records it');
insert into made select 'pay',core.record_payment_mandate('t06_bank','t06_i','t06_acct',now()-interval '1 hour','Pay.',pg_temp.signers(1,2));
select is((select core.claim_payment_access('t06_partner','t06_i',(select id from made where k='pay'),u,s,person,'approver') from seat where n=11),null,
  'Dan cannot claim the approver role');
select is((select core.claim_payment_access('t06_partner','t06_i',(select id from made where k='mandate'),u,s,person,role) from seat where n=11),null,
  'nor claim payments on the sweep mandate');
insert into made select 'pay'||n,core.claim_payment_access('t06_partner','t06_i',(select id from made where k='pay'),u,s,person,role) from seat where n in (11,12);
select is(pg_temp.issue(11,'wire_prepare'),null,'a claim alone opens nothing');
select is(core.approve_payment_access('t06_partner','t06_i',(select id from made where k='pay11'),'Mine.'),null,'the partner cannot approve it');
select is(core.approve_sweep_access('t06_bank','t06_i',(select id from made where k='pay11'),'Wrong door.'),null,'nor does the sweep approval');
select core.approve_payment_access('t06_bank','t06_i',id,'Matched.') from made where k in ('pay11','pay12');
select ok(core.personal_payments_required('t06_summit'),'from the first approval the business needs its own people');
select is(pg_temp.issue(11,'wire_approve'),null,'Dan cannot ask for the approver scope');
select is(pg_temp.issue(11,'wire_prepare'),'administrator','and the refusal left the sign-in usable');
select is(pg_temp.issue(12,'wire_approve'),'approver','Lily opens hers');
select throws_ok($$select pg_temp.issue(11,'wire_prepare','_again')$$,'23505',null,'one sign-in opens one payment session');
select is((select scope||' '||status||' '||account_id from core.current_payment_session('t06_ph_11','t06_i')),'wire_prepare active t06_acct','the session says what it is for');
select is((select role from core.client_payment_access('t06_pay_12','t06_acct')),'approver','and reaches the wire authority');
select is_empty($$select * from core.current_sweep_session('t06_ph_11','t06_i')$$,'it is not a sweep session');
select ok(not (core.read_payment_access('t06_bank','t06_i','t06_acct')::text ~* 'auth_user_id|token|bearer'),'the bank file holds no credential');
select throws_ok($$select pg_temp.wire('t06_partner',100)$$,'P4003',null,'the partner token can no longer prepare');
select throws_ok($$select pg_temp.wire('t06_sw_1',100)$$,'P4003',null,'nor can a sweep session');
select throws_ok($$select pg_temp.wire('t06_pay_12',100)$$,'P4003',null,'nor can the approver');
insert into core.account_freeze(id,account_ref,authority,precedence,applied_at,applied_by) values ('t06_fz','t06_acct','fraud_hold',1,now(),'t06_bank');
select is_empty($$select * from core.current_payment_session('t06_ph_11','t06_i')$$,'a freeze suspends the session');
select is(pg_temp.issue(21,'wire_prepare'),null,'and any new one');
select ok(core.personal_payments_required('t06_summit'),'but not the need for one');
update core.account_freeze set released_at=now(),released_by='t06_bank',account_freeze_release_reference='test' where id='t06_fz';
select is((select scope from core.current_payment_session('t06_ph_11','t06_i')),'wire_prepare','release restores it with no new decision');

-- ------------------------------------------------- setting the money aside
create function pg_temp.plan(w uuid,available bigint,lease uuid default '00000000-0000-4000-8000-00000000000a') returns jsonb language sql as $$
  select core.plan_wire_funding(w,available,(core.wire_capacity(w)->>'seen')::bigint,lease) $$;
create function pg_temp.reserve(w uuid,available bigint,lease uuid default '00000000-0000-4000-8000-00000000000a') returns boolean language plpgsql as $$
declare f jsonb; l jsonb;
begin
  f := pg_temp.plan(w,available,lease)->'funding';
  perform core.link_wire_balance(w,lease,'bal_wire_'||w);
  for l in select * from jsonb_array_elements(f->'lines') loop
    if core.authorize_wire_posting(w,lease,'reserving',l->>'id')<>'ready' then return false; end if;
    if not core.record_wire_hold(w,l->>'id','txn_h_'||(l->>'leg'),l->>'source_ref','bal_wire_'||w,(l->>'amount_cents')::bigint) then return false; end if;
  end loop;
  return core.complete_wire_reservation(w,lease,'{"code":"wire_transfer.reservation.held"}');
end $$;
create function pg_temp.undo(w uuid,reason text,lease uuid default '00000000-0000-4000-8000-00000000000a') returns text language plpgsql as $$
declare b jsonb; l jsonb;
begin
  b := core.begin_wire_undo(w,reason,lease,'t06_test');
  if b->>'outcome'<>'undo' then return b->>'outcome'; end if;
  for l in select * from jsonb_array_elements(b->'funding'->'lines') loop
    perform core.record_wire_void(w,l->>'id',lease,l->>'transaction_id','txn_v_'||(l->>'transaction_id'));
  end loop;
  return core.finish_wire_undo(w,lease,'{"code":"wire_transfer.reservation.released"}');
end $$;
create function pg_temp.free() returns bigint language sql as $$ select sum(amount_cents)::bigint from core.free_placements('t06_acct') $$;
create temp table w(k text primary key,id uuid);

insert into made select 'contact',core.verify_beneficiary_contact('t06_ops','t06_p','T06 Delta','+14155550100','synthetic test row','t06_c','demo',
  'beneficiary.contact.verified')->>'contact_id';
insert into w select 'delta',pg_temp.wire('t06_pay_11',120000000);
create temp table f as select pg_temp.plan((select id from w where k='delta'),24000000) j;
select is((select (j->'funding'->>'operating_cents')||' '||(j->'funding'->>'placed_cents')||' '||(j->'funding'->>'remainder_cents') from f),
  '0 120000000 0','operating keeps its target and placements pay all of it');
select is((select string_agg(x->>'program_bank',',' order by x->>'program_bank') from f,jsonb_array_elements(j->'funding'->'lines') x),
  (select string_agg(program_bank,',' order by program_bank) from (select distinct b.program_bank,b.position from core.sweep_disclosure_bank b
    join core.sweep_placement p on p.program_bank=b.program_bank and p.disclosure_version=b.disclosure_version order by b.position desc limit 5) z),'the five newest placements');
select is((select status from core.wire_transfer where id=(select id from w where k='delta')),'pending_approval','nothing is submitted before every hold');
select is(pg_temp.plan((select id from w where k='delta'),24000000,'00000000-0000-4000-8000-00000000000b')->>'outcome','busy','a second driver waits');
insert into w select 'other',pg_temp.wire('t06_pay_11',24000000);
select is(pg_temp.plan((select id from w where k='other'),24000000)->>'outcome','busy','and so does another wire on the account');
select ok(not core.complete_wire_reservation((select id from w where k='delta'),'00000000-0000-4000-8000-00000000000a','{}'),'it cannot complete without its holds');
select throws_ok($$select core.record_wire_hold((select id from w where k='delta'),(select j->'funding'->'lines'->0->>'id' from f),'txn_x','bal_op','bal_wire','1')$$,
  'P4009','wire_hold_mismatch','a hold that does not match its line is refused');
select ok(pg_temp.reserve((select id from w where k='delta'),24000000),'the holds complete it');
select is((select status||' '||coalesce(blnk_transaction_id,'none') from core.wire_transfer where id=(select id from w where k='delta')),'submitted none','submitted with no payout yet');
select is(pg_temp.free(),456000000::bigint,'its money is not free any more');
select is((select sum((x->>'amount_cents')::bigint)::text||' '||sum((x->>'reserved_cents')::bigint) from jsonb_array_elements(
  core.read_sweep('t06_bank',null,'t06_i','t06_acct')->'placements') x),'576000000 120000000','the view still counts it, once, as reserved');
select is((select (v->>'status')||' '||jsonb_array_length(v->'placements')||' '||(v->>'operating_cents')||' '||coalesce(v->>'released_at','open')
  from core.wire_reservation_view((select id from w where k='delta')) v),'held 5 0 open','one reservation answer');
select throws_ok($$insert into core.wire_reservation(wire_id,run_id,placement_id,program_bank,amount_cents,position)
  select wire_id,run_id,placement_id,program_bank,amount_cents,99 from core.wire_reservation limit 1$$,'23505',null,'the database refuses a second claim on a placement');

-- ------------------------------------------------ amounts and refusals
insert into w select 'toomuch',pg_temp.wire('t06_pay_11',480000001);
select is(pg_temp.plan((select id from w where k='toomuch'),24000000)-'available_cents','{"outcome":"insufficient"}'::jsonb,'one cent more than everything is refused');
select is((select count(*)::int from core.wire_reservation where wire_id=(select id from w where k='toomuch')),0,'and leaves no row');
select is(pg_temp.plan((select id from w where k='other'),48000000)->>'outcome','operating','money above target pays from operating as before');
insert into w select 'over',pg_temp.wire('t06_pay_11',30000000);
select is((select (j->>'operating_cents')||' '||(j->>'placed_cents')||' '||(j->>'remainder_cents') from (select pg_temp.plan((select id from w where k='over'),24000000)->'funding' j) z),
  '0 48000000 18000000','whole placements overshoot and the rest is planned back to operating');
select is(pg_temp.undo((select id from w where k='over'),'canceled'),'canceled','undoing before any hold needs no ledger entry');
insert into w select 'all',pg_temp.wire('t06_pay_11',480000000);
select is((select (j->>'operating_cents')||' '||(j->>'placed_cents') from (select pg_temp.plan((select id from w where k='all'),24000000)->'funding' j) z),
  '24000000 456000000','the target is used only once every placement is');
select is(pg_temp.undo((select id from w where k='all'),'canceled'),'canceled','and given back');

-- ---------------------------------------------------- an abandoned attempt
insert into w select 'dead',pg_temp.wire('t06_pay_11',24000000);
select is(pg_temp.plan((select id from w where k='dead'),24000000)->>'outcome','reserve','a request plans and then dies');
select is((select count(*)::int from core.lapsed_wire_fundings(5)),0,'the scheduled job leaves a live driver alone');
update core.wire_funding set lease_until=clock_timestamp()-interval '11 minutes' where wire_id=(select id from w where k='dead');
select is((select reason from core.lapsed_wire_fundings(5)),'abandoned','ten minutes after its lease it is undone');
insert into w select 'next',pg_temp.wire('t06_pay_11',24000000);
select is(pg_temp.plan((select id from w where k='next'),24000000)->>'outcome','stale','the next request is told to undo it first');
select is(pg_temp.undo((select id from w where k='dead'),'abandoned'),'canceled','which closes its wire');
select ok(pg_temp.reserve((select id from w where k='next'),24000000),'then the next one gets the money');

-- ------------------------------------------------- decline, expiry, freeze
select throws_ok($$select core.begin_wire_undo((select id from w where k='next'),'declined','00000000-0000-4000-8000-00000000000a',null)$$,'P4009','invalid_undo','nobody declined it');
select throws_ok($$select core.begin_wire_undo((select id from w where k='next'),'expired','00000000-0000-4000-8000-00000000000a',null)$$,'P4009','invalid_undo','and it has not expired');
select lives_ok($$select core.decide_client_wire('t06_pay_12','t06_p',(select id from w where k='next'),'reject',null,'demo','eps.wire.second_approval')$$,'Lily declines');
select is((select reason from core.lapsed_wire_fundings(5)),'declined','the job would finish a decline that stopped there');
insert into core.account_freeze(id,account_ref,authority,precedence,applied_at,applied_by) values ('t06_fz2','t06_acct','fraud_hold',1,now(),'t06_bank');
select is(pg_temp.undo((select id from w where k='next'),'declined'),'rejected','a freeze does not stop the money going back');
update core.account_freeze set released_at=now(),released_by='t06_bank',account_freeze_release_reference='test' where id='t06_fz2';
insert into w select 'late',pg_temp.wire('t06_pay_11',24000000);
select ok(pg_temp.reserve((select id from w where k='late'),24000000),'another is reserved');
update core.wire_funding set expires_at=clock_timestamp()-interval '1 second' where wire_id=(select id from w where k='late');
select throws_ok($$select core.decide_client_wire('t06_pay_12','t06_p',(select id from w where k='late'),'approve',null,'demo','eps.wire.second_approval')$$,
  'P4009','reservation_expired','an expired reservation cannot be approved');
select is(pg_temp.undo((select id from w where k='late'),'expired'),'canceled','and expires');
select is(pg_temp.undo((select id from w where k='late'),'canceled'),'undone','a repeat does nothing');
select is(pg_temp.free(),456000000::bigint,'only the first wire still holds money');
select is((select count(*)::int from core.wire_reservation where outcome is null),5,'in five rows');

-- --------------------------------------------------------------- releasing
create function pg_temp.release(w uuid,session text default 't06_pay_11',lease uuid default '00000000-0000-4000-8000-00000000000a') returns jsonb language sql as $$
  select core.begin_wire_release(session,w,lease) $$;
select is(pg_temp.release((select id from w where k='delta'))->>'outcome','unapproved','nothing moves before the second approval');
select throws_ok($$select core.decide_client_wire('t06_pay_11','t06_p',(select id from w where k='delta'),'approve',null,'demo','eps.wire.second_approval')$$,'P4009','dual_control_violation','Dan cannot approve');
select throws_ok($$select core.decide_client_wire('t06_pay_12','t06_p',(select id from w where k='delta'),'approve',null,'demo','eps.wire.second_approval')$$,
  'P4009','callback_required','nor can Lily before the payee is confirmed');
select core.record_beneficiary_call('t06_ops','t06_p',(select id from made where k='contact'),'t06_r','021000021','77','confirmed','synthetic: no call placed',
  clock_timestamp(),'Synthetic test row. No call was placed.','t06_k','demo','beneficiary.callback.filed');
select core.link_wire_callback('t06_ops','t06_p',(select id from w where k='delta'),'t06_r','demo','wire_transfer.callback.recorded');
select lives_ok($$select core.decide_client_wire('t06_pay_12','t06_p',(select id from w where k='delta'),'approve',null,'demo','eps.wire.second_approval')$$,'then she approves');
select is(pg_temp.release((select id from w where k='delta'),'t06_pay_12')->>'outcome','denied','the approver cannot send it');
select is(pg_temp.release((select id from w where k='delta'),'t06_sw_1')->>'outcome','denied','nor a sweep session');

create function pg_temp.back(w uuid,lease uuid,upto int) returns text language plpgsql as $$
declare l jsonb; allowed text;
begin
  for l in select x from core.wire_funding f,jsonb_array_elements(core.wire_funding_json(f)->'lines') x where f.wire_id=w
      and x->>'outcome' is null limit upto loop
    allowed := core.authorize_wire_posting(w,lease,'releasing',null);
    if allowed<>'ready' then return allowed; end if;
    perform core.record_wire_return(w,l->>'id',l->>'transaction_id','txn_r_'||(l->>'leg'),l->>'source_ref','bal_wire_'||w,(l->>'amount_cents')::bigint);
  end loop;
  return 'ready';
end $$;
select is(pg_temp.release((select id from w where k='delta'))->>'outcome','release','Dan starts the release');
select results_eq($$select release_by,release_person,release_amount_cents,release_hold_id from core.wire_transfer where id=(select id from w where k='delta')$$,
  $$values ('t06_pay_11','t06_dan',120000000::bigint,null::text)$$,'the wire itself records who sends how much, before any posting');
select throws_ok($$update core.wire_transfer set closing_as='canceled',closing_by='x',closing_at=now() where id=(select id from w where k='delta')$$,
  'P4009','release_in_progress','and nobody can close it from outside');
select throws_ok($$update core.wire_transfer set status='completed' where id=(select id from w where k='delta')$$,
  'P4009','release_required','or complete it before it has a ledger hold');
select is(pg_temp.release((select id from w where k='delta'),'t06_pay_11','00000000-0000-4000-8000-00000000000b')->>'outcome','busy','a second click waits');
select is(pg_temp.back((select id from w where k='delta'),'00000000-0000-4000-8000-00000000000a',2),'ready','two returns are posted');
select is(pg_temp.undo((select id from w where k='delta'),'canceled'),'releasing','it is too late to cancel');
select ok(not core.record_wire_leg((select id from w where k='delta'),'payout','txn_early'),'the wire cannot leave before every return');
select is((select count(*)::int from core.lapsed_wire_fundings(5)),0,'the scheduled job never finishes a release');
insert into core.account_freeze(id,account_ref,authority,precedence,applied_at,applied_by) values ('t06_fz3','t06_acct','fraud_hold',1,now(),'t06_bank');
select is(pg_temp.back((select id from w where k='delta'),'00000000-0000-4000-8000-00000000000a',9),'restricted','a freeze stops the next posting');
select is(pg_temp.release((select id from w where k='delta'))->>'outcome','restricted','and a repeat');
update core.account_freeze set released_at=now(),released_by='t06_bank',account_freeze_release_reference='test' where id='t06_fz3';
select is((core.read_sweep('t06_bank',null,'t06_i','t06_acct')->'releasing')::text,'["wire:'||(select id from w where k='delta')||'"]','the view reads the ledger meanwhile');
-- A minute passes without a posting.
alter table core.wire_transfer disable trigger user;
update core.wire_transfer set release_at=release_at-interval '1 minute' where release_by is not null;
alter table core.wire_transfer enable trigger user;
update core.wire_funding set lease_until=clock_timestamp()-interval '1 second' where state='releasing';
select is(jsonb_array_length((pg_temp.release((select id from w where k='delta'),'t06_pay_11','00000000-0000-4000-8000-00000000000b')->'funding'->'lines')),5,'a repeat takes over');
select is(pg_temp.back((select id from w where k='delta'),'00000000-0000-4000-8000-00000000000a',9),'lost','the first driver is out');
select is(pg_temp.back((select id from w where k='delta'),'00000000-0000-4000-8000-00000000000b',9),'ready','and the other three returns follow');
select ok(not core.finish_wire_release((select id from w where k='delta'),'{}'),'not sent until the payout is saved');
select ok(core.record_wire_leg((select id from w where k='delta'),'payout','txn_payout'),'the payout hold is saved');
select ok(not core.record_wire_leg((select id from w where k='delta'),'payout','txn_payout2'),'and never replaced');
select ok(core.finish_wire_release((select id from w where k='delta'),'{"code":"wire_transfer.reservation.released"}'),'the wire is sent');
select ok(core.finish_wire_release((select id from w where k='delta'),'{"code":"wire_transfer.reservation.released"}'),'once, however often it is repeated');
select is((select status||' '||blnk_transaction_id from core.wire_transfer where id=(select id from w where k='delta')),'completed txn_payout','completed');
select is((select release_hold_id from core.wire_transfer where id=(select id from w where k='delta')),'txn_payout','and the claim names the hold that was paid');
select is((select count(*)::int||' '||sum(amount_cents) from core.sweep_ledger_entry where direction='debit' and program_bank is not null),'5 120000000','five linked returns, no more');
select is((select sum((x->>'amount_cents')::bigint)::text||' '||sum((x->>'reserved_cents')::bigint) from jsonb_array_elements(
  core.read_sweep('t06_bank',null,'t06_i','t06_acct')->'placements') x),'456000000 0','the positions fell once');
select is(pg_temp.free(),456000000::bigint,'returned placements cannot be reserved again');
select is(core.wire_payer((select id from w where k='delta')),'bal_wire_'||(select id from w where k='delta'),'a later return is checked against its own balance');
select is(pg_temp.release((select id from w where k='delta'))->>'outcome','sent','sending again does nothing');

insert into w select 'shot',pg_temp.wire('t06_pay_11',30000000);
select ok(pg_temp.reserve((select id from w where k='shot'),24000000),'a wire between placement sizes is reserved');
select lives_ok($$select core.decide_client_wire('t06_pay_12','t06_p',(select id from w where k='shot'),'approve',null,'demo','eps.wire.second_approval')$$,'and approved for the payee already confirmed and paid');
select pg_temp.release((select id from w where k='shot'))->>'outcome',pg_temp.back((select id from w where k='shot'),'00000000-0000-4000-8000-00000000000a',9);
select ok(not core.record_wire_leg((select id from w where k='shot'),'payout','txn_p3'),'its payout waits for the overshoot to go back');
select ok(core.record_wire_leg((select id from w where k='shot'),'remainder','txn_rest'),'the overshoot is back in operating');
select ok(core.record_wire_leg((select id from w where k='shot'),'payout','txn_p3') and core.finish_wire_release((select id from w where k='shot'),
  '{"code":"wire_transfer.reservation.released"}'),'then it is sent');
insert into w select 'fresh',pg_temp.wire('t06_pay_11',24000000);
select pg_temp.reserve((select id from w where k='fresh'),24000000);
select is((select closing_as||' '||closing_by from core.wire_transfer where id=(select id from w where k='next')),'rejected t06_test',
  'a declined wire was closed by the same decision as any other');
select ok(pg_temp.begin_run(60000000,'00000000-0000-4000-8000-000000000009')->>'outcome'='posted' and pg_temp.free()=384000000,
  'a sweep request beside an open reservation changes neither');
update core.sweep_run set as_of=as_of-1,created_at=created_at-interval '1 day' where status='posted';
select is(pg_temp.begin_run(30000000,'00000000-0000-4000-8000-000000000009')->'run'->>'amount_cents','6000000','the next day''s run counts only what operating has left');
select is(pg_temp.free(),384000000::bigint,'money a run has not placed yet cannot be reserved');
select core.record_sweep_posting('t06_bank','t06_i',id,null,'txn_d2','bal_op','bal_clearing',6000000,'{}') from core.sweep_run where status='posting';
select core.record_sweep_posting('t06_bank','t06_i',r.id,p.program_bank,'txn_c2','bal_clearing','bal_'||p.program_bank,6000000,'{"code":"sweep_run.posted"}')
  from core.sweep_run r join core.sweep_placement p on p.run_id=r.id where r.status='posting';
select is((select amount_cents from core.free_placements('t06_acct') where rank=1),6000000::bigint,'once placed it is the newest and goes first');
insert into w select 'undoing',pg_temp.wire('t06_pay_11',6000000);
select ok(pg_temp.reserve((select id from w where k='undoing'),24000000),'and pays a small wire whole');
select core.begin_wire_undo((select id from w where k='undoing'),'canceled','00000000-0000-4000-8000-00000000000a','t06_test')->>'outcome';
select throws_ok($$select core.decide_client_wire('t06_pay_12','t06_p',(select id from w where k='undoing'),'approve',null,'demo','eps.wire.second_approval')$$,
  'P4009','wire_closing','a wire being canceled cannot be approved');

-- --------------------------------- the bank undoes an interrupted release
create function pg_temp.stop(w text,lease uuid,actor text default 't06_bank',note text default 'Frozen, administrator left',gone text default null) returns text language sql as $$
  select core.begin_wire_undo((select id from w where k=$1),'interrupted',lease,actor,note,gone,
    jsonb_build_object('party','bank','token',actor))->>'outcome' $$;
create function pg_temp.stuck(w text,actor text default 't06_bank') returns jsonb language sql as $$
  select core.interrupted_release(actor,(select id from w where k=$1)) $$;
create function pg_temp.minute() returns void language plpgsql as $$ begin
  alter table core.wire_transfer disable trigger user;
  update core.wire_transfer set release_at=release_at-interval '11 minutes' where status='submitted' and release_by is not null;
  alter table core.wire_transfer enable trigger user;
  update core.wire_funding set lease_until=clock_timestamp()-interval '1 second' where state in ('releasing','undoing');
end $$;
select is(pg_temp.undo((select id from w where k='undoing'),'canceled'),'canceled','the canceled wire is closed');
insert into w select 'small',pg_temp.wire('t06_pay_11',6000000);
select pg_temp.reserve((select id from w where k='small'),24000000);
create temp table before_undo as select pg_temp.free() free;
insert into w select 'cut',pg_temp.wire('t06_pay_11',30000000);
select ok(pg_temp.reserve((select id from w where k='cut'),24000000),'a wire is reserved from two placements');
select throws_ok($$select pg_temp.stop('cut','00000000-0000-4000-8000-00000000000a')$$,'P4009','invalid_undo','a wire nobody started to send is canceled the ordinary way');
select core.decide_client_wire('t06_pay_12','t06_p',(select id from w where k='cut'),'approve',null,'demo','eps.wire.second_approval');
select pg_temp.release((select id from w where k='cut'))->>'outcome',pg_temp.back((select id from w where k='cut'),'00000000-0000-4000-8000-00000000000a',1);
insert into core.account_freeze(id,account_ref,authority,precedence,applied_at,applied_by) values ('t06_fz4','t06_acct','fraud_hold',1,now(),'t06_bank');
select is(pg_temp.stop('cut','00000000-0000-4000-8000-00000000000c'),'busy','the bank waits while the release may still be running');
select is(pg_temp.stop('cut','00000000-0000-4000-8000-00000000000a'),'busy','whoever asks');
select ok((pg_temp.stuck('cut')->>'busy_until')::timestamptz>clock_timestamp(),'and the screen can say until when');
select pg_temp.minute();
select is(pg_temp.stuck('cut'),'{"undoing":false,"busy_until":null,"reviewer":true,"operating_cents":24000000,"placed_cents":24000000}'::jsonb,
  'then a bank reviewer reads that an undo is possible and where the money would go');
select is((pg_temp.stuck('cut','t06_ops')->>'reviewer')||(pg_temp.stuck('cut','t06_pay_11')->>'reviewer'),'falsefalse','operations and the client read that they cannot');
select ok(pg_temp.stuck('small') is null,'a wire that is only reserved is not stuck');
select throws_ok($$select pg_temp.stop('cut','00000000-0000-4000-8000-00000000000c','t06_ops')$$,'P4003','bank_reviewer_required','operations cannot undo a release');
select throws_ok($$select pg_temp.stop('cut','00000000-0000-4000-8000-00000000000c','t06_pay_11')$$,'P4003','bank_reviewer_required','nor can the administrator');
select throws_ok($$select pg_temp.stop('cut','00000000-0000-4000-8000-00000000000c','t06_bank',' ')$$,'P4009','reason_required','and the bank must say why');
select is(pg_temp.stop('cut','00000000-0000-4000-8000-00000000000c'),'undo','then the bank takes it over, during the freeze');
select results_eq($$select closing_as,closing_by,return_reason from core.wire_transfer where id=(select id from w where k='cut')$$,
  $$values ('canceled','t06_bank','Frozen, administrator left')$$,'who closed it and why are saved before any posting');
select results_eq($$select closer,customer_reason from core.wire_transfer where id=(select id from w where k='cut')$$,
  $$values ('{"party":"bank","token":"t06_bank"}'::jsonb,null::text)$$,'the bank''s words are not among those a customer may read');
select is(pg_temp.stuck('cut')->>'undoing','true','the undo that began is reported');
update core.account_freeze set released_at=now(),released_by='t06_bank',account_freeze_release_reference='test' where id='t06_fz4';
select isnt(pg_temp.release((select id from w where k='cut'))->>'outcome','release','the administrator can no longer send it');
select ok(not core.record_wire_leg((select id from w where k='cut'),'payout','txn_cut'),'and no payment can be saved');
select ok(core.finish_wire_undo((select id from w where k='cut'),'00000000-0000-4000-8000-00000000000c','{"code":"wire_transfer.reservation.released"}') is null,'not closed while a source is open');
select ok(core.record_wire_void((select id from w where k='cut'),l.id,'00000000-0000-4000-8000-00000000000c',l.transaction_id,'txn_v_'||l.transaction_id),'the source still held is given back where it is')
  from core.wire_reservation l where l.wire_id=(select id from w where k='cut') and l.outcome is null;
select ok(core.finish_wire_undo((select id from w where k='cut'),'00000000-0000-4000-8000-00000000000c','{"code":"wire_transfer.reservation.released"}') is null,'nor while returned money sits outside operating');
select throws_ok($$select core.record_wire_refund((select id from w where k='cut'),'txn_back','bal_wire_'||(select id from w where k='cut'),'bal_op',30000000)$$,
  'P4009','wire_refund_mismatch','only what came back can go to operating');
update core.wire_funding set lease_until=clock_timestamp()-interval '11 minutes' where wire_id=(select id from w where k='cut');
select is((select reason from core.lapsed_wire_fundings(5) where wire_id=(select id from w where k='cut')),'interrupted','the scheduled job finishes an undo the bank began');
select ok(core.record_wire_refund((select id from w where k='cut'),'txn_back','bal_wire_'||(select id from w where k='cut'),'bal_op',24000000)
  and core.record_wire_refund((select id from w where k='cut'),'txn_back','bal_wire_'||(select id from w where k='cut'),'bal_op',24000000),'the returned placement goes to operating, once');
select is(core.finish_wire_undo((select id from w where k='cut'),'00000000-0000-4000-8000-00000000000c',
  '{"code":"wire_transfer.reservation.released","canceled":"wire_transfer.canceled"}'),'canceled','and the wire is closed');
select core.record_wire_canceled((select id from w where k='cut'),'{"code":"wire_transfer.canceled"}');
select results_eq($$select payload from core.event where resource_id='wire_transfer:'||(select id from w where k='cut') and code='wire_transfer.canceled'$$,
  $$values ('{"canceled_by":"t06_bank","closed_by_party":"bank","reason":"Frozen, administrator left"}'::jsonb)$$,'its canceled event is written in the same step, once');
select is((select jsonb_build_object('closed_by',payload->'closed_by','note',payload->'note','reason',payload->'reason','refund_cents',payload->'refund_cents') from core.event
    where resource_id='wire_transfer:'||(select id from w where k='cut') and code='wire_transfer.reservation.released'),
  '{"closed_by":"t06_bank","note":"Frozen, administrator left","reason":"interrupted","refund_cents":24000000}'::jsonb,'the event says who, why and how much');
select is(pg_temp.stop('cut','00000000-0000-4000-8000-00000000000d'),'undone','a repeat does nothing');
select is((select free from before_undo)-pg_temp.free(),24000000::bigint,'only the placement that came back has left the banks');
select is((core.wire_reservation_view((select id from w where k='cut'))->>'outcome')||' '||(core.wire_reservation_view((select id from w where k='cut'))->>'returned_cents'),'interrupted 24000000','readable afterwards');

insert into w select 'hold',pg_temp.wire('t06_pay_11',30000000);
select ok(pg_temp.reserve((select id from w where k='hold'),24000000),'another one gets as far as its payout hold');
select core.decide_client_wire('t06_pay_12','t06_p',(select id from w where k='hold'),'approve',null,'demo','eps.wire.second_approval');
select pg_temp.release((select id from w where k='hold'))->>'outcome',pg_temp.back((select id from w where k='hold'),'00000000-0000-4000-8000-00000000000a',9);
select ok(core.record_wire_leg((select id from w where k='hold'),'remainder','txn_rest2') and core.record_wire_leg((select id from w where k='hold'),'payout','txn_p4'),'which is saved');
select pg_temp.minute();
select is(pg_temp.stop('hold','00000000-0000-4000-8000-00000000000c'),'payout','the ledger must void that hold first');
select is((select state from core.wire_funding where wire_id=(select id from w where k='hold')),'releasing','until then nothing is undone');
select throws_ok($$select core.record_wire_refund((select id from w where k='hold'),'txn_x','bal_wire_'||(select id from w where k='hold'),'bal_op',30000000)$$,
  'P4009','wire_refund_mismatch','and no money goes back');
select is(pg_temp.stop('hold','00000000-0000-4000-8000-00000000000d','t06_bank','x','txn_pv'),'busy','another driver cannot claim the void');
select is(pg_temp.stop('hold','00000000-0000-4000-8000-00000000000c','t06_bank','Unclear payout','txn_pv'),'undo','with the void the undo starts');
select ok(not core.finish_wire_release((select id from w where k='hold'),'{"code":"wire_transfer.reservation.released"}'),'and the wire can never be recorded as sent');
select ok(core.record_wire_refund((select id from w where k='hold'),'txn_back2','bal_wire_'||(select id from w where k='hold'),'bal_op',30000000),'the wire amount goes back, without the overshoot that already had');
select is(core.finish_wire_undo((select id from w where k='hold'),'00000000-0000-4000-8000-00000000000c','{"code":"wire_transfer.reservation.released"}'),'canceled','closed');

-- A wire operating pays alone is reserved too, from its submission on.
create temp table seen as select (core.read_sweep('t06_bank',null,'t06_i','t06_acct')->>'operating_reserved_cents')::bigint cents;
insert into w select 'plain',pg_temp.wire('t06_pay_11',1100);
select is((core.read_sweep('t06_bank',null,'t06_i','t06_acct')->>'operating_reserved_cents')::bigint-(select cents from seen),0::bigint,'nothing is held for a wire that is only prepared');
update core.wire_transfer set status='submitted',blnk_transaction_id='txn_plain' where id=(select id from w where k='plain');
select is((core.read_sweep('t06_bank',null,'t06_i','t06_acct')->>'operating_reserved_cents')::bigint-(select cents from seen),1100::bigint,'its hold counts as reserved once submitted');

-- A person's own words are kept for them, and a stopped wire takes no money.
update core.wire_transfer set closer='{"party":"client","token":"t06_pay_11","person":"p"}',return_reason='Wrong payee',customer_reason='Wrong payee' where id=(select id from w where k='plain');
select core.record_wire_canceled((select id from w where k='plain'),'{"code":"wire_transfer.canceled"}');
select is((select payload->>'customer_reason' from core.event where id='evt_'||(select id from w where k='plain')||'_canceled'),'Wrong payee','the event says which words the customer wrote');
select throws_ok($$update core.wire_transfer set closer='{"party":"someone","token":"x"}' where id=(select id from w where k='plain')$$,'23514',null,'only a known party can stop a wire');
insert into w select 'stopped',pg_temp.wire('t06_pay_11',30000000);
update core.wire_transfer set closer='{"party":"bank","token":"t06_bank"}' where id=(select id from w where k='stopped');
select throws_ok($$select pg_temp.reserve((select id from w where k='stopped'),24000000)$$,'P4009','wire_closing','no placement is held for a wire the bank decided to stop');

-- ------------------------------------------------------------------ access
select ok(bool_and(relrowsecurity) and not bool_or(has_table_privilege('anon',c.oid,'select') or has_table_privilege('authenticated',c.oid,'select')
    or has_table_privilege('service_role',c.oid,'insert,update,delete')),'new tables: row security, nothing for guests, no direct writes')
  from pg_class c where c.oid in ('core.payment_mandate'::regclass,'core.payment_signer'::regclass,'core.payment_session'::regclass,
    'core.wire_funding'::regclass,'core.wire_reservation'::regclass);
select is((select count(*)::int from pg_proc p where p.pronamespace='core'::regnamespace and p.proname ~ 'interrupted_release|payment_(access|mandate|session|scope)|wire_(refund|funding|reservation|undo|release|hold|void|return|leg|payer|capacity|balance|posting)|lapsed_wire|free_placements|refused_sweep'
  and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))),0,'nor may guests call any new function');
select * from finish();
rollback;
