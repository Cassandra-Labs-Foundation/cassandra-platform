---
title: Electronic Payment Systems Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Electronic Payment Systems, Electronic Banking, ACH, Wire Transfer, Authentication, Dual Control, Fraud, Vendor Management]
---

## General Policy Statement

Pynthia Credit Union offers electronic banking only where the risk is assessed, assigned to an accountable person, controlled, tested and reported to the Board. The policy sorts electronic banking into three categories: information-only systems (the public website), electronic information transfer systems (online and business banking, file transfer, ATM, email, eStatements and mobile banking), and electronic payment systems. The strictest controls apply to payment systems: ACH origination, wire entry, approval and settlement (Fedwire, SWIFT), debit and ATM cards, retail and business online banking, bill payment, mobile and remote deposit capture, Zelle, and lockbox. ACH, wires, bill payment, mobile deposit capture and remote deposit capture carry the most risk. That risk is mainly operational (fraud, error, or failure to deliver the service) and depends heavily on third-party vendors such as Fiserv and Jack Henry. Controls must be commensurate with the risks recorded in the Electronic Banking Risk Assessment.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| New service proposed | Proposal received → `eps.proposal.submitted` | Before design phase begins (internal: 10 BD of proposal receipt) | Study document | [EPS-01](#eps-01-new-service-planning-and-product-risk-analysis) |
| New service risk decision | ERM Committee decides → `eps.erm_review.decided` | Before service activation | Product Risk Analysis form | [EPS-01](#eps-01-new-service-planning-and-product-risk-analysis) |
| Control review | Review opened → `eps.control_review.opened` | Annually; also on material system change | Review checklist and prior findings | [EPS-03](#eps-03-internal-routines-and-control-reviews) |
| Control review results | Review completed → `eps.control_review.completed` | Within 30 CD of review period close | Results and deficiency list | [EPS-03](#eps-03-internal-routines-and-control-reviews) |
| Deficiency found | Remediation opened → `eps.deficiency_remediation.opened` | Within 5 BD of deficiency identification | Remediation plan | [EPS-03](#eps-03-internal-routines-and-control-reviews) |
| IT Committee | Meeting convened → `eps.it_committee.convened` | Quarterly (internal: within 15 CD of quarter end) | Dashboards and minutes | [EPS-04](#eps-04-management-and-board-oversight) |
| IT Audit | Audit opened → `eps.it_audit.opened` | Annually | Audit scope and prior findings | [EPS-04](#eps-04-management-and-board-oversight) |
| IT Audit report | Report issued → `eps.it_audit_report.issued` | Within 30 CD of audit fieldwork completion | Audit report | [EPS-04](#eps-04-management-and-board-oversight) |
| Board reporting | Report delivered → `eps.board_report.delivered` | Periodically; at least annually | Electronic Banking Summary | [EPS-04](#eps-04-management-and-board-oversight) |
| Repeated failed logins | Lockout applied → `eps.auth_lockout.applied` | Immediately upon threshold breach | Lockout record | [EPS-05](#eps-05-client-authentication-controls) |
| ACH batch | Transfer created → `ach_transfer.created` | Before batch submission to network | Limit and template checks | [EPS-06](#eps-06-dual-control-and-payment-limits) |
| Outgoing wire | Wire submitted → `wire_transfer.submitted` | Before release to Fedwire/TSP | Second approval | [EPS-06](#eps-06-dual-control-and-payment-limits) |
| Positive pay exception | Item presented → `eps.pospay_exception.presented` | Real-time to present; per client SLA to decide | Exception and decision | [EPS-07](#eps-07-electronic-fraud-protection) |
| Fraud trend review | Review completed → `eps.fraud_trend_review.completed` | At least quarterly (internal SLA) | Trend review | [EPS-07](#eps-07-electronic-fraud-protection) |
| Vendor due diligence | Cycle opened → `eps.vendor_dd_cycle.opened` | Annually | Due diligence file | [EPS-08](#eps-08-vendor-due-diligence) |
| SOC 1 review | Review completed → `eps.vendor_soc1.reviewed` | Within 30 CD of report receipt | SOC 1 Type II review | [EPS-08](#eps-08-vendor-due-diligence) |
| Vendor issue | Issue escalated → `eps.vendor_issue.escalated` | Within 5 BD of issue identification | Issue record | [EPS-08](#eps-08-vendor-due-diligence) |
| New hire training | Employee hired → `employee.hired` | Within 30 CD of hire date (internal SLA) | Training assignment | [EPS-09](#eps-09-training-and-client-education) |
| Fraud communication | Message sent → `eps.training_fraud_comm.sent` | At least semi-annually (internal SLA) | Phishing and fraud message | [EPS-09](#eps-09-training-and-client-education) |
| Go-live | Test results recorded → `eps.test_results.recorded` | Before deployment go-live | Test results | [EPS-10](#eps-10-pre-deployment-testing) |
| Post-launch review | Retrospective completed → `eps.test_retro.completed` | Within 10 BD of go-live | Retrospective | [EPS-10](#eps-10-pre-deployment-testing) |
| Payment incident | Incident detected → `eps.incident.detected` | Immediately upon detection | Incident record | [EPS-11](#eps-11-payment-incident-detection-bcp-testing) |
| Continuity test | Test scheduled → `eps.bcp_test.scheduled` | Per BCP schedule; at least annually | Test scenario | [EPS-11](#eps-11-payment-incident-detection-bcp-testing) |
| Continuity test results | Test completed → `eps.bcp_test.completed` | Within 10 BD of test execution | Test results | [EPS-11](#eps-11-payment-incident-detection-bcp-testing) |
| Reportable cyber incident | Determination made → `incident.reportability_determination` | 72 hours of determination | NCUA notification | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |
| Member information affected | Impact confirmed → `incident.member_impact.confirmed` | Without unreasonable delay per Appendix B | Member notice | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |

## EPS-01 — New Service Planning and Product Risk Analysis {#eps-01-new-service-planning-and-product-risk-analysis}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), paragraphs III.B and III.E, calls for a credit union to assess reasonably foreseeable risks and to adjust its program as technology and business arrangements change. The [FFIEC Retail Payment Systems booklet](https://ithandbook.ffiec.gov/it-booklets/retail-payment-systems/) sets the examination expectation that payment products are risk-assessed before launch.

**SYSTEM BEHAVIOR:** Every proposed electronic banking service passes through three stages. *Study* sets out needs, objectives and alternatives. *Design and development* selects and installs the best solution and completes policies, procedures and documentation. *Operation* runs and maintains the service. A Product Risk Analysis form goes to the Enterprise Risk Management (ERM) Committee, and an approved service is added to the Electronic Banking Risk Assessment. A service cannot be activated without the Committee's approval; a completed form or a review in progress is not approval. The ERM decision is write-restricted to the ERM Committee.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Proposal received for the study stage (`eps.proposal.submitted`) | Sponsor (`policy_party.initiator` `from eps`), study of needs, objectives and alternatives (`eps.proposal.study_doc`), service (`policy_resource.resource_id` `from eps`) | Proposal logged (`eps.proposal.submitted`) | Before design phase begins (internal: 10 BD of proposal receipt) |
| Proposal advanced with its design package (`eps.proposal.submitted`) | Solution design, policies, procedures and documentation (`eps.proposal.design_docs`) | Design package logged (`eps.proposal.submitted`) | Before operation stage begins |
| Product Risk Analysis form drafted (`eps.product_risk_analysis.drafted`) | Inherent risk score (`risk.inherent_score`) | Product Risk Analysis form (`eps.product_risk_analysis.drafted`) | Before ERM Committee meeting |
| ERM Committee decides (`eps.erm_review.decided`) | Change to the Electronic Banking Risk Assessment (`policy_decision.change_analysis` `from eps`) | Committee decision (`eps.erm_review.decided`) and service added to the risk assessment (`eps.risk_assessment_service.added`) | Before service activation `eps.service.activated` |
| Service activated (`eps.service.activated`) | Recorded ERM Committee approval and completed design package | Activation record (`eps.service.activated`) | Only after `eps.erm_review.decided` with approval |

**ALERTS/METRICS:** Alert on any service activated without a prior approving ERM decision; target zero. Track proposals older than 10 BD without a completed study.

## EPS-03 — Internal Routines and Control Reviews {#eps-03-internal-routines-and-control-reviews}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), paragraph III.C.3, calls for regular testing of key controls, systems and procedures by independent parties or staff independent of those who run the program. [12 CFR §748.0(b)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)) requires a security program that protects member records.

**SYSTEM BEHAVIOR:** Management reviews and tests the controls that protect hardware, software, proprietary data and electronic transmissions across every payment channel. Each review starts from a checklist and the prior review's findings. Each deficiency is described, rated, assigned a remediation deadline and kept on the open list until it is fixed. Failed continuity tests under [EPS-11](#eps-11-payment-incident-detection-bcp-testing) enter the same list. Deficiency ratings and closures are write-restricted to the reviewer; the owner of the deficient process cannot close its own item.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Control review opened (`eps.control_review.opened`) | Review checklist (`policy_evidence.checklist` `from eps`), prior findings (`policy_finding.findings` `from eps/control_review`) | Review record (`eps.control_review.opened`) with its deadline set (`eps.control.review.due_at`) | Annually; also triggered by material system change |
| Control review completed (`eps.control_review.completed`) | Deficiencies found (`eps.control_review.deficiency_found`) | Review results (`eps.control_review.completed`), deficiency description (`eps.deficiency.description`), rating (`eps.deficiency.rating`) and updated open list (`eps.deficiency.open_list`) | Within 30 CD of review period close |
| Deficiency remediation opened (`eps.deficiency_remediation.opened`) | Deficiency description (`policy_finding.description` `from eps`), rating (`policy_finding.risk_rating` `from eps`) | Remediation plan (`eps.deficiency_remediation.opened`) with its deadline set (`eps.deficiency.remediation.due_at`) | Within 5 BD of deficiency identification |
| Deficiency fixed and confirmed | Evidence that the corrective action was completed and works | Updated open deficiency list (`eps.deficiency.open_list`) | Per remediation plan deadline `eps.deficiency.remediation.due_at` |

**ALERTS/METRICS:** Alert when `eps.control.review.due_at` or `eps.deficiency.remediation.due_at` passes without completion. Track open deficiencies by rating and age; target zero past due.

## EPS-04 — Management and Board Oversight {#eps-04-management-and-board-oversight}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), paragraphs III.A and III.F, calls for Board involvement in the security program and a report to the Board at least annually. The [FFIEC Management booklet](https://ithandbook.ffiec.gov/it-booklets/management/) describes the expected IT governance and audit oversight.

**SYSTEM BEHAVIOR:** The IT Committee meets quarterly and reviews the IT dashboard, the Deposit Operations dashboard and the Electronic Banking Summary. Management keeps the Electronic Banking Risk Assessment and the IT Risk Assessment current and prepares an IT Strategic Plan each year. An annual IT Audit reviews and tests controls and supervision. The Board receives periodic reports on what was done to assess and manage electronic banking risk. Audit findings and reports are write-restricted to audit personnel, who are independent of payment operations.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| IT Committee convened (`eps.it_committee.convened`) | Deposit Operations dashboard (`eps.dashboard.deposit_ops`), IT dashboard (`eps.dashboard.it`), Electronic Banking Summary (`policy_evidence.summary` `from eps`) | Committee minutes (`eps.it_committee_minutes.filed`) | Quarterly (internal: within 15 CD of quarter end) |
| IT Audit opened (`eps.it_audit.opened`) | Prior audit findings (`policy_finding.findings` `from eps/it_audit`) | Audit record (`eps.it_audit.opened`) with its deadline set (`eps.it.audit.due_at`) | Annually |
| IT Audit report issued (`eps.it_audit_report.issued`) | Completed fieldwork, findings and conclusions on controls and supervision | IT Audit report (`eps.it_audit_report.issued`) | Within 30 CD of audit fieldwork completion |
| Board report delivered (`eps.board_report.delivered`) | Changes to the risk assessment (`policy_decision.change_analysis` `from eps`), Electronic Banking Summary (`policy_evidence.summary` `from eps`) | Board report (`eps.board_report.delivered`) | Periodically; at least annually (internal: at each Board meeting where EPS is on agenda) |

**ALERTS/METRICS:** Alert when a quarter closes without filed IT Committee minutes within 15 CD, or when 12 months pass without a Board report or IT Audit. Target: four sets of minutes, one audit and at least one Board report each year.

## EPS-05 — Client Authentication Controls {#eps-05-client-authentication-controls}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), paragraph III.C.1.a, calls for access controls that authenticate and permit access only to authorized individuals; the [FFIEC Information Security booklet](https://ithandbook.ffiec.gov/it-booklets/information-security/) describes layered authentication matched to risk. For remote and mobile deposit, [Regulation CC §229.34(f)](https://www.ecfr.gov/current/title-12/section-229.34#p-229.34(f)) makes the accepting institution indemnify another institution for certain losses when the original check is also deposited, so the depositor's identity must be reliable.

**SYSTEM BEHAVIOR:** Every client-facing electronic banking service requires authentication, and its strength rises with the risk tier. Business online banking, including ACH and wire entry, uses a user ID and password or token, with tokens for higher-risk functions; IP and day/time restrictions are recommended. Business mobile access is off until the client requests it for a user. Retail online and mobile banking uses a user ID and password, challenge questions and mobile device registration, and bill pay/Zelle stays inactive until a new enrollment is verified. Remote deposit capture requires its own user ID and password. For business banking and remote deposit capture, only credit union employees may create users or change user rights unless the client has a Self-Administration agreement on file; then only the client's assigned users may do so. Repeated failures lock access. A client's card settings never override limits set by the credit union. Risk tiers and lockout thresholds are write-restricted to Deposit Operations.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Client challenged for more proof (`eps.auth.challenged`) | Challenge questions (`member_credential.security_questions`) | Challenge record (`eps.auth.challenged`) | Real-time |
| Access attempt decided (`eps.auth.decided`) | Credentials (`eps.auth.credentials`), device registration (`eps.auth.device_registered`), risk tier (`policy_party.risk_tier` `from eps`) | Allow or deny decision (`eps.auth.decided`) and updated failure count (`eps.auth.failure_count`) | Real-time |
| Failure threshold reached and access locked (`eps.auth_lockout.applied`) | Failure count (`policy_event.count` `from eps`), service (`policy_resource.resource_id` `from eps`) | Lockout record (`eps.auth_lockout.applied`) | Immediately upon threshold breach |
| Authenticated client applies a card setting (`eps.card_control.applied`) | Card (`policy_resource.resource_id` `from card`), client's chosen settings (`policy_obligation.protection` `from card`), credit union limits (`policy_obligation.limits` `from eps`) | Setting applied (`eps.card_control.applied`) and change logged (`eps.card_control.changed`) | Real-time |

**ALERTS/METRICS:** Alert on any access allowed after the failure threshold without a lockout; target zero. Track failure and lockout rates by service and risk tier.

## EPS-06 — Dual Control and Payment Limits {#eps-06-dual-control-and-payment-limits}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), paragraph III.C.1.e, identifies dual control and segregation of duties as safeguards. The [Nacha Operating Rules](https://www.nacha.org/rules) require originating institutions to set and monitor exposure limits for originators. Fedwire transfers are governed by [Regulation J, 12 CFR §210.25](https://www.ecfr.gov/current/title-12/section-210.25) and the [Federal Reserve Operating Circulars](https://www.frbservices.org/resources/rules-regulations/operating-circulars.html), and [UCC §4A-202](https://www.law.cornell.edu/ucc/4a/4a-202) ties responsibility for a payment order to a commercially reasonable security procedure. SWIFT messaging follows the [SWIFT Customer Security Programme](https://www.swift.com/myswift/customer-security-programme-csp).

**SYSTEM BEHAVIOR:** *ACH:* dual control is recommended, not required, for clients originating more than $50,000. The credit union assigns an exposure limit to each client not on a pre-fund model; user limits may be set below the client limit, and files may be restricted to predefined templates. *Client wires:* each wire needs dual control or an offline callback approval with a PIN and must use a predefined template; daily or periodic client limits and lower user limits may be assigned. *Internal wires:* two employees are required to originate, with a user ID, passcode and token for access and an additional PIN to release; the Fedwire platform also restricts access to registered IP addresses and set days and times. SWIFT carries messages only, and the funds move over Fedwire. *Other internal processes:* item processing and ACH returns require a user ID, password, token and Federal Reserve security certificate; debit card maintenance requires a user ID, PIN and token. The wire originator must be verified at submission, and the second approver must be a different person. A submitted, pending or reviewed status alone never authorizes release. Limits are write-restricted to the authorized approver, who cannot approve their own request.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| ACH transfer created (`ach_transfer.created`) | Amount (`policy_event.amount` `from ach_transfer`), client exposure limit (`policy_obligation.limit` `from eps/ach`), template restriction (`eps.client.ach_template_only`), originating user (`policy_party.actor_id` `from eps`) | Transfer record (`ach_transfer.created`) and limit and template check results (`ach_transfer.control_results`) | Before batch submission to network |
| Client limit change requested (`eps.client_limit_change.requested`) | Approver (`policy_party.approver_id` `from eps`), business justification (`policy_decision.justification` `from eps`) | Request logged (`eps.client_limit_change.requested`) and new limit recorded (`eps.client_limit.changed`) | Before new limit takes effect |
| Wire submitted (`wire_transfer.submitted`) | Daily wire limit (`policy_obligation.limit` `from eps/wire`), originator (`policy_party.actor_id` `from eps`), second approval (`policy_decision.approval` `from eps/wire`), amount (`policy_event.amount` `from wire_transfer`), beneficiary (`wire_transfer.beneficiary`) | Second approval recorded (`eps.wire.second_approval`) and wire submission logged (`wire_transfer.submitted`) | Before release to Fedwire/TSP |
| Wire release requested (`eps.wire_release.requested`) | Release PIN (`eps.wire.release_pin`), requesting IP address (`eps.wire_ip`) | IP address verified (`eps.wire_ip.verified`) and release request logged (`eps.wire_release.requested`) | Before wire is released to Fedwire |
| Positive pay exception awaiting a decision (`eps.pospay_exception.presented`) | Decision deadline (`policy_obligation.deadline_at` `from eps/pospay`), check issue file (`eps.pospay.issue_file`), presented item (`eps.pospay.presented_item`) | Exception logged (`eps.pospay_exception.presented`) and pay or return decision (`eps.pospay_exception.decided`) | Per client SLA; enforced by `eps.pospay.decision.due_at` |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before wire_transfer.submitted** Keep the opening prerequisite in place. Verify wire originator at submission.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert on any wire released without a second approval by a different person, any release request from an unregistered IP address, and any ACH batch over its limit; target zero for each. Track limit changes per client and clients originating more than $50,000 without dual control.

## EPS-07 — Electronic Fraud Protection {#eps-07-electronic-fraud-protection}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), paragraph III.C.1.f, calls for monitoring to detect attacks on member information systems. [Regulation E §1005.6](https://www.ecfr.gov/current/title-12/section-1005.6) limits a consumer's liability for unauthorized transfers and [§1005.11](https://www.ecfr.gov/current/title-12/section-1005.11) requires error resolution, so losses not prevented here can fall on the credit union.

**SYSTEM BEHAVIOR:** The credit union offers three tools and monitors fraud trends continually. *Check Positive Pay* matches presented checks to the client's issue file and lets the client decide exceptions. *Premium Positive Pay* adds ACH activity monitoring. *Card controls* let a client turn a debit card on or off, set limits and choose allowed transaction types; these settings never override the credit union's own limits or bypass card fraud monitoring. The periodic trend review checks whether the tools still fit the threats. Institution card limits and fraud-scoring settings are write-restricted to Deposit Operations.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Item fails to match and is shown to the client (`eps.pospay_exception.presented`) | Decision deadline (`policy_obligation.deadline_at` `from eps/pospay`), check issue file (`eps.pospay.issue_file`), presented item (`eps.pospay.presented_item`) | Exception shown to the client (`eps.pospay_exception.presented`) | Real-time upon item presentment |
| Exception decided (`eps.pospay_exception.decided`) | Client's pay or return instruction | Decision record (`eps.pospay_exception.decided`) | Per client SLA; enforced by `eps.pospay.decision.due_at` |
| Card setting applied with fraud monitoring active (`eps.card_control.applied`) | Card (`policy_resource.resource_id` `from card`), client's chosen settings (`policy_obligation.protection` `from card`), fraud score (`policy_decision.score` `from eps`), credit union limits (`policy_obligation.limits` `from eps`) | Setting applied (`eps.card_control.applied`) and change logged (`eps.card_control.changed`) | Real-time |
| Fraud trend review completed (`eps.fraud_trend_review.completed`) | Industry alerts (`policy_finding.alert` `from eps`), fraud loss data (`eps.fraud.loss_data`) | Trend review (`eps.fraud_trend_review.completed`) | Periodic; at least quarterly (internal SLA) |

**ALERTS/METRICS:** Alert on positive pay exceptions undecided at `eps.pospay.decision.due_at` and on any card setting that exceeds an institution limit; target zero for both. Track fraud losses by channel each quarter.

## EPS-08 — Vendor Due Diligence {#eps-08-vendor-due-diligence}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), paragraph III.D, calls for due diligence in selecting service providers, contractual safeguards, and monitoring that includes reviewing audits or equivalent evaluations.

**SYSTEM BEHAVIOR:** Vendors that design, implement or service payment technology go through due diligence each year. For hosting providers this includes reviewing the SOC 1 Type II and SOC 2 Type II reports, the controls the vendor expects the credit union to run itself, and the vendor's encryption requirements for data communications. Receiving a report does not complete the review. The Board and senior management remain responsible for vendor performance even though the work is outsourced. Vendor onboarding and general oversight follow the Third-Party Risk Policy. Due diligence conclusions are write-restricted to the assigned vendor reviewer.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual due diligence cycle opened (`eps.vendor_dd_cycle.opened`) | Encryption requirements (`policy_obligation.protection` `from eps`), vendor (`policy_party.party_id` `from eps`), SOC 1 deadline (`policy_obligation.deadline_at` `from eps/soc1`) | Cycle record (`eps.vendor_dd_cycle.opened`) with its deadline set (`eps.vendor.dd_due_at`) | Annually |
| SOC 1 Type II report received (`eps.vendor_soc1.received`) | Vendor (`policy_party.party_id` `from eps`), SOC 1 report (`policy_evidence.report` `from eps`) | Receipt logged (`eps.vendor_soc1.received`) | Upon receipt from vendor; at least annually |
| SOC 1 Type II report reviewed (`eps.vendor_soc1.reviewed`) | Controls expected of the credit union (`eps.vendor.cuec_list`), due diligence summary (`eps.vendor.dd_summary`), encryption requirements (`policy_obligation.protection` `from eps`) | SOC 1 review (`eps.vendor_soc1.reviewed`) and due diligence completed (`eps.vendor_dd.completed`) | Within 30 CD of report receipt; enforced by `eps.vendor.dd_due_at` |
| Vendor issue escalated (`eps.vendor_issue.escalated`) | Vendor (`policy_party.party_id` `from eps`), issue description (`policy_finding.description` `from eps/vendor`), severity (`policy_finding.severity` `from eps/vendor`) | Escalation record (`eps.vendor_issue.escalated`) and updated performance metrics (`eps.vendor.performance_metrics`) | Within 5 BD of issue identification |

**ALERTS/METRICS:** Alert when `eps.vendor.soc1_due_at`, `eps.vendor.dd_due_at` or `vendor.annual.review.due_at` passes without a completed review. Target: 100% of hosting providers with current SOC 1 and SOC 2 Type II reviews.

## EPS-09 — Training and Client Education {#eps-09-training-and-client-education}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), paragraph III.C.2, calls for training staff to implement the security program. The [FFIEC Information Security booklet](https://ithandbook.ffiec.gov/it-booklets/information-security/) describes training as a control and addresses customer awareness.

**SYSTEM BEHAVIOR:** *Employees:* staff in payment roles are assigned training at hire and every year. It covers technical coursework, industry conferences and working groups, and adherence to control standards. Management keeps trained backups for critical roles. *Clients:* training and a resource guide are provided at onboarding, with annual education and self-certification for the services where they apply; a client for whom annual education does not apply is recorded as such and needs no self-certification. Phishing and online-fraud messages go out periodically. Training completion records are write-restricted to the training administrator.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee hired into a payment role (`employee.hired`) | Hire date (`policy_party.hired_on` `from training_detail`), role (`policy_party.role` `from user`) | Training assignment (`training.assignment.created`) with its deadline set (`training.newhire_due_at`) | Within 30 CD of hire date (internal SLA; enforced by `training.newhire_due_at`) |
| Annual employee cycle opened (`eps.training_employee_cycle.opened`) | Employee training plan (`eps.training.employee_plan`) | Annual cycle opened (`eps.training_annual_cycle.opened`) and training assigned (`training.annual.assigned`) | Annually |
| Employee training completed (`eps.training_employee.completed`) | Assessment score (`policy_decision.score` `from training`) | Completion logged (`eps.training_employee.completed`) and training record updated (`training.completion.recorded`) | Per annual cycle deadline `training.annual_due_at` |
| Client enrolled (`eps.client.enrolled`) | Client contacts (`policy_party.contacts` `from eps`), whether annual education applies (`eps.client.education_applicable`), Self-Administration agreement (`eps.client.self_admin_agreement`) | Client training and resource guide delivered (`eps.training_client.delivered`) | At onboarding |
| Annual client cycle opened (`eps.training_annual_cycle.opened`) | Whether annual education applies (`eps.client.education_applicable`), self-certification form (`eps.training.self_cert_form`) | Self-certification deadline set (`eps.training.self_cert_due_at`) | Annually |
| Client self-certification completed (`eps.training_self_cert.completed`) | Completed self-certification form (`eps.training.self_cert_form`) | Self-certification record (`eps.training_self_cert.completed`) | Per annual cycle deadline `eps.training.self_cert_due_at` |
| Fraud-awareness message sent to clients (`eps.training_fraud_comm.sent`) | Current phishing and online-fraud guidance | Message sent (`eps.training_fraud_comm.sent`) and logged (`eps.training_fraud_comm.logged`) | Periodically (at least semi-annually; internal SLA) |

**ALERTS/METRICS:** Alert on training past `training.newhire_due_at` or `training.annual_due_at`, on overdue client self-certifications, and on any critical role without a trained backup. Target: 100% on-time employee completion and at least two fraud messages a year.

## EPS-10 — Pre-Deployment Testing {#eps-10-pre-deployment-testing}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), paragraph III.C.1.d, calls for procedures that keep system modifications consistent with the security program. The [FFIEC Retail Payment Systems booklet](https://ithandbook.ffiec.gov/it-booklets/retail-payment-systems/) sets the examination expectations for payment system operations.

**SYSTEM BEHAVIOR:** Before go-live, management confirms that new or changed equipment and systems work as intended and interoperate with existing technology. Vendors take part in the testing. Test results, open defects and any documented acceptance of remaining risk are recorded before deployment. An emergency deployment may proceed ahead of full testing only with an approved exception and a rollback plan already recorded. Every go-live is followed by a retrospective. Test sign-off and exception approval are write-restricted to people other than those who built the change.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Deployment scheduled (`eps.deployment.scheduled`) | Service (`policy_resource.resource_id` `from eps`), interoperability scope (`policy_obligation.scope` `from eps`), test plan (`policy_evidence.plan` `from eps`), vendor participation (`eps.vendor.test_participation`) | Deployment schedule (`eps.deployment.scheduled`) and test plan recorded (`eps.test.plan`) | Before testing begins |
| Test results recorded (`eps.test_results.recorded`) | Defects (`policy_finding.issue_details` `from eps`), test results (`policy_evidence.test_findings` `from eps`), acceptance of remaining risk (`policy_decision.acceptance` `from eps`), vendor participation (`eps.vendor.test_participation`) | Test results (`eps.test_results.recorded`) | Before deployment go-live |
| Emergency exception recorded (`eps.deployment.emergency_exception`) | Exception approval (`policy_decision.approval` `from eps`), rollback plan (`eps.change.rollback_plan`) | Emergency exception (`eps.deployment.emergency_exception`) | Before emergency deployment proceeds |
| Post-launch retrospective completed (`eps.test_retro.completed`) | Production performance and issues observed since go-live | Retrospective (`eps.test_retro.completed`) with its deadline recorded (`eps.test.retro_due_at`) | Within 10 BD of go-live; enforced by `eps.test.retro_due_at` |

**ALERTS/METRICS:** Alert on any go-live with neither recorded test results nor an approved emergency exception; target zero. Track emergency exceptions per quarter and retrospectives past `eps.test.retro_due_at`.

## EPS-11 — Payment-Incident Detection & BCP Testing {#eps-11-payment-incident-detection-bcp-testing}

**WHY (Reg cite):** [12 CFR §748.0(b)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)) and [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), paragraph III.C.1.g, call for a program to respond to unauthorized access to member information. The [FFIEC Business Continuity Management booklet](https://ithandbook.ffiec.gov/it-booklets/business-continuity-management/) sets the expectation for exercises and tests.

**SYSTEM BEHAVIOR:** The credit union keeps a business continuity plan, procedures and an incident response plan that cover electronic banking, and regularly tests key services against realistic scenarios. A payment incident is opened as soon as it is detected, with its severity, the affected service and whether a vendor is involved. The incident record feeds the reportability determination in [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification), which alone governs notice to NCUA and members; opening an incident does not decide whether it is reportable. Defects found in a continuity test are tracked under [EPS-03](#eps-03-internal-routines-and-control-reviews). Program detail sits in the Business Continuity Plan Policy. Any employee may report an incident; severity is write-restricted to incident response staff.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Payment incident detected (`eps.incident.detected`) | Severity (`policy_finding.severity` `from eps`), vendor link (`eps.incident.vendor_linked`), affected service (`policy_resource.resource_id` `from eps`), description (`policy_finding.description` `from incident`) | Payment incident opened (`eps.incident.opened`) and enterprise incident record created (`incident.created`) | Immediately upon detection |
| Continuity test scheduled (`eps.bcp_test.scheduled`) | Test scenario (`policy_evidence.scenario` `from eps`) | Test schedule (`eps.bcp_test.scheduled`) with its deadline set (`eps.bcp.test.due_at`) | Per BCP schedule; at least annually |
| Continuity test completed (`eps.bcp_test.completed`) | Defects found (`policy_finding.issue_details` `from eps`) | Test results (`eps.bcp_test.completed`) and any deficiency sent for remediation (`eps.control_review.deficiency_found`) | Within 10 BD of test execution |

**ALERTS/METRICS:** Alert on any detected payment incident without an opened record and on any key service past `eps.bcp.test.due_at`. Track time from detection to opening; target 100% of key services tested each year.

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

- **Policy owner and approver:** Patrick Wilson, Chief Compliance Officer. Governance of these controls is centralized with this role.
- **Risk assessment and procedures:** the Assistant Vice President of Deposit Operations is ultimately responsible for assessing electronic banking risks and implementing procedures to reduce them.
- **Required participants:** the IT Committee and the Enterprise Risk Management Committee.
- **Independent check:** audit personnel verify the internal control structure and each department's adherence to this policy.
- **Review cadence:** at least every 12 months, and sooner after a material change in payment services, vendors or law.
- **Handled in other policies:**
  - E-Commerce Policy: consumer online and mobile channel governance.
  - Information Security Policy: cybersecurity, encryption, intrusion and IT general controls.
  - Third-Party Risk Policy: vendor onboarding and ongoing oversight.
  - Enterprise Risk Management Policy: risk appetite, taxonomy and scoring.
  - Business Continuity Plan Policy: continuity and disaster recovery program detail.

| Role | Name | Signature | Date |
|---|---|---|---|
| Owner and Approver, Chief Compliance Officer | Patrick Wilson | ____________________ | ____________ |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **Version and dates.** No version, effective date or review date was supplied. The front-matter values are placeholders to confirm at approval.
- **Owner approves own policy.** The Chief Compliance Officer is the only listed approver. Confirm whether the Board must also adopt this policy, as the reference policy provides.
- **Accountability split.** The source notes centralize governance with the Chief Compliance Officer but make the Assistant Vice President of Deposit Operations "ultimately responsible" for risk assessment and procedures. This policy reads the first as policy ownership and the second as operational responsibility. Confirm.
- **EPS-02 is not in use.** The existing control list skips this number. It is left vacant so the other IDs stay stable; incident planning is in EPS-11.
- **Positive pay timing.** The same exception appears in EPS-06 with the client's decision deadline and in EPS-07 with real-time presentment. This policy reads them as two clocks: show the item at once, decide it within the client SLA. Confirm, and define the client SLA.
- **Regulation E error resolution has no control here.** The source notes do not ask for one. Confirm which policy owns investigation deadlines and provisional credit for ACH, debit card, bill pay and Zelle errors.
- **Deposit capture and bill pay limits.** The notes name these among the largest risk areas but give no deposit limits, duplicate-deposit checks, bill pay limits or lockbox controls. Regulation CC funds availability is also not covered. Confirm where these are set.
- **Thresholds to set.** The notes give no failed-login threshold, authentication risk-tier definitions, wire limits or ACH exposure limits.
- **ACH dual control is only recommended.** For clients originating more than $50,000 the notes recommend it and do not require it. Confirm this is acceptable given the risk ranking of ACH.
- **SOC 2 review.** The existing EPS-08 rows cover only SOC 1, while the notes require both reports. The SOC 2 row was added using the general vendor review event, which does not distinguish a SOC 2 review from other annual vendor reviews.
- **Evidence gaps.** No registered event fits preparing the annual IT Strategic Plan. The existing rows also do not separately evidence the IT Risk Assessment, a periodic refresh of the Electronic Banking Risk Assessment, wire callback as an alternative to dual control, day/time restrictions, or backup coverage for critical staff.
- **Write restrictions.** The notes do not assign most of the access restrictions stated in the controls. They were inferred from separation of duties and must be confirmed.
- **NCUA notice clock.** SC-01 is shared text and runs 72 hours from the credit union's determination. [12 CFR §748.1(c)](https://www.ecfr.gov/current/title-12/section-748.1#p-748.1(c)) runs from when the credit union reasonably believes a reportable incident occurred, or from a vendor's notice if sooner. Counsel should confirm the shared wording cannot delay notice.
- **Member notice standard.** SC-01 refers to misuse being "determined likely"; Appendix B also reaches misuse that is reasonably possible. Counsel should confirm the shared wording.
- **FFIEC sources.** The FFIEC E-Banking booklet and Authentication Guidance were suggested as authorities. Their current status and links were not confirmed, so this policy cites the Retail Payment Systems and Information Security booklets.
- **Private network rules.** Nacha, Federal Reserve operating circular and SWIFT requirements are cited generally. Confirm the current provisions and the credit union's participation in each network.
