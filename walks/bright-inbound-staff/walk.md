Provisional

# Reconcile incoming funding before the first payment

Independent staff supplement for Bright Labs, step 10 (G8, T7), written by
Codex register_walk on 2026-12-25 UTC. **Both staff assignments and the
return decision are assumptions.** No bank demonstration or finished case
file was available. Quotations are from Nichol and Steff’s 2026-11-29
scenario 1 via the [receipt walk](../bright-inbound/walk.md) and
[staff payment walk](../bright-wire-staff/walk.md).

- **Who needs this?** “A TFE analyst reviews the invoice, the purpose and the
  payment history with Maple Parts.” (14) “The bank's reviewer approves the
  wire as an exception to the limit.” (15) These are outgoing payment roles.
  Assume both need to verify available funding beforehand.
- **What do they need to do?** “$500,000 arrives by wire from Oak, then
  $250,000 from Pine.” “Screen each sender. Compare each wire with the
  expected activity.” (10) The activity profile anticipates “a $750,000
  round, about $45,000 of payroll each month and domestic vendor payments.”
  (6)
- **How will they know?** “A wire above the expected activity opens an
  alert, and the money is held for review.” (10) Assume the two expected
  credits are available exactly once, and a distinct excess receipt stays
  outside the available balance through review and return.

## From bank advice to the filed outcome

1. The analyst receives the funding schedule and the checking account
   number. Use an independent, newly approved demo company under the
   [existing setup](../bright-inbound/notes.md). Before any bank advice,
   each staff member signs in independently and opens that account. Confirm
   zero available and an explicit empty incoming history. Assume staff
   must be able to distinguish an empty history from a failed lookup.
2. The bank records Oak Ventures LP’s $500,000, then Pine Angels LLC’s
   $250,000. Reconcile available funds to $500,000 then $750,000. Match
   each receipt to its own bank record, sender and amount after reopening
   the account. Each should say credited, show the original dated sender
   check and say the amount was within expectation. Assume a clear result
   on both and no further activity. The sender expansions and bank-only
   intake come from the provisional receipt case.
3. Another Pine wire arrives for $750,001. It exceeds the round on its
   own. Staff must distinguish the two Pine instructions. The new one has
   its own dated sender check and is held for activity review even with a
   clear sender result. Verify the linked open alert and no posting in the
   bank record. Both staff members reload and confirm $750,000 available.
   The extra amount is the receipt walk’s test variation.
4. Assume the bank returns that instruction and the investigator closes
   the alert. Reopen the account as each person. The same receipt now
   shows returned, with its original screening and above-expected comparison.
   Oak and the smaller Pine remain credited. Reconcile exactly $750,000 to
   the customer balance and retain the three records for the next reviewer.
   Stop before any Maple payment or external communication.

See [script and limitations](notes.md). This exercise adds no scored credit.
