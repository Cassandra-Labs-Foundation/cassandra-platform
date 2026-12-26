# Harbor scope and assumptions

Independent provisional walk against 6d3cbf7. The named seats are
[Bank BSA officer and TFE compliance](../../ui/src/lib/seats.js).
The [scenario cast](../../core/verifier/scenarios/support.ts) assigns
cu_admin + bsa_officer and pynthia_ops + bsa_investigator respectively.
Confirm with Lorenzo and RiverBank who may request and read, whether
credential identity suffices across rotations, how long to retain
records, whether the 90 days mean elapsed UTC days, and how to handle
a still-open or linked nine-month-old transaction. Q13 leaves direct
bank reads, pilot contents, delivery format and promised timing open.
Win is off. No fabricated conversations or implied compliance.

Use `scripts/scenarios.sh --harbor-request` for the focused API check
and `scripts/scenarios.sh --harbor-request-staff` for the isolated signed-in
console against the demo. These independent exercises grant no scenario
credit. Each requires fresh, labeled test records and real staff credentials.
No export is invoked. Never repeat an uncertain submission. Reconcile the
record by its run reference before proceeding. Keep private logs outside Git.

## Original obligations at 6d3cbf7

Positions are in the existing [API](../../core/verifier/scenarios/s4_exam_record_request.test.ts)
and [console](../../core/verifier/scenarios/console_walk.cjs) order. A focused
replay never replaces a scored position.

| API | Required result |
|---|---|
| 1 | Genuine Harbor verification and opening, with bank approval. |
| 2 | $12,000 wire and its own large movement alert. Cancel this test reservation after inspection. |
| 3 | BSA filing with the original subject, purpose, authenticated requester, fixed bounds and date. |
| 4 | An export logged against the actual artifact with purpose and requester. The prior route wrote a completion without creating a file. No such call is allowed. |
| 5 | The bank reads this Harbor entity. |
| 6 | Its verification history, including independent provider evidence. |
| 7 | Its actual account. |
| 8 | Opening approver and reason. |
| 9 | The specific payment. |
| 10 | All and only this client's payments in scope. |
| 11 | Harbor's alerts including the one raised by that payment. |
| 12 | Harbor's referrals. |
| 13 | Harbor's support history. |
| 14 | Harbor's Win conversations. Off in pilot remains unresolved. |
| 15 | All seven sections together, complete, retrievable by the bank after release. |
| 16 | Independently read the export log matching the purpose and requester after retrieval. |
| 17 | Independently read the filing audit even before any export. |
| 18 | Compliance checks completeness and releases the unedited bundle. |
| 19 | Bank can reopen it and reconcile requested and fulfilled times. |

| Console | Required result |
|---|---|
| 1 | Harbor and its verification. |
| 2 | Its checking account. |
| 3 | Its $12,000 payment. |
| 4 | The alert tied to that payment. |
| 5 | Both referrals and support history. |
| 6 | The actual pending request in Compliance, identified by number and subject. |
| 7 | Staff runs the real export. A visible button is insufficient. |
| 8 | Compliance releases the complete bundle to the bank. |

The first item exercises API 3 and 17 and console 6. API 4, 15, 16, 18
and 19 and console 7 and 8 await real export work. The separate G16
reads stay in scope. The older case, date boundaries, cross-instance
isolation and access audit require their own evidence. The two-business
refusal check in [check.ts](check.ts) is within one instance.

## Signed-in workflow

The [isolated launcher](../../scripts/bright-wire-staff.mjs) validates the
four labeled logins. [Staff setup](staff.ts) creates one business, sends
only the name, purpose and entity reference to [the browser](staff.cjs)
and reconciles the receipt with the independently read server event and
request via [the evidence checks](evidence.ts). Only the officer submits.
[The queue check](queue.cjs) requires both seats to follow the member
link, reopen the exact pending request and see the same saved details after
reload. The ordinary bank reviewer and analyst must have no filing action
or queue link. Labels and routes are provisional. The member receipt shows
a visible Request ID. The first visible time in the queue article is the
original filing time. Any future UI change must preserve the evidence.

## Scored replay and pending work

Run the scored scenario with `scripts/scenarios.sh -f "scenario 4"` and
the isolated console with `node core/verifier/scenarios/console_walk.cjs s4`
using the same new facts. These scored commands are separate from the
focused request checks. The scenario receipt is API-originated. Its officer
is the original run-scoped credential, even after revocation. The separate
staff filing uses the named logged-in officer. Keep all other scenario
orders and controls intact.

- Keep Harbor's original $80,000 opening and prepare the $12,000 order
  only after a real provider receipt, screening reference and successful
  bank opening. The existing Middesk adapter produces a simulation.
  Require the genuine business checks before awarding any dependent
  points. The scored API still requests verification and the bank still
  reads the history. An independent record request, filing audit and
  entity-only section reads can proceed without a payment.
- Capture the fresh wire ID, alert and account before teardown. The
  submitting partner cancels that reservation after the API checks. If
  an unexpected limit review replaces it, two staff roles decline. Check
  the saved status, lack of payment posting and original balance. The UI
  will later inspect the original instruction and alert as history. Never
  confirm a transfer. For interrupted runs reconcile ownership, status
  and outstanding ledger holds before considering any cleanup.
- The full export, access and completeness journey still needs a separate
  walk and executable implementation. At intake the scored export checks
  encounter a pending request and stay blocked. The two UI export positions
  retain the controls and require corresponding evidence. No export or
  release is attempted in this phase. Before granting credit, sequence the
  actual controlled completeness review, staff export, release and bank
  retrieval before judging the dependent log and artifact positions. Keep
  the original labels and reconcile contents, window, time and every
  access on a fresh isolated demo case. Do not infer the finished workflow
  from links, HTTP success, section names or the intake audit.
