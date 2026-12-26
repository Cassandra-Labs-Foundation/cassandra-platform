Provisional

# Harbor Analytics | Reconcile outgoing wires with their alerts

Independent author records_walk, 2026-12-25 UTC, before the G16 build.
Lorenzo asked to “keep iterating until everything passes end to end.”
The quotes below come from the [scenario 4 transcript](../../core/verifier/scenarios/s4_exam_record_request.test.ts)
and its [staff checks](../../core/verifier/scenarios/console_walk.cjs) at
48f1aec. The repository attributes the scenario to the fourth RiverBank
card page of 2026-12-01. No direct client demonstration or original card
was available to this author.

| Question | Quoted evidence | Assumption for this exercise |
|---|---|---|
| Who | “the bank's BSA officer” and “TFE's compliance analyst” | Two signed-in staff members with the corresponding duties in one instance may inspect these sections. |
| Job | “the bank's BSA officer requests Harbor's full record for the last 90 days” and “each part of the record is available to the bank seat” | Restrict these reads to a filed request, its business and its fixed period. |
| Success | “payments: every payment of this client listed”, “alerts: the client's alerts read by the bank seat” and “the BSA alert on that wire is on Harbor's record” | For one test checking account, both people can match each canceled outgoing order to its actual alert after reopening the pending request. |

1. A bank officer needs to reconcile a flagged payment before reviewing a
   complete file. Use a separate labeled demo company for this exercise.
   Its owners are on file and its checking application goes to a bank
   reviewer. The reviewer approves an empty account and records a bank
   receipt. This path supplies no evidence of company or owner verification.
2. The partner prepares two domestic orders, $11,000 and $12,000. Each
   raises a large movement alert. Withdraw each before any approval or
   payment. The investigator records why the test alert is closed. Retain
   both original references, the dates, the account and the amounts.
3. The bank officer files a 90-day request. File another request for a
   different test business. A later $13,000 order and its own closed alert
   belong to the first company but arose after its cutoff. Withdraw this
   instruction too. No order may be confirmed or sent.
4. As the officer, start on the correct business, follow its exam requests
   link and find the exact receipt. Reconcile both earlier orders and
   their alerts by reference, amount and outcome. Reload and repeat as
   TFE compliance with a separate login. Exclude the later records and the
   other request. Check that the ordinary reviewer and analyst cannot open
   this exam review. The partner's regular payment access stays separate.
5. The investigator leaves the request pending. The reviewer still needs
   the complete file, including other relevant records, before release.
   Reconcile the balance and the saved request and confirm no export or
   fulfillment occurred. No external delivery.

[Notes](notes.md) distinguish this limited exercise from the original case.
