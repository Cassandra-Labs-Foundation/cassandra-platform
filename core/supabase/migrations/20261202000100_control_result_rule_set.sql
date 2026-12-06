-- Evidence names the rules that produced it.
--
-- A control_result said THAT a gate check fired, not WHICH version of the
-- rules decided it, so a past decision could not be tied to the limits in
-- force that day. rule_set is the fingerprint of the gate rule set
-- (x-gates in core-api.yaml, compiled to api/gate_rules.gen.ts) as
-- 'sha256:<hex>'; core/gate-rules.json at the commit carrying that
-- fingerprint is the exact rule text.
--
-- Nullable on purpose: rows written before this migration, and rows no gate
-- produced, have no rule set and must not be given an invented one.
alter table "core"."control_result" add column if not exists "rule_set" text;
alter table "sim"."control_result" add column if not exists "rule_set" text;

comment on column "core"."control_result"."rule_set" is
  'Fingerprint (sha256:<hex>) of the x-gates rule set that produced this result. Null before 2026-12-02 and on results no gate produced.';
