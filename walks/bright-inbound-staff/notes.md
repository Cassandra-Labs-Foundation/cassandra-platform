# Staff reconciliation scope

The [walk](walk.md) follows the earlier [bank receipt case](../bright-inbound/walk.md).
The two amounts, order, sender checks, activity comparison and requirement
to hold and alert on excess come from the scenario. The incoming staff
roles, access to the register, exact balance display, empty history, no
ordinary alerts, extra Pine amount, return and alert closure are provisional.
Lorenzo and RiverBank should confirm those choices and [Q7](../../core/verifier/scenarios/DECISIONS.md).
No bank file or staff recording was available.

## Running the supplement

Use [check.ts](check.ts) as the explicit Deno target in the
[isolated staff launcher](../../scripts/bright-wire-staff.mjs), from the
repo root. It needs the same demo credentials, labeled logins, Playwright
and permissions as the outgoing staff test. Run only on a fresh isolated
console pointing to the authorized demo. The initial expected failure
on the old console is the missing incoming history. Keep logs private.

The script uses ordinary bank approval and intake on a fresh labeled
business. It reads original bank evidence independently of the staff
screen. [check.cjs](check.cjs) signs both seats in afresh for each stage,
opens the specific account and reloads it. The original amount, sender,
screening time, status and comparison belong to the same visible receipt.
An amount elsewhere on the page cannot satisfy the available balance check.
The browser receives no bank intake credentials. The demo retains the two
postings and audit history. If the held screen fails, the script still
attempts the bank return and investigator closure for that test receipt.
Check any interrupted run by ID before further action.

## Remaining checks

- The alert and return action use the bank and investigator APIs. This
  walk verifies staff readback. The [existing API exercise](../../core/verifier/scenarios/bright_inbound.test.ts)
  checks intake authority, duplicates, alert linkage and posting events.
  Verify account isolation, pagination, access refusal and cache behaviour
  separately on the actual staff read.
- Check an unavailable register separately. A failed read must give a
  visible error and preserve the distinction from zero receipts. No real
  outage was induced. Do not substitute browser responses.
- The script compares a dated saved screening result. It cannot establish
  broader sanctions clearance, external settlement, the hosted console,
  actual Bright eligibility or person-level authorization. Keep the
  [scored checks](../../core/verifier/scenarios/console_walk.cjs) unchanged.

Prepared independently against bebcdac on 2026-12-25 UTC. Static Deno
type and lint checks and Node syntax checking passed. Live execution
remains with the builder. See the [scenario log](../../core/verifier/scenarios/discussion-log.md).
