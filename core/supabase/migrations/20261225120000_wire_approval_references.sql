-- Approval references are text across rails. Only a UUID can refer to a
-- core wire. Use PostgreSQL's parser so every spelling resolves to the same
-- wire, and keep lookup failures outside the conversion error handler.
create or replace function core.guard_wire_approval() returns trigger
  language plpgsql set search_path = '' as $$
declare
  wire_id uuid;
begin
  if new.resource_type = 'wire_transfer' and (new.approved_at is not null or new.approved_by is not null) then
    begin
      wire_id := new.resource_id::uuid;
    exception when invalid_text_representation then
      return new;
    end;
    if exists (select 1 from core.wire_transfer where id = wire_id and business_prior_cents is not null)
    then raise exception 'callback_required'; end if;
  end if;
  return new;
end
$$;
