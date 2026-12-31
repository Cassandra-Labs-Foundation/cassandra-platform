---
title: Record Retention Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Record Retention, Destruction, Legal Hold, Schedule A, BSA, CPRA]
---

## General Policy Statement

Pynthia Credit Union keeps every record for as long as law, claims exposure and operations require, and then destroys it in a consistent, certified way. This policy binds all directors, officers and employees and covers records in any form (paper, imaged, microform or electronic), including records on the core processor and in email archives. It guards against two failures: destroying a record too early, and keeping personal information too long. When a retention period, a legal hold or a record's permanent status is in doubt, the record is preserved.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Set the retention clock | Record created or received → `record.created` | Same business day | Schedule A class, anchor date | [RR-01](#rr-01-retention-schedule-and-record-classification) |
| Classify an unlisted record | No Schedule A match → `record_class.unmatched` | Within 5 BD of identification | Closest Schedule A entry | [RR-01](#rr-01-retention-schedule-and-record-classification) |
| Test electronic records | Integrity test due → `record.integrity.test.due` | Annually at minimum | Accuracy, access, reproduction | [RR-02](#rr-02-retention-methods-and-electronic-record-integrity) |
| Log a failed integrity test | Test completed with a failure → `record.integrity_test.completed` | Within 2 BD of detection | Reproduction result | [RR-02](#rr-02-retention-methods-and-electronic-record-integrity) |
| Schedule destruction | Retention period ended → `record.retention.expired` | At a reasonable time after documented destruction date (internal: within 30 days of eligibility) | Eligibility, hold status, expiry | [RR-03](#rr-03-document-destruction) |
| Certify destruction | Batch destroyed → `disposal.executed` | At time of destruction | Manifest, two sets of initials, vendor certificate | [RR-03](#rr-03-document-destruction) |
| Record a log mismatch | Box and log disagree → `destruction_log.mismatch.detected` | Within 1 BD of detection | Destruction Log entry | [RR-04](#rr-04-destruction-logging-and-storage-convention) |
| Resolve a log mismatch | Correction made → `destruction_log.mismatch.resolved` | Within 5 BD of detection | Corrected log or label | [RR-04](#rr-04-destruction-logging-and-storage-convention) |
| Place a legal hold | Notice of a matter → `legal_hold.created` | Immediately upon notice | Matter, scope | [RR-05](#rr-05-legal-holds) |
| Flag each held record | Record found in scope → `record.hold.applied` | Within 1 BD of identification | Held-record list | [RR-05](#rr-05-legal-holds) |
| Release a legal hold | Clearance confirmed → `legal_hold.clear.confirmed` | Upon written authorization from CCO or General Counsel | Written release | [RR-05](#rr-05-legal-holds) |
| Confirm core archive periods | Confirmation due → `core_archive.confirmation_due` | Annually | Archive settings against Schedule A | [RR-06](#rr-06-core-processor-and-email-archives) |
| Test email retrieval | Test due → `email_archive.test.due` | At least annually | Sample retrieval | [RR-06](#rr-06-core-processor-and-email-archives) |
| Log a failed email test | Test completed with a failure → `email_archive.test.completed` | Within 1 BD of test completion | Test result | [RR-06](#rr-06-core-processor-and-email-archives) |
| Dispose of identifiable BSA/AML data | Retention period ended → `record.retention.expired` | At 5-year mark | Destroy or anonymize | [RR-07](#rr-07-bsa-aml-anonymization-and-extended-analytical-retention) |
| Refresh CDD, higher risk | Refresh due → `cdd.refresh.due` | Annually | CDD profile, risk tier | [RR-08](#rr-08-cdd-refresh-cycle-and-stale-record-disposition) |
| Refresh CDD, standard risk | Refresh due → `cdd.refresh.due` | Every 2 years | CDD profile, risk tier | [RR-08](#rr-08-cdd-refresh-cycle-and-stale-record-disposition) |
| Review policy and Schedule A | Review due → `records.annual.review.due_at` | Annually | Six review factors | [RR-09](#rr-09-annual-policy-and-schedule-review) |
| Update for a law change | Retention rule changed → `regulation.retention_change.detected` | Within 30 days of effective date of regulatory change | Amended Schedule A entry | [RR-09](#rr-09-annual-policy-and-schedule-review) |
| Train a new hire | New-hire training due → `training.newhire_due_at` | Within 30 days of hire | Retention module | [RR-10](#rr-10-record-retention-training) |
| Train all employees | Annual cycle opens → `training.annual_cycle.opened` | Annually | General and department modules | [RR-10](#rr-10-record-retention-training) |
| Confirm permanent inventory | Review due → `records.annual.review.due_at` | Annually | Permanent-record inventory | [RR-11](#rr-11-institutional-and-permanent-records) |
| Report to the Board | Annual report filed → `records.board_report.filed` | Annually, following completion of annual policy review | Exceptions and gaps | [RR-12](#rr-12-responsibility-and-administration) |
| Replace a records contact | Contact role vacated → `records.contact_vacated` | Within 1 BD of vacancy; replacement within 10 BD | Interim and permanent contact | [RR-12](#rr-12-responsibility-and-administration) |

## RR-01 — Retention Schedule and Record Classification {#rr-01-retention-schedule-and-record-classification}

- **WHY (Reg cite):** Federal rules set separate minimum periods: BSA records, 5 years ([31 CFR §1010.430(d)](https://www.ecfr.gov/current/title-31/section-1010.430#p-1010.430(d))); Reg B, 25 months ([12 CFR §1002.12(b)](https://www.ecfr.gov/current/title-12/section-1002.12#p-1002.12(b))); Reg Z ([12 CFR §1026.25](https://www.ecfr.gov/current/title-12/section-1026.25)); Reg CC, 2 years ([12 CFR §229.21(g)](https://www.ecfr.gov/current/title-12/section-229.21#p-229.21(g))); Reg E, 2 years ([12 CFR §1005.13(b)](https://www.ecfr.gov/current/title-12/section-1005.13#p-1005.13(b))); and HMDA ([12 CFR §1003.5](https://www.ecfr.gov/current/title-12/section-1003.5)). One schedule keeps each record on the right clock.
- **SYSTEM BEHAVIOR:** Every record is matched to a Schedule A class, and its retention clock runs from the original anchor event (for example creation, disclosure, account closure or contract end). The record is preserved while it is being classified. The clock is set only after its class and original anchor are verified, and account closure is never inferred. A record that matches no entry inherits the period of the most similar entry, or a new entry is added. When several periods apply, the longest governs. Schedule A covers only products and services Pynthia offers, carries no Alabama Banking Code periods, and is write-restricted to the Chief Compliance Officer and the SVP of Operations & Finance. Core periods are:
  - **BSA/AML records:** 5 years. Customer identification information runs 5 years after the account closes ([31 CFR §1020.220](https://www.ecfr.gov/current/title-31/section-1020.220)).
  - **Consumer transaction and application records under Reg B, Reg CC and Reg E:** one 3-year schedule. This exceeds each federal minimum and allows consistent administration. It never shortens a longer BSA period.
  - **Reg Z evidence:** 3 years after disclosure. Completed Closing Disclosures are kept 5 years after consummation.
  - **HMDA loan/application register:** 3 years, if Pynthia is a HMDA reporter.
  - **Institutional and corporate records:** as listed in [RR-11](#rr-11-institutional-and-permanent-records).
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Record created or received (`record.created`) | Record class (`policy_evidence.record_type` `from record/class`), medium (`policy_evidence.medium` `from record`), original anchor date (`record.retention_anchor`), subject of the record (`policy_evidence.subject_ref` `from record`) | Expiry date (`record.retention.expires_at`) and retention clock (`record.retention_clock_set`) | Same business day (internal: same BD; enforced by) `record.retention.expires_at` |
| Record matches no Schedule A entry (`record_class.unmatched`) | Most similar Schedule A entry (`policy_evidence.entry_id` `from schedule_a`) | New entry (`schedule_a.entry.added`) or inherited period (`schedule_a.entry_inherited`) | Within 5 BD of identification |
| Schedule A entry amended (`schedule_a.entry.amended`) | Retention period (`policy_obligation.validity_period` `from schedule_a`), schedule version (`policy_evidence.revision` `from schedule_a`) | Completed review record (`records.policy_review.completed`) | At time of amendment; annual review per [RR-09](#rr-09-annual-policy-and-schedule-review) |

<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before record.retention_clock_set** Preserve and begin classification without inferring closure. Maintain immediate protection. Verify class and original anchor receipt.
<!-- policy-api:end -->

- **ALERTS/METRICS:** Alert on any record without a retention clock at close of business and any unmatched record older than 5 business days. Target for both is zero.

## RR-02 — Retention Methods and Electronic-Record Integrity {#rr-02-retention-methods-and-electronic-record-integrity}

- **WHY (Reg cite):** Federally insured credit unions must run a vital-records preservation program ([12 CFR §749.2](https://www.ecfr.gov/current/title-12/section-749.2)) in an allowed format ([12 CFR §749.4](https://www.ecfr.gov/current/title-12/section-749.4)). Electronic records satisfy a retention law when they stay accurate and accessible ([15 USC §7001(d)](https://www.law.cornell.edu/uscode/text/15/7001)).
- **SYSTEM BEHAVIOR:** Records may be kept as hard copy, images, microform or electronic media if they can be readily reproduced. Electronic records must stay accurate, accessible and complete enough for an examiner to determine Pynthia's financial condition and the substance and purpose of each transaction. IT tests samples at least annually. A failed test opens a finding. When a record moves to another medium, the new copy is certified as complete and legible, and the original is not destroyed until that certification exists. IT administers storage media; record content cannot be altered by the departments that own it.
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Integrity test comes due (`record.integrity.test.due`) | Sample of electronic records and the IT test schedule | Completed test record (`record.integrity_test.completed`) | Annually at minimum (internal: per IT schedule; enforced by) `record.integrity.test.due` |
| Integrity test completed and a sample fails (`record.integrity_test.completed`) | Reproduction result (`policy_decision.check_result` `from record`) | Finding for the failed sample (`finding.opened`) | Within 2 BD of detection |
| Record converted to another medium (`record.media_converted`) | New medium (`policy_evidence.medium` `from record`) | Certified conversion (`record.conversion.certified`) | At time of conversion |

- **ALERTS/METRICS:** Track the share of sampled records reproduced successfully, with a target of 100%. Alert on an overdue integrity test and on any conversion without a certification.

## RR-03 — Document Destruction {#rr-03-document-destruction}

- **WHY (Reg cite):** NCUA's member-information safeguards ([12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748)) and the FTC disposal rule for consumer-report information ([16 CFR §682.3](https://www.ecfr.gov/current/title-16/section-682.3)) call for secure disposal. Pynthia also adopts the Interagency Guidelines ([12 CFR Part 364, Appendix B](https://www.ecfr.gov/current/title-12/part-364)), which govern FDIC-supervised banks, as an internal standard.
- **SYSTEM BEHAVIOR:** A record is scheduled for destruction only after its documented destruction date has passed, no legal hold covers it, and it is confirmed not to be permanent. An expired date or a completed review alone does not permit destruction. Disposal stays blocked until all three facts are verified. A licensed destruction vendor destroys the batch. Two employees verify it and initial the Destruction Log, and the vendor's certificate is attached. An attempt to destroy a permanent record is stopped and logged as a mismatch. Only the department records-retention contact may release a batch to the vendor, and the same person cannot supply both sets of initials.
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A permanent record is found in a destruction batch or proposed for destruction | Retention class (`policy_evidence.record_type` `from record/retention_class`) | Blocked record logged as a mismatch (`destruction_log.mismatch.detected`) | Immediately upon detection |
| Destruction batch executed (`disposal.executed`) | Batch manifest (`policy_evidence.manifest_id` `from disposal`), vendor certificate (`disposal.certificate`) | Initialed log entry (`destruction_log.entry_id`), destruction record (`record.destroyed`), certified destruction (`record.destruction.certified`) | At time of destruction |
| Retention period ends (`record.retention.expired`) | Disposal eligibility (`record.disposal_eligible`), hold status (`policy_decision.authority_status` `from record`), expiry date (`policy_obligation.expires_at` `from record`) | Log entry (`destruction_log.entry.created`) and scheduled disposal (`disposal.scheduled`) | At a reasonable time after documented destruction date (internal: within 30 days of eligibility) |

<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before destruction_log.mismatch.detected** Keep the opening prerequisite in place. Maintain immediate protection. Block disposal pending permanent status check.
<!-- policy-api:end -->

- **ALERTS/METRICS:** Target zero destructions before expiry, under hold, without two sets of initials or without a certificate. Alert when an eligible record is unscheduled after 30 days.

## RR-04 — Destruction Logging and Storage Convention {#rr-04-destruction-logging-and-storage-convention}

- **WHY (Reg cite):** A log that matches the physical boxes shows examiners that the preservation program ([12 CFR §749.2](https://www.ecfr.gov/current/title-12/section-749.2)) and secure disposal ([12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748)) work in practice.
- **SYSTEM BEHAVIOR:** Each department keeps a Destruction Log (Exhibit 1) that examiners can review. Every storage box shows its Box Number, Content Description, From/To Dates and Destruction Date, and each item must match the log. A box that does not match cannot be destroyed until the difference is resolved. Permanent records show "Permanent" as the destruction date. Log entries are write-restricted to the department records-retention contact, and corrections keep the original entry visible.
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Box label and log disagree (`destruction_log.mismatch.detected`) | Affected log entry (`policy_evidence.entry_id` `from destruction_log`) | Mismatch record (`destruction_log.mismatch.detected`) | Within 1 BD of detection |
| Mismatch corrected (`destruction_log.mismatch.resolved`) | Corrected label or log entry and the reason for the difference | Resolution record (`destruction_log.mismatch.resolved`) | Within 5 BD of detection |
| Annual log review comes due (`records.annual.review.due_at`) | Department log entries (`policy_evidence.entry_id` `from destruction_log`) | Completed review record (`records.policy_review.completed`) | Annually `records.annual.review.due_at` |
| Storage box created (`storage_box.created`) | Content description (`policy_resource.description` `from storage_box`), destruction date (`storage_box.destruction_date`), from date (`storage_box.from_date`), box number (`storage_box.number`), to date (`storage_box.to_date`) | Matching log entry (`destruction_log.entry_id`) | At time of boxing |

- **ALERTS/METRICS:** Alert on any mismatch open longer than 5 business days and any box without a log entry. Report mismatch counts by department.

## RR-05 — Legal Holds {#rr-05-legal-holds}

- **WHY (Reg cite):** Destroying records to impede a federal investigation is a crime ([18 USC §1519](https://www.law.cornell.edu/uscode/text/18/1519)). Losing electronic evidence that should have been preserved for litigation exposes Pynthia to sanctions ([FRCP Rule 37(e)](https://www.law.cornell.edu/rules/frcp/rule_37)).
- **SYSTEM BEHAVIOR:** Notice of litigation, an investigation or a subpoena suspends destruction of every record in scope, in every medium, including the core archive and email. A hold overrides Schedule A, the anonymization step and the disposal of superseded CDD records. Records found later are added to the hold. Disposal resumes only after the Chief Compliance Officer or General Counsel authorizes release in writing and no other hold covers the record. Only those two roles may release a hold.
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Hold clearance confirmed (`legal_hold.clear.confirmed`) | Person who approved release (`policy_party.approved_by` `from legal_hold`), release time (`legal_hold.released_at`) | Disposal clock restarted (`disposal.clock.resumed`), hold released (`legal.hold.released`), destruction schedule resumed (`legal_hold.schedule.resumed`), record-level release (`record.hold.released`) | Upon written authorization from CCO or General Counsel |
| Notice of litigation, investigation or subpoena opens a hold (`legal_hold.created`) | Records in scope (`policy_resource.data_scope` `from legal_hold`), matter reference (`policy_evidence.matter_ref` `from legal_hold`), placement time (`legal_hold.placed_at`) | Disposal suspended (`disposal.held`), hold placed (`legal.hold.placed`), record-level hold (`record.hold.placed`) | Immediately upon notice |
| A further record is identified as in scope (`record.hold.applied`) | Record identified and the open matter it belongs to | Hold flag on the record (`record.hold.applied`) | Within 1 BD of identification |

- **ALERTS/METRICS:** Target zero held records destroyed or anonymized. Report open holds and their age, and alert on any scheduled batch that contains a held record.

## RR-06 — Core Processor and Email Archives {#rr-06-core-processor-and-email-archives}

- **WHY (Reg cite):** Records held by a service provider or in an archive remain Pynthia's records under its preservation program ([12 CFR §749.2](https://www.ecfr.gov/current/title-12/section-749.2)), and the credit union must oversee providers that hold member information ([12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748)).
- **SYSTEM BEHAVIOR:** Each department confirms every year that the core processor's archive keeps its records for the Schedule A period, neither shorter nor longer. IT owns the email archive and tests at least annually that archived messages can be retrieved. A retrieval failure opens a finding. Archive retention settings are write-restricted to IT and the core processor's administrators and change only to match Schedule A.
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Core archive confirmation comes due (`core_archive.confirmation_due`) | Archive retention settings (`core_archive.retention_config`) | Department confirmation (`core_archive.retention.confirmed`) | Annually `core_archive.confirmation_due` |
| Email test completed and a message cannot be retrieved (`email_archive.test.completed`) | Test result and the messages that failed | Finding for the failure (`finding.opened`) | Within 1 BD of test completion |
| Email retrieval test comes due (`email_archive.test.due`) | Sample of archived messages across retention years | Completed test record (`email_archive.test.completed`) | At least annually `email_archive.test.due` |

- **ALERTS/METRICS:** Track departments confirmed on time (target 100%) and email retrieval success (target 100%). Alert on any archive setting that differs from Schedule A.

## RR-07 — BSA-AML Anonymization and Extended Analytical Retention {#rr-07-bsa-aml-anonymization-and-extended-analytical-retention}

- **WHY (Reg cite):** BSA records must be kept for 5 years ([31 CFR §1010.430(d)](https://www.ecfr.gov/current/title-31/section-1010.430#p-1010.430(d))). California limits keeping personal information longer than reasonably necessary ([Civ. Code §1798.100(c)](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.100.)) and defines deidentified information ([Civ. Code §1798.140(m)](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.140.)).
- **SYSTEM BEHAVIOR:** When the 5-year period ends, measured from the anchor that applies to the record, individually identifiable BSA/AML information is destroyed or anonymized. Neither happens until the expiry date and the absence of any hold are verified for that record. Anonymized and aggregated data may be kept longer for compliance analytics, trend analysis and program improvement, and each decision to keep it is documented. Anonymization requires reasonable measures against re-identification, a public commitment not to re-identify, and a contract binding any recipient to the same terms. The audit trail records when anonymization occurred, so an examiner can confirm what happened to the identifiable records even when old data no longer traces to a person. The BSA department controls the process, and no user may attempt to re-identify the data.
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Examiner asks what happened to expired identifiable records | Examiner's request and the matching disposition history, including anonymization dates | Evidence of disposal (`record.disposed`) and of anonymized data kept (`record.retained`) | Within timeframe specified by examiner |
| BSA department decides to keep anonymized data beyond 5 years | Documented purpose, anonymization method and date | Documented retention decision (`record.retained`) with its own expiry (`record.retention.expires_at`) | At time of anonymization decision |
| BSA/AML retention period ends (`record.retention.expired`) | Retention class (`policy_evidence.record_type` `from record/retention_class`) | Method used, destroyed or anonymized (`record.disposal_method`), and completed disposition (`record.disposed`) | At 5-year mark `record.retention.expires_at` |

<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before record.disposed** Keep the opening prerequisite in place. Maintain immediate protection. Verify expiry and holds before disposal.
<!-- policy-api:end -->

- **ALERTS/METRICS:** Alert on identifiable BSA/AML records past expiry with no hold and no disposition. Target zero anonymized sets without a recorded date, method and purpose, and zero re-identification events.

## RR-08 — CDD Refresh Cycle and Stale-Record Disposition {#rr-08-cdd-refresh-cycle-and-stale-record-disposition}

- **WHY (Reg cite):** The AML program rule requires customer information to be maintained and updated on a risk basis ([31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210)). Beneficial-ownership records carry their own 5-year periods ([31 CFR §1010.230(i)](https://www.ecfr.gov/current/title-31/section-1010.230#p-1010.230(i))), which continue after a refresh.
- **SYSTEM BEHAVIOR:** CDD records are refreshed at least annually for higher-risk customers, every two years for standard-risk customers, and whenever a product or service is added. Superseded information leaves the active profile at refresh. It is destroyed or anonymized under [RR-07](#rr-07-bsa-aml-anonymization-and-extended-analytical-retention) only once its own BSA period has ended and no hold applies; until then it is kept in restricted storage and not carried forward as current. The customer file shows the refresh date, the reason for the refresh and the disposition of each superseded record. Only the BSA department may refresh a profile or decide the disposition of superseded records.
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| New product or service added to the relationship, prompting a refresh (`cdd.profile.refreshed`) | Current CDD profile (`cdd.profile`) | Refreshed profile (`cdd.profile.refreshed`) | At time of new product/service addition |
| Scheduled refresh due for a higher-risk customer (`cdd.refresh.due`) | Current CDD profile (`cdd.profile`), risk tier (`policy_party.risk_tier` `from cdd/risk_tier`) | Refreshed profile (`cdd.profile.refreshed`) | Annually `cdd.refresh.due` |
| Scheduled refresh due for a standard-risk customer (`cdd.refresh.due`) | Current CDD profile (`cdd.profile`), risk tier (`policy_party.risk_tier` `from cdd/risk_tier`) | Refreshed profile (`cdd.profile.refreshed`) | Every 2 years `cdd.refresh.due` |

- **ALERTS/METRICS:** Track overdue refreshes by risk tier, with a target of zero. Alert on any refresh with no recorded disposition for superseded information.

## RR-09 — Annual Policy and Schedule Review {#rr-09-annual-policy-and-schedule-review}

- **WHY (Reg cite):** The preservation program ([12 CFR Part 749](https://www.ecfr.gov/current/title-12/part-749)) and the member-information security program ([12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748)) stay sound only if they are adjusted as laws, products and technology change.
- **SYSTEM BEHAVIOR:** The policy and Schedule A are reviewed at least annually for changes in state and federal reporting requirements, products and services, complexity, consumer-compliance requirements, technology and storage costs. Department contacts review their own entries and send changes to the SVP of Operations & Finance. A change in a retention law prompts an amendment without waiting for the annual review. A new version takes effect only after Board approval, and the prior version stays in force until then. Publishing is restricted to the Chief Compliance Officer.
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual review comes due (`records.annual.review.due_at`) | Current policy version (`policy_evidence.revision` `from policy`), retention-law changes (`policy_event.change` `from regulation`), current Schedule A version (`policy_evidence.revision` `from schedule_a`) | Review workpaper covering the six factors and any proposed revisions | Annually `records.annual.review.due_at` |
| Annual review completed (`records.policy_review.completed`) | Board approval (`policy.board.approved`), Schedule A version (`policy_evidence.revision` `from schedule_a`) | Published revision (`policy.revision.published`) and Board report (`records.board_report.filed`) | At least annually; Board approval required before new version is effective |
| Change in a retention law detected (`regulation.retention_change.detected`) | Citation, effective date and affected Schedule A entries | Amended entry (`schedule_a.entry.amended`) | Within 30 days of effective date of regulatory change |

- **ALERTS/METRICS:** Alert 60 days before the annual review date and on any regulatory change without an amended entry by day 30. Target zero versions published without Board approval.

## RR-10 — Record Retention Training {#rr-10-record-retention-training}

- **WHY (Reg cite):** NCUA's safeguards guidelines call for staff training to carry out the information security program, which includes proper disposal ([12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748)).
- **SYSTEM BEHAVIOR:** All employees complete record-retention training every year, and new hires are assigned it within 30 days of hire. Each records-retention contact develops a department module covering that area's records and periods. Completion and coverage are included in the annual Board report. Completion records are kept under [RR-11](#rr-11-institutional-and-permanent-records). Only the training administrator may record a completion.
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual Board report prepared (`records.board_report.filed`) | Training completion and coverage by department | Training results in the Board report (`records.board_report.filed`) | Annually, as part of annual policy review |
| Annual training cycle opens (`training.annual_cycle.opened`) | Assigned curriculum (`training.curriculum_id`) | Assignment for each employee (`training.assignment.created`) | Annually `training.annual_due_at` |
| Employee completes training (`training.completed`) | Assessment score (`policy_decision.score` `from training`), employee (`policy_party.owner_id` `from training`), module (`training.module_id`) | Completion record (`training.completion.recorded`) | At time of completion |
| New-hire training comes due (`training.newhire_due_at`) | Hire date (`policy_party.hired_on` `from training`) | New-hire assignment (`training.assigned`) | Within 30 days of hire `training.newhire_due_at` |

- **ALERTS/METRICS:** Track completion by department, with a target of 100% each cycle. Alert on overdue assignments and on any department without a current module.

## RR-11 — Institutional and Permanent Records {#rr-11-institutional-and-permanent-records}

- **WHY (Reg cite):** NCUA's retention guidelines identify records to keep permanently ([12 CFR Part 749, Appendix A](https://www.ecfr.gov/current/title-12/part-749)). Tax periods follow assessment limits ([26 USC §6501](https://www.law.cornell.edu/uscode/text/26/6501); [Cal. Rev. & Tax. Code §19057](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=RTC&sectionNum=19057.)). Benefit-plan, payroll and injury records follow [29 USC §1027](https://www.law.cornell.edu/uscode/text/29/1027), [29 CFR §516.5](https://www.ecfr.gov/current/title-29/section-516.5) and [29 CFR §1904.33](https://www.ecfr.gov/current/title-29/section-1904.33).
- **SYSTEM BEHAVIOR:** Schedule A has a dedicated institutional-records section with the periods below. A longer legal minimum always controls. Permanent records show "Permanent" as their destruction date, are kept in secure, retrievable storage, and are excluded from every routine destruction run. Disposal is blocked until permanent status has been checked, and an attempt to destroy a permanent record is logged as a mismatch. The SVP of Operations & Finance confirms the inventory annually, reports gaps to the Board, and is the only role that may change a record's permanent status.
  - **Permanent, charter and governance:** Articles, charter, bylaws, DFPI license, NCUA insurance certificate and amendments; Board and committee minutes with supporting packages; member and stockholder meeting minutes; Trust Committee and Trust Investment Committee minute books; DFPI and NCUA Reports of Examination.
  - **Permanent, financial and other:** General Ledger Daily Statements of Condition; share or stock issuance, transfer and register records; dividend checks and register; FinCEN 105 Forms of Exempt Customers; group insurance records; computer records of all account activity.
  - **10 years:** Board resolutions (after resolution); administrative and regulatory actions (after termination); merger, acquisition, divestiture and change-of-control files (after the event); surety bonds for lost certificates (after the bond); robbery and fraud records; Equal Employment Opportunity employer information; bankruptcy files.
  - **7 years:** federal and state tax returns and support; W-2, W-4, 1099 and related forms; payroll tax filings; state withholding forms; expense vouchers and checks (after paid); General Ledger debit and credit tickets; vendor invoices and bills paid; investment accrual and bond amortization records. This covers the 6-year federal underreporting limit plus a 1-year buffer, and California's 4-year limit.
  - **6 years:** income and dividend reports; ERISA plan documents and reports (after plan closure).
  - **5 years, audit and risk:** internal and external audit reports, management responses and work papers; risk assessment reports; director and employee training records; internal investigations (after close).
  - **5 years, financial and operational:** Call Reports, Y-6, Y-9 and support; FDIC/NCUA assessment forms; fixed-asset records; official-check outstanding reconcilements; wire transfer agreements, logs and requests; BSA/AML program documentation; loan-loss allowance computations; annual budget; interest rate risk reports.
  - **5 years, employment:** salary records; OSHA injury and illness forms.
  - **3 years, contracts:** vendor files, contracts and due diligence (after the agreement ends, or longer under a hold or regulatory inquiry); federal funds line and other borrowing agreements (after close).
  - **3 years, employment:** personnel files, background checks and salary changes (after termination); applications of persons hired (after termination); applications of persons not hired; payroll, deduction and overtime records.
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A permanent record is found in, or proposed for, a routine destruction run | Retention class (`policy_evidence.record_type` `from record/retention_class`) | Blocked record logged as a mismatch (`destruction_log.mismatch.detected`) | Immediately upon detection |
| Institutional record created or received (`record.created`) | Storage medium (`record.storage_medium`), subject of the record (`policy_evidence.subject_ref` `from record`) | Disposal eligibility, set to not eligible if permanent (`record.disposal_eligible`), and expiry or "Permanent" (`record.retention.expires_at`) | At time of creation/receipt |
| Annual permanent-record confirmation comes due (`records.annual.review.due_at`) | Permanent-record inventory and the SVP's confirmation of each item | Gaps reported to the Board (`records.board_report.filed`) and completed review (`records.policy_review.completed`) | Annually `records.annual.review.due_at` |

<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before destruction_log.mismatch.detected** Keep the opening prerequisite in place. Maintain immediate protection. Block disposal pending permanent status check.
<!-- policy-api:end -->

- **ALERTS/METRICS:** Target zero permanent records in any destruction batch and 100% of the inventory confirmed each year. Alert on any permanent record that cannot be located or reproduced.

## RR-12 — Responsibility and Administration {#rr-12-responsibility-and-administration}

- **WHY (Reg cite):** The preservation program must assign responsibility for vital records ([12 CFR §749.2](https://www.ecfr.gov/current/title-12/section-749.2)), and the Board oversees the member-information security program ([12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748)).
- **SYSTEM BEHAVIOR:** The SVP of Operations & Finance is the single senior owner of daily retention and destruction activity and reports to the Board. Each department names one records-retention contact, who is accountable for proper retention in that area. When a contact leaves the role, the vacancy is recorded, the department head covers the duty, and a replacement is named. The annual Board report states exceptions, open mismatches, inventory gaps and unfilled contact roles. Contact designations are write-restricted to the SVP of Operations & Finance.
- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual retention report goes to the Board (`records.board_report.filed`) | Number of exceptions (`policy_event.count` `from records`) | Board report on retention and destruction (`records.board_report.filed`) | Annually, following completion of annual policy review |
| Contact role becomes vacant (`records.contact_vacated`) | Department affected, vacancy date and interim cover | Vacancy notice to the SVP and named replacement | Within 1 BD of vacancy; replacement within 10 BD |
| Department designates or changes its contact (`records.contacts.assigned`) | Contact's name (`policy_party.name` `from records`) | Recorded designation (`records.contact.assigned`) | At time of designation or change |

- **ALERTS/METRICS:** Target every department with a named contact. Alert on a vacancy older than 10 business days and on a missed annual Board report.

## Governance & Sign-Off {#governance}

- **Policy owner:** Patrick Wilson, Chief Compliance Officer. Compliance governs all controls in this policy.
- **Program owner:** SVP of Operations & Finance, as set out in [RR-12](#rr-12-responsibility-and-administration).
- **Required participants:** department records-retention contacts, IT, the BSA department and Internal Audit. Internal Audit independently tests these controls.
- **Approval:** Patrick Wilson, Chief Compliance Officer, followed by the Board of Directors.
- **Review cadence:** as set out in [RR-09](#rr-09-annual-policy-and-schedule-review).
- **Related policies:** BSA Policy (substantive BSA/AML program); Lending Policy and Collections Policy (loan and collections files beyond retention periods); Cash Policy (deposit and cash operations); Information Security Policy (safeguards and email controls); Privacy Policy (consumer deletion rights).

| Role | Name | Signature | Date |
|---|---|---|---|
| Chief Compliance Officer | Patrick Wilson | | |
| Board of Directors | | | |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **Some required events and inputs have no code.** The permanent-record block (RR-03, RR-11), the examiner disposition request and anonymization decision (RR-07), the review workpaper (RR-09), the contact replacement (RR-12) and several inputs are described in words only. Evidence for them must be kept manually until engineering confirms codes.
- **Superseded CDD records cannot always be destroyed at refresh.** The source notes call for destruction or anonymization upon refresh, but BSA rules keep identification and beneficial-ownership records for 5 years, in some cases counted from account closure. This policy delays disposal until that period ends. Counsel and the BSA Officer must confirm.
- **Permanent account-activity records conflict with BSA/AML disposal.** The notes make "computer records of all account activity" and FinCEN exemption forms permanent, yet require identifiable BSA/AML information to be destroyed or anonymized after 5 years. The Chief Compliance Officer must decide which rule governs records that are both. Until then they are preserved.
- **Approval authority is incomplete.** The only named approver is also the owner, while new versions need Board approval. This policy assumes both approvals apply. The Board approval date and the General Counsel's name are needed.
- **Dates and version are not set.** Version 1.0 is assumed. The effective and review dates were not supplied and depend on Board approval.
- **Charter type needs confirmation.** References to DFPI and NCUA suggest a California-chartered, federally insured credit union. The choice of disposal rule depends on this. The bank guidelines in 12 CFR Part 364 are adopted only as an internal standard.
- **No California Financial Code section was supplied.** Counsel must identify any state retention period that applies to Pynthia before Schedule A is final.
- **Some California employment periods may be longer.** The notes set 3 years for personnel files and applications. California Government Code §12946 appears to require 4 years. Counsel must confirm, and the longer period controls.
- **HR records are both excluded and scheduled.** The notes place personnel records out of scope but set periods for them. This policy covers their retention periods only.
- **Training records appear under two periods.** The notes list 5 years under audit records and 3 years after termination under personnel files. The longer result is assumed to govern.
- **Reg Z needs more than one period.** The notes give 3 years after disclosure. This policy adds the 5-year period for completed Closing Disclosures. Applicability depends on whether Pynthia makes covered mortgage loans.
- **OFAC records are not addressed in the notes.** Federal sanctions rules ([31 CFR §501.601](https://www.ecfr.gov/current/title-31/section-501.601)) now appear to require 10 years, longer than the 5 years given for wire records. A Schedule A entry is needed.
- **Outdated or out-of-state form names.** The notes cite OSHA Forms 100/101/102 and the Alabama A-4. This policy uses general descriptions, assuming the current OSHA 300-series forms and California withholding forms are meant.
- **Some scheduled records may not exist at Pynthia.** Stock, trust and Y-6/Y-9 records were kept because the notes list them. Entries that do not match actual activities should be removed at the first review.
- **Line-item Schedule A is not yet validated.** The 2014 schedule was written for an Alabama bank. Its deposit, loan, branch, card and other departmental lines were not adopted, and each department must confirm its entries before use.
- **CPRA may not reach all member data.** Information covered by federal financial-privacy law is largely exempt. This policy applies the California deidentification standard to BSA/AML data as an internal standard.
- **Vendor-file period is an internal standard.** The notes attribute "agreement plus 3 years" to FFIEC guidance. The specific source for the 3 years was not supplied.
- **HMDA reporter status is not confirmed.** The register period applies only if Pynthia reports.
- **Routine record production has no dedicated event.** The scope calls for prompt production to examiners, auditors and investigators, but the notes set no deadline or control beyond the disposition request in RR-07.
- **Access limits and alert thresholds were inferred.** The notes do not say who may edit Schedule A, logs, holds or designations, who covers a vacant contact role, or when to send the 60-day review alert. The SVP of Operations & Finance must confirm them.
