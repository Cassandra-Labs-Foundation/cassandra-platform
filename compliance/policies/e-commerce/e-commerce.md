---
title: E-Commerce Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, E-Commerce, Online Banking, Mobile Banking, Authentication, Member Information Security]
---

## General Policy Statement {#general-policy-statement}

Pynthia Credit Union identifies, measures, monitors, and controls the risks of offering online and mobile banking over public networks. This policy covers the member-facing channel: what is offered online, how members enroll and authenticate, and the preventive, detective, and recovery controls that surround those services. It applies to the hardware, software, and telecommunication systems that let members view information and conduct transactions, including those run by core and e-commerce vendors such as Fiserv. No member receives online access before identity is verified, no sensitive data travels unencrypted, and no suspected breach goes unreported to management.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| E-commerce risk assessment | Annual assessment falls due → `ecommerce.risk.assessment.due` | Annually minimum | Threats, control register, control changes | [EC-01](#ec-01-risk-assessment-and-annual-policy-approval) |
| Board policy approval | Board review begins → `policy.board_review.started` | Annually, before the annual Board meeting | Policy version, findings, regulatory changes | [EC-01](#ec-01-risk-assessment-and-annual-policy-approval) |
| Access removal | Employee separates or changes role → `access.deprovisioned` | Immediately on separation or role change | User, role, access removed | [EC-02](#ec-02-network-application-and-data-access-controls) |
| Access grant | User approved for access → `access.granted` | Before system access is enabled (internal: same business day) | Identity, manager approval, entitlements | [EC-02](#ec-02-network-application-and-data-access-controls) |
| Enrollment decision | Applicant identity and member number checked → `ecommerce.enrollment.verified` | Before credentials issued (internal: same business day in person; 2 BD by mail or electronic) | Identity evidence, member-number match | [EC-03](#ec-03-member-enrollment-and-authentication) |
| Enrollment confirmation | Credentials issued → `ecommerce.credentials.issued` | Immediately upon approval | Email confirmation of access | [EC-03](#ec-03-member-enrollment-and-authentication) |
| Temporary password change | Credentials issued → `ecommerce.credentials.issued` | On first access | Member-selected password | [EC-04](#ec-04-member-password-standards) |
| Annual password change | Password reaches one year → `member_credential.expiry.due` | Annually from last password set date | New compliant password | [EC-04](#ec-04-member-password-standards) |
| Independent firewall review | Annual review falls due → `firewall.independent.review.due` | Annually | Intrusion-risk review and test report | [EC-05](#ec-05-firewall-management-and-independent-review) |
| TLS and certificate test | Annual test falls due → `tls.assessment.due` | Annually | Test rating, cipher suite, certificate status | [EC-06](#ec-06-encryption-and-tls-certificate-management) |
| Certificate renewal | Certificate nears expiry → `tls.certificate.expiry.due` | Before expiry (internal: 30 days prior) | Renewed certificate | [EC-06](#ec-06-encryption-and-tls-certificate-management) |
| Repudiation claim | Member denies a transaction → `ecommerce.repudiation_claim.received` | Internal: 5 BD | Audit trail, claimant match, decision | [EC-07](#ec-07-transaction-verification-and-audit-trails) |
| Virus remediation | Virus detected and cleaned → `antivirus.remediated` | Real-time on detection; internal: 4 hours for critical | Detection, signature, remediation | [EC-08](#ec-08-virus-protection) |
| Critical security alert | Alert awaits review → `siem.alert.review.due_at` | Internal: critical alerts within 1 hour | Alert detail and disposition | [EC-09](#ec-09-security-monitoring-penetration-testing-and-intrusion-detection) |
| Penetration test | Engagement falls due → `pentest.engagement_due` | Annually or per engagement schedule | Scope, results, recommendations | [EC-09](#ec-09-security-monitoring-penetration-testing-and-intrusion-detection) |
| Intrusion trend report | Quarterly review falls due → `incident_trend.review.due` | Quarterly | Trend analysis of the incident database | [EC-09](#ec-09-security-monitoring-penetration-testing-and-intrusion-detection) |
| Business impact analysis | Annual update falls due → `bia.annual.update.due` | Annually | Criticality ranking and member impact | [EC-11](#ec-11-contingency-planning-and-business-continuity) |
| Vendor recovery confirmation | Provider confirms arrangements → `vendor.dr.confirmed` | Annually | Recovery plan and test results | [EC-11](#ec-11-contingency-planning-and-business-continuity) |
| New-hire training | Employee hired → `employee.hired` | Within onboarding window | Role curriculum | [EC-12](#ec-12-expertise-and-training) |
| Annual training | Annual cycle falls due → `training.annual_due` | Annually | Refreshed assignments and needs | [EC-12](#ec-12-expertise-and-training) |
| Incident escalation to management | Unauthorized act or user detected → `incident.detected` | Immediately on detection | Source, initial scope, severity | [EC-13](#ec-13-breach-detection-liability-assessment-external-comms-gating) |
| Damage and liability assessment | Assessment completed → `incident.assessment.completed` | Internal: within 24 hours of detection | Data scope, member impact, legal review | [EC-13](#ec-13-breach-detection-liability-assessment-external-comms-gating) |
| First-hour response | Incident declared → `incident.declared` | Immediately upon declaration | First-hour checklist and role assignments | [SC-03](#sc-03-enterprise-incident-declaration-first-hour-response) |
| First situation report | First-hour checklist completed → `incident.first_hour.completed` | 30 minutes after declaration | Sitrep v1 | [SC-03](#sc-03-enterprise-incident-declaration-first-hour-response) |
| Ongoing situation reports | Sitrep issued → `sitrep.issued` | Every 30–60 minutes until stabilized | Status, actions, next steps | [SC-03](#sc-03-enterprise-incident-declaration-first-hour-response) |
| NCUA notification | Reportable incident determined → `incident.reportability_determination` | 72 hours of determination | NCUA notice | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |
| Member notification | Member impact confirmed → `incident.member_impact.confirmed` | Without unreasonable delay per Appendix B | Member notice | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |

## EC-01 — Risk Assessment and Annual Policy Approval {#ec-01-risk-assessment-and-annual-policy-approval}

**WHY (Reg cite):** [12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0) requires a written security program, and [Part 748, Appendix A](https://www.law.cornell.edu/cfr/text/12/appendix-A_to_part_748), sections III.A and III.B, calls for Board approval and an assessment of threats to member information. [15 U.S.C. §6801(b)](https://www.law.cornell.edu/uscode/text/15/6801) sets the underlying duty to protect the security, confidentiality, and integrity of member records; the [FFIEC E-Banking booklet](https://ithandbook.ffiec.gov/it-booklets/e-banking/) describes risk management for online channels.

**SYSTEM BEHAVIOR:** At least once a year, Compliance, IT, Information Security, and Deposit Operations assess the e-commerce channel for risks to data integrity, member privacy, and system security. The assessment covers malicious attacks, viruses, employee misuse of sensitive information, hardware or software failure, disasters, and account access by another person. It tests whether controls protect critical data end to end and records any control to be added or changed. The Board reviews and approves this written policy at least annually, using open findings and regulatory changes. A material change in technology, services, or vendor arrangements is considered at the next review or sooner if the Chief Compliance Officer calls for one. Risk-assessment conclusions and policy versions are write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual e-commerce risk assessment falls due (`ecommerce.risk.assessment.due`) | Register of current controls (`policy_evidence.register` `from control`), assessment due date (`policy_obligation.deadline_on` `from ecommerce`) | Completed risk assessment with control changes (`ecommerce.risk_assessment.completed`) | Annually minimum (internal: per risk-assessment schedule; enforced by `ecommerce.risk.assessment.due`) |
| Annual Board review of this policy begins (`policy.board_review.started`) | Open findings (`policy_finding.description` `from finding`), policy version under review (`policy_evidence.revision` `from policy`), analysis of regulatory changes (`policy_decision.change_analysis` `from regulatory`) | Board approval (`policy.board.approved`), approval date (`policy.board_approved_at`), approved version (`policy.document_version`) | Annually (internal: prior to annual Board meeting; enforced by `policy.review.due_at`) |

**ALERTS/METRICS:** Alert fires if either annual deadline passes without its completion event. Target: zero overdue risk assessments and zero days operating under a policy version whose Board review has lapsed.

## EC-02 — Network, Application, and Data Access Controls {#ec-02-network-application-and-data-access-controls}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.law.cornell.edu/cfr/text/12/appendix-A_to_part_748), section III.C.1, lists access controls on member information systems and physical access restrictions among the measures a credit union must consider and adopt where appropriate. The [FFIEC Information Security booklet](https://ithandbook.ffiec.gov/it-booklets/information-security/) describes user access administration and periodic access review.

**SYSTEM BEHAVIOR:** Each user's right to reach the network, applications, and data is verified before access and enforced on every use. Enforcement relies on unique user IDs, regularly updated passwords, a locked computer room, anti-virus software, firewalls, and monitoring software. Employees receive only the access their job requires, and access ends immediately when they leave or change roles. Entry to the computer room requires approval and a stated purpose, and each visit is logged. Member security questions are set by the member and handled under [EC-03](#ec-03-member-enrollment-and-authentication). Entitlements are write-restricted to IT and Information Security, and users cannot approve their own access.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Person requests entry to the computer room or another restricted area | Access approval (`policy_decision.approval` `from facility`), visit purpose (`policy_decision.purpose` `from facility`), visitor identity (`policy_party.identity` `from facility`) | Visitor log entry (`facility.visitor.logged`) | At time of access |
| User approved for system access (`access.granted`) | Verified user identity (`policy_party.identity` `from access`), manager approval (`policy_decision.approval` `from access`), role entitlements (`access.role_entitlements`) | Role-based access granted (`access.role.granted`) | Before system access is enabled (internal: same business day) |
| Employee separates or changes role and access is withdrawn (`access.deprovisioned`) | Termination record (`employee.terminated`), user ID (`policy_party.party_id` `from user`), user role (`policy_party.role` `from user`) | Access removal record (`access.deprovisioned`) | Immediately on separation or role change (enforced by `access.deprovision.due_at`) |
| Periodic access review falls due (`access.review.due_at`) | Last review date (`policy_event.observed_at` `from access`), role entitlements (`access.role_entitlements`), current user list (`access.user_roster`) | Reviewer attestation (`access.review_attestation`), completed review (`access_review.completed`) | Periodically per internal schedule (enforced by `access.review.due_at`) |

**ALERTS/METRICS:** Alert fires when a separated employee still has active access or an access review is overdue. Target: zero active accounts for separated employees, zero access grants without manager approval, and 100% of access reviews completed on schedule.

## EC-03 — Member Enrollment and Authentication {#ec-03-member-enrollment-and-authentication}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.law.cornell.edu/cfr/text/12/appendix-A_to_part_748), section III.C.1.a, addresses controls that authenticate and permit access only to authorized individuals. The [2021 FFIEC authentication guidance](https://www.ffiec.gov/guidance/Authentication-and-Access-to-Financial-Institution-Services-and-Systems.pdf) sets expectations for risk-based authentication and layered security.

**SYSTEM BEHAVIOR:** The credit union identifies the member before issuing any access code or password. An applicant supplies the related account numbers and submits the application electronically, in person, or by mail. Electronic submission starts the process but never completes it: access is granted only after the credit union verifies both identity and member number. If either check fails, enrollment is denied and no credentials are issued. An approved member receives an email confirming access. Identity is authenticated on every access attempt, and repeated failures lock the credential. Enrollment decisions are write-restricted to Deposit Operations; no one outside the authentication system can read stored passwords.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Enrollment application received (`ecommerce.enrollment.received`) | Applicant's stated identity (`policy_party.identity` `from enrollment`), submission channel (`policy_event.channel` `from enrollment`), identity evidence with related account numbers (`enrollment.identity_evidence`) | Application logged for verification (`ecommerce.enrollment.submitted`) | Immediately on receipt |
| Applicant identity and member number checked (`ecommerce.enrollment.verified`) | Identity evidence (`enrollment.identity_evidence`), member-number match (`policy_decision.eligibility_match` `from enrollment`) | Enrollment approval (`ecommerce.enrollment.approved`), verification result (`verification.completed`), or denial (`verification.denied`) | Before credentials issued (internal: same business day for in-person; within 2 BD for mail/electronic) |
| Access code and password issued (`ecommerce.credentials.issued`) | Member email address (`entity.email`), temporary password (`member_credential.temp_password`) | Email confirmation (`ecommerce.enrollment_confirmation.sent`), credential record (`member_credential.issued`) | Immediately upon approval |
| Member login attempt fails (`ecommerce.login.failed`) | Login ID (`policy_party.credential_id` `from member_credential`), stored password hash (`member_credential.password_hash`), security questions (`member_credential.security_questions`) | Audit-trail entry (`ecommerce.audit_trail.recorded`), credential lock when the failure limit is reached (`ecommerce.credential.locked`), lockout record (`ecommerce.lockout.recorded`) | Real-time on each access attempt |

**ALERTS/METRICS:** Alert fires if credentials are issued without a prior enrollment approval, or if verification exceeds its internal deadline. Track lockouts per day and failed-login rate for unusual spikes. Target: zero credentials issued before verification and 100% of approvals followed by an email confirmation.

## EC-04 — Member Password Standards {#ec-04-member-password-standards}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.law.cornell.edu/cfr/text/12/appendix-A_to_part_748), section III.C.1.a, addresses authentication and access controls on member information systems. The [2021 FFIEC authentication guidance](https://www.ffiec.gov/guidance/Authentication-and-Access-to-Financial-Institution-Services-and-Systems.pdf) treats passwords as one layer of a risk-based authentication program.

**SYSTEM BEHAVIOR:** When a member does not request a password, the system assigns a randomly generated eight-character temporary password. The member must change it on first access and at least annually after that; account functions stay blocked until the first change is complete. The system rejects any new password that fails one of these core-vendor (Fiserv) rules:

- 8 to 32 characters, with no space at the beginning or end.
- At least one upper-case letter, one lower-case letter, and one number or special character. Allowed special characters are `!`, `#`, `$`, `%`, `_`, and `-`.
- No first name, last name, or Login ID.
- No use of "Fiserv" or "password".
- No reuse of any of the prior 5 passwords.

If Fiserv changes its rules, the stricter rule applies until this policy is updated. Password rules are write-restricted to IT, and staff can issue a temporary password but cannot view a member's chosen one.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Temporary password issued (`member_credential.temp_password.issued`) | Login ID (`policy_party.credential_id` `from member_credential`) | Temporary flag set (`member_credential.is_temporary`), credential record (`member_credential.issued`) | At credential issuance |
| Member first signs in with issued credentials (`ecommerce.credentials.issued`) | Temporary-password flag (`member_credential.is_temporary`), member's new password (`member_credential.new_password`) | Temporary flag cleared (`member_credential.is_temporary`), password changed (`member_credential.password.changed`), set date recorded (`member_credential.password_set_at`) | On first access (system blocks account functions until change is complete) |
| Member submits a new password for the complexity and reuse check | Login ID (`policy_party.credential_id` `from member_credential`), proposed password (`member_credential.new_password`), stored password hash (`member_credential.password_hash`) | Pass or reject result in the audit trail (`ecommerce.audit_trail.recorded`) | Real-time at point of change |
| Password reaches its annual change date (`member_credential.expiry.due`) | Login ID (`policy_party.credential_id` `from member_credential`), last password set date (`policy_event.activity_date` `from member_credential`) | Password changed (`member_credential.password.changed`) | Annually from last password set date (enforced by `member_credential.expiry.due`) |

**ALERTS/METRICS:** Alert fires if an account function runs while the temporary flag is set, or if a password older than one year is still accepted. Target: zero of each, and zero accepted passwords that break a complexity rule.

## EC-05 — Firewall Management and Independent Review {#ec-05-firewall-management-and-independent-review}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.law.cornell.edu/cfr/text/12/appendix-A_to_part_748), section III.C.1.d, addresses keeping system changes consistent with the security program, and section III.C.3 calls for regular testing of key controls by independent parties. The [FFIEC Information Security booklet](https://ithandbook.ffiec.gov/it-booklets/information-security/) describes network perimeter controls.

**SYSTEM BEHAVIOR:** Hardware and software firewalls protect every connection point between internal and external networks, blocking unwanted communication in both directions and passing acceptable traffic. IT reviews and tests the firewalls periodically. Once a year an independent provider reviews and tests them for intrusion risk; that provider must not have configured or operated the firewalls. A firewall change needs a documented request, risk rating, rollback plan, and approval before it is made. Firewall rules are write-restricted to authorized IT network staff.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Firewall rule or configuration change requested | Approver (`policy_party.approver_id` `from change`), change request (`policy_decision.request` `from change`), risk rating (`policy_finding.risk_rating` `from change`), rollback plan (`change.rollback_plan`) | Change-board decision (`change.cab_decision.recorded`), completed change (`change.completed`) | Per change management process (CAB review enforced by `change.cab.review.due_at`) |
| Periodic internal firewall review falls due (`firewall.review.due`) | Current firewall rules, configuration, and prior review results | Completed review and test (`firewall.review.completed`) | Per internal security calendar (enforced by `firewall.review.due`) |
| Annual independent review falls due (`firewall.independent.review.due`) | Evidence of provider independence (`pentest.independence`), test scope (`policy_obligation.scope` `from pentest`) | Completed independent review (`firewall.independent_review.completed`), intrusion-risk test report (`pentest.report.issued`) | Annually (enforced by `firewall.independent.review.due`) |

**ALERTS/METRICS:** Alert fires when an internal or independent review is overdue, or when a firewall change completes without a recorded change-board decision. Target: zero unapproved firewall changes and zero overdue reviews.

## EC-06 — Encryption and TLS Certificate Management {#ec-06-encryption-and-tls-certificate-management}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.law.cornell.edu/cfr/text/12/appendix-A_to_part_748), section III.C.1.c, addresses encryption of electronic member information in transit and in storage. [15 U.S.C. §6801(b)](https://www.law.cornell.edu/uscode/text/15/6801) requires safeguards against unauthorized access to member records.

**SYSTEM BEHAVIOR:** All e-commerce communications, and every transmission of sensitive or critical data, use TLS with a current certificate and current ciphers. IT tests the certificate and TLS protocol at least yearly with a recognized tool such as Qualys SSL Labs and keeps the results on file. Certificates are renewed before they expire. Changes to encryption settings follow change management, and an emergency change still needs a named approver and a documented reason. Encryption settings and private keys are restricted to authorized IT staff.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual TLS and certificate test falls due (`tls.assessment.due`) | Certificate expiry date (`policy_obligation.expires_at` `from tls`), cipher suite in use (`tls.cipher_suite`) | Completed test (`tls.assessment.completed`), security rating (`tls.test_rating`) | Annually (enforced by `tls.assessment.due`) |
| Certificate approaches expiry (`tls.certificate.expiry.due`) | Certificate expiry date (`policy_obligation.expires_at` `from tls`) | Renewed certificate (`tls.certificate.renewed`) | Before expiry (internal: 30 days prior; enforced by `tls.certificate.expiry.due`) |
| Change to encryption settings, protocol, or ciphers requested | Approver (`policy_party.approver_id` `from change`), emergency reason where one applies (`policy_decision.exception_reason` `from change`), change request (`policy_decision.request` `from change`) | Completed change (`change.completed`), audit-trail entry (`ecommerce.audit_trail.recorded`) | Per change management process |

**ALERTS/METRICS:** Alert fires 30 days before certificate expiry if no renewal is logged, and when the annual test is overdue. Target: zero expired certificates in production, zero unencrypted e-commerce sessions, and no drop in the annual test rating.

## EC-07 — Transaction Verification and Audit Trails {#ec-07-transaction-verification-and-audit-trails}

**WHY (Reg cite):** [15 U.S.C. §7001](https://www.law.cornell.edu/uscode/text/15/7001) gives electronic records and signatures legal effect and sets consent rules for electronic disclosures. [12 CFR §1005.11](https://www.ecfr.gov/current/title-12/section-1005.11) governs error resolution for electronic fund transfers, and [12 CFR §1005.6](https://www.ecfr.gov/current/title-12/section-1005.6) limits member liability for unauthorized transfers.

**SYSTEM BEHAVIOR:** Member e-commerce agreements define what counts as a valid and authentic electronic communication and state that both parties intend to be bound by communications that follow those procedures. The member and the initiator are authenticated at initiation, before the transaction is written to the audit trail. When a member denies a transaction, the claim is logged at once, but it is not decided until the claimant is matched to the original transaction. A review marked complete is not enough on its own to decide the claim. A claim that alleges an unauthorized or incorrect electronic fund transfer is also an error notice under Regulation E; its investigation and credit deadlines run separately under the Electronic Payment Systems Policy and are not extended by this control. Audit-trail entries cannot be edited or deleted, and read access is limited to Compliance, Deposit Operations, and Information Security.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Member initiates an online transaction (`ecommerce.transaction.initiated`) | Member ID (`policy_party.party_id` `from member`), amount (`policy_event.amount` `from transaction`), initiating party (`policy_party.initiator` `from transaction`), transaction type (`transaction.type`) | Audit-trail entry identifying the parties (`ecommerce.audit_trail.recorded`) | Real-time at transaction initiation |
| Member claims not to have authorized a transaction (`ecommerce.repudiation_claim.received`) | Original audit-trail entry (`ecommerce.audit_trail.recorded`), claimant's member ID (`policy_party.party_id` `from member`) | Reviewed claim with decision (`ecommerce.repudiation.reviewed`) | Within internal SLA for dispute response (internal: 5 BD) |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before ecommerce.audit_trail.recorded** Keep the opening prerequisite in place. Authenticate member and initiator at initiation.
- **Before ecommerce.repudiation.reviewed** Log claim. Match claimant to original transaction before decision.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert fires when a transaction has no matching audit-trail entry or a repudiation claim passes 5 business days without a decision. Target: 100% of online transactions with an audit-trail entry identifying the initiator, and zero overdue claims.

## EC-08 — Virus Protection {#ec-08-virus-protection}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.law.cornell.edu/cfr/text/12/appendix-A_to_part_748), section III.C.1.f, addresses monitoring to detect actual and attempted attacks on member information systems, and section III.C.2 calls for staff training. The [FFIEC Information Security booklet](https://ithandbook.ffiec.gov/it-booklets/information-security/) describes malware mitigation.

**SYSTEM BEHAVIOR:** A credit-union-wide program prevents, detects, and removes viruses. It combines end-user policies, training and awareness under [EC-12](#ec-12-expertise-and-training), anti-virus tools with current definitions, and enforcement when staff do not follow the rules. Detections are isolated and cleaned, and Information Security reviews the logs on its calendar. A detection that shows unauthorized access to member information is also handled under [EC-13](#ec-13-breach-detection-liability-assessment-external-comms-gating). Only IT can disable or reconfigure anti-virus tools; end users cannot.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Virus detected and cleaned (`antivirus.remediated`) | Definitions version (`policy_evidence.revision` `from antivirus`), detection record (`policy_finding.alert` `from antivirus`), virus signature (`antivirus.signature`) | Remediation record (`antivirus.remediated`) | Real-time on detection; remediation within internal SLA (internal: 4 hours for critical) |
| Anti-virus log review falls due (`antivirus.log.review.due`) | Definitions version (`policy_evidence.revision` `from antivirus`), detection records (`policy_finding.alert` `from antivirus`) | Completed log review (`antivirus.log_review.completed`) | Per internal security calendar (enforced by `antivirus.log.review.due`) |

**ALERTS/METRICS:** Alert fires when a critical detection is open for more than 4 hours, a device runs outdated definitions, or a log review is overdue. Target: 100% of critical detections cleaned within 4 hours.

## EC-09 — Security Monitoring, Penetration Testing, and Intrusion Detection {#ec-09-security-monitoring-penetration-testing-and-intrusion-detection}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.law.cornell.edu/cfr/text/12/appendix-A_to_part_748), section III.C.1.f, addresses monitoring systems that detect attacks and intrusions, and section III.C.3 calls for regular control testing by independent parties. The [FFIEC Information Security booklet](https://ithandbook.ffiec.gov/it-booklets/information-security/) describes threat monitoring and penetration testing.

**SYSTEM BEHAVIOR:** Monitoring tools identify vulnerabilities and detect intrusions by outsiders or staff in real time. A security operations center watches the channel 24 hours a day, 7 days a week. Transaction and audit logs are produced in real time, and suspicious connections are terminated or sent to the responsible staff. A bonded outside firm that specializes in financial institutions performs penetration tests, reports results, and recommends remediation; confirmed weaknesses are fixed on a schedule set by severity. Intrusions and attempts are kept in an incident database for trend analysis. A passed test does not prove the channel is secure, so monitoring continues regardless of results. Alert dispositions are write-restricted to Information Security and the security operations center.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Intrusion or attempt detected (`intrusion.detected`) | Detection source (`policy_finding.source` `from incident`), severity (`policy_finding.severity` `from intrusion`) | Incident-database entry (`incident.created`), response taken, including any terminated connection (`intrusion.response.recorded`) | Real-time (automated detection and logging) |
| Security alert awaits review (`siem.alert.review.due_at`) | Critical-alert flag (`siem.alert_critical`), alert detail (`siem.alert_detail`), list of monitored sources (`siem.source_inventory`) | Alert disposition (`siem.alert.disposed`) | Within internal SLA (internal: critical alerts within 1 hour; enforced by `siem.alert.review.due_at`) |
| Penetration test falls due (`pentest.engagement_due`) | Evidence of firm independence (`pentest.independence`), test scope (`policy_obligation.scope` `from pentest`) | Test report issued (`pentest.report.issued`), report received by the credit union (`pentest.report.received`) | Annually or per engagement schedule (enforced by `pentest.engagement_due`) |
| Vulnerability found by monitoring or testing | Remediation plan (`vuln.remediation_plan`), severity (`policy_finding.severity` `from vuln`) | Confirmed finding (`vuln.finding.confirmed`), completed fix (`vuln.remediated`) | Per finding severity SLA (enforced by `vuln.remediation.due_at`) |
| Quarterly intrusion trend review falls due (`incident_trend.review.due`) | Incident timelines (`incident.timeline`) | Trend report (`incident_trend.report.issued`) | Quarterly (internal cadence) |

**ALERTS/METRICS:** Alert fires when a critical alert is undisposed after 1 hour, a monitored source stops reporting, or a vulnerability passes its remediation date. Target: 100% of critical alerts disposed within 1 hour, zero overdue critical vulnerabilities, and no gap in 24/7 monitoring coverage.

## EC-11 — Contingency Planning and Business Continuity {#ec-11-contingency-planning-and-business-continuity}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.law.cornell.edu/cfr/text/12/appendix-A_to_part_748), section III.C.1.h, addresses protection of member information against environmental hazards and technological failures, and section III.D covers oversight of service providers. The [FFIEC Business Continuity Management booklet](https://ithandbook.ffiec.gov/it-booklets/business-continuity-management/) describes business impact analysis, recovery planning, and exercises.

**SYSTEM BEHAVIOR:** Every e-commerce system is included in the credit union's overall contingency and business-continuity planning. The recovery plan rests on a business impact analysis that ranks functions and systems so the most critical are restored first. The credit union confirms each year that its core processor and e-commerce provider have workable disaster-recovery arrangements, using their plans and test results. Exercises test recovery, and any gap leads to a corrective plan. Detailed recovery procedures and recovery-time targets are kept in the Business Continuity Plan Policy. Criticality rankings are write-restricted to the business-continuity lead and IT.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual business impact analysis update falls due (`bia.annual.update.due`) | Criticality ranking (`policy_resource.criticality` `from bia`), member impact (`policy_finding.description_of_impact` `from bia`), review date (`bia.review.due`) | Certified analysis (`bia.certified`), updated analysis (`bia.updated`) | Annually (enforced by `bia.annual.update.due`) |
| Vendor disaster-recovery arrangements confirmed (`vendor.dr.confirmed`) | Attestation due date (`policy_obligation.deadline_on` `from vendor`), vendor recovery plan (`vendor.dr_plan`), vendor test results (`vendor.dr_test_results`) | Confirmation record (`vendor.dr.confirmed`) | Annually (enforced by `vendor.dr.attestation.due`) |
| Recovery exercise completed (`drill.completed`) | Exercise objectives (`drill.objectives`), participants (`policy_evidence.roster` `from drill`) | After-action report (`drill.aar.published`), exercise record (`drill.completed`), corrective plan (`drill.corrective_plan.opened`) | Per BCP exercise schedule (enforced by `dr.exercise.due_at`) |

**ALERTS/METRICS:** Alert fires when the impact analysis, a vendor confirmation, or a scheduled exercise is overdue. Target: 100% of e-commerce systems ranked in the current analysis and 100% of core and e-commerce providers confirmed each year.

## EC-12 — Expertise and Training {#ec-12-expertise-and-training}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.law.cornell.edu/cfr/text/12/appendix-A_to_part_748), section III.C.2, calls for training staff to carry out the information security program. The [FFIEC Information Security booklet](https://ithandbook.ffiec.gov/it-booklets/information-security/) describes security training suited to each role.

**SYSTEM BEHAVIOR:** Management assesses whether the staff who develop, operate, and support e-commerce systems have the skills and numbers the work requires. New hires receive training for their role, and needs are reassessed every year to keep pace with changes in technology and personnel. Additional training is assigned where a gap is found. Fiserv supplies software development and support, but reliance on a vendor does not remove the need for staff who can oversee the service. Training assignments are write-restricted to department managers and Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee hired into an e-commerce role (`employee.hired`) | Required curriculum (`policy_evidence.curriculum` `from training`), hire date (`policy_party.hired_on` `from training_detail`), role (`policy_party.role` `from user`) | Training assignment (`training.assignment.created`) | Within onboarding window (enforced by `training.newhire_due_at`) |
| Annual training and needs reassessment falls due (`training.annual_due`) | New hires (`employee.hired`), separations (`employee.separated`), completion status (`training.completion_status`) | Updated training assignments (`training.assignment.created`) | Annually (enforced by `training.annual_due_at`) |
| Employee completes assigned training (`training.completed`) | Assessment score (`policy_decision.score` `from training`), assigned employee (`policy_party.owner_id` `from training`), module (`training.module_id`) | Completion record (`training.completion.recorded`) | Per assignment due date (enforced by `training.completion.due_at`) |

**ALERTS/METRICS:** Alert fires when an assignment passes its due date without a completion record. Target: 100% on-time completion for new-hire and annual training, and zero years without a needs reassessment.

## EC-13 — Breach Detection, Liability Assessment & External Comms Gating {#ec-13-breach-detection-liability-assessment-external-comms-gating}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.law.cornell.edu/cfr/text/12/appendix-A_to_part_748), section III.C.1.g, addresses response programs for suspected unauthorized access to member information systems. [Part 748, Appendix B](https://www.law.cornell.edu/cfr/text/12/appendix-B_to_part_748) describes assessing the nature and scope of an incident and identifying the member information involved.

**SYSTEM BEHAVIOR:** When an unauthorized act or user is detected in an e-commerce system, management is notified immediately of the known cause and scope, and the incident is recorded and declared. Within 24 hours of detection, the credit union determines the extent of damage or disclosure and its potential legal liability, with legal review. That assessment feeds the reportability determination in [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification); it does not itself make the determination or delay it. Enterprise incident declaration and first-hour mechanics proceed per [SC-03](#sc-03-enterprise-incident-declaration-first-hour-response), embedded below. Only designated individuals may communicate with members, law enforcement, regulators, or the media, and they work from a prepared holding statement and the incident communications plan. Every other employee refers inquiries to them. The liability assessment is restricted to Compliance and Legal, and external-communication records are write-restricted to the designated individuals.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Unauthorized act or user detected (`incident.detected`) | Detection source (`policy_finding.source` `from incident`), initial scope (`incident.scope_initial`), severity (`policy_finding.severity` `from incident`) | Incident record and management notice (`incident.created`), incident declaration (`incident.declared`) | Immediately on detection |
| Damage and legal-liability assessment completed (`incident.assessment.completed`) | Data involved (`incident.data_scope`), known facts (`incident.facts`), legal review (`policy_decision.legal_review` `from incident`), member impact (`policy_finding.description_of_impact` `from incident`) | Completed assessment (`incident.assessment.completed`), input to the reportability decision (`incident.reportability_assessment`) | Within internal SLA (internal: within 24 hours of detection) |
| Designated spokesperson begins external communications (`incident.external_comms.started`) | Holding statement (`policy_event.statement` `from comms`), communications plan (`incident.comms_plan`) | Record of each external communication (`incident.external_comms.recorded`) | Per response plan timeline |

**ALERTS/METRICS:** Alert fires if a detected incident has no declaration, or if the assessment is not complete 24 hours after detection. Target: 100% of assessments complete within 24 hours and zero external communications by anyone other than a designated individual.

## SC-03 — Enterprise Incident Declaration & First-Hour Response {#sc-03-enterprise-incident-declaration-first-hour-response}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) requires a defined incident response process including declaration, containment, and communication; [FFIEC Business Continuity Management guidance](https://ithandbook.ffiec.gov/it-booklets/business-continuity-management/) requires a structured first-hour checklist and regular situation reporting. Documented declaration authority and initial actions are supervisory expectations. This control implements the enterprise incident declaration and initial-response mechanics defined in [BC-06 — Incident Declaration and Initial Actions](../business-continuity-plan/business-continuity-plan.md#bc-06-incident-declaration-and-initial-actions), which is the authoritative source for IMT roles, sitrep cadence, and incident stabilization.

**SYSTEM BEHAVIOR:** Upon declaration of a disruptive event, the IC executes a "first hour" checklist covering: (1) confirm human safety, (2) stabilize immediate threat, (3) scope the incident, (4) assign IMT roles, (5) notify required parties, and (6) set sitrep cadence. A Situation Report version 1 (Sitrep v1) must be produced within 30 minutes of declaration. Sitreps are issued every 30–60 minutes until the incident is stabilized. Declaration authority rests with the CCO, CEO, or designated IMT lead; the IC manages execution. Sitrep content and cadence are write-restricted to the IC and IMT leads.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Incident declared (`incident.declared`) | Incident scope (`policy_finding.impact_scope` `from incident`), severity (`policy_finding.severity` `from incident`), IC identity, IMT roster | First-hour checklist initiated (`incident.first_hour.completed`), IMT roles assigned (`incident.ic.assigned`) | Immediately upon declaration |
| First-hour checklist completed (`incident.first_hour.completed`) | Safety confirmation, stabilization status, scope assessment, role assignments, notification list | Sitrep v1 issued (`sitrep.issued`), v1 timer logged (`sitrep.v1_timer`) | 30 minutes after declaration (enforced by `sitrep.v1_timer`) |
| Sitrep v1 issued (`sitrep.issued`) | Current incident status, actions taken, next steps, estimated resolution | Sitrep cadence timer set (`sitrep.cadence_timer`), subsequent sitreps issued at cadence | Every 30–60 minutes until stabilized (enforced by `sitrep.cadence_timer`) |
| Incident stabilized (`incident.contained`) | Stabilization criteria met, IC confirmation | Sitrep cadence suspended, stabilization logged (`incident.contained`) | Upon IC determination of stabilization |

**ALERTS/METRICS:** Alert fires if `incident.ic.assigned` is not logged within 15 minutes of `incident.declared`. Alert fires if Sitrep v1 is not issued within 30 minutes of declaration (`sitrep.v1_timer` breached); alert fires if sitrep cadence lapses beyond 60 minutes during active incident. Target: IC assignment ≤ 15 minutes of declaration; 100% of declared incidents with Sitrep v1 ≤ 30 minutes; zero cadence lapses during active incidents.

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

- **Owner:** Patrick Wilson, Chief Compliance Officer, who is accountable for all controls in this policy.
- **Required participants:** the IT department (CIO), Deposit Operations, and Information Security.
- **Approval:** Patrick Wilson, Chief Compliance Officer, approves for management. The Board of Directors approves the written policy.
- **Review cadence:** the Board reviews the policy at least annually under [EC-01](#ec-01-risk-assessment-and-annual-policy-approval).

Related policies own the following subjects:

| Subject | Policy |
|---|---|
| ACH, wires, cards, bill pay, and remote deposit capture | Electronic Payment Systems Policy |
| Enterprise cybersecurity and information-security controls | Information Security Policy |
| Customer identification for online account opening | BSA Policy |
| Online privacy notices, cookies, and third-party app connections | Privacy Policy |
| Oversight of online-service vendors | Third-Party Risk Policy |
| Detailed channel continuity and disaster recovery | Business Continuity Plan Policy |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** The following codes used in this policy are not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `transaction.type`, `incident_trend.review.due`. No new object prefixes or actions were coined.
- **Some steps have no event code.** Restricted-area entry, the password complexity check, firewall changes, encryption changes, and vulnerability discovery have no coded trigger, and the internal firewall review has no coded inputs. They are described in words until engineering and Compliance agree on codes.
- **Security controls overlap with the Information Security Policy.** Channel cybersecurity is listed as out of scope, yet firewalls, encryption, virus protection, and monitoring are required here. This policy assumes it sets the minimum for the e-commerce channel and the Information Security Policy governs the enterprise program. Confirm which one controls if they differ.
- **NCUA notice clock.** The shared notification control starts the 72 hours at the credit union's determination. The regulation measures it from when the credit union reasonably believes a reportable cyber incident has occurred, which may be earlier. Compliance and Legal should review the shared wording across all policies that use it.
- **Electronic enrollment.** The source says members may not enroll fully online but may submit electronically. This policy reads that as permitting electronic submission while requiring the credit union to verify identity and member number before access.
- **Multi-factor authentication is not addressed.** The source relies on passwords and security questions. Current FFIEC guidance expects stronger or layered authentication where risk warrants it. Management needs to decide when additional factors are required.
- **Successful logins have no separate event.** Authentication is required on every access, but the recorded row begins with a failed login. Confirm how successful authentication is evidenced.
- **Lockout limit is not set.** The number of failed logins that locks a credential, and how a member regains access, need to be decided.
- **Agreement and electronic-consent evidence.** No event here records a member's acceptance of the e-commerce agreement or consent to electronic disclosures. Confirm that the Privacy Policy or member onboarding captures both for online enrollment.
- **Regulation E claims.** The 5-business-day repudiation review is an internal target. Confirm that claims alleging electronic fund transfer errors are routed to the Electronic Payment Systems Policy on the day received.
- **Internal schedules are not specified.** The source gives no interval for access reviews, internal firewall reviews, or anti-virus log reviews, no remediation period by vulnerability severity, and no length for the onboarding window.
- **Record retention.** The source sets no retention period for audit trails, test results, or enrollment records. The records retention schedule is assumed to apply.
- **Role restrictions.** The source names the participating departments but not who may change each record. The write restrictions in each control are assumptions for the owner to confirm.
- **Designated communicators.** The individuals authorized to speak externally during a breach have not been named.
- **Vendor assumptions.** Fiserv is assumed to be both core and e-commerce provider, and its password rules are assumed current. The security operations center and penetration-testing firm have not been named.
- **Approval and dates.** The version number and effective date are placeholders until the Board approves. The same person is listed as owner and sole approver, so management should decide whether a second approver is needed.
- **FFIEC references.** Confirm that the E-Banking booklet is still in force and that the FFIEC links open before publication. FFIEC material is supervisory guidance, not regulation.
- **Control numbering.** EC-10 is not used. Existing control numbers were kept unchanged.
