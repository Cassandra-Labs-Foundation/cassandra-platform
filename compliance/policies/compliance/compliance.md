---
title: Compliance Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: "Draft"
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Compliance Management System, CMS, Governance, Training, Monitoring, Independent Audit, Regulatory Change, Complaints]
---

## General Policy Statement

Pynthia Credit Union complies with every federal and California law and regulation that applies to its products and activities, and it runs one Compliance Management System (CMS) to prevent, detect, and correct compliance issues. This policy binds the Board, executive management, the compliance function, department managers, and every employee. The Board supervises the CMS directly: the compliance function reports to the Board (or its Audit/Risk Committee) on a line that does not route through executive management. This policy governs the process; substantive product, BSA/AML, fair-lending, privacy, collections, insider, internal-audit, and record-retention rules live in their owning policies.

## Timing Matrix {#timing-matrix}

BD means business day.

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Quarterly compliance report | Board report falls due → `compliance.board.report.due_at` | Quarterly; delivered ≥ 2 BD before the Board meeting | Compliance report to the Board | [CM-01](#cm-01-governance-and-reporting-line) |
| Board review of the report | Board meets and takes up the report | At each quarterly Board meeting | Recorded Board review | [CM-01](#cm-01-governance-and-reporting-line) |
| Compliance Officer vacancy | Officer leaves or cannot serve → `compliance.officer_vacancy` | Immediate; interim in place before next business day | Board notice and interim assignment | [CM-01](#cm-01-governance-and-reporting-line), [CM-03](#cm-03-roles-and-responsibilities) |
| Law inventory review | Inventory review falls due → `regulation.inventory.review.due_at` | Annually; or within 30 days of a material regulatory change | Reviewed law inventory | [CM-02](#cm-02-scope-of-applicable-laws) |
| New or amended law | An applicable law is adopted or amended | Before the regulation's effective date | Updated inventory entry | [CM-02](#cm-02-scope-of-applicable-laws) |
| Compliance role assigned | Appointment made → `compliance.role.assigned` | Before the appointee assumes duties | Board notice and role register | [CM-03](#cm-03-roles-and-responsibilities) |
| Department responsibility changes | Manager hired, promoted, or reorganized | Upon hire, promotion, or reorganization | Role register | [CM-03](#cm-03-roles-and-responsibilities) |
| Compliance risk assessment | Assessment falls due → `compliance.risk.assessment.due_at` | Annually; or within 60 days of a material trigger | Rated risk assessment | [CM-04](#cm-04-compliance-risk-assessments) |
| Risk assessment to the Board | Assessment is complete | Next quarterly Board/Audit Committee meeting after completion | Recorded Board review | [CM-04](#cm-04-compliance-risk-assessments) |
| New-hire training | Employee hired → `employee.hired` | Assignment within 1 BD of hire; completion within 30 days of hire | Onboarding curriculum | [CM-05](#cm-05-training-standards) |
| Annual refresher | Annual cycle opens → `training.annual_cycle.opened` | Assignments by cycle-open date; completions by Dec 31 | Refresher curriculum | [CM-05](#cm-05-training-standards) |
| Remedial training | Monitoring finding reported → `monitoring.findings.reported` | Assignment within 5 BD of finding; completion within 30 days of assignment | Remedial module | [CM-05](#cm-05-training-standards) |
| Attendance record | Training session delivered | Same day as delivery | Attendance record | [CM-05](#cm-05-training-standards) |
| Assurance review | Scheduled review falls due → `monitoring.review.due_at` | Per monitoring schedule; high-risk areas at least annually; all areas documented over trailing 12 months | Review file and findings | [CM-06](#cm-06-monitoring-and-assurance-reviews) |
| Monitoring finding | Finding reported → `monitoring.findings.reported` | Logged same day; corrective action plan within 10 BD | Finding and corrective action plan | [CM-06](#cm-06-monitoring-and-assurance-reviews) |
| Coverage review | Coverage review falls due → `monitoring.coverage.review.due` | Annually | Trailing-12-month coverage report | [CM-06](#cm-06-monitoring-and-assurance-reviews) |
| Independent compliance audit | Annual audit falls due → `audit.compliance.audit.due_at` | Annually; engagement initiated within 30 days of timer fire | Engagement scope | [CM-07](#cm-07-independent-audit) |
| Draft audit report | Fieldwork is complete | Within 30 days of fieldwork completion | Draft report and findings | [CM-07](#cm-07-independent-audit) |
| Audit report to the Board | Management responses are in hand | Next Audit/Risk Committee meeting after issuance | Report, responses, corrective actions | [CM-07](#cm-07-independent-audit) |
| Audit finding closure | Remediation evidence is submitted | Per corrective-action plan timeline; overdue findings escalated | Closure record | [CM-07](#cm-07-independent-audit) |
| Regulatory correspondence | Letter or notice arrives → `regulatory.correspondence.received` | Routed same day; analysis within 15 BD of receipt | Change analysis | [CM-08](#cm-08-regulatory-change-and-complaint-management) |
| Required change | Analysis finds a change is needed → `regulatory.change_required` | Before the regulation's effective date | Procedure changes and training | [CM-08](#cm-08-regulatory-change-and-complaint-management) |
| Consumer complaint | Complaint arrives → `complaint.received` | Logged same day; resolved per Complaint Resolution Policy timelines | Complaint log entry | [CM-08](#cm-08-regulatory-change-and-complaint-management) |
| Complaint trends | Trend review falls due → `complaint.trend.review.due` | Quarterly | Complaint trend report | [CM-08](#cm-08-regulatory-change-and-complaint-management) |
| Annual policy and CMS review | Review falls due → `policy.review.due_at` | Review initiated within 5 BD of timer fire; Board re-approval at least annually | Redline and change summary | [CM-09](#cm-09-review-cadence) |
| Off-cycle policy review | Regulatory change implemented → `regulatory.change_implemented` | Within 30 days of the triggering change | Material-change flag | [CM-09](#cm-09-review-cadence) |
| Policy publication | Board approves → `policy.board.approved` | Approval at next Board meeting after submission; publication within 5 BD of approval | Approved version | [CM-09](#cm-09-review-cadence) |

## CM-01 — Governance and Reporting Line {#cm-01-governance-and-reporting-line}

- **WHY (Reg cite):** Directors keep non-delegable responsibility for the credit union's direction and must direct its operations in conformity with applicable law ([12 CFR §701.4(a)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(a)), [§701.4(b)(4)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(b)(4))). The direct reporting line and quarterly cadence are internal standards that let the Board carry out that duty on unfiltered information.
- **SYSTEM BEHAVIOR:** The Chief Compliance Officer (the "Compliance Officer" in this policy) reports to the Board or its Audit/Risk Committee, and the report goes to the Board without passing through executive management for clearance. Each quarterly report covers regulatory changes, policies due for approval, training status, and audit and exam findings with their corrective actions. If the Compliance Officer leaves or cannot serve, the Board is told at once and an interim is named, so the reporting line never lapses. Write access to the compliance report is restricted to Compliance; the Board and its committees have read access.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Quarterly Board compliance report falls due (`compliance.board.report.due_at`) | Corrective actions (`policy_obligation.required_action` `from finding`), their status (`policy_finding.remediation_status` `from finding`), policy approval dates (`policy_obligation.deadline_at` `from policy`), regulatory change analysis (`policy_decision.change_analysis` `from regulatory`), training completion (`training.completion_status`), training coverage (`policy_resource.coverage` `from training`) | Board minutes (`board.minutes.recorded`); delivered compliance report (`compliance.board_report.delivered`) | Quarterly; report delivered ≥ 2 BD before Board meeting `compliance.board.report.due_at` |
  | Board meets and reviews the compliance report | Compliance report identifier (`policy_evidence.report_id` `from compliance`) | Record of the Board's review (`board.audit_review.recorded`) | At each quarterly Board meeting |
  | Compliance Officer position becomes vacant or the officer cannot serve (`compliance.officer_vacancy`) | Identity of the interim officer (`policy_party.party_id` `from employee`) | Board notice (`board.notification.sent`); interim assignment (`compliance.role.assigned`) | Immediate; interim in place before next business day |

- **ALERTS/METRICS:** Alert when a quarterly report has not been delivered 2 BD before the Board meeting. Target zero missed quarters, zero reports without a recorded Board review, and zero business days without a named officer.

## CM-02 — Scope of Applicable Laws {#cm-02-scope-of-applicable-laws}

- **WHY (Reg cite):** The Board can only direct operations in conformity with applicable law ([12 CFR §701.4(b)(4)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(b)(4))) if it knows which laws apply; the federal baseline is [ECOA/Reg B](https://www.ecfr.gov/current/title-12/part-1002), [HMDA/Reg C](https://www.ecfr.gov/current/title-12/part-1003), [EFTA/Reg E](https://www.ecfr.gov/current/title-12/part-1005), [FDCPA/Reg F](https://www.ecfr.gov/current/title-12/part-1006), [SAFE Act/Reg G](https://www.ecfr.gov/current/title-12/part-1007), [GLBA/Reg P](https://www.ecfr.gov/current/title-12/part-1016), [FCRA/Reg V](https://www.ecfr.gov/current/title-12/part-1022), [identity-theft Red Flags](https://www.ecfr.gov/current/title-12/section-717.90), [RESPA/Reg X](https://www.ecfr.gov/current/title-12/part-1024), [TILA/Reg Z](https://www.ecfr.gov/current/title-12/part-1026), [Reg CC](https://www.ecfr.gov/current/title-12/part-229), [Truth in Savings for credit unions](https://www.ecfr.gov/current/title-12/part-707), [NCUA security and BSA program rules](https://www.ecfr.gov/current/title-12/part-748), [BSA rules](https://www.ecfr.gov/current/title-31/part-1020), [OFAC procedures](https://www.ecfr.gov/current/title-31/part-501), the [Fair Housing Act](https://www.law.cornell.edu/uscode/text/42/3605), the [MLA rule](https://www.ecfr.gov/current/title-32/part-232), the [SCRA](https://www.law.cornell.edu/uscode/text/50/3901), and UDAAP ([12 USC §5531](https://www.law.cornell.edu/uscode/text/12/5531), [§5536](https://www.law.cornell.edu/uscode/text/12/5536)). The California baseline is the [CCFPL](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=FIN&sectionNum=90003.), [California Financing Law](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=FIN&sectionNum=22000.), [Rosenthal Act](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1788.), [Holden Act](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=HSC&sectionNum=35800.), [Homeowner Bill of Rights](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=2923.4.), [CCPA/CPRA](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.100.), and [Unruh Act](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=51.).
- **SYSTEM BEHAVIOR:** Compliance keeps one inventory of every federal and California law that applies to the credit union's products and activities, starting from the baseline above and identified by citation. The inventory is the common reference for risk assessment, monitoring, audit scope, and regulatory-change analysis. A law whose applicability turns on charter type or product offering stays listed until Compliance confirms that it does not apply. When both an effective date and the 30-day review window apply to a change, the earlier date governs. The inventory is write-restricted to Compliance and readable by all department managers.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Inventory review falls due (`regulation.inventory.review.due_at`) | Listed citations (`policy_evidence.citation` `from regulation_inventory`), identified regulatory changes (`policy_finding.identified` `from regulatory`), source documents (`policy_evidence.source_material` `from regulatory`) | Reviewed inventory (`regulation.inventory.reviewed`); updated entries (`regulation.inventory.updated`) | Annually; or within 30 days of a material regulatory change `regulation.inventory.review.due_at` |
  | An applicable law or regulation is adopted or amended | Citation of the affected law (`policy_evidence.citation` `from regulation_inventory`) | Updated inventory entry (`regulation.inventory.updated`) | Before the regulation's effective date |

- **ALERTS/METRICS:** Alert when the inventory review is overdue or a law reaches its effective date without an updated entry. Target zero findings that cite an applicable law missing from the inventory.

## CM-03 — Roles and Responsibilities {#cm-03-roles-and-responsibilities}

- **WHY (Reg cite):** The Board may delegate execution but not ultimate responsibility ([12 CFR §701.4(a)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(a))), so each delegation must be explicit. A named responsible individual is a specific requirement for BSA compliance ([12 CFR §748.2(c)(3)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(3))); this policy adopts the same discipline for the whole CMS as an internal standard.
- **SYSTEM BEHAVIOR:** The Compliance Officer owns the CMS: risk assessments, policies, procedures and internal controls, training coordination, complaint monitoring, and coordination of exams and outside consultants. Department managers are responsible for compliance in their functional areas, including knowing the laws that affect them and carrying out corrections. The CFO and/or Operations Officer is the designated backup if the Compliance Officer cannot serve; while serving, the backup uses the same direct line to the Board. The role register shows who holds each responsibility and is write-restricted to Compliance.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Compliance Officer or other CMS role is assigned (`compliance.role.assigned`) | Board resolution (`policy_decision.resolution_id` `from board`), appointee (`policy_party.party_id` `from employee`) | Board notice (`board.notification.sent`); updated role register (`compliance.role_register.updated`) | Before the appointee assumes duties |
  | Compliance Officer position becomes vacant or the officer cannot serve (`compliance.officer_vacancy`) | Designated backup (`policy_party.party_id` `from employee`) | Board notice (`board.notification.sent`); backup assignment (`compliance.role.assigned`) | Immediate; before next business day |
  | A department manager with compliance responsibility is hired, promoted, or reorganized | Manager's identity (`policy_party.party_id` `from employee`) | Updated role register (`compliance.role_register.updated`) | Upon hire, promotion, or reorganization |

- **ALERTS/METRICS:** Alert when any functional area has no responsible manager on the register or a vacancy has no backup assigned by the next business day. Target zero unassigned roles.

## CM-04 — Compliance Risk Assessments {#cm-04-compliance-risk-assessments}

- **WHY (Reg cite):** Identity-theft rules require a periodic risk assessment of accounts ([12 CFR §717.90(c)](https://www.ecfr.gov/current/title-12/section-717.90#p-717.90(c))). Extending risk assessment to all applicable compliance laws is an internal standard that directs monitoring and audit effort to where harm or violation is most likely.
- **SYSTEM BEHAVIOR:** Compliance assesses compliance risk across the law inventory, drawing on complaint trends, monitoring findings, and prior risk results, and records a rating for each area. The ratings set monitoring priority: high-risk areas are reviewed more often and first. A material trigger, such as a significant regulatory change, starts an off-cycle assessment. Ratings are write-restricted to Compliance; department managers supply facts about their areas but do not set the rating.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Compliance risk assessment falls due (`compliance.risk.assessment.due_at`) | Complaint trends (`complaint.trend_summary`), monitoring findings (`policy_finding.findings` `from monitoring`), applicable citations (`policy_evidence.citation` `from regulation_inventory`), risk results (`risk.assessment_results`) | Completed assessment (`compliance.risk_assessment.completed`); recorded ratings (`risk.rating.recorded`) | Annually; or within 60 days of a material trigger `compliance.risk.assessment.due_at` |
  | Completed assessment goes before the Board or Audit Committee | Meeting date (`policy_event.activity_date` `from board`) | Record of the Board's review (`board.audit_review.recorded`) | At next quarterly Board/Audit Committee meeting after completion |

- **ALERTS/METRICS:** Alert at 30 days before the assessment due date and on any overdue assessment. Track the share of inventory citations with a current rating; target 100%.

## CM-05 — Training Standards {#cm-05-training-standards}

- **WHY (Reg cite):** Training is an express requirement for BSA personnel ([12 CFR §748.2(c)(4)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(4))), funds-availability staff ([12 CFR §229.19(f)](https://www.ecfr.gov/current/title-12/section-229.19#p-229.19(f))), and staff who run the identity-theft program ([12 CFR §717.90(e)(3)](https://www.ecfr.gov/current/title-12/section-717.90#p-717.90(e)(3))). Training every employee is the credit union's own baseline and gives one standard across all of them.
- **SYSTEM BEHAVIOR:** Every employee completes role-based compliance training at onboarding and a refresher each year. The compliance team may assign remedial training to any employee when a finding shows a knowledge gap, whatever the employee's normal training status. Attendance is recorded for every session, and both Compliance and Human Resources retain the record. Compliance controls curriculum and remedial assignments; Human Resources has access to assignment and attendance records, and managers see their own staff only.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Employee is hired (`employee.hired`) | Employee (`policy_party.party_id` `from employee`), hire date (`policy_party.hired_on` `from training`), role curriculum (`policy_evidence.curriculum` `from training/role`) | Onboarding assignment (`training.assignment.created`); onboarding completion (`training.onboarding.completed`) | Assignment within 1 BD of hire; completion within 30 days of hire `training.onboarding.due_at` |
  | Annual training cycle opens (`training.annual_cycle.opened`) | Employee (`policy_party.party_id` `from employee`), curriculum version (`policy_evidence.revision` `from training/curriculum_version`), refresher curriculum (`policy_evidence.curriculum` `from training/refresher`) | Annual assignments (`training.annual.assigned`); coverage percentage (`training.coverage_pct`); refresher completions (`training.refresher.completed`) | Assignments by cycle-open date; completions by Dec 31 `training.annual_due_at` |
  | Monitoring finding shows a training gap (`monitoring.findings.reported`) | Employee (`policy_party.party_id` `from employee`), finding (`policy_finding.description` `from finding`), remedial module (`training.module_id`) | Completion deadline (`training.completion.due_at`); remedial assignment (`training.remedial.assigned`); remedial completion (`training.remedial.completed`) | Assignment within 5 BD of finding; completion within 30 days of assignment `training.completion.due_at` |
  | A training session is delivered | Attendee (`policy_party.owner_id` `from training`), curriculum version (`policy_evidence.revision` `from training/curriculum_version`), session (`policy_event.session` `from training`) | Attendance record (`training.completion.recorded`); session record (`training.session.delivered`) | Logged same day as delivery |

- **ALERTS/METRICS:** Alert on any onboarding, refresher, or remedial assignment past due, and warn when annual coverage is behind pace for December 31. Target 100% coverage and zero sessions without an attendance record.

## CM-06 — Monitoring and Assurance Reviews {#cm-06-monitoring-and-assurance-reviews}

- **WHY (Reg cite):** Ongoing compliance depends on working internal controls, which NCUA expressly requires for BSA ([12 CFR §748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1))). Reg B also conditions its self-test privilege on corrective action when a self-test finds a likely violation ([12 CFR §1002.15](https://www.ecfr.gov/current/title-12/section-1002.15)).
- **SYSTEM BEHAVIOR:** Compliance reviews regulated activities on a schedule driven by risk rating. Each review file states what was reviewed, how the sample was drawn, and what was found, in enough detail for another reviewer to repeat the work and reach the same result. The coverage record shows every area reviewed over the trailing 12 months, so gaps are visible. Each finding is assigned to the responsible department, which carries out the corrective action; closure is verified and is not assumed from the department's statement. Review files are write-restricted to Compliance, with read access for the independent auditor and the Board.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Scheduled assurance review falls due (`monitoring.review.due_at`) | Findings (`policy_finding.findings` `from monitoring`), sample specification (`monitoring.sample_spec`), citations tested (`policy_evidence.citation` `from regulation_inventory`), risk rating (`policy_finding.risk_rating` `from risk`) | Reported findings (`monitoring.findings.reported`); completed review (`monitoring.review.completed`); sample drawn (`monitoring.sample_drawn`) | Per monitoring schedule; high-risk areas at least annually; coverage of all areas documented over trailing 12 months `monitoring.review.due_at` |
  | Monitoring findings are reported (`monitoring.findings.reported`) | Responsible department (`finding.department`), description (`policy_finding.description` `from finding`), root cause (`policy_finding.root_cause` `from finding`), severity (`policy_finding.severity` `from finding`) | Corrective action plan (`finding.corrective_action`); opened finding (`finding.opened`); remedial training where needed (`training.remedial.assigned`) | Finding logged same day; corrective action plan within 10 BD; closure verified per plan timeline |
  | Annual coverage review falls due (`monitoring.coverage.review.due`) | Scope reviewed (`policy_obligation.scope` `from monitoring`), applicable citations (`policy_evidence.citation` `from regulation_inventory`), risk rating (`policy_finding.risk_rating` `from risk`) | Trailing-12-month coverage report (`monitoring.coverage.reported`) | Annually; included in Board compliance report |

- **ALERTS/METRICS:** Alert on any high-risk area with no completed review in 12 months, any overdue review, and any finding without a corrective action plan after 10 BD. Track findings by severity, root cause, and age.

## CM-07 — Independent Audit {#cm-07-independent-audit}

- **WHY (Reg cite):** Independent testing is required for BSA compliance ([12 CFR §748.2(c)(2)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(2))) and, at least annually, for mortgage loan originator registration where the SAFE Act rule applies ([12 CFR §1007.104](https://www.ecfr.gov/current/title-12/section-1007.104)). Applying an annual independent audit to the entire CMS is an internal standard.
- **SYSTEM BEHAVIOR:** An auditor independent of the compliance function audits the CMS at least once a year. The auditor tests the assurance reviews themselves, working from the same scope, citations, and findings, and must be able to replicate the results. Findings, management responses, and corrective actions go to the Board. A finding closes only on remediation evidence, and an overdue finding is escalated. Compliance and management may respond to a finding but cannot edit or withdraw it; audit reports are write-restricted to the auditor.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Annual compliance audit falls due (`audit.compliance.audit.due_at`) | Audit report identifier (`policy_evidence.report_id` `from audit`), assurance findings (`policy_finding.findings` `from monitoring`), assurance scope (`policy_obligation.scope` `from monitoring`), applicable citations (`policy_evidence.citation` `from regulation_inventory`), risk results (`risk.assessment_results`) | Started engagement (`audit.engagement.started`); engagement scope (`audit.engagement_scope`) | Annually; engagement initiated within 30 days of timer fire |
  | Audit fieldwork is complete | Fieldwork results and the auditor's replication of assurance-review findings | Draft report (`audit.report.drafted`); opened findings (`finding.opened`) | Within 30 days of fieldwork completion |
  | Management has responded and the report is ready for the Board | Corrective actions (`policy_obligation.required_action` `from finding`), management responses (`finding.management_response`) | Findings routed to the Board (`audit.findings_routed_to_board`); issued report (`audit.report.issued`) | Report delivered to Board at next Audit/Risk Committee meeting after issuance |
  | Remediation evidence is submitted for an audit finding | Remediation evidence (`finding.remediation_evidence`) | Closed finding (`finding.closed`); closure record (`finding.closure.logged`) | Per corrective-action plan timeline; overdue findings escalated `finding.escalated` |

- **ALERTS/METRICS:** Alert when no engagement has started 30 days after the audit falls due, a draft is more than 30 days past fieldwork, or a corrective action is overdue. Track repeat findings and the share of assurance results the auditor could replicate.

## CM-08 — Regulatory Change and Complaint Management {#cm-08-regulatory-change-and-complaint-management}

- **WHY (Reg cite):** Complaints are early evidence of unfair, deceptive, or abusive practices ([12 USC §5531](https://www.law.cornell.edu/uscode/text/12/5531), [§5536](https://www.law.cornell.edu/uscode/text/12/5536); [CCFPL, Cal. Fin. Code §90003](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=FIN&sectionNum=90003.)), and some are also statutory error or dispute notices with their own clocks ([Reg E §1005.11](https://www.ecfr.gov/current/title-12/section-1005.11), [Reg Z §1026.13](https://www.ecfr.gov/current/title-12/section-1026.13), [Reg V §1022.43](https://www.ecfr.gov/current/title-12/section-1022.43)). Timely regulatory-change handling serves the Board's duty to keep operations in conformity with law ([12 CFR §701.4(b)(4)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(b)(4))).
- **SYSTEM BEHAVIOR:** All regulatory correspondence goes to the Compliance Officer, who analyzes it with the affected department managers and decides whether a change is required. A required change is complete only when procedures are updated and the affected staff have training assigned; if no change is required, the logged analysis is the record. Every consumer complaint is logged with a root cause and a UDAAP flag, and trends feed the risk assessment and the Board report. A complaint that is also a statutory error or dispute notice follows the shorter legal clock, and collections complaints follow the Collections Policy timelines. Change analysis and the UDAAP flag are write-restricted to Compliance; any employee may log a complaint.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Regulatory correspondence is received (`regulatory.correspondence.received`) | Affected citation (`policy_evidence.citation` `from regulation_inventory`), source document (`policy_evidence.source_material` `from regulatory`) | Logged analysis (`regulatory.change_analysis.logged`); change decision (`regulatory.change_required`) | Routed same day; analysis completed within 15 BD of receipt `regulatory.analysis.due_at` |
  | Analysis concludes that a change is required (`regulatory.change_required`) | Change analysis (`policy_decision.change_analysis` `from regulatory`) | Procedure changes (`procedure.change_set`); implemented change (`regulatory.change_implemented`); training assignment (`training.assignment.created`) | Before the regulation's effective date |
  | Consumer complaint is received (`complaint.received`) | Category (`policy_event.category` `from complaint`), channel (`policy_event.channel` `from complaint`), member (`policy_party.party_id` `from complaint`), narrative (`policy_finding.narrative` `from complaint`) | Log entry (`complaint.logged`); root cause (`complaint.root_cause_tag`); UDAAP flag (`complaint.udaap_flag`) | Logged same day; resolved per Complaint Resolution Policy timelines `complaint.resolution.due_at` |
  | Quarterly complaint trend review falls due (`complaint.trend.review.due`) | Category (`policy_event.category` `from complaint`), root cause (`policy_finding.root_cause` `from complaint`), UDAAP flag (`complaint.udaap_flag`) | Complaint trend report (`complaint.trend.reported`) | Quarterly; included in Board compliance report |

- **ALERTS/METRICS:** Alert on correspondence without an analysis after 15 BD, a required change still open 30 days before its effective date, and any UDAAP-flagged or overdue complaint. Track complaint volume by category and root cause each quarter.

## CM-09 — Review Cadence {#cm-09-review-cadence}

- **WHY (Reg cite):** Written, Board-approved programs noted in the minutes are required for BSA ([12 CFR §748.2(b)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(b))), and the Board's ultimate responsibility is non-delegable ([12 CFR §701.4(a)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(a))). Annual Board re-approval of this policy and the CMS is the internal standard that applies both principles to all compliance laws.
- **SYSTEM BEHAVIOR:** The Board reviews and re-approves this policy and the CMS at least annually and upon material regulatory change. The review weighs monitoring findings, open remediation, regulatory changes, and current risk results, and it gives the Board a redline and a change summary. The current approved version stays in force until the Board approves its replacement. Approval opens distribution and a training cycle on the new version. Policy text is write-restricted to Compliance, and only the Board can approve it.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Annual policy and CMS review falls due (`policy.review.due_at`) | Remediation status (`policy_finding.remediation_status` `from finding`), monitoring findings (`policy_finding.findings` `from monitoring`), current version (`policy_evidence.revision` `from policy`), regulatory changes (`policy_event.change` `from regulatory`), risk results (`risk.assessment_results`) | Started Board review (`policy.board_review.started`); change summary (`policy.change_summary`); redline (`policy.draft_redline`) | Review initiated within 5 BD of timer fire |
  | A regulatory change has been implemented (`regulatory.change_implemented`) | Affected product (`product.description`), change analysis (`policy_decision.change_analysis` `from regulatory`) | Started Board review (`policy.board_review.started`); material-change flag (`policy.material_change.flagged`) | Within 30 days of the triggering change |
  | Board approves the policy (`policy.board.approved`) | Board minutes (`policy_evidence.minutes` `from board`), policy document (`policy_evidence.document_id` `from policy`), effective date (`policy_resource.effective_on` `from policy`) | Distribution record (`policy.distribution.logged`); published revision (`policy.revision.published`); training cycle (`policy.training_cycle.opened`); approved version (`policy.version.approved`) | Approval at next Board meeting after submission; publication within 5 BD of approval |

- **ALERTS/METRICS:** Alert when more than 12 months have passed since the last Board approval, a review has not started 5 BD after it falls due, or an approved version is unpublished after 5 BD. Target zero days operating under a lapsed review.

## Governance & Sign-Off {#governance}

| Item | Detail |
|---|---|
| Owner | Patrick Wilson, Chief Compliance Officer |
| Named approver | Patrick Wilson, Chief Compliance Officer |
| Adopting authority | Board of Directors, under [CM-09](#cm-09-review-cadence) |
| Required participants | Board and its Audit/Risk Committee, department managers, Human Resources, Internal Audit |
| Review cadence | Set by [CM-09](#cm-09-review-cadence) |

**Related policies (rules kept there, not here):**

- BSA Policy: BSA/AML program design, SAR and CTR filing
- Fair Lending Policy: fair-lending testing and adverse-action methodology
- Privacy Policy and Information Security Policy: member privacy and GLBA safeguarding
- Collections Policy: collection conduct and collections complaint timelines
- Audit Policy and Internal Controls Policy: internal audit charter and control framework
- Director Fiduciary Duties Policy and Lending Policy: insider loans and director conflicts
- Record Retention Policy: retention schedules
- Complaint Resolution Policy: complaint resolution timelines

**Sign-off:**

| Role | Name | Signature | Date |
|---|---|---|---|
| Chief Compliance Officer | Patrick Wilson | | |
| For the Board of Directors | | | |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** The following codes used in this policy are not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `product.description`, `training.curriculum_version`. No new object prefixes or actions were coined.
- **Eight published rows have no trigger code.** They are the Board review of the report (CM-01), new or amended law (CM-02), department role change (CM-03), risk assessment to the Board (CM-04), session delivery (CM-05), and the draft, Board-report, and closure steps of the audit (CM-07). The audit-draft row also has no input codes. The rows are kept as published; until codes are assigned, systems cannot detect these triggers automatically.
- **Named approver versus Board approval.** The only approver supplied is the policy's own owner, yet this policy requires Board approval. The Board's approval, signatory, version number, and effective date must be supplied before the policy takes effect.
- **Charter type is not stated.** 12 CFR §701.4 and §717.90 are written for federal credit unions. If Pynthia is state-chartered, those citations stand only as adopted internal standards, and the California Credit Union Law and the FTC's Red Flags Rule need to be added.
- **Backup independence.** The CFO and Operations Officer are executive or operational managers, so naming one as interim Compliance Officer strains the independence this policy requires. The Board should confirm which officer serves first, how long an interim may serve, and how reviews of that officer's own area are handled.
- **Vacancy is handled in two controls.** The published rows place the same vacancy response in CM-01 and CM-03 with slightly different deadline wording. Both are kept and read as one duty: a backup in place before the next business day.
- **Board committee name.** The inputs refer to a Board "Audit/Risk Committee" and an "Audit Committee." This policy treats them as one body. Its relationship to the credit union's supervisory committee must be confirmed.
- **Reference laws not carried over.** The reference policies were written for banks. Community Reinvestment Act, FDIC, Regulation AA, Regulation O, and Massachusetts and Wisconsin provisions were left out of the baseline. Truth in Savings is cited to NCUA Part 707 because Regulation DD does not cover credit unions. Counsel should confirm the final inventory.
- **California applicability.** The California Financing Law, CCFPL, and CCPA/CPRA contain exemptions that may cover a credit union in whole or part. They are listed because DFPI examines to them; counsel should confirm which provisions apply.
- **California links.** eCFR and LII do not publish the California codes, so those citations link to the State's official legislative site.
- **Product-dependent laws.** Mortgage, servicemember, debt-collection, and HMDA rules apply only if the related products are offered or thresholds are met. The current product list and HMDA reporter status were not supplied.
- **"Material" is undefined.** The inputs do not say what makes a regulatory change or risk trigger material. The Compliance Officer decides case by case until the Board adopts a definition.
- **Internal deadlines and alert thresholds.** The day counts in the control tables come from the published rows, not from regulation. Alert lead times and target values in ALERTS/METRICS are proposed and need the Compliance Officer's confirmation.
- **No default corrective-action deadline.** Finding closure follows each plan's own timeline. No maximum period by severity was supplied.
- **Exam findings.** Exam findings are reported to the Board under CM-01, but no published row covers logging them when an exam report arrives. This policy assumes they arrive as regulatory correspondence.
- **Auditor independence.** The inputs allow an external or otherwise independent auditor but give no independence test and no published row for recording one. The Audit Policy is assumed to supply it.
- **Complaint Resolution Policy.** The published complaint deadline relies on this policy, which was not supplied. Its existence and timelines must be confirmed.
- **Training record retention.** Compliance and Human Resources both keep attendance records. The retention period and which copy is authoritative are left to the Record Retention Policy and need confirmation.
