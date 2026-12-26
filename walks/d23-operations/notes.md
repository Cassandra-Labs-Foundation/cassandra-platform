# D23 assumptions and checks

The release check at f4a82b4 omitted an expected wire from the operations
list. It used the shared demo credential and the latest other partner's
row without establishing the instance. The failed list stopped the
remaining assertions. It established no disclosure or detail result.
See the [handoff](../../core/verifier/scenarios/README.md#release-handoff-at-f4a82b4-2026-12-25-utc)
and the private review file `2026-12-25-review-f4a82b4/builder/checks/D23.md`
under Lorenzo's Cassandra platform QA evidence.

- The [D23 ledger](../../core/verifier/flows/ledger/reads.md) requires
  operations list access and partner isolation. The [access matrix comments](../../core/supabase/functions/api/ownership.ts)
  include the bank reviewer. [D18 authentication](../../core/supabase/functions/api/auth.ts)
  resolves one active owner for staff. Assume retained orders on this
  instance remain visible to both signed-in seats after offboarding.
  The restricted historical fields in step 1 are a provisional choice
  for list and detail. The owning partner keeps the original routing
  details and control results. Confirm that scope with Lorenzo and RiverBank.
- Assume the shared credential keeps the active owner's wire view only.
  [Guest traces](../bright-wire-invoice/guest-traces.md) separately require
  invoice privacy with or without a citation. This check decides no new
  policy for non-invoiced advice, ACH guests or the aggregator. All
  [return controls](../wire-return/walk.md) remain separate. Use only
  fresh test claims in their own checks. Never replay a recovered claim.
- The [read flow](../../core/verifier/flows/reads.test.ts) keeps the
  API-created accounts, wire, ACH and card cases. The additional historical
  inputs are labeled, temporary database fixtures for reads only, like
  the [document scope fixture](../../core/verifier/flows/onboarding_documents.test.ts).
  A second active partner would block staff authentication. No real
  account changes hands. Each archive has its own offboarded partner,
  member and closed account. Only rejected instructions are seeded.
  They have no ledger movement, invoice, approval or customer history.
  All access decisions use the deployed API and real credentials.
- The dollar amount, prior attempt and role boundaries are test choices.
  These records establish no prior paid vendor relationship. There is
  no recorded analyst handoff, bank filing, or UI exercise of an archived
  partner here. The invoice walk uses a separate approved demo business.
  No credit toward the original scenario follows from these checks.

Run `scripts/flow.sh --no-deploy -f 'reads: rail lists'` in the approved
demo environment. Verify cleanup even on failure. Run the independent
[staff and guest checks](../bright-wire-invoice/guest-traces.md#run)
using one fresh log. Keep the evidence outside Git.

## Read-only extension

Use `scripts/flow.sh --no-deploy -f 'reads: rail commands'` for the
first baseline. Run `scripts/flow.sh --no-deploy -f 'reads: archived wire preparation'`
only after confirming the deployed source checks account ownership
before reserving a request key. Older code reserves a key on a refused
request. The full regression includes both flows automatically.

Both flows require the demo project, a new offboarded partner from this
run, a closed account without a ledger balance identifier and one
rejected order without an approval, hold, ledger reference or bank
profile. The expected refusal identifies the missing wire or source
account. A missing approval alone is insufficient. Assertions compare
the entire order and account and check the associated records before
cleanup, including on failure.

The missing profile alone also prevents a callback receipt, so its
refusal cannot establish which check ran first. Review the owner check
separately. The Travel Rule amount is deliberately inconsistent. This
exercises access before amount validation without creating a compliance
record. The simulation routes share the ordinary payment handlers.
No free-form release log, historical return, real filing, profile change
or live funds movement belongs to this extension.
