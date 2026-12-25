Provisional

# Find an earlier wire while reviewing a new request

Codex d23_walk wrote this supplement independently on 2026-12-25 UTC.
Lorenzo asked to “keep iterating until everything passes end to end.”
The three quotations below come from Nichol and Steff’s 2026-11-29
scenario 1 via [the wire walk](../bright-wires/walk.md). No recording
or completed bank file was available. The access rules below are
provisional assumptions from [the project evidence](notes.md).

**Who.** “A TFE analyst reviews the invoice, the purpose and the payment
history with Maple Parts.” (14) Assume an authenticated analyst and a
separate bank reviewer can each consult retained instructions for the
partners they oversee on this instance.

**Job.** “The bank's reviewer approves the wire as an exception to the
limit.” (15) Assume the reviewer must distinguish a rejected attempt
from an actual payment before deciding.

**Success.** “Hold the wire for a second approver.” (11) Assume a history
lookup conveys no authority to release or return a wire. The staff and
invoice walks check the hold independently.

## Check the history

1. A $120,000 production order for Maple Parts arrives above the $50,000
   limit. Before advising on it, check an earlier $5,000 attempt to the
   same payee on the list of rejected wires. The earlier partner has
   since left the program. As the analyst, retrieve the retained order
   from the list and reopen it by reference. Match its account, amount,
   payee name, purpose, time and rejection. Only these details, the wire
   reference and optionally the approval status belong in this historical
   view. No routing details, ledger references, staff advice, screening,
   callback or return evidence should appear. Confirm the current partner's own
   rejected order is still findable. These are separate records.
2. As the bank reviewer, independently find and reopen that same retained
   order. Neither reviewer should count it as a prior payment. A rejected
   ACH entry in the same archive must also appear for operations, under
   the existing [D23 requirement](../../core/verifier/flows/ledger/reads.md).
3. As the current partner, check the same lists. Neither earlier entry
   belongs there. Opening either reference should look like a missing
   record. As a shared demo viewer, find the current wire and confirm
   the earlier wire is absent from both list and detail.
4. A separate instance has a similar rejected wire. Neither staff seat,
   the partner nor the shared viewer should find that instruction in
   this instance or open it by reference.
5. The analyst and reviewer return to the [invoice case](../bright-wire-invoice/walk.md).
   Reopen the filed decision and original in both signed-in seats. Keep
   the second approval outstanding until the test hold is canceled.
   Follow the [guest checks](../bright-wire-invoice/guest-traces.md) on
   that fresh case. Record the rejected attempt separately from paid
   activity. Remove the temporary archives and have the submitting partner
   cancel the separate $1,500 test hold used to check the approval filter.
   Reopen that instruction to confirm cancellation.

The [scripted reads](../../core/verifier/flows/reads.test.ts) exercise
steps 1 through 4 at the API. Step 5 uses the independent staff and guest
walks. See [notes and limits](notes.md) before treating this as evidence.

## A history reference grants no payment authority

Independent extension on 2026-12-25 UTC. The release requirement was
“New visibility of historical IDs makes read-only status a requirement.”
Assume staff should receive the same refusal as for a missing instruction,
even when the old order's status would ordinarily permit a harmless replay.

1. The analyst and reviewer have a rejected order reference from their
   history check. On a new labeled copy only, verify that neither person
   can confirm, cancel, reject, approve or refuse it as a second approver.
   The equivalent demo commands must enforce the same restriction.
2. The analyst cannot add a missing-contact receipt. Neither seat can
   attach a Travel Rule record. Use an amount that differs by one cent
   from the test instruction so even the older amount check prevents
   filing. Neither request should reveal a different reason for refusal.
3. On a separate test copy, neither staff member can initiate a new wire
   using the archived account reference. No new reservation is allowed.
4. Compare the filed instruction and account with their originals.
   Neither changes. No approval, new instruction, originator record or
   wire event appears. Remove only this run's archive and revoke the test
   credentials. No actual callback, payment, claim or filing occurs.
