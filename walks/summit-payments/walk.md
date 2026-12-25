Provisional

# Dan Wu pays Delta Research from Summit Bio's sweep

Quotations come from Nichol and Steff's *Built-out scenarios 3*, 2026-11-29, scenario 3, "Sweep": "Who's involved," rows 6 and 7, and "End state." Nobody has watched the client do this job. Everything marked **Assumed** is the author's or the coordinator's, not the client's. See [notes](notes.md).

## The three answers

**Who is it for?** "Summit Bio Inc., a client with $6,000,000 in its operating account after its Series A. CFO: Dan Wu. Controller: Lily Shah. Vendor: Delta Research LLC."
**Assumed:** Dan is Summit's administrator and prepares. Lily is its approver. They already hold sweep access and nothing more. A bank operations officer reads the same order afterwards.

**What are they trying to get done?** "Dan sends $1.2M by wire to Delta Research." "Count the sweep balance as available. Screen Delta Research. Hold the wire for a second approver." The system must not "Refuse the wire because the operating account has only $240,000."
**Assumed:** the wire is for invoice DR-77. The money is set aside when Dan prepares and moves only on release. Summit's own per-wire limit is $1,200,000, inclusive.

**How would they know it worked?** "Lily approves, and the wire goes out." "Return $240,000 from each of five program banks." "before interest, Summit Bio has $4,800,000: $240,000 in its operating account and $4,560,000 at 19 program banks. Delta Research has its $1.2M, no bank holds more than $240,000, the three records agree, and nothing is left open."
**Assumed:** until release, Dan's total stays $6,000,000 and shows $1,200,000 set aside. A withdrawn wire gives back exactly what it set aside.

## The job

1. **The invoice lands.** Delta's DR-77 for $1,200,000 is due. Operating holds $240,000. The other $5,760,000 is at 24 example program banks. (Outside the app: Dan checks the invoice and Delta's bank details.)
2. **Dan and Lily get the right to pay (assumed).** Sweep access gives neither of them a payment right. The bank holds a separate signed resolution for wires. Each person claims their own part with their own second factor. The bank reviews each claim and gives a reason. Nobody can approve a grant for themselves or for each other. Dan can then only prepare. Lily can then only approve. A freeze on the account stops both, and lifting it needs no new bank decision.
3. **Dan prepares the wire.** One payee, one amount, one purpose. Nobody else can prepare it: not Lily, not a sweep session, not TFE's app, not TFE or bank staff. The core screens Delta, applies Summit's own limit and holds the wire for a second person.
4. **The money is set aside.** The order names each source: operating, and program banks by name. The sources add up to exactly $1,200,000. Dan still sees $6,000,000 in total, the same 24 placements, $1,200,000 reserved and $4,800,000 available. Dan, Lily and the bank read the same sources.
5. **Lily opens that exact order.** Same payee, account number, amount, purpose and limit. She cannot approve yet: Delta is a new payee and operations have filed no real callback. Dan cannot approve or send it.
6. **Dan tries to spend the same money twice.** A second request for one cent more than the $4,800,000 left goes over Summit's limit and waits for the bank. Even when the bank lifts the limit, the core refuses it for lack of money. DR-77's sources do not change.
7. **The bank officer looks.** On the wire: who prepared it, the screening, the limit, what it waits for, and where each dollar comes from. On the Sweep panel: the same totals, with the reserved placements marked and a link to the wire. The officer cannot choose the banks or approve for Lily.
8. **Dan withdraws the test order.** Every reserved placement comes back. Available is $6,000,000 again. The officer sees the wire canceled, its sources released and no placement still marked. The record of what was set aside stays readable.

9. **The account is frozen while the wire is open (assumed).** The bank's counsel places a fraud hold. Dan can do nothing. If DR-77 is only waiting, the bank stops it and says why. If Dan had already sent it and only some of the program banks had returned their money, the bank undoes that release, also when Dan has lost access. Nobody is paid. What had come back goes to Summit's own operating account, and the rest stays at its program banks. Summit still owns $6,000,000 and nothing is reserved. TFE and Dan cannot do this. Once Delta has been paid, or while the ledger cannot say, nobody can.

Steps 1 to 8 end before the client's own ending. **Lily's approval, the wire going out, the five returns, reconciliation and Delta's receipt are not walked here.** They wait for a real callback to Delta, and must never be filled in by the test.

## Checks

- [access.ts](access.ts) covers step 2, including the freeze. It funds nothing.
- [check.ts](check.ts) covers steps 3 to 6 and 8 on a newly funded E2E business.
- [staff.cjs](staff.cjs) covers step 7, before and after step 8, as the signed-in bank reviewer.
- [undo.ts](undo.ts) covers step 9 in two tests: a waiting wire, and a release the freeze interrupts. The second starts a real release in the demo ledger, so it needs a real call to Delta (`SUMMIT_CALLBACK_REFERENCE`) and is blocked without one.

`SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh --summit-payments` runs the first two. `--summit-payments-staff` runs the third against its own local console. The [scenarios README](../../core/verifier/scenarios/README.md) records the walk and its bank officer part as passed live on v163, before step 9 was built. They have not run on the code with step 9. `--summit-payments-undo` runs the last one, which has never run.
