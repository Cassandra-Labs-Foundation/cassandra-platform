Provisional

# Can I release this member's wire?

**Who and how we know are assumptions.** Nobody described their job or supplied a finished payment record. The builder proposed a fintech sender or bank employee, with sanctions analysts and the BSA Officer answering for screening. I follow one fintech payments operator. A dated clearance visible to the bank before approval and again before release is the builder's proposed proof. The first-person steps below are reconstructed.

**Job in Lorenzo's words, January 2, 2027.** “Sure, let's add held, and let's screen all wires.” Asked specifically about a payee match, he said “Keep rejecting”. The BSA prompt, section (e), says “Screen members, counterparties, and payments at onboarding and pre-execution; block or reject per program”. Requiring a name and refusing to proceed with unavailable or stale lists were accepted in writing, without a direct quote from Lorenzo.

## The instruction on my desk

A member wants to pay Maple Parts Co $100 for invoice MP-1048 from ordinary checking. I have the member's source account ID, US routing number 021000021 and the invoice. I use our fintech's partner credential. The member has no business limit and hasn't prepared anything in a personal session. This is an illustrative demo instruction. Each version starts with a fresh $5,000 account and its own reference.

1. **I enter the invoice and ask the bank to prepare the wire.** I send 10,000 cents, the source, payee, country, routing number and purpose to `POST /payments/wire/prepare`. I reopen the returned ID at `GET /wire-transfers/{id}`. It should identify my instruction under the default limit, awaiting a second person. The balance is still $5,000. **Assumed** normal processing for a funded, clear payment. Lorenzo's “all wires” includes this ordinary account.
2. **I make sure the bank checked the payee before anyone approves.** The bank opens that ID with its own credential. It can show the name checked, time, clear result, no matches and a reference to Treasury's primary and alias files. I don't need access to the bank's screening details. **Source** is the pre-execution instruction. **Assumed** timing before approval and the form of the receipt.
3. **I get independent approval, check again and confirm.** Operations approves at `/payments/wire/{id}/approve`. The bank can still show a dated clearance for this payee before I use `/payments/wire/{id}/confirm`. I reconcile the completed ID to a $4,900 balance and the bank can reopen the evidence. **Assumed** approval sequence, retained proof and one $100 debit. The policy requires screening before execution.
4. **If the payee is listed, I record a rejection.** Substitute an exact name from Treasury's current SDN file, then separately an alias. I need a rejected wire tied to that name. Neither approval nor confirmation can revive it. I reconcile to $5,000. **Source** is “Keep rejecting”, including when a hold would otherwise be possible. **Assumed** readable match evidence, specific API responses and reconciliation method.
5. **If the invoice lacks a payee, I return it for a name.** Omit the name or leave only spaces. I should see a name error, no actionable wire and $5,000. **Accepted term** requires refusal. **Assumed** field feedback and treating whitespace as missing.
6. **If Treasury cannot be checked, I leave the invoice unpaid.** With the valid name restored, a failed fetch or an expired list must stop the wire. I look for a screening error, no way to approve or confirm it and $5,000. **Accepted term** covers both failures. **Assumed** error wording and record visibility.

I keep the invoice reference with the wire ID and final status, or with the request ID for a refusal before a wire exists. I can now distinguish a payment from a rejection or an instruction that needs attention. **Assumed** filing practice. No actual filing or customer message is part of the test.
