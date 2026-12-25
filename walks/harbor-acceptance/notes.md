# What these checks measure

The [API scenario](../../core/verifier/scenarios/s4_exam_record_request.test.ts)
and [signed-in checks](../../core/verifier/scenarios/console_walk.cjs)
use the same new Harbor record. Keep the original [19 and 8 positions](../harbor-request/notes.md)
within the full 106 and 52. The independent [filing](../harbor-request/walk.md),
[wire](../harbor-records/walk.md) and [contact](../harbor-contacts/walk.md)
walks supply no records or credit here.

- API 12 and 13 and console 5 concern the three written partner questions
  and two attributed analyst referrals on this run. Compare source receipts,
  the analyst inbox, the fixed filing window, every page and the signed-in
  histories. Preserve the third question as a contact only. These choices
  are provisional examples. No proof of individual customer identity,
  other communication channels, delivery, response or resolution.
- API 2 and 9 through 11 and console 3 and 4 retain the opening dependency.
  The ordinary by-ID detail and account activity are separate from the
  filing's payment and alert lists. Those lists require the original
  request reference and the exact account. A fresh single-account example
  cannot establish coverage of all rails, prior connected activity or the
  older flagged transaction. No borrowed wires or alerts.
- API 3 and 17 and console 6 retain the filing and audit requirements.
  Under [Q13](../../core/verifier/scenarios/DECISIONS.md), confirm with
  Lorenzo and RiverBank who may inspect a pending case, whether other
  histories are required, how to treat older open activity, whether Win
  applies and what constitutes a complete release. The support-only case
  in the [proposed review walk](../harbor-review/walk.md) cannot satisfy
  the full request. No use of the legacy export.

Use the original scenario runner with the demo environment and
`scripts/scenarios.sh -f "scenario 4"`. Use the same fresh facts for
`node core/verifier/scenarios/console_walk.cjs s4` on an isolated signed-in
production build with the four labeled logins. Reconcile submissions by
run and subject before taking any action on an uncertain result. Verify
revocation, balances and cleanup separately. Keep evidence outside Git.

## Still unverified

The [history helpers](history.ts) and [staff checks](staff.cjs) exercise
only the original run. The ordinary payment by ID is separate from the
request-scoped list. The scenario sets CONTRACT_SINGLE_SEND=1 locally,
including during withdrawal, then restores the previous environment.
Do not rerun an uncertain write. Use fresh facts after any interrupted run
has been reconciled. The focused runner writes reports, so isolate them
from the shared generated baselines.

The seven-section package remains a provisional expectation. The guards
on both the review and the bank copy require an explicit full scope,
the same filing and original evidence including the actual payment,
alert, support questions, referrals and Win history. A support-only
release cannot earn these checks. Win is off. Field names for a future
full record assume an entity and verification history, account decisions
and dated conversations keyed like the corresponding direct reads. The
deployed full record contract and bank-approved format remain open.
The original sequence checks retrieval before the later release position.
The eventual full delivery walk must sequence real review, release and
download before scoring dependent positions, reconcile bytes and access
events and exercise the staff actions. No release or export has been
verified here.
