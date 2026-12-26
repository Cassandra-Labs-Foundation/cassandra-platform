Provisional

# When Maple Parts has no verified number on file

This is a supplement to [Bright wires](../bright-wires/walk.md), steps 11 and 11b.
The quotations come from Nichol and Steff’s *Built-out scenarios 3*, 2026-11-29,
scenario 1, steps 11 and 12, as preserved in that walk. No client demonstration
has been recorded. The missing contact and changed account are test variations.

**Who.** “Ana sends $38,000 by wire to Maple Parts, a new payee.” “Ben approves.”
Assume a TFE operations analyst checks the contact file and the bank reviewer
can reopen the record.

**Job.** “Screen Maple Parts. Confirm the payee by a callback to the number on file.”
Assume that without a verified number, the analyst records why no call was made.
An invoice and a screening result cannot establish that the call happened.

**Success.** “Hold the wire for a second approver.” The [original check](../../core/verifier/scenarios/s1_founder_account_opening.test.ts)
requires a verified contact predating the wire, a reference, operator, time and outcome.
Assume the payment remains blocked until there is independent evidence, even
if the amount is below the limit. The exception case ends with withdrawal.

| Work in order | Evidence |
|---|---|
| A separately approved demo company receives the Oak wire. The prototype parts invoice MP-1001 arrives. | Test setup only. Check the original zero balance and the bank’s $500,000 posting. Do not use the pending Bright application. |
| Prepare $38,000 payable to Maple Parts Co. | Step 11. Retrieve the exact beneficiary and amount, dated screening evidence, the callback requirement and pending second approval. No limit exception. |
| Look for a number already on file. There is none. | Assumed exception. Reject a screening reference as proof of a call. Neither a customer nor a bank reviewer can file the analyst’s account. They cannot supply a number or declare the check unnecessary. |
| Record that no call could be made and reopen the payment as the bank reviewer. | Assumed exception. Read the analyst, recording time and reason exactly once after retry. The record carries no call time, caller, contact or call reference. Both requirements remain in effect. |
| Withdraw the instruction. A corrected invoice changes only Maple’s account number. Prepare it again. | Assumed change. Require separate screening and a new callback check. The original receipt and retry key cannot cover the new destination. Withdraw both instructions without payment. Retrieve both histories and reconcile the full balance. |
| Escalate the missing contact for independent verification. | Manual follow-up only. The original step 11b stays open until a real authorized callback can be verified. No outreach in the test. |

See the [demo script](../../core/verifier/scenarios/bright_callback.test.ts)
and [assumptions and outstanding evidence](notes.md).
