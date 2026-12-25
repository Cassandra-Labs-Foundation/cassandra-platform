Provisional

# Bright Labs analyst recommendation

Independent supplement by recommend_walk, 2026-12-25 UTC, to [step 8](walk.md).
Lorenzo asked to “keep iterating until everything passes end to end.”
The case quotations below come from Nichol and Steff’s Built-out scenarios 3,
2026-11-29, scenario 1, as recorded in that walk. No staff session or
completed recommendation was supplied.

**Who and job.** “A TFE analyst recommends approval, with a written reason.”
The analyst receives Bright Labs’ checking application. Ana reports 55%
ownership and Ben 35%. The case leaves 10% unnamed. Independent verification
is still outstanding in this exercise.

**Success.** “The bank's reviewer, a different person, approves.” This is
the eventual outcome in step 9. Here the reviewer must stop at an incomplete
file. I assume staff may file and read a conditional recommendation while
the bank waits for evidence. The following safeguards are also assumptions.

1. Find Bright’s checking request among two pending applications. Ana has
   signed in with a second factor and awaits administrator access. The
   savings application is a test of filing against the correct product.
2. Before any recommendation, the bank attempts to approve checking with
   only Ana’s pending nomination. Expect HTTP 409 with “Independent identity
   checks” in the explanation. Both requests stay pending without notes.
3. Recommend approval for checking only. The test analyst writes that the
   founders report 90% between them and that independent checks remain
   outstanding. Keep both statements together with the author and time.
   Blank text, a conflicting company, a supplied author or decision, and
   attempts by Ana, her partner or the bank must leave the file untouched.
4. Reopen the file as the analyst and as a separate bank reviewer. Both
   should find the same text and one dated recommendation. A retry or a
   second analyst cannot replace it. The partner sees the pending requests
   without internal notes. Ana has no access to the staff file. The public
   event must omit the author, outcome and written reason.
5. The analyst cannot approve. The bank must stop on checking because
   evidence is missing. It must also stop on savings, which has no
   recommendation. Reopen both requests. Only checking carries the original
   recommendation. Neither has a decision, an account or active access.
   Leave the file for follow-up and end Ana’s session.

## After a decision

The independent review found a gap between the bank’s decision and account
provisioning. Assume that decision closes the entire business to new
opening evidence, including evidence submitted for another product.

1. In a separate legacy demo case, submit checking and savings. The bank
   officer completes enhanced diligence and the reviewer approves unfunded
   checking. Retain the decision, time, reviewer and reason.
2. Try to add advice to both files, nominate a new administrator with a
   real second factor, and file formation and signing exhibits. Require
   HTTP 409 for each. The sibling and evidence requests must identify the
   prior decision. A missing controller would be a different refusal.
3. Check that no advice, review event, role, agreement or exhibit appeared.
   The bank cannot change the reason. Retrying the original decision must
   recover the same checking account with zero balance, one approval and
   the original reviewer and time. Savings remains pending.

The automated companion exercises the open account. Repeat the same
attempts separately during interrupted provisioning, after bank approval
and before retry. The completed case cannot establish that earlier timing.
The refused nomination leaves no client session for consent. Checking that
no agreement exists does not exercise a previously authorized session.

## Assumptions and limits

The [script](../../core/verifier/scenarios/bright_recommendation.test.ts)
uses demo API credentials for the two staff roles and a real client login.
It never requests simulated identity checks. Two staff credentials do not
prove two natural persons. Confirm with the bank whether conditional
recommendations are allowed and how corrections should be made. The second
application shares the missing evidence, so a refusal alone cannot establish
that the absence of a recommendation independently bars approval.

The [business opening regression](../../core/verifier/flows/business_opening.test.ts)
separately requires refusal of a late recommendation after bank approval,
with no new review event. Its existing demo verification uses a simulation.
Keep that regression separate from proof of Bright’s identity and opening.
Staff screens, actual follow-up, timing in practice, provider results and
successful Bright approval remain to be observed in the full opening walk.
