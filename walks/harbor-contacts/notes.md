# What this exercise can establish

The [scenario](../../core/verifier/scenarios/s4_exam_record_request.test.ts)
at 4274644 tests HTTP success for these lists. The [staff check](../../core/verifier/scenarios/console_walk.cjs)
looks for two labels. Neither establishes that the saved records match.
This separate exercise earns **no scenario credit**. Preserve all 106 API
and 52 console checks, including Harbor’s 19 and 8. Before granting credit
at API 12 and 13 or console 5, require actual Harbor evidence on that run,
with the same record-level reconciliation. See [the full mapping](../harbor-request/notes.md).

## Provisional choices to confirm with Lorenzo and RiverBank

- [Q13](../../core/verifier/scenarios/DECISIONS.md) recommends export-only
  access. The [G16 assumption](../../core/verifier/scenarios/support.ts)
  instead gives the named bank duty individual reads. This exercise assumes
  case-bound inspection for the officer and investigator while release
  remains pending. Confirm reader scope, fields, retention and officer
  identity across credential rotations. Ordinary operations can work the
  support inbox without opening an exam case.
- A contact here is a written in-app request submitted by the owning
  partner for its test business. A referral is a distinct, attributed
  handoff from an operations analyst to TFE compliance with a reason and
  an actual contact reference. Confirm the sender, recipient and channel.
  The partner's submission proves no individual customer identity.
  No external notification, response, acceptance or resolution is claimed.
  A complaint or BSA alert by itself would prove neither history.
- Check every saved row in this small example against the fixed filing
  period. Later entries and a second company's records are present as
  controls. No fabricated historical timestamps. This cannot settle the
  exact lower-edge policy, tied timestamps, the older open or linked
  transaction, other channels or referrals outside support. No claim of
  complete coverage, Win history, exam access audit, export or fulfillment.

## Execution plan

The builder must add independent options to [the scenario runner](../../scripts/scenarios.sh)
and [the isolated staff launcher](../../scripts/bright-wire-staff.mjs).
Set CONTRACT_SINGLE_SEND=1 for both demo processes. Run [check.ts](check.ts) for the API, then [staff.ts](staff.ts)
and [staff.cjs](staff.cjs) for fresh signed-in referrals and review.
Validate all four labeled test seats as for Harbor filing. Pass only the
roster's analyst credential ID as HARBOR_ANALYST_ID alongside the existing
launcher settings. The browser receives synthetic case facts and reads
the test logins locally. No credentials in run output.

[The shared journey](contacts.ts) uses proposed API names and field
spellings. Adapt how steps locate records to the generated contract.
The partner creates a written contact via `POST /support/contacts`. The
analyst locates it in `GET /support/inbox` scoped to the business and
submits `POST /referrals`. In the staff run both main referrals must
come through that analyst's signed-in UI. Separate API submissions
supply the later and unrelated controls. The exam lists use
`GET /support/contacts` and `GET /referrals` with subject_ref and
request_ref. Only the two exam duties may use these lists. The issuer
and event times come from persisted records. See [the cast](../../core/verifier/scenarios/support.ts).
The submitted questions do not exercise a customer-facing UI.

The [isolation check](isolation.ts) uses only a disposable partner,
business and test credential under a run-specific foreign instance ID.
It compares the same officer credential before and after the instance
change. This checks the single demo's authentication boundary and its
refusal of a foreign business. It cannot prove a second deployed service
or a complete foreign record export.

Before deploying, confirm no notifications or external delivery and
protect private references and free text in event projections. Never run
a dispatch sweep here. Keep new, labeled business history and filings for
audit. Remove only the temporary foreign fixture. Check token revocation
after the flow, including on failure. On an uncertain write, stop and
reconcile by run and subject before any action. Keep evidence outside Git.
