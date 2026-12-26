# What the cash view does and does not show

## Order problem in scenario 1

Step 5 of scenario 1 has Ana grant the view before step 8 asks for an account. At that point she is only a pending
administrator, and the brief for this build says pending people cannot grant. The [pending walk](../bright-pending-sharing/walk.md)
expects the same refusal on the same operation. So step 5, and with it 17, 17b and 5b, will stay blocked in the
scored order even after a provider is configured. Either the scenario asks again after step 9, or the owner lets a
pending administrator grant a permission that starts at opening. The scenario was not edited.

Reviewed again on 2026-12-25 by the maintainer of the scored checks: the order stays. The source file records the
permission at the start and gives no access before opening, so the written order is the client's, not a slip in the
test. The choice is recorded under Q10 in [DECISIONS](../../core/verifier/scenarios/DECISIONS.md).

## Rules chosen here, for the owner to confirm

- **Who grants and removes.** Only an administrator the bank has activated. Any active administrator of the business can remove a permission, not only the one who gave it.
- **Who can be the viewer.** Someone the bank activated as a viewer of that business. The firm is what Ana typed. Nothing proves Kate works at Oak.
- **Balance.** The ledger's posted total across the business's open accounts, plus money its sweep holds at other banks. Pending payments are still in it.
- **Monthly spend.** Wires, ACH payments, card captures and transfers completed in the last 30 days to anyone else. Fees are not counted. A return requested but not finished still counts as spent. A returned payment counts as nothing, whenever it was returned.
- **Runway.** Balance divided by monthly spend, to two decimals. Null when nothing was spent. Zero when the balance is negative.
- **When a figure is uncertain, there is no answer.** The view fails when the ledger is unavailable, an account has no ledger balance, balances keep moving during the read, or a recent completed payment lost its completion record.
- **A refused request changes nothing.** It is not a view and does not end the permission. This differs from connections held by an app, where one overstep ends access (Q15).
- **Demo only**, like the inactive proposal. A withdrawn or pending proposal never becomes a permission.

## Unproven

- No permission has ever been granted on the demo, so no real balance, payment, view or removal has been checked live.
- The [database test](../../core/supabase/tests/07_cash_view.test.sql) runs on synthetic rows, with the identity trigger disabled inside its own transaction to reach an active administrator.
