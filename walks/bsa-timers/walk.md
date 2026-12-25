Provisional

# Find missed deadlines and follow a late decision through closure

Lorenzo asked to “keep iterating until everything passes end to end” in the 2026-12-24 release request. This is a regression walk for the BSA officer. The [project’s BSA-06 policy](../../compliance/policies/bsa/bsa.md#L153) says “the BSA Officer has write access to SAR decisions”, “Each alert is triaged within 2 business days of creation” and “Cases are managed through investigation to a SAR/no-SAR decision within 30 days of initial detection (or 60 days if no suspect).” The [internal sweep contract](../../core/core-api.yaml) names the two signals “bsa_alert.triage.overdue” and “case.sar_decision.overdue”.

**Assumptions.** Operations checks the backlog for the officer. One unresolved deadline should leave one durable breach even if operations repeats the check. The amounts, the investigator’s late escalation, the officer’s choice to file and the handoff below are provisional. No officer interview or completed case file was supplied.

1. Two demo transfers of $11,000 and $11,500 raise alerts. The first is still open past its triage deadline. Have operations check the backlog. Find the first alert under overdue triage, reconcile the count to the list and check whether the list was capped. Look up the recorded breach. Repeat the check and confirm there is still just one event for that alert and deadline. This uses BSA-06, the sweep contract and the repeat-check assumption.
2. An investigator escalates the second alert ten days after detection. Check the saved decision deadline. Under the 30-day case in BSA-06, about 20 days remain.
3. The second case reaches that deadline undecided. Operations checks again. Find the case under overdue suspicious activity report (SAR) decisions and confirm a saved case breach distinct from the triage breach.
4. As a separate BSA officer, record a decision to file on the overdue case. Check that the case closes and that the response and filing event both preserve the delay. This is the assumed late-decision outcome. All decisions stay in the demo.
5. Check the backlog once more. The decided case should be absent. Keep the late filing evidence with the run and leave the first alert for the investigator. A timeout on any sweep leaves the handoff unverified.

See [script and limitations](notes.md).
