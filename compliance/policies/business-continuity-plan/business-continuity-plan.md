---
title: Business Continuity Plan Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Business Continuity, Disaster Recovery, Incident Management, BIA, RTO/RPO, Vendor Contingency, NCUA Part 748, NCUA Part 749]
---

# Business Continuity Plan Policy

## General Policy Statement

Pynthia Credit Union, a federally insured credit union chartered in California, maintains a risk-based, Board-approved Business Continuity and Disaster Recovery (BCP/DR) program. The program lets the credit union withstand, respond to and recover from events that affect its facilities, systems, vendors, data and people. It covers all internal operations, member-facing digital channels and partners. It applies to every operating location: California, South Carolina, Texas and Porto, Portugal. The program sets these priorities, in this order:

1. Human safety.
2. Continuity of critical member services, with electronic payment channels first.
3. Recovery within defined RTO/RPO targets.
4. Disciplined learning after each incident.

The program implements NCUA records-preservation and catastrophic-act preparedness requirements and GLBA-aligned security and incident-response safeguards. It is informed by, but not bound to, the [FFIEC Business Continuity Management booklet](https://ithandbook.ffiec.gov/it-booklets/business-continuity-management/).

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| SEV-1 incident detected | On-call confirms SEV-1 → `incident.sev1.detected` | 5 minutes | Incident Commander assigned | [BC-05](#bc-05-monitoring-detection-and-severity-classification) |
| Initial communications | IC assigned → `incident.ic.assigned` | 15 minutes after IC assignment | Initial comms; member status for IT failure | [BC-05](#bc-05-monitoring-detection-and-severity-classification), [BC-09](#bc-09-major-it-failure-response) |
| Major IT failure | Core/cloud outage detected → `it.major_failure.detected` | 5 minutes | IC assigned; runbook started | [BC-09](#bc-09-major-it-failure-response) |
| First internal alert | Incident declared → `incident.declared` | 15 minutes after declaration | Contact-tree alert | [BC-11](#bc-11-communications-and-notification-tree) |
| Sitrep v1 | First-hour checklist done → `incident.first_hour.completed` | 30 minutes after declaration | Sitrep v1 | [BC-06](#bc-06-incident-declaration-and-first-hour-actions) |
| Sitrep cadence | Sitrep issued → `sitrep.issued` | Every 30–60 minutes until stabilized | Recurring sitrep | [BC-06](#bc-06-incident-declaration-and-first-hour-actions) |
| Security/privacy containment | Security incident opened → `incident.created` | 1 hour after incident creation | Containment started | [BC-15](#bc-15-security-and-privacy-incident-containment-legal-consult-and-vendor-coordination) |
| Critical-tier backup failure | Backup job fails → `backup.job.failed` | 1 hour (critical tier) | Job remediated | [BC-07](#bc-07-data-backup-and-restore-testing) |
| Media inquiry | Inquiry received → `comms.media_inquiry.received` | 1 hour | Approved response logged | [BC-11](#bc-11-communications-and-notification-tree) |
| Alternate-site readiness | Facility loss declared → `facility.loss.declared` | 8 hours | Readiness confirmed | [BC-08](#bc-08-alternate-site-and-remote-operations) |
| Full critical operations | Facility loss declared → (resumption clock) | 24 hours | Critical ops resumed | [BC-08](#bc-08-alternate-site-and-remote-operations) |
| Legal consult | Containment started → `incident.containment.started` | 24 hours after incident creation | Counsel consulted | [BC-15](#bc-15-security-and-privacy-incident-containment-legal-consult-and-vendor-coordination) |
| Staffing activation | ≥30% absenteeism or public-health trigger → `staffing.plan.activated` | 24 hours | Split-team plan active | [BC-12](#bc-12-people-continuity-and-pandemic-staffing) |
| NCUA notice | Reportable cyber incident determined → `incident.reportability_determination` | 72 hours of determination | NCUA notified | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |
| Member notice | Member impact confirmed → `incident.member_impact.confirmed` | Without unreasonable delay | Member notices | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |
| Post-incident review | PIR drafted → `pir.drafted` | 10 business days after closure | PIR + CAP items | [BC-13](#bc-13-post-incident-review-and-corrective-action) |
| CAP approval | CAP approved → `cap.approved` | 30 days after PIR | Approved CAP | [BC-13](#bc-13-post-incident-review-and-corrective-action) |
| Exercise results to Board | Board report → `exercise.board.reported` | 30 days after exercise | Board report | [BC-04](#bc-04-training-testing-and-exercises) |
| Material change | Org change → `org.material_change` | Within 30 days | Plan, threat register and BIA updates | [BC-01](#bc-01-program-governance-plan-maintenance-and-imt-roster), [BC-02](#bc-02-regional-threat-register-and-risk-assessment), [BC-03](#bc-03-business-impact-analysis-and-recovery-objectives) |
| Quarterly cycle | Scheduled due dates | Quarterly | IMT roster, BIA certification, restore tests, staffing readiness | [BC-01](#bc-01-program-governance-plan-maintenance-and-imt-roster), [BC-03](#bc-03-business-impact-analysis-and-recovery-objectives), [BC-07](#bc-07-data-backup-and-restore-testing), [BC-12](#bc-12-people-continuity-and-pandemic-staffing) |
| Annual cycle | Scheduled due dates | Annually | Plan approval, threat register, BIA, exercise, site capacity, vendor evidence | [BC-01](#bc-01-program-governance-plan-maintenance-and-imt-roster), [BC-02](#bc-02-regional-threat-register-and-risk-assessment), [BC-03](#bc-03-business-impact-analysis-and-recovery-objectives), [BC-04](#bc-04-training-testing-and-exercises), [BC-08](#bc-08-alternate-site-and-remote-operations), [BC-14](#bc-14-vendor-contingency-management) |

## BC-01 — Program Governance, Plan Maintenance and IMT Roster {#bc-01-program-governance-plan-maintenance-and-imt-roster}

**WHY (Reg cite):** [12 CFR Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) expects a Board-overseen catastrophic-act preparedness program. [12 CFR §701.4(b)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(b)) sets director duties to approve and oversee policy. The credit union adopts §701.4 as an internal standard because it is state-chartered.

**SYSTEM BEHAVIOR:** The Board approves the living BCP/DR plan at least once a year, in Q4, and again when a material change occurs. Compliance maintains the plan with named owners and an Incident Management Team (IMT). Any material organizational change requires an update to the affected plan section within 30 days. A mid-cycle update does not reset the annual approval date. The IMT roster is verified quarterly. The plan version record is write-restricted to the Chief Compliance Officer and the Business Continuity Manager. Board minutes are write-restricted to the Corporate Secretary.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual plan review comes due (`bcp.annual.review.due`) | Current plan version (`policy_evidence.revision` `from bcp`), Board approval reference (`board.approval.id`) | Board-approved BCP/DR plan (`bcp.board.approved`) | Annually (internal: Q4 each year; enforced by `bcp.annual.review.due`) |
| Board meets on the plan (`board.meeting.held`) | Plan package and review materials presented to the Board | Board approval and recorded minutes (`bcp.board.approved`, `board.minutes.recorded`) | At annual review cycle or upon material change |
| Quarterly IMT roster review comes due (`imt.roster.review.due`) | Roster review due date (`policy_obligation.deadline_on` `from imt`) | Verified IMT roster (`imt.roster.verified`) | Quarterly (enforced by `imt.roster.review.due`) |
| Material organizational change (`org.material_change`) | Description of the change and the plan sections it affects | Updated plan section (`bcp.section.updated`) | Within 30 days of change |

**ALERTS/METRICS:** An alert fires 30 days before the annual review date if no Board approval is recorded. An alert fires on any roster review past due. Targets: 100% on-time Board approval and zero open plan-section updates older than 30 days.

## BC-02 — Regional Threat Register and Risk Assessment {#bc-02-regional-threat-register-and-risk-assessment}

**WHY (Reg cite):** [12 CFR Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) requires a risk assessment of catastrophic threats as part of preparedness planning.

**SYSTEM BEHAVIOR:** The threat register scores each hazard by likelihood and impact for each operating location.

| Location | Hazards scored |
|---|---|
| California | Wildfire/smoke, earthquake, grid outage/PSPS, drought |
| South Carolina | Hurricane/tropical storm, flood, tornado |
| Texas | Tornado, severe storm, extreme heat, winter storm/grid outage |
| Porto, Portugal | Flood, seismic, extreme heat, European regulatory disruption |
| All locations | Cyber, pandemic, key-person |

The Porto entry also assesses cross-border data-transfer constraints (GDPR/Schrems II) and local labor-law effects on continuity activation. The register is refreshed annually. An interim update is required within 30 days of a material change. Each identified regulatory change is analyzed within 30 days. The register is write-restricted to the Business Continuity Manager.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual register refresh comes due (`threat_register.refresh.due`) | Likelihood and impact scores for each hazard at each location | Refreshed threat register (`threat_register.updated`) | Annually (enforced by `threat_register.refresh.due`) |
| Material organizational change (`org.material_change`) | Description of the change and the locations or hazards it affects | Interim register update (`threat_register.interim_update`) | Within 30 days of triggering event |
| Regulatory change identified (`regulatory.change.identified`) | Source of the change and the continuity areas it affects | Logged change analysis (`regulatory.change_analysis.logged`) | Within 30 days of identification |

**ALERTS/METRICS:** An alert fires on a register older than 12 months or an interim update older than 30 days. Target: every location scored in the current register with zero stale entries.

## BC-03 — Business Impact Analysis and Recovery Objectives {#bc-03-business-impact-analysis-and-recovery-objectives}

**WHY (Reg cite):** [12 CFR Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) requires a business impact analysis. [12 CFR §749.2](https://www.ecfr.gov/current/title-12/section-749.2) requires identification and preservation of vital records.

**SYSTEM BEHAVIOR:** The BIA does five things:

1. Catalogs services.
2. Ranks them by member impact and regulatory dependency.
3. Identifies vital records.
4. Sets an RTO/RPO for each service.
5. Sets the recovery sequence.

Electronic payment channels are always the highest tier: ACH origination, wire transfer, debit/ATM card, mobile/remote deposit capture and Zelle. Channel-specific controls are in the Electronic Payment Systems Policy. The BIA is updated annually and certified quarterly. A material change requires a BIA and scope-registry update within 30 days. BIA tiers and recovery objectives are write-restricted to the Business Continuity Manager.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual BIA update comes due (`bia.annual.update.due`) | Service catalog with impact and regulatory-dependency rankings, vital records and RTO/RPO | Updated BIA (`bia.updated`) | Annually (enforced by `bia.annual.update.due`) |
| Quarterly BIA certification comes due (`bia.certification.due`) | Owner confirmation that services and recovery objectives are unchanged, or the changes made | Certified BIA (`bia.certified`) | Quarterly (enforced by `bia.certification.due`) |
| Material organizational change (`org.material_change`) | Services and recovery objectives affected by the change | Updated BIA and recovery-objective registry (`bia.updated`, `scope_registry.entry.updated`) | Within 30 days of change |

**ALERTS/METRICS:** An alert fires on a missed quarterly certification or on any electronic payment channel not in the highest tier. Target: 100% of services with a current RTO/RPO.

## BC-04 — Training, Testing and Exercises {#bc-04-training-testing-and-exercises}

**WHY (Reg cite):** [12 CFR Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) expects preparedness plans to be tested, with results reported and weaknesses corrected.

**SYSTEM BEHAVIOR:** At least one enterprise exercise runs each year. The exercise may be an orientation, a tabletop or a functional exercise. Participation is tracked against the exercise roster. Each gap becomes a corrective action plan (CAP) item, and results go to the Board within 30 days of completion. A CAP item closes only on a verified retest, never on the owner's attestation alone. CAP closure is write-restricted to the Business Continuity Manager.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual exercise scheduled (`exercise.scheduled`) | Exercise objectives (`drill.objectives`), participant roster (`policy_evidence.roster` `from drill`) | Scheduled exercise (`exercise.scheduled`) | Annually (enforced by `dr.exercise.due`) |
| Exercise completed (`exercise.completed`) | Failure details (`drill.failure_detail`), remediation items (`policy_obligation.required_action` `from drill`) | After-action report, CAP items and completion record (`cap.item.created`, `drill.aar.published`, `exercise.completed`) | Per exercise date |
| Exercise results reported to Board (`exercise.board.reported`) | Exercise results and open CAP status | Board exercise report (`exercise.board.reported`) | 30 days after exercise completion (enforced by `exercise.board.report.due`) |
| CAP item retested (`cap.retest.verified`) | Retest evidence showing the gap is fixed | Closed CAP item (`cap.item.completed`, `cap.retest.verified`) | Per CAP due date (enforced by `drill.remediation.due_at`) |

**ALERTS/METRICS:** An alert fires at day 25 with no Board report and on any CAP item past due. Targets: at least one exercise per year and zero CAP items closed without a retest.

## BC-05 — Monitoring, Detection and Severity Classification {#bc-05-monitoring-detection-and-severity-classification}

**WHY (Reg cite):** [12 CFR §748.0(b)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)) and [Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748/appendix-Appendix%20B%20to%20Part%20748) require prompt detection of and response to incidents. [Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) requires risk monitoring.

**SYSTEM BEHAVIOR:** A central on-call function receives signals from weather, cyber and vendor monitors. Each signal opens an incident with a severity on the SEV-1 to SEV-4 matrix. A reassessment reclassifies the incident immediately. For SEV-1, the on-call rotation assigns an Incident Commander (IC) within 5 minutes, and initial communications go out within 15 minutes of assignment. SEV-2 to SEV-4 follow plan-defined cadences and carry no policy timer. Severity changes are write-restricted to the IC and the on-call lead.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Monitoring signal received (`incident.signal.received`) | Initial scope (`incident.scope_initial`) | Incident record with severity (`incident.created`, `incident.severity.assigned`) | Immediately upon detection |
| Severity reassessed (`incident.severity.assigned`) | Updated facts supporting the new severity | Reclassified incident (`incident.classified`) | Immediately upon reassessment |
| SEV-1 detected (`incident.sev1.detected`) | Severity (`policy_finding.severity` `from incident`), on-call IC rotation (`oncall.ic_rotation`) | IC assigned and assignment clock (`incident.ic.assigned`, `incident.ic_assignment_timer`) | 5 minutes (enforced by `incident.ic_assignment_timer`) |
| IC assigned (`incident.ic.assigned`) | Communications plan (`incident.comms_plan`) | Initial communications (`comms.initial.issued`, `comms.initial_timer`) | 15 minutes after IC assignment |

**ALERTS/METRICS:** A page escalates at 4 minutes with no IC assigned on a SEV-1. Metrics: p95 time-to-IC, and initial comms within 15 minutes for 100% of SEV-1s.

## BC-06 — Incident Declaration and First-Hour Actions {#bc-06-incident-declaration-and-first-hour-actions}

**WHY (Reg cite):** [12 CFR Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) requires documented response procedures. [Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748/appendix-Appendix%20B%20to%20Part%20748) requires a response program that assesses and controls incidents.

**SYSTEM BEHAVIOR:** On declaration, the IC runs the first-hour checklist in this order:

1. Safety first.
2. Stabilize.
3. Scope.
4. Assign roles.
5. Notify.
6. Set cadence.

Sitrep v1 is due within 30 minutes of declaration. Later sitreps follow every 30–60 minutes, at a cadence the IC sets, until the IC determines the incident is stabilized. Declaration and the stabilization determination are write-restricted to the IC.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Incident declared (`incident.declared`) | Impact scope (`policy_finding.impact_scope` `from incident`), severity (`policy_finding.severity` `from incident`) | First-hour checklist and IC assignment (`incident.first_hour.completed`, `incident.ic.assigned`) | Immediately upon declaration |
| First-hour checklist completed (`incident.first_hour.completed`) | Checklist results and current scope | Sitrep v1 and its clock (`sitrep.issued`, `sitrep.v1_timer`) | 30 minutes after declaration (enforced by `sitrep.v1_timer`) |
| Sitrep issued (`sitrep.issued`) | IC-selected cadence | Next-sitrep clock (`sitrep.cadence_timer`) | Every 30–60 minutes until stabilized (enforced by `sitrep.cadence_timer`) |
| IC determines stabilization (`incident.contained`) | IC stabilization assessment | Stabilization record (`incident.contained`) | Upon IC determination of stabilization |

**ALERTS/METRICS:** An alert fires at minute 25 with no Sitrep v1, and when the cadence clock lapses without a new sitrep. Target: zero missed sitreps.

## BC-07 — Data Backup and Restore Testing {#bc-07-data-backup-and-restore-testing}

**WHY (Reg cite):** [12 CFR §749.2](https://www.ecfr.gov/current/title-12/section-749.2) requires preservation of vital records. [Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748/appendix-Appendix%20A%20to%20Part%20748) requires safeguards against destruction and loss of member information.

**SYSTEM BEHAVIOR:**

- Backups are tiered, immutable and kept offsite.
- The critical tier has an RPO of 15 minutes or less.
- A failed backup job is remediated immediately. Critical-tier failures are remediated within 1 hour.
- Each tier passes a quarterly restore test in an approved test environment.
- In a SEV-1 restore, recovery proceeds only from a validated restore point. For crypto-lock or ransomware events, that point must be a clean point-in-time restore point.

Backup configuration is write-restricted to IT/SRE. No role can delete immutable copies.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Backup cycle completes (`backup.cycle.completed`) | Job detail (`backup.job_detail`), RPO monitor (`backup.rpo_monitor`), tier configuration (`backup.tier_config`) | Cycle record and any remediation (`backup.cycle.completed`, `backup.job.remediated`) | Continuously per backup schedule |
| Backup job fails (`backup.job.failed`) | Failed job, tier and failure cause | Remediated job (`backup.job.remediated`) | Immediately; remediation within 1 hour for critical tier |
| Quarterly restore test comes due (`backup.restore.test.due`) | Test environment (`policy_resource.environment` `from restore`) | Validated restore point and test result (`restore.point.validated`, `restore.test.completed`) | Quarterly per tier (enforced by `backup.restore.test.due`) |
| SEV-1 requires restore (`incident.sev1.detected`) | Validated clean restore point (`policy_event.validation_record` `from restore`) | Restore record and RTO clock (`restore.completed`, `restore.initiated`, `restore.rto_timer`) | Per BIA RTO target for affected tier |

**ALERTS/METRICS:** Alerts fire when critical-tier RPO lag exceeds 15 minutes, when a failed job stays open past 1 hour, and when a tier misses its quarterly test. Target: 100% of tiers restore-tested each quarter.

## BC-08 — Alternate Site and Remote Operations {#bc-08-alternate-site-and-remote-operations}

**WHY (Reg cite):** [12 CFR Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) requires planning for alternate facilities and for resuming operations after a catastrophic act.

**SYSTEM BEHAVIOR:** The credit union maintains three things in advance:

- A pre-approved remote posture (VPN and MFA).
- Hot or virtual site options.
- Minimum staffing lists.

After a facility loss is declared, alternate-site or remote readiness is due within 8 hours. Full critical operations are due within 24 hours, in BIA sequence. Site capacity is tested annually. Remote-access configuration is write-restricted to IT/SRE under the Information Security Policy.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Facility loss declared (`facility.loss.declared`) | Remote-access posture (`access.remote_config`) | Readiness clock started (`site.readiness_timer`) | Immediately upon declaration |
| Alternate-site readiness confirmed (`site.readiness.confirmed`) | Capacity and connectivity checks at the alternate or remote site | Readiness and capacity record (`site.capacity.validated`, `site.readiness.confirmed`) | 8 hours after facility loss declaration (enforced by `site.readiness_timer`) |
| Critical operations resumed at the alternate site | BIA recovery sequence and staffing confirmation | Critical-ops resumption record and clock (`ops.critical.resumed`, `ops.resumption_timer`) | 24 hours after facility loss declaration |
| Annual capacity test comes due (`site.capacity.test.due`) | Capacity test plan against minimum staffing lists | Validated capacity (`site.capacity.validated`) | Annually (enforced by `site.capacity.test.due`) |

**ALERTS/METRICS:** An alert fires at hour 6 with no readiness confirmation and at hour 20 with no critical-ops resumption. Target: annual capacity test passed at every site.

## BC-09 — Major IT Failure Response {#bc-09-major-it-failure-response}

**WHY (Reg cite):** [12 CFR Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) requires recovery of critical systems. [Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748/appendix-Appendix%20A%20to%20Part%20748) requires controls over system changes and integrity.

**SYSTEM BEHAVIOR:** The core/cloud outage runbook has four steps: detect, isolate the blast radius, roll back or fail over, and communicate. An IC is assigned within 5 minutes. Member status goes out within 15 minutes of IC assignment. Failover follows the affected service's BIA tier. A rollback runs only under dual control and is logged immediately. Failover and rollback execution are write-restricted to IT/SRE with a second authorizer.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Major IT failure detected (`it.major_failure.detected`) | Blast-radius isolation (`it.blast_radius_isolated`), outage runbook (`policy_evidence.procedure` `from it`) | Incident and IC assignment (`incident.created`, `incident.ic.assigned`) | 5 minutes (IC assignment enforced by `incident.ic_assignment_timer`) |
| IC assigned (`incident.ic.assigned`) | Member impact (`policy_finding.description_of_impact` `from incident`) | Member status update (`comms.member_status.issued`) | 15 minutes after IC assignment |
| Failover decided (`it.failover.decided`) | Dual-control requirement (`policy_decision.additional_control` `from transaction`) | Executed failover (`it.failover.executed`) | Per BIA RTO for affected tier |
| Rollback of a production change required | Change to roll back and the two authorizing individuals | Dual-control record (`transaction.dual_control.completed`) | Only with dual-control authorization; logged immediately |

**ALERTS/METRICS:** An alert fires on any rollback without a dual-control record and on member status not issued within 15 minutes. Metrics: failover time versus RTO, by tier.

## BC-11 — Communications and Notification Tree {#bc-11-communications-and-notification-tree}

**WHY (Reg cite):** [12 CFR Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) requires communication plans for employees, members and other parties. [Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748/appendix-Appendix%20B%20to%20Part%20748) requires notice to the regulator and to members.

**SYSTEM BEHAVIOR:**

- Contact trees cover employees, the Board, regulators, vendors and media. Status-page playbooks are predefined.
- The first internal alert goes out within 15 minutes of declaration.
- Member status-page updates follow the IC's cadence, at minimum with each sitrep.
- Media responses are released only after approval, within 1 hour of the inquiry.
- If the primary communications platform fails, backup channels activate immediately.
- Regulator notification follows [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification). This control supplies only the regulator contacts.

External statements are write-restricted to the approved spokesperson.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Incident declared (`incident.declared`) | Contact tree (`comms.contact_tree`), stakeholder matrix (`comms.stakeholder_matrix`) | First internal alert and clock (`comms.initial_timer`, `comms.internal_alert.issued`) | 15 minutes after declaration (enforced by `comms.initial_timer`) |
| Member status-page update due | Status-page playbook (`policy_evidence.procedure` `from comms`) | Member status update (`comms.member_status.issued`) | Per IC cadence decision; at minimum with each sitrep |
| Regulator notification due under [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) | Regulator contacts (`policy_party.contacts` `from regulator`) | NCUA notification (`regulator.ncua.notified`) | Per SC-01's 72-hour deadline |
| Media inquiry received (`comms.media_inquiry.received`) | Statement approval (`policy_decision.approval` `from comms`), holding statement (`policy_event.statement` `from comms`) | Logged media response (`comms.media_response.logged`) | Within 1 hour of inquiry receipt |
| Communications platform fails (`comms.platform.failed`) | Failed platform and available backup channels | Backup channel activated (`comms.backup.activated`) | Immediately upon detection |

**ALERTS/METRICS:** An alert fires at minute 12 with no internal alert, and on any unapproved external statement. Target: 100% of sitreps paired with a status-page update.

## BC-12 — People Continuity and Pandemic Staffing {#bc-12-people-continuity-and-pandemic-staffing}

**WHY (Reg cite):** [12 CFR Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) requires planning for personnel availability and succession during a catastrophic event.

**SYSTEM BEHAVIOR:** Essential roles are identified and cross-trained, with split-team and remote-work arrangements. The staffing plan activates within 24 hours of either trigger: absenteeism at or above 30%, or a public-health trigger. For the Porto office, HR must confirm local labor-law requirements before activation. Stand-down happens when the IC or CCO determines it. Staffing readiness is reviewed quarterly alongside the IMT roster. Workforce-availability data is write-restricted to HR.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Staffing plan activated on trigger (`staffing.plan.activated`) | Split-team plan (`staffing.split_team_plan`), absenteeism threshold (`policy_obligation.threshold` `from workforce`), workforce availability (`workforce.availability`) | Active staffing plan (`staffing.plan.activated`) | 24 hours of trigger (enforced by `staffing.activation.timer`) |
| Quarterly readiness review comes due (`staffing.readiness.review.due`) | Essential-role coverage and cross-training status | Completed readiness review (`staffing.review.completed`) | Quarterly (aligned with IMT roster verification; enforced by `staffing.readiness.review.due`) |
| Porto office activation pending | Applicable Portuguese labor-law requirements for the planned change | HR confirmation of local labor-law requirements | Before activation; HR confirmation required |
| Stand-down of the staffing plan | IC or CCO assessment that normal staffing can resume | Stand-down determination | Upon IC/CCO determination |

**ALERTS/METRICS:** An alert fires at hour 20 after a trigger with no active plan. An alert fires on any Porto activation without HR confirmation. Target: essential-role cross-training coverage of 100%.

## BC-13 — Post-Incident Review and Corrective Action {#bc-13-post-incident-review-and-corrective-action}

**WHY (Reg cite):** [12 CFR Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) requires updating plans based on experience. [Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748/appendix-Appendix%20B%20to%20Part%20748) requires evaluating the response program after incidents.

**SYSTEM BEHAVIOR:** Every incident closure opens a post-incident review (PIR). The PIR draft is due within 10 business days and covers root cause, what worked and what failed, and the CAP items. The CAP must be approved within 30 days of PIR completion. Each CAP item closes only after a verified retest. PIR and CAP records are write-restricted to the Business Continuity Manager. CAP approval is recorded by the CCO.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Incident closed (`incident.closed`) | Impact summary (`incident.impact_summary`), root cause (`policy_finding.root_cause` `from incident`), timeline (`incident.timeline`) | PIR drafting clock (`pir.draft_timer`) | Immediately upon incident closure |
| PIR drafted (`pir.drafted`) | Root cause, what worked and what failed | PIR, CAP items and approval clock (`cap.approval.timer`, `cap.item.created`, `pir.drafted`) | 10 business days after incident closure (enforced by `pir.draft_timer`) |
| CAP approved (`cap.approved`) | CAP items with owners and due dates | Approved CAP (`cap.approved`) | 30 days after PIR completion (enforced by `cap.approval.timer`) |
| CAP item retested (`cap.retest.verified`) | Retest evidence | Closed CAP item (`cap.item.completed`, `cap.retest.verified`) | Per CAP item due date |

**ALERTS/METRICS:** An alert fires at business day 8 with no PIR and at day 25 with no CAP approval. Target: zero CAP items closed without a retest.

## BC-14 — Vendor Contingency Management {#bc-14-vendor-contingency-management}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748/appendix-Appendix%20A%20to%20Part%20748) requires oversight of service providers. [Part 749, Appendix B](https://www.ecfr.gov/current/title-12/part-749/appendix-Appendix%20B%20to%20Part%20749) requires continuity planning for third-party dependencies.

**SYSTEM BEHAVIOR:** For each critical vendor, the credit union holds:

- BCP/IR attestations.
- SLAs.
- RTO/RPO commitments.
- DR test evidence, refreshed annually.
- Defined exit and failover criteria.

Vendor concentration is assessed annually against shared failure modes. On a vendor outage, the failover decision applies the defined criteria. An exit follows the exit plan and records migration evidence. Vendor onboarding and due diligence are governed by the Third-Party Risk Policy. Vendor continuity evidence is write-restricted to Vendor Risk.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual vendor continuity evidence comes due (`vendor.bcp_evidence_due`) | Vendor DR plan (`vendor.dr_plan`), DR test results (`vendor.dr_test_results`), recovery objectives (`policy_resource.recovery_objectives` `from vendor`) | Confirmed DR and refreshed evidence (`vendor.dr.confirmed`, `vendor.evidence.refreshed`) | Annually (enforced by `vendor.bcp_evidence_due`) |
| Annual vendor concentration review | Dependency map (`vendor.dependency_map`) | Concentration assessment (`vendor.concentration_assessed`) | Annually (aligned with annual vendor review) |
| Vendor outage detected (`vendor.outage.detected`) | Exit plan (`policy_evidence.plan_id` `from vendor`), failover criteria (`vendor.failover_criteria`), affected vendor (`policy_party.party_id` `from vendor`) | Failover decision and incident log (`vendor.failover.decided`, `vendor.incident.logged`) | Immediately upon detection; failover decision within IC-defined timeline |
| Vendor exit executed (`vendor.exit.executed`) | Exit plan milestones | Completed exit and migration evidence (`vendor.exit.completed`, `vendor.migration_evidence`) | Per exit plan timeline |

**ALERTS/METRICS:** An alert fires at 30 days before vendor evidence expiry. Critical vendors without failover criteria are flagged. Target: 100% of critical vendors with current DR evidence.

## BC-15 — Security and Privacy Incident Containment, Legal Consult and Vendor Coordination {#bc-15-security-and-privacy-incident-containment-legal-consult-and-vendor-coordination}

**WHY (Reg cite):** [12 CFR §748.0(b)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)) and [Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748/appendix-Appendix%20B%20to%20Part%20748) require a response program to contain and control unauthorized access. [Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748/appendix-Appendix%20A%20to%20Part%20748) requires service-provider coordination.

**SYSTEM BEHAVIOR:** Security and privacy incidents follow a GLBA-aligned sequence: containment, eradication, recovery, forensics and notification decisioning. Containment begins within 1 hour of incident creation. Counsel is consulted within 24 hours. A vendor-involved incident dispatches coordination tracks with the provider immediately. This control feeds the reportability determination in [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) but does not make it. Detailed runbooks are in the Information Security Policy. Member breach-notice detail is in the Privacy Policy. Forensic evidence and the legal-consult record are write-restricted to Compliance-Legal.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Security or privacy incident opened (`incident.created`) | Data scope (`incident.data_scope`), description (`policy_finding.description` `from incident`), detection source (`policy_finding.source` `from incident`), severity (`policy_finding.severity` `from incident`) | Containment started and clock (`incident.containment.started`, `incident.containment_timer`) | 1 hour after incident creation (enforced by `incident.containment_timer`) |
| Containment started (`incident.containment.started`) | Member impact (`policy_finding.description_of_impact` `from incident`) | Counsel consulted and clock (`legal.consult_timer`, `legal.consulted`) | 24 hours after incident creation (enforced by `legal.consult_timer`) |
| Vendor-involved incident logged (`vendor.incident.logged`) | Affected vendor (`policy_party.party_id` `from vendor`), vendor containment status (`vendor.incident_containment_status`), incident scope (`policy_finding.impact_scope` `from vendor/incident`) | Coordination tracks dispatched (`vendor.incident_tracks_dispatched`) | Immediately upon identification |

**ALERTS/METRICS:** An alert fires at minute 45 with no containment started and at hour 20 with no legal consult. Target: 100% of vendor-involved incidents with tracks dispatched on identification.

## SC-01 — NCUA Reportable Cyber-Incident & Member Notification {#sc-01-ncua-reportable-cyber-incident-member-notification}

**WHY (Reg cite):** [NCUA 12 CFR Part 748 §748.1(c)](https://www.ecfr.gov/current/title-12/part-748) requires credit unions to notify NCUA within 72 hours of determining a reportable cyber incident. [NCUA 12 CFR Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748) requires a member notification program for unauthorized access to sensitive member information.

**SYSTEM BEHAVIOR:** Once a reportable cyber incident is determined, NCUA notification must be sent within 72 hours of that determination. Member notice is sent without unreasonable delay per Appendix B criteria once misuse of member information is determined likely. The reportability determination and the NCUA-notification field are write-restricted to the CCO/Compliance-Legal. An incident determined non-reportable is documented with rationale and triggers no NCUA notice.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Reportable cyber incident determined (`incident.reportability_determination`) | Reportability rationale (`policy_decision.risk_reason` `from incident`), NCUA notice due (`policy_obligation.deadline_at` `from incident`) | NCUA notification sent (`incident.ncua.notified`) | 72 hours of determination (enforced by `incident.ncua.notice.due_at`) |
| Member impact confirmed (`incident.member_impact.confirmed`) | Member impact summary (`policy_finding.description_of_impact` `from incident`), notice template (`policy_evidence.notice_template` `from incident`) | Member notices sent (`incident.member_notices.sent`) | Without unreasonable delay per Appendix B (enforced by `incident.notification_due_at`) |

**ALERTS/METRICS:** Alert fires when `incident.ncua.notice.due_at` is within 12 hours without an `incident.ncua.notified` event; alert fires when member notice is overdue per `incident.notification_due_at`. Target: 100% of reportable incidents notified to NCUA within 72 hours; zero member-notice SLA breaches.

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer. The CCO holds central governance of all controls.
- **Approvers:** Patrick Wilson, Chief Compliance Officer. The Board of Directors approves the BCP/DR plan under [BC-01](#bc-01-program-governance-plan-maintenance-and-imt-roster).
- **Required participants:** Business Continuity Manager, Incident Management Team, IT/SRE, HR, Vendor Risk, Board of Directors.
- **Review cadence:** At least annually, aligned with the Q4 plan approval, and on material change.
- **Cross-references (out of scope here):**
  - Information Security Policy: cyber runbooks and security control design.
  - Third-Party Risk Policy: vendor onboarding, due diligence and oversight.
  - Privacy Policy: member breach-notification detail.
  - Record Retention Policy: vital-records retention schedules.
  - Enterprise Risk Management Policy: risk taxonomy and aggregation.
  - Electronic Payment Systems Policy: payment channel controls, ACH/wire dual control and authentication.

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** The following code used in this policy is not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `board.approval.id`. No new object prefixes or actions were coined.
- **Control number BC-10 is retired.** It previously held the privacy/security incident-response control. That content is now split between [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) and [BC-15](#bc-15-security-and-privacy-incident-containment-legal-consult-and-vendor-coordination). The number is intentionally not reused.
- **Several published rows have no trigger event.** These are:
  - BC-08: critical-ops resumption.
  - BC-09: rollback.
  - BC-11: status-page update and regulator notice.
  - BC-12: Porto labor-law check and stand-down.
  - BC-14: concentration review.

  The two BC-12 rows also have no registered output record. Engineering must assign trigger events and outputs before timers can be enforced automatically.
- **Catastrophic-act report gap.** [12 CFR §748.1(b)](https://www.ecfr.gov/current/title-12/section-748.1#p-748.1(b)) requires notice to the NCUA Regional Director within 5 business days of a catastrophic act. No published row covers it. This obligation needs its own row in a future revision.
- **Hazard monitoring gap.** No published row covers the ingestion of weather, cyber and vendor monitor feeds ([BC-05](#bc-05-monitoring-detection-and-severity-classification)). This policy assumes monitors produce the incident signal. Feed coverage needs a future row.
- **Training completion gap.** No row tracks exercise and training completion, or essential-role identification and cross-training. These items are tracked only through exercise rosters and quarterly readiness reviews.
- **Vital records.** The BIA identifies vital records. The preservation program, vital-records storage and format (§749.2–§749.4) are assumed to be operated under the Record Retention Policy. Confirm there is no gap.
- **Charter applicability.** [§701.4](https://www.ecfr.gov/current/title-12/section-701.4) governs federal credit unions. As a California-chartered credit union, Pynthia adopts it as an internal standard alongside California Financial Code board duties. Parts 748 and 749 apply directly to all federally insured credit unions.
- **Approver list.** Only the CCO is listed as policy approver. Confirm whether the Board (or a Board committee) should be listed as a formal approver of this policy, in addition to approving the plan under BC-01.
- **Portugal.** GDPR/Schrems II transfer constraints and Portuguese labor law are non-U.S. requirements. They are handled through the BC-02 threat register and the BC-12 HR confirmation rather than cited as authority. Counsel should confirm the backup and alternate-site data locations for EU-origin data.
- **Critical tier and electronic payments.** The "critical tier" in the RPO of 15 minutes or less ([BC-07](#bc-07-data-backup-and-restore-testing)) is assumed to equal the highest BIA tier, which includes all electronic payment channels.
- **Severity matrix.** Only SEV-1 carries policy timers. SEV-2 to SEV-4 response times are assumed to be set in the plan.
- **Declaration authority.** The reference policy named specific executives. This policy assumes the IC, with IMT and CCO escalation, holds declaration authority. The named roster belongs in the plan, not the policy.
- **Dates.** Effective and next-review dates are TBD pending Board approval.
