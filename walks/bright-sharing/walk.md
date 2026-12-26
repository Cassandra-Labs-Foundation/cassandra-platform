Provisional

# Give Kate a cash view and withdraw it during her session

Source for quotations and step numbers is Nichol and Steff’s 2026-11-29 Built-out scenarios 3, scenario 1. No recording was available.

**Who.** “Viewer: Kate Hall, a partner at Oak Ventures, who gets read-only access.” (cast) Assume Kate has a separate authenticated identity at Oak.

**Job.** “Ana gives permission to share with Oak.” (5) “Log each time Kate opens the view.” (17) Assume the demo alone permits the investor flow.

**Success.** “Let Ana change or remove it at any time.” (5) A prohibited result is “Show Kate payments, payees or anything outside the view. Let Kate move money.” (17) Assume a signed-in Kate immediately loses access, while the bank keeps the revoked record.

1. Before permission, Kate asks for Bright Labs’ cash position. Deny access. Ana selects “the cash view: balance, monthly spend and runway” (5). Save who, what and when. Do not enable the view until the account opens.
2. After [the payments](../bright-wires/walk.md), Kate opens her view twice. It contains $592,000 and the other two permitted measures only. The bank sees two distinct times or entries tied to Kate and the permission.
3. Kate tries to start a payment, approve a live payment, inspect company or wire details, and remove consent herself. Refuse each attempt. A failed operation must not masquerade as proof that Ana later revoked consent.
4. Check Kate’s session still works. Ana removes consent. In the same session, the next request fails. Reopen the history as staff and find the three successful opens, Ana’s original authorization and its withdrawal, and no active residual access. This exercises the step 5 what-if after the main case.

Scripts are in [the API scenario](../../core/verifier/scenarios/s1_founder_account_opening.test.ts) and [the console walk](../../core/verifier/scenarios/console_walk.cjs). See [limitations](notes.md).
