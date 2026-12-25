Provisional

# Review a wire hold as TFE and hand it to the bank

Independent supplement by Codex limit_staff_walk, 2026-12-25 UTC. No client
demonstration. Quotes follow Nichol and Steff’s 2026-11-29 scenario 1 via the
[full wire walk](../bright-wires/walk.md). The [limit walk](../bright-limits/walk.md)
supplies the boundary case. See [assumptions](notes.md).

## The person and the job

- **Who.** “A TFE analyst reviews the invoice, the purpose and the payment
  history with Maple Parts.” (14) Assume a signed-in analyst and a separate
  signed-in bank reviewer must see the specific client and reason for each hold.
- **Job.** “Tell Ana that the wire is in review.” (13) Assume staff must
  distinguish a single large request from excessive volume before advising
  the bank. This supplement covers staff review only.
- **Success.** “The bank's reviewer approves the wire as an exception to the
  limit.” (15) “Hold the wire for a second approver.” (11) Assume the bank
  may grant one exception without authorizing payment. Both seats can
  later retrieve the recorded reasons and see which requests were declined.

## From request to filed decision

1. A separate labeled demo company has a $50,000 per-wire limit on file at
   bank approval. Its checking balance starts at zero. Oak’s bank receipt
   credits $500,000. The partner prepares five requests to Maple Parts.
2. The analyst signs in and finds the $120,000 production order MP-1002
   under Approvals. The row identifies the company, payee, principal and
   $50,000 **per-wire** threshold. Opening that row shows the same facts,
   source account and purpose. A second $60,000 instruction has the same
   type of hold. Only $0.01 is held for **daily** volume.
3. Reopen MP-1001 for $38,000 and the $12,000 request. Together they reach
   exactly $50,000. Each still needs a second approver. Neither has a
   limit exception. No one has sent a payment.
4. The analyst recommends an exception on MP-1002 only and gives a reason.
   Before that advice the bank cannot decide. Afterwards the analyst must
   wait for the bank. A different signed-in reviewer reopens the advice
   and records approval with a separate reason. The analyst recommends
   declining the daily excess and the separate $60,000 request. The bank
   declines both in the console.
5. On reload both seats see each original limit, each writer and their
   rationale, and the outcome. MP-1002 still requires a second approver.
   Both declines show rejection. Verify stored evidence and no payment
   approvals, postings or completion events. Cancel only this run’s
   reservations and reconcile $500,000. Retain the labeled audit history.

[API setup and readback](../../core/verifier/scenarios/bright_wire_staff.ts)
and [signed-in walk](../../core/verifier/scenarios/bright_wire_staff.cjs)
run together. This supplemental case adds no scenario credit.
