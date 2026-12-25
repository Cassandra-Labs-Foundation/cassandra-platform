# Summit Bio acceptance, provisional

The independent author summit_score wrote the walk on 2026-12-25 UTC
from the client's original Word case,
Lorenzo's goal instruction and the project test conventions at 4fdbd7e.
The coordinator owns project context. No app, credential file or private
directory was accessed. The checks are unverified on a running system.

## Integration

- The original `s3_sweep.test.ts` and `console_walk.cjs` use the
  [provisional acceptance walk](walk.md) and [bank review](staff.cjs).
  The sibling [access](../summit-placements/access.ts),
  [placement](../summit-placements/check.ts) and
  [readback](../summit-placements/staff.cjs) helpers supply the actions.
  This case calls each action itself on a new account. The scored posting
  calls placeOnce(s), which reads the ledger before returning. If a submission
  is uncertain, reconcile its saved record before proceeding. No replay,
  recovery, reset or direct database changes.
- In the authorized demo checkout use
  `SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh -f "scenario 3"`.
  Preserve the 15 positions in .cache/scenario-coverage/s3.json.
  As the authorized browser worker, follow the shared browser rules and
  run `SUMMIT_POST_PILOT_DEMO=1 scripts/scenarios.sh --summit-acceptance-staff`
  with that same fresh record. It starts and stops its own local signed-in
  build, checks all four positions, and returns nonzero for any nonpass.
  Keep .cache/scenario-coverage/console-focused.json alongside s3.json.
  Avoid overwriting the project's shared generated reports with a partial
  evaluation. The exact filter above leaves those reports unchanged.
  The staff launcher binds its report to the API timestamp in
  `summit_api_run`. Archive both files before starting another run.
  The original aggregate API runner is an evaluation, so a
  zero shell status cannot prove successful checks.
- No new positive evidence by declaration. A rejected request alone never
  earns a submitted payment. A signed-in staff reading cannot establish
  the customer's own UI. Demo posting cannot establish external settlement.
  Missing services or unresolved contracts remain blocked. Add independent
  evidence assertions as each product is connected. Re-run the affected
  checks before claiming any change and preserve the original positions.

## Original positions and evidence

| API position | Required evidence |
| --- | --- |
| 1 | Independent company verification and screening before bank approval, zero initial funds, one $6M bank receipt with a linked posting and separate active Dan and Lily grants. |
| 2, 3 | Unsigned start refused, actual authenticated signature with version, reserve and timestamp persisted. |
| 4 | Dan's Bank 7 exclusion persisted for this enrollment. |
| 5 | Bank-only balanced internal placements, 24 eligible banks at $240,000, no allocation by TFE. |
| 6 | Dan's authenticated fresh read of that run, all positions and the two components of one $6M total. |
| 7 | Three independent records per bank and an owned exception per real discrepancy. Blocked without independent network and TFE sources. |
| 8 | Dan's submitted and screened $1.2M order to Delta waiting for a second person. A sweep-only permission must be denied, leave no order and gets no credit. The reconciliation outcome is independent. |
| 9 | Summit's own inclusive per-wire limit on that order and Lily's own access to the pending instruction. |
| 10 | Reservation provenance tying this order to the actual sweep, beyond the $240,000 operating balance. No pass from a balance field or standalone reservation ID. |
| 11 | Former conditional hold-release slot. At the assumed limit, verify that this actual order had no hold and no exception or override. Never grant a release for test progression. |
| 12 | Dan as preparer and Lily as independent approver, verified release chronology and recipient settlement. No analyst substitution, external send or real payment. |
| 13 | Five individually linked returns under the agreement leave $240,000 operating and 19 original positions worth $4,560,000 before interest. |
| 14, 15 | Issued statement derived from the actual settled period, rate approval and daily history, bank-level balances and credited interest, final three-way agreement and closed exceptions. Never submit calculated totals to create a statement. |

The existing-business assumption does not replace the original verification
requirement. Position 1 remains blocked when the new account lacks an
independent company receipt. The remainder can measure genuine funding,
access and placement on this account from the same run. The bank's ability
to see the account and its funds can be checked independently of KYB.
No adapter simulation or attestation earns verification credit.

The four signed-in positions are the exact current operating balance and
posted receipt, the same signed sweep and its full allocation, Delta's
payment with the correct limit and approval status, and the opened monthly
statement with its actual lines. The original over-limit UI assumption
contradicts the assumed direct routing in API position 9. Use the same
verified limit on both surfaces. If RiverBank changes the limit, obtain
approval for a revised expectation and retain the conditional history check.

## Guardrails and remaining work

- The source begins after a Series A. A legacy business with 60/40 owners,
  the identity-to-role proof and independent mandate process, demo sender,
  activity profile, invoice reference, current UTC close date, per-wire limit
  and sweep-only scope are testing assumptions. Get the bank's confirmation.
  An active mandate is limited to this account. No KYC/KYB provider receipt
  follows. The setup must reject a newly pending applicant.
- Step 6 first proves that sweep access cannot prepare a wire. It then
  obtains the in-memory paymentSessions pair through the bank, using
  paymentAccess() from the [payments walk](../summit-payments/notes.md).
  The wire_prepare and wire_approve scopes and that route are provisional.
  Until the core has them, position 8 stays blocked. No payment credential
  may be copied into facts or logs. Connect a safe, authorized demo
  settlement path before measuring release.
  The controller's read must then use her own payment authority. No real
  call, payee verification, callback, provider request or transfer should
  be manufactured by this walk.
- Missing independent sources are recorded explicitly using Blocked.
  Replace these guards only when there are equivalent genuine readbacks.
  Reconciliation needs externally supplied, account- and run-bound sources,
  a dated comparison and one owned exception per difference. Reservation,
  approval chronology, settlement and return postings require independent
  records tied to this order. The statement must originate from the bank,
  with the approved rate, period and actual ledger credits. Confirm the
  allocation convention, treatment of fully returned banks during the
  period, accrual method, day count, rounding, exception closure and
  statement presentation with the bank before coding final selectors.
- Current UI assumptions include the program-bank table, signed disclosure
  version and labels in the sibling walk, existing inbound and payment
  views, and an account statement link and table. The future statement
  UI check expects verified facts `statement.id`, `period`,
  `interest_paid_cents`, `closing_balance_cents` and `lines` containing
  bank, balance_cents and interest_cents. The current case supplies none
  of these. No unsupported statement can pass.
- Missing customer-facing sign-in and overnight UI evidence, scheduled
  cutoff, bank-network agreement or settlement, independent reports,
  bank-authorized disclosure and insurance treatment, and the three
  what-if cases remain open. No assurance about real funds, third-party
  coverage, legal obligations or operational readiness follows.

## Integration on 2026-12-25 UTC

Codex integrated the provisional walk with the existing access launcher.
The original control IDs, gap assignments and staff item mappings remain
in place. Staff and API timestamps are linked. The focused case retains
the receipt, ledger and run references and the result of the denied
prepare request. It records no login material. Static registration and
compilation passed. Live verification is pending.

## Original author validation

Only static checks were performed. Deno type-checked the replacement
against the actual sibling helpers and existing suite via an in-memory
import map using cached modules only. Deno lint, Node and Bash syntax
checks and dry application of the integration patch passed. No live
results, browser evidence, deployment or funds movement by this author.

## Payment sessions and reservation, 2026-12-25

The independent author of the payments walk (Claude, not the builder)
changed only positions 8, 10 and 12 and one staff figure. No position,
control or obligation was removed. These edits have never run.

- Position 8 uses the separate payment grants in place of a fixed block.
- Position 10 passes only on the named sources of this order, read by Dan,
  Lily and the bank and matched to saved rows. They must be whole
  placements of this run and add up to exactly $1,200,000.
- Position 12 is blocked with its actual reason: Delta is a new payee and
  operations have filed no real callback. Nothing in this case may file one.
- Staff position 1 subtracts the operating cash reserved for this run's own
  pending wire from the expected available funds. The amount is exact.
- The order stays reserved after the run because staff position 3 reads it.

## Release and returns, 2026-12-25

Positions 10 to 13 were rewritten by the maintainer of the scored checks,
who built none of the product. The evidence is in
[release.ts](../summit-payments/release.ts). The release has never run.

- Position 10 reads one saved hold per source and confirms each in the
  ledger when it can. A wire paid from placements has no hold of its own.
- Positions 12 and 13 no longer end blocked whatever happens. They need a
  real call to Delta in SUMMIT_CALLBACK_REFERENCE and access to the ledger.
  With both, Lily approves and Dan sends, in the demo ledger only.
- Position 13 also needs signed terms that say which placements return
  first. The current terms do not.
- Without a call the order stays reserved for staff position 3, as before.
  After a release, staff position 2 cannot find its 24 placements.
