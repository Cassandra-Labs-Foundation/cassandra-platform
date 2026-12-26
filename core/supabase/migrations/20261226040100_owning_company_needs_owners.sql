-- A company that owns 25% or more must have its own owners on file. A control
-- person says who runs it, not who owns it. The API already refused such an
-- opening for lack of owners, while the bank's identity release accepted a
-- control person instead. Now both refuse, and the problem names the owners.
create or replace function core.identity_dead_ends(p_entity text)
returns table(entity_id text,name text,type text,effective_percent numeric,problem text,refuses boolean,reason text)
language sql stable security invoker set search_path = '' as $$
  select t.entity_id,t.name,t.type,t.effective_percent,x.problem,x.refuses,
    case when not x.refuses then 'holds ' || trim_scale(t.effective_percent) || '% of ' || b.name || ', below 25%, '
      || case x.problem when 'no_trustee' then 'and no trustee is on file'
           when 'ownership_loop' then 'and its owners lead round in a loop or past ten layers'
           else 'so no one owning it can reach 25% through it' end end
  from core.ownership_trace(p_entity) t join core.entity b on b.id = p_entity
    cross join lateral (select t.material or t.entity_id is null as refuses,
      case when t.entity_id is null then 'no_record_of_subject'
        when t.type = 'trust' and not exists (select from core.entity_role r where r.entity_id = t.entity_id
          and r.role = 'trustee' and r.status = 'active') then 'no_trustee'
        when t.type = 'business' and t.has_owners then 'ownership_loop'
        when t.type not in ('person','trust') then 'no_owners_on_file' end as problem) x
  where t.stops and x.problem is not null
$$;
