Provisional

# Reconcile the complaint reports and the daily lookback

Lorenzo’s release request was “keep iterating until everything passes end to end” (2026-12-24 task brief). The role and result quotes below come from the project’s existing flow specifications, not a recorded conversation with bank staff. A fresh Codex walk author wrote these checks before the repair. The choice of reviewer and the follow-up steps are assumptions.

## Member Services and Compliance

**Who.** “The credit union's staff (cu_admin: Member Services and Compliance)” and “The complaint register is internal” ([complaints flow](../../core/verifier/flows/complaints.test.ts), opening comments). Assume the same staff member prepares the quarterly pack.

**Job.** “report the register to the Board” (same source). Assume the reporting period labels the report and the quarterly pack covers the register across categories. A privacy trend covers only privacy complaints.

**Result.** “totals are counted from the register” and “pack counts the register” (same flow, enterprise and quarterly steps). Assume staff reconcile the subtotals as well as the headline number.

1. Begin with the existing demo register of over 1,000 complaints. Verify the partner cannot run a trend. As staff add two fee complaints, one privacy complaint and one unanswered service complaint received 90 days ago. Flag the service complaint for UDAAP review.
2. Run an enterprise trend with a supplied total of 999. Check the actual total against the register. Reconcile category and root cause totals, flagged complaints and overdue cases. Check the saved trend and its reporting event. Run a privacy trend and check its narrower population. Retain the existing disparity and remediation checks.
3. Produce the quarterly privacy pack. Compare all complaints, unresolved complaints, UDAAP flags and trend count with independent counts. Check that the recorded delivery agrees and includes the reported number of trend summaries. Check that only a material incident triggers the separate notice in this case.
4. Answer and resolve the old service complaint. Leave the labelled demo report and event available to a reviewer. No real Board receives a report.

## Daily lookback review

**Who.** “the BSA approver” ([aggregator flow](../../core/verifier/flows/aggregator.test.ts), opening comments) is a consumer. Assume a compliance reviewer checks the daily reporter’s output for those flags.

**Job and result.** “every structuring flag that owes a lookback has a SAR candidate within two days” (same flow, daily analytics). Assume the existing entity-level evidence and 2-to-88-day window define this check. See [limits](notes.md).

1. After the scheduled reporting run, check the archive and reporting timestamps. Gather all eligible structuring alerts with a known entity. Reconcile the alert count before grouping by entity.
2. For every distinct entity, read the matching candidate records. Reconcile each batch against its exact count before treating a missing match as an exception. Several candidates for one entity cannot cover a different entity.
3. Record the aggregate coverage in the run evidence. Investigate any uncovered entity only after establishing the reads were complete. This walk does not file a SAR.
