Provisional

# Receive the round and pay Maple Parts

Source for quotations and step numbers is Nichol and Steff’s 2026-11-29 Built-out scenarios 3, scenario 1. There was no recorded client demonstration.

**Who.** “Ana sends $38,000 by wire to Maple Parts, a new payee.” (11) “Ben approves.” (12) Assume distinct authenticated client sessions. TFE documents the callback.

**Job.** “Screen each sender. Compare each wire with the expected activity.” (10) “Hold the wire for a second approver.” (11) “The bank's reviewer approves the wire as an exception to the limit.” (15) Assume a bank-side receipt into the demo ledger, a client-specific per-wire limit and a new client approval after release.

**Success.** “Bright Labs has $592,000, Maple Parts has $158,000 from two wires, three people have access in three roles, one sharing permission is on record, and nothing is left open.” (end state) Assume separate records for refusal and excess activity.

| Step | Evidence to retrieve |
|---|---|
| 10 | The account opens at zero. “$500,000 arrives by wire from Oak, then $250,000 from Pine.” Each sender has a timestamped screen and activity comparison. Read the balance after each posting. No alert for either. “A wire above the expected activity opens an alert, and the money is held for review.” Check that variation separately. |
| 11 and 12 | Ana sends invoice MP-1001. Under $50,000, there is no exception. “Screen Maple Parts. Confirm the payee by a callback to the number on file.” See who called, when and the outcome. Refuse early release and approval by Ana, Kate or TFE. Ben signs in and approves. Ana sends. Check the completed wire and $712,000. |
| 13 | Ana requests $120,000 for production order MP-1002. “Tell Ana that the wire is in review.” The amount exceeds this company’s $50,000 limit. Ben alone cannot release it. |
| 14 and 15 | “A TFE analyst reviews the invoice, the purpose and the payment history with Maple Parts.” Reopen the invoice and recommendation. TFE cannot release it. The bank reviewer records the exception, amount, limit and reason. Require Ben’s approval before Ana sends. On a separate over-limit request the analyst recommends declining, and the bank declines in the console. The balance must hold. |
| End | Reconcile both completed wires to the same vendor and the two incoming credits. Retrieve the approvals and the closed exception. Give [Kate](../bright-sharing/walk.md) only the permitted view. |

Scripts are in [the API scenario](../../core/verifier/scenarios/s1_founder_account_opening.test.ts) and [the console walk](../../core/verifier/scenarios/console_walk.cjs). See [limitations](notes.md).
