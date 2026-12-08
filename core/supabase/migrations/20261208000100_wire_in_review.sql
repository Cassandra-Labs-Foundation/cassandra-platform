-- A wire over the daily outbound limit waits for review instead of being refused.
--
-- The money movement gate's CG-VEL-01 rule refused any movement that took an
-- account's day of outbound past $25,000, on every rail. For an outbound wire
-- that is the wrong answer (framework v0.6 PAY-3, RiverBank scenario 1): an
-- over-limit wire is held, a TFE analyst recommends, and the bank decides a
-- limit exception. x-gates money_movement.daily_limit_review now holds a
-- reviewable rail; the wire handler parks the row in `in_review`, with nothing
-- held in the ledger until the bank approves. Card holds, book transfers and
-- ACH still refuse.
--
-- The recommendation and the decision are kept as events on the wire
-- (wire_transfer.limit_exception.reviewed / .decided), so no new table.

alter table "core"."wire_transfer" drop constraint if exists "wire_transfer_status_check";
alter table "core"."wire_transfer"
  add constraint "wire_transfer_status_check"
  check ("status" in (
    'pending_approval', 'in_review', 'submitted', 'completed',
    'return_requested', 'returned', 'rejected', 'canceled'
  ));
