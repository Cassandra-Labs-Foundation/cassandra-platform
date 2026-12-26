-- An abandoned capture keeps its amount.
--
-- A capture is saved on the card (moving_*) before the ledger is asked. If it
-- never got there, the next request clears it. That also forgot what its
-- Idempotency-Key had asked for, so repeating the key without an amount took
-- everything left on the hold, and repeating it with another amount was
-- accepted. The update that clears it now also writes its amount here.
alter table "core"."card_authorization" add column "abandoned_captures" jsonb not null default '{}'::jsonb
  check (jsonb_typeof("abandoned_captures") = 'object');
comment on column "core"."card_authorization"."abandoned_captures" is
  'Captures that were saved and never charged: capture id (from the Idempotency-Key) to cents. A repeat of the key means that amount.';
