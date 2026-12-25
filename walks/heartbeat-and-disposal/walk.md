Provisional

# Review transfer evidence and reconcile the destruction log

Lorenzo asked to “keep iterating until everything passes end to end” (2026-12-24 release request). This independent walk uses project briefs for the roles and goals. The cases, expected outcomes and follow-up below are assumptions for the release check. No bank staff walkthrough or signed example was supplied.

## Review a rejected transfer

**Who and job.** A “CCO or examiner” uses the “monitoring surface” to investigate a rejection. The project calls for “known evidence” to go in and the “panels [to] report exactly it” ([dashboard brief and scripted checks](../../core/verifier/flows/dashboard.test.ts), opening comments and the CCO audit flow).

**Assumed case and outcome.** A member with $2,000 tries to send $5,000 and then sends $100. The reviewer needs to distinguish the refused attempt from the successful payment in both recent and weekly activity.

1. With the demo partner account, open two labeled test accounts and make the two requests. Check the first returns insufficient funds and leaves a rejection for the sender. Keep the second transfer’s ID after settlement.
2. As the reviewer, read the 24-hour heartbeat. The response must succeed, report a core CG-NSF-01 rejection with evidence at least as recent as this attempt, and show settlement activity and history.
3. Read the default seven-day heartbeat. The latest core settlement bucket must still be present on the populated demo. Check the alphabetically last stored event code still has history. Confirm the bounded 30-day request and the lighter poll still return usable results without a timeout.
4. Locate the successful transfer by ID in the event stream and inspect the account trace for the rejection. Keep the run evidence so another reviewer can distinguish the two outcomes. No funds move outside the demo.

## Reconcile a disposal certificate against storage

**Who and job.** The “credit union's records staff” reconcile the destruction log. “Every claim is read back from the core tables an examiner would read.” ([Records brief and scripted checks](../../core/verifier/flows/records_admin.test.ts), opening comments and destruction log flow).

**Assumed case and outcome.** An offsite box is still open after staff disposed of its only record. The reviewer expects the discrepancy to be available immediately after reconciliation, even with a large register.

1. As authorized demo staff, classify three expired test records. Dispose of one with an approval and certificate. Confirm its disposal date was saved.
2. Register three labeled boxes. Leave one open with the disposed record and another open with a live record. Mark only the third test box destroyed while its record remains live. Check the recorded contents and seals.
3. Reconcile once. Require a successful response with a mismatch count. Read the saved findings without a second reconciliation. The first box must have a records_disposed_box_open finding. The second must have none. The third must have an unresolved box_destroyed_records_live finding for one live record and a detection event.
4. For the third box, try to close the finding without an explanation and check that it stays open. Record the test recall and reshelving explanation. Verify the saved resolution, timestamp and event. Keep the first finding available for staff follow-up.

See [coverage and limitations](notes.md) before interpreting a run.
