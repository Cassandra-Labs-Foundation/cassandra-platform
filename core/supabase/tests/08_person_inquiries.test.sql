-- One open inquiry per person, its answers, and whose details they are about.
-- Exercised in the database. Hand-authored, like 06. Everything rolls back.
--
-- Every answer below is synthetic. "acme-synthetic" is not a provider and
-- nobody was checked. Not covered here: Persona, the HTTP handlers, and two
-- requests at once, which one session cannot show.
begin;
select plan(34);

insert into core.partner(id,name,instance_id) values ('t08_p','person inquiry test','t08_i');
insert into core.entity(id,partner_id,type,name,status) values
  ('t08_ana','t08_p','person','T08 Ana','active'),('t08_ben','t08_p','person','T08 Ben','active'),
  ('t08_kate','t08_p','person','T08 Kate','active');

create function pg_temp.try(q text) returns text language plpgsql as $$
declare r text;
begin
  execute q into r; return 'OK ' || coalesce(r,'');
exception when others then return 'REFUSED ' || sqlstate || ' ' || sqlerrm;
end $$;
create function pg_temp.ask(id text,who text,anew boolean default false,env text default 'test') returns text language sql as $$
  select pg_temp.try(format('select core.open_provider_inquiry(%L,%L,%L,%L,%L)->>%L',id,who,'acme-synthetic',env,anew,'id')) $$;
create function pg_temp.answer(ver text,who text,inquiry text,answered text,matched boolean default null,
  env text default 'test',ref text default null,why text default null) returns text language sql as $$
  select pg_temp.try(format('select core.record_provider_verification(%L,%L,%L,%L,%L,clock_timestamp(),%L,%L,%L,%L)->>%L',
    ver,who,'acme-synthetic',case env when 'live' then 'production' else 'demo' end,'h',
    jsonb_build_object('name',who,'matches','[]'::jsonb,'checked_at',clock_timestamp(),'published_at',clock_timestamp()-interval '1 day',
      'list_version','OFAC-SDN:'||repeat('a',64)||':'||repeat('b',64)),
    jsonb_build_object('id',coalesce(ref,'ref_'||inquiry),'inquiry',inquiry,'status',answered,'environment',env,'details_match',matched,'result',why,
      'checked_at',clock_timestamp(),'raw_sha256',repeat('c',64)),'verification.created','ofac.hold.placed','status')) $$;

-- ---------------------------------------------- 1. one open inquiry
select is(pg_temp.ask('t08_a1','t08_ana'),'OK t08_a1','the first request opens an inquiry under its own id');
select is(pg_temp.ask('t08_a2','t08_ana'),'OK t08_a1','a second request gets the same one before any answer is filed');
select is(pg_temp.ask('t08_a3','t08_ana',true),'REFUSED P4009 verification_still_open','a new one is refused while it is open');
select is(pg_temp.ask('t08_a1','t08_ana',true),'OK t08_a1','a retry of the request that opened it is not');
select is(pg_temp.ask('t08_b1','t08_ben'),'OK t08_b1','another person has their own');
select is(pg_temp.answer('t08_a2','t08_ana','t08_a1','pending'),'OK pending','whichever request reads it can file the pending answer');
select matches(pg_temp.answer('t08_a1','t08_ana','t08_a1','pending'),'^REFUSED 23505','it is filed once');
select is((select provider_reference from core.provider_inquiry where id='t08_a1'),'ref_t08_a1','the inquiry keeps the provider reference');
select matches(pg_temp.answer('t08_x','t08_ben','t08_a1','approved',true),'^REFUSED (23505|P4009)','an answer cannot move to another person');
select matches(pg_temp.answer('t08_y','t08_ana','t08_a1','approved',true,'test','ref_other'),'^REFUSED P4009','nor arrive under another reference');

-- ----------------------------------------------- 2. a final answer closes it
select is(pg_temp.answer('t08_a4','t08_ana','t08_a1','approved',false),'OK approved','a test approval on other details is filed');
select is((select details_match::text from core.verification where id='t08_a4'),'false','and says the details did not match');
select is((select core.identity_evidence_view(v)->>'details_match' from core.verification v where id='t08_a4'),'false','staff see it');
select isnt((select closed_at from core.provider_inquiry where id='t08_a1'),null,'the inquiry is closed');
select is(pg_temp.ask('t08_a5','t08_ana'),'OK t08_a1','asking again finds the closed one and opens nothing');
select is(pg_temp.ask('t08_a6','t08_ana',true),'OK t08_a6','asking for a new one opens it');
select is(pg_temp.ask('t08_a7','t08_ana'),'OK t08_a6','which is now the one in use');
select is((select count(*)::int from core.provider_inquiry where entity_id='t08_ana' and closed_at is null),1,'and the only open one');

-- ------------------------------------------------- 3. running out of time
select is(pg_temp.answer('t08_b2','t08_ben','t08_b1','pending'),'OK pending','Ben is waiting');
select is(pg_temp.answer('t08_b3','t08_ben','t08_b1','expired'),'OK expired','his expiry is kept as an expiry');
select is((select string_agg(status,',' order by status) from core.verification where entity_id='t08_ben'),'expired,pending','beside the pending answer');
select is(pg_temp.ask('t08_b4','t08_ben',true),'OK t08_b4','and he can start again');

-- The provider no longer has the inquiry: filed as expired, and it says why.
select is(pg_temp.answer('t08_b5','t08_ben','t08_b4','pending'),'OK pending','Ben is waiting on the new one');
select is(pg_temp.answer('t08_b6','t08_ben','t08_b4','expired',null,'test',null,'inquiry_missing'),'OK expired','the provider no longer has it');
select is((select result from core.verification where id='t08_b6'),'inquiry_missing','and the record says so');
select is((select result from core.verification where id='t08_b3'),null,'an ordinary expiry does not');
select matches(pg_temp.answer('t08_b7','t08_ben','t08_b4','expired',null,'test',null,'inquiry_missing'),'^REFUSED 23505','a second request cannot close it again');
select is(pg_temp.ask('t08_b8','t08_ben',true),'OK t08_b8','and he can start again');
select is(pg_temp.ask('t08_b9','t08_ben',true),'REFUSED P4009 verification_still_open','once');

-- ---------------------------------------------- 4. live needs our person
select is(pg_temp.ask('t08_k1','t08_kate',false,'live'),'OK t08_k1','live is separate from test');
select matches(pg_temp.answer('t08_k2','t08_kate','t08_k1','approved',false,'live'),'^REFUSED 23514','a live approval on other details cannot be stored');
select matches(pg_temp.answer('t08_k3','t08_kate','t08_k1','approved',null,'live'),'^REFUSED 23514','nor one nobody compared');
select is(pg_temp.answer('t08_k4','t08_kate','t08_k1','approved',true,'live'),'OK approved','one on our details can');

-- --------------------------------------- 5. the API cannot reopen or move one
set local role service_role;
select matches(pg_temp.try($$update core.provider_inquiry set closed_at=null where id='t08_a1' returning id$$),'^REFUSED 42501','the API cannot reopen a closed inquiry');
reset role;

select * from finish();
rollback;
