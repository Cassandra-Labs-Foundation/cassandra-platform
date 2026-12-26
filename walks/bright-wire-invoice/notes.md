# Limits of the MP-1002 staff exercise

Independent provisional walk by Codex invoice_walk against bebcdac on
2026-12-25 UTC. Lorenzo asked to “keep iterating until everything passes
end to end.” The [scenario quotations](../bright-wires/walk.md) identify
the analyst, bank reviewer and review job. The [existing staff walk](../bright-wire-staff/walk.md)
supplies the independent company and separate decline. The [remaining work](../../core/verifier/scenarios/bright-next.md)
calls for linking the exhibit and reopening it in the member file.

## Assumptions for Lorenzo and RiverBank to confirm

- The owning partner submits a text exhibit. The partner and both staff
  seats can retrieve it. Guests cannot. The member file leads to the
  instruction and the recommendation identifies the original attachment.
  File format, authority to file, access policy, correction procedures
  and which exceptions require a document need confirmation.
- The separate $60,000 request may be declined without supporting
  documentation. The bank's written decision only addresses the limit.
  See [Q1, Q3 and Q8](../../core/verifier/scenarios/DECISIONS.md).
- All identifiers, invoice wording and reasons are labeled test choices.
  No original invoice or completed client output was supplied. Checking
  the saved text proves preservation, not an invoice's authenticity.
  The staff exercise has no previous settled Maple payment to compare.
  Retain the full case's $38,000 payment, history review, beneficiary
  verification, actual customer authority and final reconciliation.

## Running and reviewing the evidence

Use [check.ts](check.ts) as an explicit Deno target from the repository
root with the [isolated staff launcher](../../scripts/bright-wire-staff.mjs).
The builder needs to add target selection. Keep the demo guard, private
build, local port, Playwright and labeled test logins. Do not substitute
the original staff check. The new script runs [check.cjs](check.cjs)
with just labeled order facts and the console address. Retain private
logs outside Git. The first expected gap on the previous API is filing
the valid invoice. The proposed Invoice selector, member link and saved
attachment label are provisional. Adapt how the tests reach them to the
real screens without weakening identity, content or outcome assertions.

The script attempts every known reservation cleanup even if a check fails.
Declines during cleanup do not count as staff actions. Reconcile any
interrupted request by its run and account before another attempt. The demo
retains the original credit, exhibits and decision history.

Repeat the anonymous list, item and member-page checks in a separate
guest-enabled build. The standard launcher requires sign-in. Verify tenant
and partner boundaries separately. The two staff logins establish distinct
credentials only. Keep the existing scored checks of self-decision refusal
and customer authorization. Neither a local screen nor this demo exercise
establishes hosted access, actual payment, policy approval or Bright's
eligibility.

Static checks only. The builder owns the initial failing demo run and
subsequent live replay. See the [scenario log](../../core/verifier/scenarios/discussion-log.md).
