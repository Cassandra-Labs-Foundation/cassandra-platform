-- A card's hold is changed by one request at a time.
--
-- A capture used to take the money first and add it to the total after, with
-- nothing saved in between. Sent twice it charged twice, and two captures at
-- the same moment took both amounts while the card and the books showed one.
--
-- moving_* is the change under way, saved before the ledger is asked and
-- cleared in the same update that records the result. While it is there, no
-- other capture, reversal or expiry can start. If the answer is lost, it says
-- what was attempted, and the ledger says whether it happened.
alter table "core"."card_authorization" add column "moving_id" text;
alter table "core"."card_authorization" add column "moving_as" text check ("moving_as" in ('capture','reverse','expire'));
alter table "core"."card_authorization" add column "moving_cents" bigint check ("moving_cents" >= 0);
alter table "core"."card_authorization" add column "moving_base_cents" bigint check ("moving_base_cents" >= 0);
alter table "core"."card_authorization" add column "moving_at" timestamptz;
alter table "core"."card_authorization" add column "moving_reason" text;
alter table "core"."card_authorization" add constraint card_moving_complete
  check (num_nonnulls(moving_id,moving_as,moving_cents,moving_base_cents,moving_at) in (0,5)
    and (moving_id is not null or moving_reason is null));
comment on column "core"."card_authorization"."moving_id" is
  'The capture, reversal or expiry under way. For a capture it is derived from the Idempotency-Key, so a repeat finds its own.';
comment on column "core"."card_authorization"."moving_base_cents" is
  'What the ledger had already taken from the hold when this change started.';
