---
title: Third-Party Risk Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Third-Party Risk, Vendor Management, Outsourcing, Due Diligence, BSA/AML, GLBA]
---

## General Policy Statement {#general-policy-statement}

Pynthia Credit Union uses third parties to deliver products and services, but outsourcing an activity never outsources the responsibility for it. The Board and management remain fully responsible for safety and soundness, BSA/AML, sanctions, consumer protection, privacy, and capital adequacy. This policy applies to every third party that receives compensation or accesses nonpublic member or operational data, and replaces the former Vendor Management and Outsourcing policies. Each relationship is managed through one risk-based lifecycle: planning, due diligence, contracting, ongoing monitoring, and termination. Oversight is strongest where a third party performs a core or capital-impacting function, touches member nonpublic personal information (NPI) or the network, or supports BSA/AML, KYC, or sanctions work.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Material vendor approval | Critical or Material vendor put forward for approval | Before contract execution | Business case, criticality, risk assessment | [TR-01](#tr-01-governance-accountability) |
| Policy and governance map re-approval | Board cycle opens → `governance.board_cycle.opened` | Annually (internal: 30 days before effective date) | Policy redline and governance map | [TR-01](#tr-01-governance-accountability) |
| Internal Audit program review | Program audit completes → `vendor.program_audit.completed` | Every 24 months (internal: 60-day engagement window) | Audit report and management responses | [TR-01](#tr-01-governance-accountability) |
| Inventory entry | Vendor proposed → `vendor.proposed` | Before contract execution | Inventory record | [TR-02](#tr-02-vendor-inventory-criticality-classification) |
| Risk and criticality classification | BSA and core roles identified for a proposed vendor | Within 5 business days of proposal | Classification record | [TR-02](#tr-02-vendor-inventory-criticality-classification) |
| Inventory reconciliation | Reconciliation completes → `vendor.reconciliation.completed` | Quarterly | Inventory against accounts payable and procurement | [TR-02](#tr-02-vendor-inventory-criticality-classification) |
| Risk assessment | Classification recorded → `vendor.classification.recorded` | Before contract execution | Approved risk assessment | [TR-03](#tr-03-risk-assessment-planning) |
| Emergency provisional engagement | Provisional engagement created → `vendor.provisional_engagement.created` | Flag immediately; full review within 30 days | Justification and full assessment | [TR-03](#tr-03-risk-assessment-planning) |
| Due diligence | Onboarding starts → `vendor.onboarding.started` | Before production data or NPI shared | Due-diligence package | [TR-04](#tr-04-due-diligence-aml-kyc-expectations) |
| Enhanced due diligence | BSA role flagged → `vendor.bsa_role.flagged` | Before production data or NPI shared | BSA/AML responsibility split | [TR-04](#tr-04-due-diligence-aml-kyc-expectations) |
| Enhanced due-diligence refresh | Refresh due → `vendor.edd.refresh.due` | Annually | Refreshed package | [TR-04](#tr-04-due-diligence-aml-kyc-expectations) |
| Contract clause check | Contract submitted → `vendor.contract.submitted` | Before execution | Required-clause results | [TR-05](#tr-05-contract-standards-regulatory-clauses) |
| Clause library review | Review due → `vendor.clause_library.review.due` | Annually | Updated clause library | [TR-05](#tr-05-contract-standards-regulatory-clauses) |
| Core vendor comprehensive review | Review due → `vendor.core.review.due` | Annually | Core review and Board report | [TR-06](#tr-06-outsourcing-of-core-capital-impacting-functions) |
| Exit and contingency test | Test due → `vendor.exit.test.due` | Every 24 months | Exit test results | [TR-06](#tr-06-outsourcing-of-core-capital-impacting-functions) |
| Periodic monitoring review | Review due → `vendor.monitoring.review.due` | High: annually; Medium: every 2 years; Low: every 3 years | Monitoring review | [TR-07](#tr-07-ongoing-monitoring-performance-risk-reporting) |
| High-severity issue | Issue rated high → `vendor.issue_rated_high` | CAP accepted within 30 days | Corrective action plan (CAP) | [TR-07](#tr-07-ongoing-monitoring-performance-risk-reporting) |
| Board vendor-status report | Report due → `vendor.board.report.due` | At least annually | High and Medium vendor status | [TR-07](#tr-07-ongoing-monitoring-performance-risk-reporting) |
| Exit plan in place | Critical vendor alert → `vendor.critical.alert` | Within 90 days of onboarding | Approved exit plan | [TR-09](#tr-09-termination-exit-strategy) |
| Exit plan refresh | Termination under consideration | Before termination notice issued | Refreshed exit plan | [TR-09](#tr-09-termination-exit-strategy) |
| Owners assigned | Classification recorded → `vendor.classification.recorded` | Before go-live; contract blocked until complete | Owner register | [TR-10](#tr-10-key-third-party-owners-raci) |
| Owner vacancy filled | Assigned owner role becomes vacant | Within 10 business days of vacancy | Owner register | [TR-10](#tr-10-key-third-party-owners-raci) |
| Owner register review | Review due → `vendor.raci.review.due` | Annually | Reviewed owner register | [TR-10](#tr-10-key-third-party-owners-raci) |
| Vendor incident intake and triage | Incident reported → `vendor.incident.reported` | Immediately on receipt; triage within 1 business day | Incident log and handling tracks | [TR-11](#tr-11-vendor-incident-notification-internal-triage-sar-referral) |
| SAR decision on a vendor incident | Suspicious activity identified in a vendor incident | Per BSA SAR timing rules (30 days of detection; 60 days with extension) | SAR or no-file decision | [TR-11](#tr-11-vendor-incident-notification-internal-triage-sar-referral) |
| NCUA cyber-incident notice | Reportable incident determined → `incident.reportability_determination` | 72 hours of determination | NCUA notification | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |
| Member notice | Member impact confirmed → `incident.member_impact.confirmed` | Without unreasonable delay per Appendix B | Member notices | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |

## TR-01 — Governance & Accountability {#tr-01-governance-accountability}

**WHY (Reg cite):** [12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0) requires a written security program, and [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) calls for Board involvement in it and oversight of service providers. The [Interagency Guidance on Third-Party Relationships (88 FR 37920)](https://www.federalregister.gov/documents/2023/06/09/2023-12340/interagency-guidance-on-third-party-relationships-risk-management), adopted here as an internal standard, expects clear accountability, independent reviews, and Board reporting.

**SYSTEM BEHAVIOR:** A single vendor-governance map assigns third-party responsibilities to the Board, its committees, and management. The Board or its designated committee approves this policy, the governance map, and every Critical or Material vendor, and re-approves the policy and map at least annually. Internal Audit reviews the program at least every 24 months and routes findings, with management responses, to the Board. The governance map is write-restricted to Compliance; Internal Audit has read access and does not operate the controls it tests.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Critical or Material vendor put forward for Board or committee approval | Business case (`policy_decision.evaluation_basis` `from vendor`), criticality tier (`policy_resource.criticality` `from vendor`), risk assessment (`policy_decision.assessment` `from vendor`) | Board or committee approval of the vendor (`vendor.board_approval.recorded`) | Before contract execution (no internal SLA override) |
| Annual Board cycle opens (`governance.board_cycle.opened`) | Reason for policy change (`policy_decision.change_reason` `from policy`), policy version (`policy_evidence.revision` `from policy`), policy redline (`policy_evidence.redline` `from policy`) | Approved policy (`governance.policy.approved`) and approved governance map (`vendor.governance_map.approved`) | Annually (internal: 30 days before effective date; enforced by `vendor.governance.review.due`) |
| Internal Audit completes the program audit (`vendor.program_audit.completed`) | Audit scope (`policy_obligation.scope` `from audit`), findings routed to the Board (`audit.findings_routed_to_board`), management responses (`finding.management_response` `from audit/management_responses`) | Program audit report (`audit.report.issued`) | Every 24 months (internal: 60-day engagement window; enforced by `vendor.program.audit.due`) |

**ALERTS/METRICS:** Alert when `vendor.governance.review.due` or `vendor.program.audit.due` is within 60 days without a completed approval or audit. Target: zero Critical or Material contracts executed without a recorded Board or committee approval.

## TR-02 — Vendor Inventory & Criticality Classification {#tr-02-vendor-inventory-criticality-classification}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) requires a credit union to identify risks to member information and oversee the service providers that handle it. The [Interagency Guidance (88 FR 37920)](https://www.federalregister.gov/documents/2023/06/09/2023-12340/interagency-guidance-on-third-party-relationships-risk-management) treats a complete inventory and the identification of critical activities as the basis for risk-based oversight.

**SYSTEM BEHAVIOR:** Every third party that receives compensation or accesses data is entered in one central inventory before its contract is executed. Each is classified by inherent risk (High, Medium, or Low) and by criticality:

- **Critical:** failure would materially affect financial condition or the ability to manage compliance or reputation risk.
- **Material:** important to operations, but an acceptable alternative is readily available.
- **Minor:** low risk across all categories.
- **Exempt:** poses no risk and is easily replaced; no further due diligence is required.

Core, capital-impacting, and BSA roles, and any NPI or network access, are flagged on the record. A vendor carrying any of those flags cannot be classified as Exempt. The inventory is reconciled against accounts payable and procurement records at least quarterly, and any payee missing from the inventory is treated as a newly proposed vendor. Classification is write-restricted to the Vendor Risk team and Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Vendor proposed (`vendor.proposed`) | Legal name (`policy_party.name` `from vendor`), service description (`policy_resource.description` `from vendor`), compensation flag (`vendor.compensation_flag`), data scope (`policy_resource.data_scope` `from vendor`), NPI access flag (`vendor.npi_access_flag`), network access flag (`vendor.network_access_flag`) | Inventory record (`vendor.inventory.created`) | Before contract execution |
| BSA and core roles identified for the proposed vendor | BSA role flag (`vendor.bsa_role_flag`), core function flag (`vendor.core_function_flag`) | Inherent-risk and criticality classification (`vendor.classification.recorded`) | Within 5 business days of proposal |
| Inventory reconciled to accounts payable and procurement (`vendor.reconciliation.completed`) | Inventory record identifier (`policy_evidence.record_id` `from vendor`) | Reconciliation result with exceptions (`vendor.reconciliation.completed`) | Quarterly (enforced by `vendor.inventory.reconciliation.due`) |

**ALERTS/METRICS:** Alert when a proposed vendor is unclassified after 5 business days or the quarterly reconciliation is overdue. Target: zero paid or data-accessing third parties missing from the inventory at each reconciliation.

## TR-03 — Risk Assessment & Planning {#tr-03-risk-assessment-planning}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) requires assessment of foreseeable threats to member information, including those arising through service providers. The planning stage of the [Interagency Guidance (88 FR 37920)](https://www.federalregister.gov/documents/2023/06/09/2023-12340/interagency-guidance-on-third-party-relationships-risk-management) calls for risks to be assessed before entering a relationship; [12 USC §1867(c)](https://www.law.cornell.edu/uscode/text/12/1867) adds notice and examination provisions for certain contracted services where it applies.

**SYSTEM BEHAVIOR:** A High- or Medium-risk vendor needs an approved risk assessment before contract execution. The assessment is proportionate to risk and covers strategic, financial, operational, compliance, BSA/AML, reputation, cyber, and capital/liquidity risk. It also considers in-house alternatives, staff expertise to manage the vendor, reliance on subcontractors, and the feasibility of exit. A vendor flagged as performing a core function is tagged at once and moves to the enhanced oversight in [TR-06](#tr-06-outsourcing-of-core-capital-impacting-functions). In an emergency, a provisional engagement may begin with a written justification; it is flagged immediately and receives the full review within 30 days. Provisional status does not waive the data-sharing condition in [TR-04](#tr-04-due-diligence-aml-kyc-expectations). Assessment approval is restricted to the Vendor Risk team and Compliance, and the business owner cannot approve their own assessment.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Vendor classification recorded (`vendor.classification.recorded`) | Completed assessment across all required risk categories, proportionate to the vendor's inherent risk | Approved risk assessment (`vendor.risk_assessment.approved`) | Before contract execution |
| Core function flagged (`vendor.core_function.flagged`) | Core functions the vendor will perform (`policy_evidence.operating_scope` `from vendor/core`) | Core-vendor tag (`vendor.core_tag.applied`) | Immediately on classification |
| Emergency provisional engagement created (`vendor.provisional_engagement.created`) | Emergency justification (`policy_decision.justification` `from vendor`) | Provisional flag on the vendor record (`vendor.provisional.flagged`) | Immediately on engagement; full review within 30 days (enforced by `vendor.provisional.review.due`) |

**ALERTS/METRICS:** Alert when a provisional engagement reaches day 20 without a completed full review. Targets: zero High- or Medium-risk contracts executed without an approved assessment, and zero provisional engagements open past 30 days.

## TR-04 — Due Diligence & AML/KYC Expectations {#tr-04-due-diligence-aml-kyc-expectations}

**WHY (Reg cite):** [31 CFR §1020.220](https://www.ecfr.gov/current/title-31/section-1020.220) sets the Customer Identification Program duties that remain with the credit union when a vendor performs them, and [12 CFR §748.2](https://www.ecfr.gov/current/title-12/section-748.2) requires a BSA compliance program. [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) requires appropriate due diligence in selecting service providers.

**SYSTEM BEHAVIOR:** Every non-Exempt vendor completes a due-diligence package proportionate to its risk. The package covers business reputation and experience, required licenses, financial condition, internal controls and independent reports, security, compliance, and subcontractors. A vendor performing onboarding, KYC, AML, sanctions, or transaction-monitoring work also undergoes enhanced due diligence, including a documented split of BSA/AML responsibilities between the vendor and the credit union. No production data or NPI is shared until the applicable due diligence is approved. Enhanced due diligence is refreshed at least annually. Enhanced due-diligence approval is restricted to Compliance/BSA. The broader BSA program and payment-processor due diligence are governed by the BSA Policy.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Vendor onboarding starts (`vendor.onboarding.started`) | Completed due-diligence package proportionate to the vendor's risk | Approved due diligence (`vendor.due_diligence.approved`) | Before production data or NPI shared |
| BSA role flagged (`vendor.bsa_role.flagged`) | BSA functions performed (`policy_evidence.operating_scope` `from vendor/bsa`), documented responsibility split (`vendor.bsa_responsibility_split`) | Approved enhanced due diligence (`vendor.edd.approved`) | Before production data or NPI shared |
| Enhanced due-diligence refresh falls due (`vendor.edd.refresh.due`) | Refreshed enhanced due-diligence package and responsibility split | Re-approved enhanced due diligence (`vendor.edd.approved`) | Annually (enforced by `vendor.edd.refresh.due`) |

**ALERTS/METRICS:** Alert at 60 and 30 days before `vendor.edd.refresh.due`. Targets: zero vendors receiving production data or NPI before approval, and 100% of BSA-role vendors with a current responsibility split.

## TR-05 — Contract Standards & Regulatory Clauses {#tr-05-contract-standards-regulatory-clauses}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) requires contracts that oblige service providers to safeguard member information. [Regulation P §1016.13](https://www.ecfr.gov/current/title-12/section-1016.13) conditions certain service-provider sharing on contractual limits on use, and [§1016.11](https://www.ecfr.gov/current/title-12/section-1016.11) limits redisclosure and reuse; both implement the [GLBA (15 USC §6801 et seq.)](https://www.law.cornell.edu/uscode/text/15/6801).

**SYSTEM BEHAVIOR:** Every third-party agreement is in writing and is checked against the standard clause library before execution. The library covers:

- scope, services, and service levels;
- responsibilities of each party, including subcontractor oversight;
- GLBA/Regulation P data security and confidentiality;
- BSA/AML and sanctions duties;
- audit and examination rights;
- incident notification, business continuity, and disaster recovery;
- termination, data return or deletion, and exit assistance.

Core and capital-impacting contracts also need Legal and Risk sign-off. A missing or altered required clause needs a written rationale and an entry in the exceptions log before execution. The library is reviewed at least annually. It is write-restricted to Legal and Compliance. Detailed security, privacy, and continuity terms are set by the Information Security Policy, Privacy Policy, and Business Continuity Plan.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Contract submitted for clause check (`vendor.contract.submitted`) | Contract draft (`policy_evidence.draft` `from vendor`), contract clauses (`vendor.contract_clauses`), GLBA clause (`policy_evidence.clause` `from vendor`) | Clause-check result (`vendor.contract_clauses.verified`) | Before execution |
| Core or capital-impacting contract reaches Legal and Risk sign-off | Legal sign-off and Risk sign-off on the final contract | Verified clauses with both sign-offs (`vendor.contract_clauses.verified`) | Before execution |
| Clause exception requested (`vendor.clause_exception.requested`) | Exception rationale (`policy_decision.exception_reason` `from vendor`) | Exceptions-log entry (`vendor.clause_exception.logged`) | Before contract execution |
| Clause library review falls due (`vendor.clause_library.review.due`) | Current clause library, regulatory changes, and exceptions logged since the last review | Updated clause library (`vendor.clause_library.updated`) | Annually (enforced by `vendor.clause_library.review.due`) |

**ALERTS/METRICS:** Alert when a contract is executed without a prior `vendor.contract_clauses.verified` event. Track clause exceptions by clause and vendor tier. Target: zero executed contracts with an unlogged missing clause.

## TR-06 — Outsourcing of Core & Capital-Impacting Functions {#tr-06-outsourcing-of-core-capital-impacting-functions}

**WHY (Reg cite):** [12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0) and [12 CFR §748.2](https://www.ecfr.gov/current/title-12/section-748.2) keep the security and BSA programs the credit union's responsibility when critical systems or processes are outsourced. The [Interagency Guidance (88 FR 37920)](https://www.federalregister.gov/documents/2023/06/09/2023-12340/interagency-guidance-on-third-party-relationships-risk-management) expects more comprehensive oversight of third parties supporting critical activities.

**SYSTEM BEHAVIOR:** A vendor operating core, ledger, or card systems, settlement or funding flows, or critical BSA/AML processes is always rated High inherent risk; the rating cannot be lowered while the vendor performs that function. Tagging starts enhanced oversight immediately. Each tagged vendor receives a comprehensive annual review of its financial condition, performance, independent control reports, and subcontractors, and the result is reported to the Board. Exit and contingency arrangements are tested at least every 24 months against defined failover criteria. Removing the core tag is restricted to the Chief Compliance Officer. Enterprise contingency planning is governed by the Business Continuity Plan.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Core-vendor tag applied (`vendor.core_tag.applied`) | Core functions performed (`policy_evidence.operating_scope` `from vendor/core`) | Initial core review placing the vendor under enhanced oversight (`vendor.core_review.completed`) | Immediately on tagging |
| Annual core review falls due (`vendor.core.review.due`) | Financial review (`policy_decision.assessment` `from vendor/financial`), performance pack (`vendor.mi_pack`), SOC report (`policy_evidence.report` `from vendor`), subcontractor attestation (`policy_evidence.attestation` `from vendor`) | Comprehensive review (`vendor.core_review.completed`) and Board report (`vendor.board_report.delivered`) | Annually (enforced by `vendor.core.review.due`) |
| Exit test falls due (`vendor.exit.test.due`) | Exit plan (`policy_evidence.plan_id` `from vendor`), test scenario (`policy_evidence.scenario` `from vendor`), failover criteria (`vendor.failover_criteria`) | Exit test results (`vendor.exit_test.completed`) | Every 24 months (enforced by `vendor.exit.test.due`) |

**ALERTS/METRICS:** Alert at 60 days before `vendor.core.review.due` and 90 days before `vendor.exit.test.due`. Targets: 100% of core vendors rated High, reviewed within 12 months, and exit-tested within 24 months.

## TR-07 — Ongoing Monitoring, Performance & Risk Reporting {#tr-07-ongoing-monitoring-performance-risk-reporting}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) calls for monitoring service providers where the risk assessment indicates it, and for reporting to the Board at least annually on the information security program, including service-provider arrangements. The [Interagency Guidance (88 FR 37920)](https://www.federalregister.gov/documents/2023/06/09/2023-12340/interagency-guidance-on-third-party-relationships-risk-management) expects monitoring for the life of the relationship.

**SYSTEM BEHAVIOR:** Each non-Exempt vendor has a monitoring plan set by its inherent risk. Reviews compare performance with service levels and draw on SOC reports, performance metrics, penetration-test results, financial condition, and adverse news. A high-severity issue requires a corrective action plan (CAP) accepted by the credit union within 30 days. A material change in service, data access, subcontractors, or financial condition prompts reclassification under [TR-02](#tr-02-vendor-inventory-criticality-classification) without waiting for the next scheduled review. The Board receives the status of all High- and Medium-risk vendors at least annually. CAP acceptance is restricted to the Vendor Risk team and Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Periodic monitoring review falls due (`vendor.monitoring.review.due`) | Performance pack (`vendor.mi_pack`), SOC report (`policy_evidence.report` `from vendor`) | Completed monitoring review (`vendor.monitoring_review.completed`) | High: annually; Medium: every 2 years; Low: every 3 years (enforced by `vendor.monitoring.review.due`) |
| Vendor reporting period closes (`vendor.mi_period.closed`) | Reporting period (`policy_obligation.period` `from vendor`), performance pack (`vendor.mi_pack`), service-level breaches (`vendor.mi_breach`) | Reviewed performance metrics (`vendor.mi.reviewed`) | Per monitoring plan cadence (enforced by `vendor.mi_due_at`) |
| Vendor issue rated high severity (`vendor.issue_rated_high`) | Issue detail (`vendor.issue_detail`), severity (`policy_finding.severity` `from vendor`), affected scope (`policy_finding.impact_scope` `from vendor`) | Corrective action plan (`vendor.cap.issued`) | CAP accepted within 30 days (enforced by `vendor.remediation.due`) |
| Board vendor-status report falls due (`vendor.board.report.due`) | Performance and risk trends (`policy_evidence.trend` `from vendor`) | High- and Medium-risk vendor status report (`vendor.board_report.delivered`) | At least annually (enforced by `vendor.board.report.due`) |

**ALERTS/METRICS:** Alert when a monitoring review is overdue or a high-severity issue reaches day 20 without an accepted CAP. Track on-time review rate by risk level, open CAPs by age, and repeat service-level breaches. Target: zero high-severity issues past 30 days without an accepted CAP.

## TR-09 — Termination & Exit Strategy {#tr-09-termination-exit-strategy}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) requires member information to be safeguarded and properly disposed of, which continues through transition to a new provider. The termination stage of the [Interagency Guidance (88 FR 37920)](https://www.federalregister.gov/documents/2023/06/09/2023-12340/interagency-guidance-on-third-party-relationships-risk-management) calls for planned transitions, including data and access handling.

**SYSTEM BEHAVIOR:** Every Critical or capital-impacting vendor has an approved exit plan within 90 days of onboarding. The plan names alternate providers or an in-house option, sets out data migration and deletion, and gives transition timelines. It is refreshed and approved again before any termination notice is issued. Exit closes only when services have transitioned, vendor access has ended, and the vendor has attested to data deletion. Data the vendor must keep by law, or that is under legal hold, is excluded from deletion and recorded with the attestation. Exit-plan approval is restricted to the business owner's management together with the Vendor Risk team. Retention and destruction schedules are governed by the Record Retention Policy.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Critical vendor alert raised for a newly onboarded vendor (`vendor.critical.alert`) | Exit plan covering alternates, data migration and deletion, and transition timelines | Approved exit plan (`vendor.exit_plan.approved`) | Within 90 days of onboarding (enforced by `vendor.exit.plan.due`) |
| Termination under consideration, before notice is given | Current exit plan (`policy_evidence.plan_id` `from vendor`) | Refreshed exit plan (`vendor.exit_plan.refreshed`) with approval (`vendor.exit_plan.approved`) | Before termination notice issued |
| Termination initiated (`vendor.termination.initiated`) | Approved exit plan, evidence of data migration, and confirmation that access has ended | Data-deletion attestation (`vendor.data_deletion_attestation`) and completed exit (`vendor.exit.completed`) | Per transition timeline in exit plan |

**ALERTS/METRICS:** Alert at day 60 after onboarding if a Critical or capital-impacting vendor has no approved exit plan. Targets: zero termination notices issued without a refreshed plan, and zero closed exits without a data-deletion attestation.

## TR-10 — Key Third-Party Owners & RACI {#tr-10-key-third-party-owners-raci}

**WHY (Reg cite):** The governance section of the [Interagency Guidance (88 FR 37920)](https://www.federalregister.gov/documents/2023/06/09/2023-12340/interagency-guidance-on-third-party-relationships-risk-management) expects defined roles and responsibilities for each third-party relationship. [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) expects assigned responsibility for the program that covers service providers.

**SYSTEM BEHAVIOR:** A published register lists every Critical and Material relationship with its named business, risk, compliance/BSA, and technical owners. All four must be assigned before go-live, and contract execution is blocked while any is unresolved. A vacant role is reassigned within 10 business days; until then, the Chief Compliance Officer is the accountable owner. The register is reviewed at least annually. It is write-restricted to the Vendor Risk team and readable by all participating functions.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Vendor classified as Critical or Material (`vendor.classification.recorded`) | Named business, risk, compliance/BSA, and technical owners | Owner assignments in the register (`vendor.raci.assigned`) | Before go-live; contract blocked until complete (enforced by `vendor.contract_blocked_raci`) |
| Assigned owner role becomes vacant | Criticality tier (`policy_resource.criticality` `from vendor`) | Replacement owner assigned (`vendor.raci.assigned`) | Within 10 business days of vacancy |
| Annual register review falls due (`vendor.raci.review.due`) | Current register and confirmation from each named owner | Reviewed register (`vendor.raci_review.completed`) | Annually (enforced by `vendor.raci.review.due`) |

**ALERTS/METRICS:** Alert when an owner role stays vacant for 5 business days. Targets: 100% of Critical and Material vendors with all four owners named, and zero contracts executed while ownership is unresolved.

## TR-11 — Vendor Incident Notification, Internal Triage & SAR Referral {#tr-11-vendor-incident-notification-internal-triage-sar-referral}

**WHY (Reg cite):** [12 CFR Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748) expects service-provider contracts to require prompt notice of unauthorized access to member information. [31 CFR §1020.320](https://www.ecfr.gov/current/title-31/section-1020.320) and [12 CFR §748.1](https://www.ecfr.gov/current/title-12/section-748.1) set suspicious activity reporting duties, and §748.1 also sets cyber-incident notice duties.

**SYSTEM BEHAVIOR:** Contracts require vendors to notify the credit union of an incident within the contractual SLA, which is 24 hours of discovery unless a shorter period is agreed. Each report is logged on receipt with the time it arrived, and triaged within 1 business day. Triage assigns severity, opens an internal incident, and dispatches the SAR, member-notice, and regulator-notice tracks that apply. This control feeds the reportability determination in [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification), which governs NCUA and member notice. An incomplete vendor report does not delay logging or triage. Suspicious activity is referred to the BSA Officer, who records either a filing or a no-file decision. SAR information is restricted to authorized BSA staff and is never disclosed to the vendor.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Vendor reports an incident (`vendor.incident.reported`) | Incident scope (`policy_finding.impact_scope` `from vendor/incident`), affected member count (`policy_event.count` `from vendor`), containment status (`vendor.incident_containment_status`) | Vendor incident log entry (`vendor.incident.logged`) | Immediately on receipt; triage within 1 business day (enforced by `vendor.incident.triage.due`) |
| Vendor incident triage falls due (`vendor.incident.triage.due`) | Severity (`policy_finding.severity` `from vendor`) | Internal incident (`incident.created`) and dispatched handling tracks (`vendor.incident_tracks_dispatched`) | Within 1 business day of vendor notification (enforced by `vendor.incident.triage.due`) |
| Suspicious activity identified in a vendor incident | Incident facts, detection date, and any suspect information referred to the BSA Officer | SAR filed (`sar.filed`) or documented no-file decision (`sar.decision_no_file`) | Per BSA SAR timing rules (30 days of detection; 60 days with extension) |

**ALERTS/METRICS:** Alert when a logged vendor incident is within 4 business hours of `vendor.incident.triage.due` without triage. Track time from vendor discovery to notice, by vendor, against the contractual SLA. Targets: 100% of vendor incidents triaged within 1 business day and zero late SAR decisions.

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

- **Owner:** Patrick Wilson, Chief Compliance Officer.
- **Approver:** Patrick Wilson, Chief Compliance Officer. Board approval follows [TR-01](#tr-01-governance-accountability).
- **Required participants:** Vendor Risk team, Legal, Procurement, Finance, Information Security/IT, business owners, and Internal Audit.
- **Review cadence:** at least annually, and sooner after a material regulatory change, a significant vendor failure, or an audit finding that affects this policy.
- **Related policies:**
  - Information Security Policy: vendor information-security and data-protection requirements.
  - BSA Policy: payment-processor due diligence and the broader BSA program.
  - Record Retention Policy: vendor record retention and destruction schedules.
  - Business Continuity Plan: vendor contingency planning and operational continuity.
  - Privacy Policy: privacy-specific contract clauses and limits on sharing NPI.
  - Enterprise Risk Management Policy: effect of material outsourcing on enterprise risk appetite.

| Role | Name | Signature | Date |
|---|---|---|---|
| Owner and Approver | Patrick Wilson, Chief Compliance Officer | | |
| Board of Directors | | | |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **Version and dates are not set.** No version, effective date, or review date was supplied. Version 1.0 is assumed; the effective date must be set at approval, with the next review 12 months later.
- **Owner and approver are the same person.** The Chief Compliance Officer is listed as both, while this policy requires Board or committee approval. Confirm the approving body and add it to the approver list.
- **Interagency Guidance is an adopted standard.** It was issued by the Federal Reserve, FDIC, and OCC, not NCUA. This policy applies it voluntarily; confirm that position and any NCUA third-party guidance to be cited beside it.
- **Bank Service Company Act applicability is unconfirmed.** [12 USC §1867(c)](https://www.law.cornell.edu/uscode/text/12/1867) turns on charter and primary regulator, and appears not to reach a credit union supervised by NCUA. No 30-day service-contract notice is built into this policy. Counsel should confirm.
- **NCUA clock for vendor-origin incidents.** SC-01 measures 72 hours from determination. For some third-party compromises, [12 CFR §748.1(c)](https://www.ecfr.gov/current/title-12/section-748.1) may start the clock when the vendor notifies the credit union, if that is sooner. TR-11 records the arrival time for this reason. The shared SC-01 text needs legal review across every policy that carries it.
- **SAR extension wording.** TR-11 keeps the published phrase "60 days with extension." Under [31 CFR §1020.320](https://www.ecfr.gov/current/title-31/section-1020.320), the added time applies when no suspect has been identified; it is not a general extension. Clarify at the next revision.
- **TR-08 is not used.** The published control set has no TR-08. Vendor incident handling is TR-11, and the number is left vacant so existing references stay stable.
- **Some published steps have no system trigger or input code.** This affects steps in TR-01, TR-02, TR-03, TR-04, TR-05, TR-09, TR-10, and TR-11, including owner vacancy, Legal and Risk sign-off, and SAR referral. The published rows are kept as they stand, so evidence for these steps cannot yet be fully checked by the system.
- **Core tagging and review.** The published TR-06 row records a completed review immediately on tagging. This is read as an initial review that starts enhanced oversight; the comprehensive review is the annual one. Confirm this reading.
- **Exit-plan trigger.** The published TR-09 row uses the critical-vendor alert as the onboarding trigger. Confirm that this alert is raised for every Critical and capital-impacting vendor at onboarding.
- **Two rating scales.** Inherent risk (High, Medium, Low) and criticality (Critical, Material, Minor, Exempt) are used separately because no mapping was supplied. Only core and capital-impacting vendors have a fixed rating, High. Confirm whether a formal mapping is wanted.
- **Board approval threshold.** Board or committee approval is read as covering Critical and Material vendors. No dollar threshold or competitive-bidding requirement was supplied, so none is included.
- **Vendor notice period.** The 24-hour period was given as an example and is adopted here as the default. Existing contracts may need amendment.
- **Access limits, interim ownership, and alert thresholds.** Write restrictions, approval separation, interim ownership by the Chief Compliance Officer, and early-warning intervals are minimum working assumptions. Confirm with the named functions.
- **Fourth-party visibility.** Subcontractor attestations are collected in the annual core review. For other vendors, visibility relies on due diligence and contract terms. Confirm whether a wider subcontractor register is needed.
