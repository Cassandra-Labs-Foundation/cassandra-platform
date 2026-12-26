-- What the bank may rely on when it releases an identity hold: every owner
-- leads to a person, checks grow old, and evidence is permanent. Exercised in
-- the database. Hand-authored, like 05. Everything rolls back.
--
-- Every provider answer and Treasury screen below is synthetic. "acme-synthetic"
-- is not a provider, nobody was checked and no list was read. Not covered
-- here: a real provider, the HTTP handlers, sign-in and the ledger.
begin;
select plan(79);

insert into core.partner(id,name,instance_id) values ('t06_p','identity release test','t06_i');
insert into core.api_token(id,token_hash,token_prefix,actor_type,partner_id,instance_id) values
  ('t06_partner','t06h1','t06','partner','t06_p','t06_i'),('t06_ops','t06h2','t06','pynthia_ops',null,'t06_i'),
  ('t06_bank','t06h3','t06','cu_admin',null,'t06_i'),('t06_far','t06h4','t06','cu_admin',null,'t06_elsewhere'),
  -- The shared credential is not a row in production. It is one here so that
  -- its name alone, not its absence, is what the database refuses.
  ('tok_demo_bootstrap','t06h5','t06','pynthia_ops',null,'t06_i');

-- The result of a statement, or its refusal with the details.
create function pg_temp.try(q text) returns text language plpgsql as $$
declare d text; r text;
begin
  execute q into r; return 'OK ' || coalesce(r,'');
exception when others then
  get stacked diagnostics d = pg_exception_detail;
  return 'REFUSED ' || sqlstate || ' ' || sqlerrm || ' ' || coalesce(d,'');
end $$;
-- A business with a nominated login, so it is under the hold: Ana 60 and
-- control person, Ben 40, Kate a viewer. One application, not yet decided.
create function pg_temp.biz(n text,p_owners jsonb default null) returns void language sql as $$
  insert into core.entity(id,partner_id,type,name,status) values
    (n||'_ana','t06_p','person',n||' Ana','active'),(n||'_ben','t06_p','person',n||' Ben','active'),
    (n||'_kate','t06_p','person',n||' Kate','active');
  insert into core.entity(id,partner_id,type,name,status,owners) values (n,'t06_p','business',n||' Inc','active',
    coalesce(p_owners,jsonb_build_array(jsonb_build_object('entity_id',n||'_ana','percent',60),
      jsonb_build_object('entity_id',n||'_ben','percent',40))));
  insert into core.verification(id,entity_id,type,provider,status,ofac_result,provider_result,provenance)
    values (n||'_sim',n||'_ana','kyc','alloy','approved','clear','{"provider":"alloy","simulated":"default"}','demo');
  insert into core.entity_role(id,partner_id,entity_id,person_entity_id,role,recorded_by,code,entity_hash,provenance,verification_id,status)
    values (n||'_control','t06_p',n,n||'_ana','controlling_person','t06_partner','entity.role.added','h','demo',n||'_sim','active');
  insert into core.entity_role(id,partner_id,entity_id,person_entity_id,role,recorded_by,code,entity_hash,provenance,auth_user_id,status)
    values (n||'_login','t06_p',n,n||'_kate','viewer','t06_partner','entity.role.added','h','demo',gen_random_uuid(),'pending');
  insert into core.account_opening(id,partner_id,entity_id,entity_name,account_type,submitted_by,provenance,entity_hash)
    values (n||'_acct','t06_p',n,n||' Inc','checking','t06_partner','demo','h');
$$;
create function pg_temp.lead(target text,person text,p_role text) returns void language sql as $$
  insert into core.entity_role(id,partner_id,entity_id,person_entity_id,role,recorded_by,code,entity_hash,provenance,verification_id,status)
    values (target||'_'||p_role,'t06_p',target,person,p_role,'t06_partner','entity.role.added','h','demo',
      (select id from core.verification where type='kyc' and provider='alloy' limit 1),'active') $$;
-- A synthetic provider answer through the one evidence function.
create function pg_temp.answer(ver text,ent text,answered text default 'approved',ref text default null,
  read_at timestamptz default clock_timestamp(),listed timestamptz default clock_timestamp()) returns text language sql as $$
  select core.record_provider_verification(ver,ent,'acme-synthetic','demo','h',read_at,
    jsonb_build_object('name',ent,'matches','[]'::jsonb,'checked_at',listed,'published_at',listed-interval '1 day',
      'list_version','OFAC-SDN:'||repeat('a',64)||':'||repeat('b',64)),
    jsonb_build_object('id',coalesce(ref,'ref_'||ver),'status',answered,'environment','test',
      'checked_at',read_at,'raw_sha256',repeat('c',64)),'verification.approved','ofac.hold.placed')->>'id' $$;
create function pg_temp.checks(biz text,tag text,read_at timestamptz default clock_timestamp(),
  listed timestamptz default clock_timestamp()) returns text[] language sql as $$
  select array_agg(pg_temp.answer(s.entity_id||'_'||tag,s.entity_id,'approved',null,read_at,listed))
    from core.identity_subjects(biz) s where s.changed_at is not null $$;
create function pg_temp.release(biz text,ids text[]) returns text language sql as $$
  select pg_temp.try(format('select core.release_identity_hold(%L,%L,%L,%L,%L,%L)','t06_bank','t06_i',biz||'_acct',
    'synthetic release',ids,'account.opening_identity.released')) $$;
create function pg_temp.approve(biz text) returns text language sql as $$
  select pg_temp.try(format($q$update core.account_opening set status='approved',approved_by='t06_bank',
    approved_at=clock_timestamp(),reason='test',code='account.opening.approved' where id=%L returning status$q$,biz||'_acct')) $$;
create function pg_temp.open(biz text) returns text language sql as $$
  select pg_temp.try(format($q$update core.account_opening set status='open',blnk_balance_id='bal_'||id,
    blnk_ledger_id='l',balance=0 where id=%L returning status$q$,biz||'_acct')) $$;
create function pg_temp.file(biz text) returns jsonb language sql as $$
  select core.identity_review('t06_bank','t06_i',biz||'_acct') $$;
-- What the evidence screen says about one name.
create function pg_temp.said(biz text,who text) returns text language sql as $$
  select string_agg(s->>'problem',',') from jsonb_array_elements(pg_temp.file(biz)->'subjects') s where s->>'name'=who $$;

-- How one check is dated on the screen.
create function pg_temp.dated(ver text,field text) returns text language sql as $$
  select core.identity_evidence_view(v)->>field from core.verification v where v.id=ver $$;

-- ------------------------------------ 1. every owner leads to a person
insert into core.entity(id,partner_id,type,name,status) values
  ('t06_trust','t06_p','trust','T06 Silent Trust','active'),('t06_shell','t06_p','business','T06 Shell Co','active'),
  ('t06_tina','t06_p','person','T06 Tina','active'),('t06_carl','t06_p','person','T06 Carl','active');
insert into core.entity(id,partner_id,type,name,status,owners) values
  ('t06_loop1','t06_p','business','T06 Loop One','active','[{"entity_id":"t06_loop2","percent":100}]'),
  ('t06_loop2','t06_p','business','T06 Loop Two','active','[{"entity_id":"t06_loop1","percent":100}]'),
  ('t06_mid','t06_p','business','T06 Middle Co','active','[{"entity_id":"t06_trust","percent":100}]');

select pg_temp.biz('t06_t','[{"entity_id":"t06_trust","percent":60},{"entity_id":"t06_t_ben","percent":40}]');
select matches(pg_temp.release('t06_t',pg_temp.checks('t06_t','a')),
  'P4009 identity_evidence_incomplete .*T06 Silent Trust.*no_trustee','a trust with no trustee refuses the release by name');
select is(pg_temp.said('t06_t','T06 Silent Trust'),'no_trustee','the evidence screen names the trust');
select matches(pg_temp.approve('t06_t'),'independent_identity_required','and the account cannot be approved');
select pg_temp.lead('t06_trust','t06_tina','trustee');
select is(pg_temp.said('t06_t','T06 Silent Trust'),null,'a trustee on file closes the gap');
select is(pg_temp.said('t06_t','T06 Tina'),'missing','the trustee needs a check');
select matches(pg_temp.release('t06_t',pg_temp.checks('t06_t','b')),'^OK idrel_','then the hold can be released');
select matches(pg_temp.approve('t06_t'),'^OK approved','and the account approved');

select pg_temp.biz('t06_m','[{"entity_id":"t06_mid","percent":100}]');
select matches(pg_temp.release('t06_m',pg_temp.checks('t06_m','a')),'^OK idrel_','a company owned by a trust with a trustee leads to a person');

select pg_temp.biz('t06_c','[{"entity_id":"t06_shell","percent":30},{"entity_id":"t06_c_ben","percent":70}]');
select matches(pg_temp.release('t06_c',pg_temp.checks('t06_c','a')),
  'P4009 identity_evidence_incomplete .*T06 Shell Co.*no_owners_on_file','an owning company at 30% with nobody behind it refuses the release');
select is(pg_temp.said('t06_c','T06 Shell Co'),'no_owners_on_file','the evidence screen names the company');
select pg_temp.lead('t06_shell','t06_carl','controlling_person');
select is(pg_temp.said('t06_c','T06 Shell Co'),'no_owners_on_file','its control person does not close the gap');
select is(pg_temp.said('t06_c','T06 Carl'),'missing','that person needs a check');
select matches(pg_temp.release('t06_c',pg_temp.checks('t06_c','c')),'T06 Shell Co.*no_owners_on_file','and the hold stays');
update core.entity set owners='[{"entity_id":"t06_carl","percent":100}]' where id='t06_shell';
select is(pg_temp.said('t06_c','T06 Shell Co'),null,'its owners on file do');
select is(pg_temp.said('t06_c','T06 Carl'),'stale','a check from before the owners were recorded is out of date');
select matches(pg_temp.release('t06_c',pg_temp.checks('t06_c','b')),'^OK idrel_','then the hold can be released');

select pg_temp.biz('t06_l','[{"entity_id":"t06_loop1","percent":60},{"entity_id":"t06_l_ben","percent":40}]');
select matches(pg_temp.release('t06_l',pg_temp.checks('t06_l','a')),'T06 Loop One.*ownership_loop','companies that own each other lead to nobody');
select pg_temp.biz('t06_u','[{"name":"T06 Nobody Known","percent":60},{"entity_id":"t06_u_ben","percent":40}]');
select matches(pg_temp.release('t06_u',pg_temp.checks('t06_u','a')),'T06 Nobody Known.*no_record_of_subject','an owner known only by name is not checked');

-- The 25% line, on the same chain as Cedar in scenario 2. The API's trace
-- reads the same function, so there is no second calculation to compare.
insert into core.entity(id,partner_id,type,name,status) values
  ('t06_lake','t06_p','business','T06 Lake Fund','active'),('t06_dust','t06_p','trust','T06 Dust Trust','active'),
  ('t06_split','t06_p','business','T06 Split Co','active'),('t06_line','t06_p','business','T06 Line Co','active'),
  ('t06_park','t06_p','trust','T06 Park Trust','active'),('t06_sam','t06_p','person','T06 Sam','active');
insert into core.entity(id,partner_id,type,name,status,owners) values
  ('t06_ridge','t06_p','business','T06 Ridge','active','[{"entity_id":"t06_sam","percent":100}]'),
  ('t06_hill','t06_p','business','T06 Hill','active','[{"entity_id":"t06_park","percent":60},{"entity_id":"t06_ridge","percent":40}]'),
  ('t06_half','t06_p','business','T06 Half','active','[{"entity_id":"t06_split","percent":50},{"entity_id":"t06_sam","percent":50}]'),
  ('t06_quart','t06_p','business','T06 Quart','active','[{"entity_id":"t06_line","percent":50},{"entity_id":"t06_sam","percent":50}]');
create function pg_temp.shares(biz text) returns text language plpgsql as $$ begin
  return (select string_agg(entity_id||' '||coalesce(trim_scale(effective_percent)::text,'?'),', ' order by entity_id)
    from core.ownership_trace(biz) where stops); end $$;
create function pg_temp.notes_on(biz text) returns text language sql as $$
  select string_agg(n->>'reason','|') from jsonb_array_elements(pg_temp.file(biz)->'ownership_notes') n $$;

select pg_temp.lead('t06_park','t06_tina','trustee');
select pg_temp.biz('t06_cedar','[{"entity_id":"t06_cedar_ana","percent":30},{"entity_id":"t06_hill","percent":45},
  {"entity_id":"t06_lake","percent":15},{"entity_id":"t06_sam","percent":10}]');
select is(pg_temp.try($$select pg_temp.shares('t06_cedar')$$),'OK t06_cedar_ana 30, t06_lake 15, t06_park 27, t06_sam 28','the Cedar chain: 27, 28, 30 and 15');
select is(pg_temp.notes_on('t06_cedar'),'holds 15% of t06_cedar Inc, below 25%, so no one owning it can reach 25% through it','the screen says why the trace stops at the fund');
select pg_temp.lead('t06_lake','t06_carl','controlling_person');
select is(pg_temp.said('t06_cedar','T06 Carl'),null,'a control person below 25% is not required on that ground');
select matches(pg_temp.release('t06_cedar',pg_temp.checks('t06_cedar','cedar')),'^OK idrel_','a 15% fund with no owners does not refuse');
select matches(pg_temp.try($$select ownership_notes::text from core.identity_release where opening_id='t06_cedar_acct'$$),'holds 15%.*T06 Lake Fund|T06 Lake Fund.*holds 15%','the release keeps the note');
select matches(pg_temp.file('t06_cedar')#>>'{releases,0,ownership_notes}','holds 15%','and shows it');

select pg_temp.biz('t06_s','[{"entity_id":"t06_split","percent":15},{"entity_id":"t06_half","percent":20},{"entity_id":"t06_s_ben","percent":65}]');
select is(pg_temp.try($$select pg_temp.shares('t06_s')$$),'OK t06_s_ben 65, t06_sam 10, t06_split 25','15 direct and 10 through another company add to 25');
select matches(pg_temp.release('t06_s',pg_temp.checks('t06_s','a')),'T06 Split Co.*no_owners_on_file','two paths that add to 25% refuse');
select pg_temp.biz('t06_e','[{"entity_id":"t06_quart","percent":50},{"entity_id":"t06_e_ben","percent":50}]');
select matches(pg_temp.release('t06_e',pg_temp.checks('t06_e','a')),'T06 Line Co.*no_owners_on_file','exactly 25% refuses');
update core.entity set owners='[{"entity_id":"t06_quart","percent":49.98},{"entity_id":"t06_e_ben","percent":50.02}]' where id='t06_e';
select matches(pg_temp.release('t06_e',pg_temp.checks('t06_e','b')),'^OK idrel_','24.99% does not');
select pg_temp.biz('t06_d','[{"entity_id":"t06_dust","percent":10},{"entity_id":"t06_loop1","percent":5},{"entity_id":"t06_d_ben","percent":85}]');
select matches(pg_temp.release('t06_d',pg_temp.checks('t06_d','a')),'^OK idrel_','nor do a 10% trust with no trustee and a 5% loop');
select is(pg_temp.notes_on('t06_d'),'holds 10% of t06_d Inc, below 25%, and no trustee is on file|holds 5% of t06_d Inc, below 25%, and its owners lead round in a loop or past ten layers','both are noted');
select pg_temp.biz('t06_x','[{"entity_id":"t06_dust"},{"entity_id":"t06_x_ben","percent":40}]');
select matches(pg_temp.release('t06_x',pg_temp.checks('t06_x','a')),'T06 Dust Trust.*no_trustee','a missing percentage counts as 25% or more');

-- ------------------------------------------------- 2. checks grow old
create function pg_temp.settled(biz text) returns void language plpgsql as $$ begin
  alter table core.entity disable trigger stamp_identity_change;
  update core.entity set identity_changed_at=now()-interval '500 days' where id like biz||'%';
  alter table core.entity enable trigger stamp_identity_change;
end $$;
create function pg_temp.age(biz text,checked interval,listed interval) returns void language plpgsql as $$ begin
  alter table core.verification disable trigger guard_provider_evidence_update;
  alter table core.ofac_screen disable trigger guard_provider_evidence_update;
  update core.verification set provider_checked_at=now()-checked,subject_read_at=now()-checked
    where entity_id like biz||'%' and environment is not null;
  update core.ofac_screen set screened_at=now()-listed where subject_ref like biz||'%' and list_published_at is not null;
  alter table core.verification enable trigger guard_provider_evidence_update;
  alter table core.ofac_screen enable trigger guard_provider_evidence_update;
end $$;
select is(pg_temp.try('select l::text from core.provisional_identity_limits() l'),'OK (90,7)','the provisional limits, for the bank to confirm');
select pg_temp.biz('t06_o'); select pg_temp.settled('t06_o');
select matches(pg_temp.release('t06_o',pg_temp.checks('t06_o','a',now()-interval '91 days')),
  't06_o Ana.*check_too_old','a check 91 days old cannot support a release');
select is(pg_temp.said('t06_o','t06_o Ana'),'check_too_old','the screen calls it old');
select is(pg_temp.dated('t06_o_a','check_is_old'),'true','and marks its date');
select matches(pg_temp.release('t06_o',pg_temp.checks('t06_o','b',clock_timestamp(),now()-interval '8 days')),
  't06_o Ana.*list_read_too_old','a sanctions list read 8 days ago cannot support a release');
select is(pg_temp.dated('t06_o_b','list_read_is_old'),'true','the list read is marked old');
select is(pg_temp.dated('t06_o_b','check_is_old'),'false','the check itself is not');
select matches(pg_temp.release('t06_o',pg_temp.checks('t06_o','c',now()-interval '89 days',now()-interval '6 days')),
  '^OK idrel_','89 and 6 days are inside both limits');
select matches(pg_temp.approve('t06_o'),'^OK approved','and can be approved');
select pg_temp.age('t06_o','91 days','1 day');
select matches(pg_temp.open('t06_o'),'independent_identity_required','a check that grew old after approval stops the opening');
select pg_temp.age('t06_o','1 day','8 days');
select matches(pg_temp.open('t06_o'),'independent_identity_required','so does an old list read');
select pg_temp.age('t06_o','1 day','1 day');
select matches(pg_temp.open('t06_o'),'^OK open','in-date checks open the account');
select pg_temp.age('t06_o','200 days','200 days');
select is(pg_temp.file('t06_o')->>'identity_hold','true','checks already old when the account opened do not count');
update core.account set created_at=now()-interval '199 days' where id='t06_o_acct';
select is(pg_temp.file('t06_o')->>'identity_hold','false','age alone never puts the hold back on an open account');
select is(pg_temp.said('t06_o','t06_o Ana'),'check_too_old','the screen still calls the check old');
select matches(pg_temp.try($$select pg_temp.answer('t06_future','t06_tina','approved',null,clock_timestamp(),now()+interval '1 year')$$),
  'P4003 provider_evidence_required','a list read cannot be dated ahead');

-- --------------------------------------------- 3. no owners on file
select pg_temp.biz('t06_n','[]');
select is(pg_temp.file('t06_n')->>'owners_recorded','false','the evidence screen is told that no owners are on file');
select matches(pg_temp.release('t06_n',pg_temp.checks('t06_n','a')),'^OK idrel_','Q4 is open, so this alone does not refuse');
select is(pg_temp.try($$select owners_recorded from core.identity_release where opening_id='t06_n_acct'$$),'OK false','the release records it');
select is(pg_temp.file('t06_n')#>>'{releases,0,owners_recorded}','false','and shows it');
select is(pg_temp.try($$select owners_recorded from core.identity_release where opening_id='t06_c_acct'$$),'OK true','a business with owners says so');

-- --------------------------------------- 4. pending, then one final answer
select pg_temp.biz('t06_q');
select pg_temp.answer('t06_q_first','t06_q_ben','pending','t06_ref');
select matches(pg_temp.try($$select pg_temp.answer('t06_q_other','t06_q_ana','approved','t06_ref')$$),'^REFUSED 23505','the reference stays with its subject');
select matches(pg_temp.try($$select pg_temp.answer('t06_q_again','t06_q_ben','pending','t06_ref')$$),'^REFUSED 23505','pending is filed once');
select matches(pg_temp.try($$select pg_temp.answer('t06_q_final','t06_q_ben','approved','t06_ref')$$),'^OK t06_q_final','the final answer is filed under the same reference');
select is((select string_agg(status,',' order by status) from core.verification where provider_reference='t06_ref'),'approved,pending','both answers are kept');
select is((select count(distinct subject_read_at)::int from core.verification where provider_reference='t06_ref' having count(*)=2),1,
  'the final answer is dated by the details the provider was given');
select matches(pg_temp.try($$select pg_temp.answer('t06_q_flip','t06_q_ben','denied','t06_ref')$$),'^REFUSED 23505','a final answer cannot be replaced');
select matches(pg_temp.try($$select pg_temp.answer('t06_q_back','t06_q_ben','pending','t06_ref')$$),'^REFUSED 23505','nor go back to pending');
select matches(pg_temp.try($$update core.verification set status='approved' where id='t06_q_first' returning id$$),
  'P4009 provider_evidence_is_final','a filed answer itself never changes');
select matches(pg_temp.release('t06_q',array(select id from unnest(pg_temp.checks('t06_q','a')) id where id not like 't06_q_ben%')||'t06_q_first'::text),
  't06_q Ben.*undecided','the pending answer supports nothing');
select matches(pg_temp.release('t06_q',array(select id from core.verification where entity_id like 't06_q%' and id like '%\_a' and entity_id<>'t06_q_ben')||'t06_q_final'::text),
  '^OK idrel_','the final one does');
select pg_temp.answer('t06_q_late','t06_q_kate','pending','t06_ref2');
update core.entity set name='t06_q Kate Renamed' where id='t06_q_kate';
select pg_temp.try($$select pg_temp.answer('t06_q_late2','t06_q_kate','approved','t06_ref2')$$);
select matches(pg_temp.release('t06_q',array['t06_q_late2']),'t06_q Kate Renamed.{0,80}stale','an answer on details edited meanwhile is stale');

-- ------------------------------------------------- 5. the savings notes
insert into core.account_opening(id,partner_id,entity_id,entity_name,account_type,submitted_by,provenance,entity_hash)
  values ('t06_o_save','t06_p','t06_o','t06_o Inc','savings','t06_partner','demo','h');
alter table core.account_opening disable trigger user;
update core.account_opening set wire_limit_cents=100 where id='t06_o_acct';
alter table core.account_opening enable trigger user;
insert into core.savings_review(opening_id,checking_id,recommendation_reason,recommended_by,recommended_at)
  values ('t06_o_save','t06_o_acct','synthetic private note','t06_ops',now());
create function pg_temp.notes(actor text) returns text language sql as $$
  select pg_temp.try(format('select core.savings_reviews(%L,%L,array[%L])',actor,'t06_i','t06_o_save')) $$;
select is(pg_temp.notes('tok_demo_bootstrap'),'OK {}','the shared demo credential gets no notes');
select matches(pg_temp.notes('t06_ops'),'synthetic private note','a named analyst reads them');
select matches(pg_temp.notes('t06_bank'),'synthetic private note','so does the bank');
select is(pg_temp.notes('t06_far'),'OK {}','another instance does not');
select is(pg_temp.notes('t06_partner'),'OK {}','nor does the partner');
set local role service_role;
select matches(pg_temp.try($$select core.savings_state(o) from core.account_opening o where id='t06_o_save'$$),'^REFUSED 42501','the API cannot read them without naming the reader');
select matches(pg_temp.try('select recommendation_reason from core.savings_review'),'^REFUSED 42501','nor from the table');
select is(pg_temp.try($$select core.identity_hold(o) from core.account_opening o where id='t06_o_save'$$),'OK true','the queue still reads the hold');
reset role;

-- ------------------------------- 6. the approval holds the whole file still
-- The evidence and release are written directly, because the functions that
-- record them take locks of their own. The approval runs in its own subtransaction, so Postgres lists its
-- lock on each row beside the weaker ones the inserts left. Two sessions
-- racing is a separate check: one session cannot wait for itself.
select pg_temp.biz('t06_k');
insert into core.ofac_screen(id,subject_kind,subject_ref,screened_name,list_version,list_published_at,verdict,screened_at,provenance)
  select 'ofacs_'||entity_id,'entity',entity_id,name,'synthetic',now(),'clear',now(),'demo' from core.identity_subjects('t06_k');
insert into core.verification(id,entity_id,type,provider,status,ofac_result,provenance,screening_reference,
    environment,provider_reference,provider_checked_at,subject_read_at,raw_sha256)
  select entity_id||'_a',entity_id,'kyc','acme-synthetic','approved','clear','demo','ofacs_'||entity_id,
    'test','ref_'||entity_id,clock_timestamp(),clock_timestamp(),repeat('c',64) from core.identity_subjects('t06_k');
insert into core.identity_release(id,opening_id,entity_id,released_by,released_at,reason,provenance)
  values ('t06_k_release','t06_k_acct','t06_k','t06_bank',now(),'synthetic','demo');
insert into core.identity_release_evidence(release_id,subject_id,name,basis,verification_id)
  select 't06_k_release',entity_id,name,basis,entity_id||'_a' from core.identity_subjects('t06_k');
create function pg_temp.held(who text) returns text language plpgsql as $$ begin
  return (select string_agg(m.mode,',' order by m.mode) from core.entity e,
    pg_get_multixact_members(e.xmax) m where e.id=who and m.mode in ('sh','forupd'));
exception when others then return null; end $$;
select is(pg_temp.held('t06_k_ben'),null,'nothing holds Ben still before the decision');
select matches(pg_temp.approve('t06_k'),'^OK approved','a standing release lets the bank approve');
select is((select string_agg(id||' '||pg_temp.held(id),', ' order by id) from core.entity where id like 't06_k%'),
  't06_k forupd, t06_k_ana sh, t06_k_ben sh, t06_k_kate sh','approval locks the business and every person it relied on');

-- -------------------------------------------- 7. evidence is permanent
set local role service_role;
select matches(pg_temp.try($$delete from core.verification where id='t06_q_first' returning id$$),'P4009 provider_evidence_is_final','the API cannot delete a provider answer');
select matches(pg_temp.try($$delete from core.ofac_screen where id='ofacs_sdn_t06_q_late' returning id$$),'P4009 provider_evidence_is_final','nor a Treasury screen');
reset role;
select matches(pg_temp.try($$delete from core.verification where id='t06_q_first' returning id$$),'P4009 provider_evidence_is_final','nor can the owner');
select matches(pg_temp.try('truncate core.verification cascade'),'P4009 provider_evidence_is_final','nor empty the table');

-- ------------- a business without nominated logins is decided as before
insert into core.entity(id,partner_id,type,name,status,owners) values
  ('t06_plain','t06_p','business','T06 Plain','active','[{"entity_id":"t06_bare","percent":100}]'),
  ('t06_bare','t06_p','trust','T06 Bare Trust','active',null);
insert into core.account_opening(id,partner_id,entity_id,entity_name,account_type,submitted_by,provenance,entity_hash)
  values ('t06_plain_acct','t06_p','t06_plain','T06 Plain','checking','t06_partner','demo','h');
select is(pg_temp.approve('t06_plain')||' '||pg_temp.open('t06_plain'),'OK approved OK open','no nominated login, no hold');

select * from finish();
rollback;
