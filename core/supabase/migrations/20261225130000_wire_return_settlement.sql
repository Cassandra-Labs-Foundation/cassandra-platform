-- Reserve the immutable APPLIED child before posting the compensating leg.
-- Keep the existing status until the ledger and both audit entries agree.
alter table "core"."wire_transfer"
  add column "return_settlement_id" text unique,
  add constraint wire_return_settlement_status check (
    return_settlement_id is null or status in ('return_requested', 'returned')
  );
