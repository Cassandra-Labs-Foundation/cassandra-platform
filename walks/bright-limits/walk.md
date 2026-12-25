Provisional

# Review an over-limit payment without sending it

Independent supplement by Codex limit_walk on 2026-12-25 UTC. The quoted
instructions come from Nichol and Steff’s 2026-11-29 scenario 1 through
[the original walk](../bright-wires/walk.md). No client demonstrated the work.
The daily amount, aggregation and second business are [assumptions](notes.md).

## Person and job

“Ana sends $38,000 by wire to Maple Parts, a new payee.” In step 11 the
instruction is “Hold the wire for a second approver.” In step 13 it changes
to “Tell Ana that the wire is in review.” For the $120,000 production order,
“The bank's reviewer approves the wire as an exception to the limit.” (15)

This case exercises the bank's limit decision. A partner submits instructions
for its own independent demo businesses. Ana, Ben and Kate have no role on
these accounts. A partner response cannot establish delivery to Ana.

## What to check

1. The bank receives a low-risk file with a $50,000 per-wire limit. Open
   separate checking accounts under the same business by bank approval.
   Start at zero and receive the $500,000 and $250,000 demo credits into the
   respective accounts. The applicant cannot rewrite the recorded limit.
2. On the first account, submit MP-1001 for $38,000. It goes to a second
   approver with the $50,000 limit on file. No exception, payment or approval
   is recorded. Keep the reservation open.
3. On the second account, submit $12,000. The total is exactly $50,000.
   Both await a second approver. One cent more on the second account stays
   under review for **daily** volume. Read the hold and limit. Decline that
   extra cent through separate analyst and bank actions.
4. A separate business at the same partner has a $30,000 limit. Its first
   $30,000 reaches a second approver. A $38,000 request must identify its
   own **per-wire** limit, despite a higher amount supplied by the applicant.
   Decline the exception. Neither business uses the other’s cap or volume.
5. The first business submits MP-1002 for $120,000. The record identifies
   the **per-wire** excess over $50,000. A review hold has no ledger reservation.
   The client cannot recommend or decide. The bank must wait for the TFE
   recommendation. The analyst cannot make the bank decision.
6. Reopen the two reasons, amount, threshold, times and separate staff
   identities. Only the bank’s approval can return MP-1002 to the ordinary
   two-person path. It reserves funds and still requires another approval.
   No wire completes. Cancel outstanding reservations, then check the original
   balances and absence of completion records. Keep the demo audit trail.

Run [the script](../../core/verifier/scenarios/bright_limits.test.ts) with
`scripts/scenarios.sh --bright-limits`. The [scored case](../bright-wires/walk.md)
continues through actual approval, sending and reconciliation separately.
