---
title: Information Security Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Information Security, Cybersecurity, Incident Response, Identity Theft Red Flags, Vendor Security, AI Governance]
---

## General Policy Statement

Pynthia Credit Union maintains a Board-governed, risk-based information security program that protects the confidentiality, integrity, availability, and resilience of member and organizational information. The program covers people, facilities, data, systems, networks, vendors, AI tools, and member-facing channels. Engineering and operations implement every control below and prove it works through audit logs and periodic testing. Where a deadline or safeguard cannot be met, the gap is recorded, owned, and tracked to closure.

## Timing Matrix {#timing-matrix}

This matrix lists the controls that run on a clock or a recurring cycle. Requirements that must be met before an action happens, such as vendor diligence before contract execution, appear in the control itself.

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Annual policy approval | Board review opens → `policy.board_review.started` | Annual | Policy, charter, KPIs | [IS-01](#is-01-governance-oversight) |
| Quarterly Board report | Quarter closes → `security.quarter.closed` | 30 days post-quarter | KPI report | [IS-01](#is-01-governance-oversight) |
| Risk reassessment | Risk rating recorded → `risk.rating.recorded` | High/Very High: quarterly; Moderate: annually; Low/Very Low: every 2 years or on trigger | Risk assessment | [IS-02](#is-02-enterprise-risk-assessment) |
| POA&M update | Monthly cycle | Monthly | POA&M status and evidence | [IS-02](#is-02-enterprise-risk-assessment) |
| New-product security assessment | Product change proposed → `product.change.proposed` | 10 business days | Findings for ERM review | [IS-02](#is-02-enterprise-risk-assessment) |
| Inventory update | Asset changes → `asset.changed` | 5 business days | CMDB delta | [IS-03](#is-03-asset-inventory-classification) |
| Inventory attestation | Quarter closes → `security.quarter.closed` | Quarterly | Owner attestation | [IS-03](#is-03-asset-inventory-classification) |
| CAB review | RFC submitted → `change.rfc.submitted` | 3 business days | RFC package | [IS-04](#is-04-change-management-configuration-control) |
| Emergency change review | Emergency change deployed → `change.emergency.deployed` | 24 hours | Post-review record | [IS-04](#is-04-change-management-configuration-control) |
| Configuration drift | Drift detected → `config.drift.detected` | Per risk rating of the drift finding | Drift resolution | [IS-04](#is-04-change-management-configuration-control) |
| External penetration test | Annual cycle | Annual | Pen-test report | [IS-05](#is-05-vulnerability-penetration-testing) |
| Vulnerability triage | Finding confirmed → `vuln.finding.confirmed` | 5 business days for High/Critical | Triage decision | [IS-05](#is-05-vulnerability-penetration-testing) |
| Vulnerability remediation | Triage completed → `vuln.triage.completed` | Critical: 7 days; High: 15 days; Medium: 30 days | Remediation evidence | [IS-05](#is-05-vulnerability-penetration-testing) |
| Deprovisioning | Employee separates → `employee.separated` | Same business day | Access removal | [IS-06](#is-06-access-control-authentication) |
| Break-glass review | Break-glass account used → `access.breakglass.used` | Review within 1 business day | Use justification | [IS-06](#is-06-access-control-authentication) |
| Access review | Quarter closes → `security.quarter.closed` | Quarterly | User and reviewer rosters | [IS-06](#is-06-access-control-authentication) |
| DLP violation | Violation detected → `dlp.violation.detected` | Same business day for NPI violations | Resolution record | [IS-07](#is-07-data-protection-encryption-disposal) |
| Secure disposal | Retention expires → `record.retention.expired` | 30 days; suspended if legal hold active | Disposal certificate | [IS-07](#is-07-data-protection-encryption-disposal) |
| Backup verification | Backup cycle completes → `backup.cycle.completed` | Weekly | Verified restore | [IS-08](#is-08-backup-disaster-recovery) |
| Failed backup | Backup job fails → `backup.job.failed` | Same business day | Job remediation | [IS-08](#is-08-backup-disaster-recovery) |
| Full DR exercise | Annual cycle | Annual | After-action report | [IS-08](#is-08-backup-disaster-recovery) |
| Severity 1 recovery | Sev-1 incident detected → `incident.sev1.detected` | Per RTO for affected systems | Clean-room restore | [IS-08](#is-08-backup-disaster-recovery) |
| NCUA notification | Reportable incident determined → `incident.reportability_determination` | 72 hours of determination | NCUA notice | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |
| Member notice | Member impact confirmed → `incident.member_impact.confirmed` | Without unreasonable delay per Appendix B | Member notice | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |
| Red-flag case review | Red flag detected → `redflag.detected` | Same day | Step-up result and case | [IS-10](#is-10-identity-theft-red-flags-program) |
| SAR, where warranted | Red-flag case disposed → `redflag.case.disposed` | Same day as resolution | SAR | [IS-10](#is-10-identity-theft-red-flags-program) |
| Red-flag ruleset review | Quarter closes → `security.quarter.closed` | Quarterly | Updated ruleset | [IS-10](#is-10-identity-theft-red-flags-program) |
| Vendor breach triage | Vendor reports a breach → `vendor.breach.notified` | 1 business day | Vendor incident record | [IS-11](#is-11-vendor-information-security-risk) |
| Vendor security review | Annual review due → `vendor.annual.review.due_at` | Annual | Review record | [IS-11](#is-11-vendor-information-security-risk) |
| Badge deactivation | Employee separates → `employee.separated` | 24 hours | Badge record | [IS-12](#is-12-physical-security-facilities) |
| Facility alarm | Alarm triggers → `facility.alarm.triggered` | Immediate response; resolution documented same day | Alarm resolution | [IS-12](#is-12-physical-security-facilities) |
| Facility security test | Annual test due → `facility.annual.test.due` | Annual | Test results | [IS-12](#is-12-physical-security-facilities) |
| AI register update | AI tool approved → `ai.tool.approved` | 5 business days | AI Use Register entry | [IS-13](#is-13-ai-governance-usage-disclosure) |
| AI violation | Violation dispositioned → `ai.violation.disposed` | Same business day | Disposition record | [IS-13](#is-13-ai-governance-usage-disclosure) |
| Critical alert review | Critical alert fires → `siem.alert_critical` | Daily | Alert disposition | [IS-14](#is-14-logging-monitoring-alerting) |
| Silent log source | Source stops reporting → `siem.source_silent` | Same business day | Source restoration | [IS-14](#is-14-logging-monitoring-alerting) |
| Security log retention | Log retention expires → `record.retention.expired` | Per records schedule (minimum 12 months) | Log disposal | [IS-14](#is-14-logging-monitoring-alerting) |
| AUP re-acknowledgment | AUP revised → `aup.revised` | Within 30 days of revision | Signed acknowledgment | [IS-15](#is-15-acceptable-use-communications-systems) |
| Impersonation takedown | Impersonation detected → `socialmedia.impersonation.detected` | Same day | Takedown escalation | [IS-16](#is-16-social-media) |
| Social media disclosure | Member information found in a post → `socialmedia.disclosure.detected` | Same business day | Disposition record | [IS-16](#is-16-social-media) |
| New-hire training | Employee hired → `employee.hired` | 30 days of hire | Onboarding completion | [IS-17](#is-17-training-awareness-testing) |
| Annual refresher | Annual cycle opens → `training.annual_cycle.opened` | Annual | Refresher completion | [IS-17](#is-17-training-awareness-testing) |
| Phishing simulation | Simulation launched → `phishing.simulation.launched` | Quarterly | Simulation results | [IS-17](#is-17-training-awareness-testing) |
| Phishing re-training | Repeat failure → `phishing.repeat_failure` | Re-training within 15 BD of results | Remedial completion | [IS-17](#is-17-training-awareness-testing) |
| Security destruction queue | Monthly cycle | Monthly (unless legal hold active per SC-02) | Destruction log entry | [IS-18](#is-18-security-records-retention) |
| Legal hold | Hold created → `legal_hold.created` | Immediately upon notice | Hold and suspended disposal | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Hold scope update | More records identified → `record.hold.applied` | Within 1 BD of identification | Updated hold scope | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Eligible record queued | Record eligible → `record.disposal_eligible` | Within 30 days of eligibility | Disposal schedule | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Post-mortem | Incident closed → `incident.closed` | Within 30 days of closure | Post-mortem | [IS-19](#is-19-incident-response-program-post-mortem) |
| First-hour response | Incident declared → `incident.declared` | Immediately upon declaration | First-hour checklist | [SC-03](#sc-03-enterprise-incident-declaration-first-hour-response) |
| First situation report | First-hour checklist completed → `incident.first_hour.completed` | 30 minutes after declaration | Sitrep v1 | [SC-03](#sc-03-enterprise-incident-declaration-first-hour-response) |
| Continuing situation reports | Sitrep issued → `sitrep.issued` | Every 30–60 minutes until stabilized | Sitreps | [SC-03](#sc-03-enterprise-incident-declaration-first-hour-response) |

## IS-01 — Governance & Oversight {#is-01-governance-oversight}

**WHY (Reg cite):** [12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0) requires a written security program. [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), sections III.A and III.F, calls for Board approval, Board oversight, and a report to the Board at least annually.

**SYSTEM BEHAVIOR:** One authoritative Security Program record holds the charter, control owners, KPIs, and review cadence. The Board reviews and approves the policy each year. The Board and Supervisory Committee receive a KPI report each quarter covering risk results, testing, incidents, vendor matters, and recommended changes. A material change in technology, threats, or business arrangements prompts an update without waiting for the annual cycle. The Security Program record is write-restricted to the Chief Compliance Officer (CCO) and the Information Security/IT lead; only the Board can approve the policy.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual Board review of the policy starts (`policy.board_review.started`) | Description of proposed changes (`policy_event.change_description` `from policy`), KPI snapshot (`security.kpi_snapshot`), program charter (`security.program_charter`) | Board-approved policy (`policy.board.approved`) | Annual (enforced by `policy.board.approval.due_at`) |
| Security reporting quarter closes (`security.quarter.closed`) | KPI snapshot (`security.kpi_snapshot`), quarter covered (`security.quarter`) | KPI report to the Board/Supervisory Committee (`security.board_report.issued`) | 30 days post-quarter (enforced by `security.board.report.due_at`) |

**ALERTS/METRICS:** Alert when annual approval or a quarterly report is within 10 days of its deadline and still open. Target: 100% of reports on time and zero lapsed approvals.

## IS-02 — Enterprise Risk Assessment {#is-02-enterprise-risk-assessment}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), section III.B, calls for identifying foreseeable threats to member information, judging their likelihood and damage, and testing whether safeguards are sufficient.

**SYSTEM BEHAVIOR:** The information-security risk register maps assets, threats, and controls, including fraud, social engineering, identity theft, and AI risks. It feeds the central enterprise risk register owned by the Enterprise Risk Management (ERM) Policy, which also sets the scoring method. An assessment is not marked complete until the event that prompted it and the applicable risk rating have both been verified, because the rating sets the next reassessment date. Each open plan of action and milestones (POA&M) item is updated monthly. New products receive a lightweight security assessment whose findings go to the ERM new-product review. Risk ratings are write-restricted to Risk and the Information Security/IT lead; risk owners may update only their own remediation status and evidence.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Risk rating recorded (`risk.rating.recorded`) | CMDB snapshot (`asset.cmdb_snapshot`), assessment results (`risk.assessment_results`), residual risk rating (`policy_finding.risk_rating` `from risk`), threat catalog (`risk.threat_catalog`) | Completed security risk assessment (`risk.assessment.completed`) | High/Very High: quarterly; Moderate: annually; Low/Very Low: every 2 years or on trigger (enforced by `risk.reassessment_due_at`) |
| Monthly POA&M cycle | Risk owner (`policy_party.owner_id` `from risk`), POA&M status (`policy_finding.remediation_status` `from risk`), remediation evidence (`policy_evidence.source_material` `from risk`) | Updated POA&M (`risk.poam.updated`) | Monthly |
| New product or product change proposed (`product.change.proposed`) | Data flows (`product.data_flows`), product description (`product.description`), threat catalog (`risk.threat_catalog`) | Security risk assessment submitted to ERM (`risk.product_assessment.completed`) | 10 business days (enforced by `risk.product.assessment.due_at`) |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before risk.assessment.completed** Keep the opening prerequisite in place. Verify assessment trigger and applicable rating.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert on any overdue reassessment, any POA&M item with no update in the month, and any product assessment open at business day 8. Target: zero overdue High/Very High reassessments.

## IS-03 — Asset Inventory & Classification {#is-03-asset-inventory-classification}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), sections II.A and III.B, ties safeguards to the sensitivity of member information, which requires knowing where that information is held.

**SYSTEM BEHAVIOR:** The configuration management database (CMDB) lists hardware, software, data stores, and vendors, each with an owner and a classification of Public, Internal, or Confidential-NPI. When an asset changes, the change is logged at once and the asset is protected as sensitive. The CMDB is updated only after the classification has been verified. Asset owners attest to their entries each quarter. CMDB entries are write-restricted to IT and Engineering/SecOps; an owner cannot lower a classification alone.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Asset added, changed, or retired (`asset.changed`) | Asset details (`policy_resource.details` `from asset`), classification (`policy_resource.category` `from asset`), media type (`policy_evidence.medium` `from asset`), owner (`policy_party.owner` `from asset`) | CMDB delta posted (`asset.cmdb.updated`) | 5 business days (enforced by `asset.cmdb.update.due_at`) |
| Security quarter closes (`security.quarter.closed`) | CMDB snapshot (`asset.cmdb_snapshot`), owner roster (`asset.owner_roster`) | Owner attestation (`asset.attestation.completed`) | Quarterly |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before asset.cmdb.updated** Log change and protect as sensitive. Maintain immediate protection. Verify classification before updating asset register.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert on inventory changes unposted after 5 business days and on assets with no owner or classification. Target: 100% quarterly attestation and zero unclassified data stores.

## IS-04 — Change Management & Configuration Control {#is-04-change-management-configuration-control}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), section III.C.1.d, calls for procedures that keep system modifications consistent with the security program.

**SYSTEM BEHAVIOR:** Every production change starts as a request for change (RFC) with a risk rating, test evidence, a backout plan, and a named approver. The Change Advisory Board (CAB) reviews medium- and high-risk changes before deployment. An emergency change may deploy first when delay would cause greater harm, with a written justification and a review afterward. Deployed systems are compared with an approved baseline, and drift is corrected or handled as a change. Requesters cannot approve their own changes; CAB decisions are write-restricted to CAB members.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| RFC submitted for a medium- or high-risk change (`change.rfc.submitted`) | Approver (`policy_party.approver_id` `from change`), backout plan (`change.backout_plan`), RFC (`policy_decision.request` `from change`), risk rating (`policy_finding.risk_rating` `from change`), test evidence (`change.test_evidence`) | CAB decision (`change.cab_decision.recorded`) | 3 business days (enforced by `change.cab.review.due_at`) |
| Emergency change deployed (`change.emergency.deployed`) | Deployment record (`change.deployment_record`), emergency justification (`policy_decision.exception_reason` `from change`), rollback plan (`change.rollback_plan`) | Completed post-review (`change.post_review.completed`) | 24 hours (enforced by `change.post.review.due_at`) |
| Configuration drift detected (`config.drift.detected`) | Approved baseline (`config.baseline_id`), drift detail (`config.drift_detail`) | Drift resolved (`config.drift.resolved`) | Per risk rating of the drift finding |

**ALERTS/METRICS:** Alert on any medium/high-risk deployment without a CAB decision and any emergency change unreviewed at 20 hours. Track emergency changes as a share of all changes. Target: zero unapproved production changes.

## IS-05 — Vulnerability & Penetration Testing {#is-05-vulnerability-penetration-testing}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), section III.C.3, calls for regular testing of key controls, conducted or reviewed by parties independent of those who run the program. The [FFIEC Information Security booklet](https://ithandbook.ffiec.gov/it-booklets/information-security/) describes supervisory expectations for testing.

**SYSTEM BEHAVIOR:** Automated scans run on a schedule, and an independent external firm performs a penetration test each year. Confirmed findings are matched to an asset, rated, triaged, and tracked in the POA&M until fixed. The remediation clock depends on severity. A finding closes only with evidence of the fix. Severity ratings are write-restricted to Engineering/SecOps, and the team responsible for a fix cannot lower the rating.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual external penetration test cycle | Tester independence (`pentest.independence`), test scope (`policy_obligation.scope` `from pentest`) | Penetration test report (`pentest.report.issued`) | Annual (enforced by `pentest.engagement_due`) |
| Vulnerability finding confirmed (`vuln.finding.confirmed`) | Affected asset (`policy_resource.resource_id` `from asset`), finding detail (`policy_finding.description` `from vuln`), severity (`policy_finding.severity` `from vuln`) | Triage decision (`vuln.triage.completed`) | 5 business days for High/Critical (enforced by `vuln.triage.due_at`) |
| Triage completed (`vuln.triage.completed`) | Remediation plan (`vuln.remediation_plan`), severity (`policy_finding.severity` `from vuln`) | Vulnerability remediated and POA&M item closed (`vuln.remediated`) | Critical: 7 days; High: 15 days; Medium: 30 days (enforced by `vuln.remediation.due_at`) |

**ALERTS/METRICS:** Alert at 75% of each remediation window and on every breach. Track open findings by severity and age. Target: zero overdue Critical findings and one external penetration test every 12 months.

## IS-06 — Access Control & Authentication {#is-06-access-control-authentication}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), sections III.C.1.a and III.C.1.e, calls for controls that authenticate users, limit access to authorized individuals, and segregate duties.

**SYSTEM BEHAVIOR:** All workforce access uses single sign-on (SSO) and multi-factor authentication (MFA). Roles grant the least privilege needed for the job, and shared accounts are prohibited. Joiner, mover, and leaver automation grants, adjusts, and removes access from HR events; a role change removes entitlements the new role does not need. Break-glass accounts are for emergencies only, are heavily logged, and are reviewed after every use. Managers review access each quarter and cannot review their own. Entitlement changes are write-restricted to the Information Security/IT lead's team.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee hired (`employee.hired`) | Business justification (`policy_decision.justification` `from access`), manager approval (`policy_decision.approval` `from access`), role entitlements (`access.role_entitlements`) | Role-based access provisioned (`access.provisioned`) | Before first system access |
| Employee separates (`employee.separated`) | Assigned role (`access.role_id`), employment status (`user.employment_status`), user (`policy_party.party_id` `from user`) | All access removed (`access.deprovisioned`) | Same business day (enforced by `access.deprovision.due_at`) |
| Break-glass account used (`access.breakglass.used`) | Person using the account (`policy_party.identity` `from access`), break-glass account (`access.breakglass_id`), justification (`policy_decision.exception_reason` `from access`) | Completed use review (`access.breakglass.reviewed`) | Review within 1 business day |
| Security quarter closes (`security.quarter.closed`) | Last review time (`policy_event.observed_at` `from access`), reviewer roster (`access.reviewer_roster`), user roster (`access.user_roster`) | Completed access review (`access_review.completed`) | Quarterly (enforced by `access.review.due_at`) |

**ALERTS/METRICS:** Alert immediately on break-glass use, on login by a separated user, and on any separation without deprovisioning by close of business. Target: 100% MFA coverage and zero active accounts for separated staff.

## IS-07 — Data Protection, Encryption & Disposal {#is-07-data-protection-encryption-disposal}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), sections III.C.1.c and III.C.4, addresses encryption and proper disposal of member information. [12 CFR §717.83](https://www.ecfr.gov/current/title-12/section-717.83) and the FACTA Disposal Rule, [16 CFR §682.3](https://www.ecfr.gov/current/title-16/section-682.3), require reasonable measures against unauthorized access to consumer information during disposal.

**SYSTEM BEHAVIOR:** Member and confidential data is encrypted in transit with TLS 1.2 or higher and at rest with approved cryptography such as AES-256. Data loss prevention (DLP) checks outbound channels and flags confidential data. Disposed data must be unreadable and impossible to reconstruct, whatever the medium. Disposal waits for the holds and eligibility conditions in [SC-02](#sc-02-record-retention-lifecycle-mechanics); an expired retention date alone does not authorize it. Encryption keys and DLP rules are write-restricted to Engineering/SecOps.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| DLP violation detected (`dlp.violation.detected`) | Data classification (`policy_resource.category` `from asset`), violation detail (`dlp.violation_detail`) | Violation resolved (`dlp.violation.resolved`) | Same business day for NPI violations |
| Record retention period expires (`record.retention.expired`) | Disposal method (`policy_resource.disposal_method` `from record`), legal-hold flag (`record.legal_hold_flag`), record class (`policy_evidence.record_type` `from record/retention_class`) | Certificate that data is unreadable (`disposal.certificate.recorded`) | 30 days; suspended if legal hold active (enforced by `record.disposal.due_at`) |
| TLS certificate nears expiry (`tls.certificate_expires_at`) | Cipher suite (`tls.cipher_suite`), TLS test rating (`policy_decision.rating` `from tls`) | Certificate renewed (`tls.certificate.renewed`) | Before expiry (enforced by `tls.certificate.expiry.due`) |

**ALERTS/METRICS:** Alert at 30, 14, and 7 days before certificate expiry, on any unencrypted Confidential-NPI store, and on NPI violations open at close of business. Target: zero expired certificates and zero disposals without a certificate.

## IS-08 — Backup & Disaster Recovery {#is-08-backup-disaster-recovery}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), section III.C.1.h, addresses loss of member information from hazards and technology failure. [12 CFR Part 749](https://www.ecfr.gov/current/title-12/part-749) requires vital-records preservation, and its [Appendix B](https://www.ecfr.gov/current/title-12/part-749#Appendix-B-to-Part-749) gives catastrophic-act preparedness guidance.

**SYSTEM BEHAVIOR:** Each system has a recovery time objective (RTO) and a recovery point objective (RPO). Backups are kept offsite and in immutable form, and restores are verified weekly. A full disaster recovery (DR) exercise runs each year. In a ransomware event, affected systems are isolated first, and data is restored into a clean environment from a verified backup before returning to production. Backup deletion and retention settings are restricted to designated administrators, and production administrator credentials cannot change immutable copies. Broader continuity planning sits in the Business Continuity Plan Policy.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Backup cycle completes (`backup.cycle.completed`) | Backup catalog (`backup.catalog`), job detail (`backup.job_detail`), RPO monitor (`backup.rpo_monitor`) | Verified restore (`backup.restore.verified`) | Weekly (enforced by `backup.verify_due_at`) |
| Backup job fails (`backup.job.failed`) | Job detail (`backup.job_detail`) | Failed job remediated (`backup.job.remediated`) | Same business day |
| Annual full DR exercise | DR plan (`policy_evidence.plan` `from dr`), RTO/RPO matrix (`dr.rto_rpo_matrix`), exercise objectives (`drill.objectives`) | After-action report (`drill.aar.published`) | Annual (enforced by `dr.exercise.due_at`) |
| Severity 1 incident, including ransomware, detected (`incident.sev1.detected`) | Affected scope (`policy_finding.impact_scope` `from incident`), isolation confirmation (`it.blast_radius_isolated`), clean restore environment (`policy_resource.environment` `from restore`) | Systems restored (`restore.completed`) | Per RTO for affected systems |

**ALERTS/METRICS:** Alert on any failed backup, any RPO breach, and any week without a verified restore. Track actual recovery time against RTO. Target: 100% weekly verification and one full DR exercise every 12 months.

## SC-01 — NCUA Reportable Cyber-Incident & Member Notification {#sc-01-ncua-reportable-cyber-incident-member-notification}

**WHY (Reg cite):** [NCUA 12 CFR Part 748 §748.1(c)](https://www.ecfr.gov/current/title-12/part-748) requires credit unions to notify NCUA within 72 hours of determining a reportable cyber incident. [NCUA 12 CFR Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748) requires a member notification program for unauthorized access to sensitive member information.

**SYSTEM BEHAVIOR:** Once a reportable cyber incident is determined, NCUA notification must be sent within 72 hours of that determination. Member notice is sent without unreasonable delay per Appendix B criteria once misuse of member information is determined likely. The reportability determination and the NCUA-notification field are write-restricted to the CCO/Compliance-Legal. An incident determined non-reportable is documented with rationale and triggers no NCUA notice.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Reportable cyber incident determined (`incident.reportability_determination`) | Reportability rationale (`policy_decision.risk_reason` `from incident`), NCUA notice due (`policy_obligation.deadline_at` `from incident`) | NCUA notification sent (`incident.ncua.notified`) | 72 hours of determination (enforced by `incident.ncua.notice.due_at`) |
| Member impact confirmed (`incident.member_impact.confirmed`) | Member impact summary (`policy_finding.description_of_impact` `from incident`), notice template (`policy_evidence.notice_template` `from incident`) | Member notices sent (`incident.member_notices.sent`) | Without unreasonable delay per Appendix B (enforced by `incident.notification_due_at`) |

**ALERTS/METRICS:** Alert fires when `incident.ncua.notice.due_at` is within 12 hours without an `incident.ncua.notified` event; alert fires when member notice is overdue per `incident.notification_due_at`. Target: 100% of reportable incidents notified to NCUA within 72 hours; zero member-notice SLA breaches.

## IS-10 — Identity Theft Red Flags Program {#is-10-identity-theft-red-flags-program}

**WHY (Reg cite):** [12 CFR §717.90](https://www.ecfr.gov/current/title-12/section-717.90) requires a written program to identify, detect, and respond to identity theft red flags on covered accounts. [12 CFR §717.91](https://www.ecfr.gov/current/title-12/section-717.91) requires card issuers to validate an address change that is closely followed by a card request. [12 CFR §748.1(d)](https://www.ecfr.gov/current/title-12/section-748.1#p-748.1(d)) governs suspicious activity reports (SARs).

**SYSTEM BEHAVIOR:** A red-flag matrix covers five sources: consumer-report alerts and address discrepancies, suspicious documents, suspicious identifying information, unusual account activity, and notices from members, victims, or law enforcement. A detected flag opens a case, requires step-up verification, and holds the account or request until identity is verified. A card request soon after an address change is held until the address is validated. Staff may conclude that no further response is warranted, but the reason must be recorded. A SAR is filed only when the facts warrant one under the BSA program; other cases close without one. The Board or a designated senior manager receives an annual report on program effectiveness, significant incidents, service providers, and recommended changes. The ruleset is write-restricted to Compliance, and SAR information is limited to authorized BSA staff.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Red flag detected (`redflag.detected`) | Account (`policy_resource.resource_id` `from account`), address-change and card-reissue match (`policy_decision.eligibility_match` `from redflag`), step-up requirement (`policy_decision.additional_control` `from redflag`), red-flag type (`policy_finding.alert_type` `from redflag`) | Step-up verification completed (`redflag.stepup.completed`), case opened (`redflags.case.opened`) | Same day (enforced by `redflag.review.due_at`) |
| Red-flag case disposed and a SAR is warranted (`redflag.case.disposed`) | Case statistics (`redflag.case_stats`), SAR filing reference (`policy_evidence.filing_id` `from sar/filing_id`) | SAR filed (`sar.filed`) | Same day as resolution |
| Security quarter closes (`security.quarter.closed`) | New fraud patterns (`redflag.pattern_updates`), current ruleset (`redflag.ruleset`) | Updated ruleset (`redflag.ruleset.updated`) | Quarterly (enforced by `redflag.review.due_at`) |

**ALERTS/METRICS:** Alert on any red-flag case not reviewed by end of day and on any hold released without completed step-up. Track case volume, false positives, and confirmed identity theft. Target: 100% same-day review.

## IS-11 — Vendor Information-Security Risk {#is-11-vendor-information-security-risk}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), section III.D, calls for due diligence in choosing service providers, contracts that require appropriate safeguards, and monitoring where risk warrants.

**SYSTEM BEHAVIOR:** This control is the information-security part of the vendor lifecycle governed by the Third-Party Risk Policy. Before a contract is signed, Information Security reviews the vendor's questionnaire, privacy controls, SOC reports, and penetration-test results, scaled to its network and NPI access. Contracts must require breach notice within 24 hours of discovery, return or destruction of data, and a right to audit. Vendors that handle covered accounts must also have procedures to detect and respond to red flags. High-risk vendors are reviewed annually. A vendor breach is triaged internally and assessed under [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) if it affects Pynthia. Diligence conclusions are write-restricted to the Information Security/IT lead's team.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Vendor proposed (`vendor.proposed`) | Network access flag (`vendor.network_access_flag`), NPI access flag (`vendor.npi_access_flag`), security questionnaire (`policy_evidence.questionnaire` `from vendor`), SOC report (`policy_evidence.report` `from vendor`) | Completed security diligence (`vendor.diligence.completed`) | Before contract execution |
| Vendor notifies Pynthia of a breach (`vendor.breach.notified`) | Affected scope (`policy_finding.impact_scope` `from vendor`), breach detail (`vendor.breach_detail`), incident scope (`policy_finding.impact_scope` `from vendor/incident`) | Vendor incident triaged and logged (`vendor.incident.logged`) | 1 business day (enforced by `vendor.incident.triage.due`) |
| Annual review of a high-risk vendor falls due (`vendor.annual.review.due_at`) | Contract clauses (`vendor.contract_clauses`), GLBA safeguards clause (`policy_evidence.clause` `from vendor`) | Completed security review (`vendor.review.completed`) | Annual (enforced by `vendor.annual.review.due_at`) |

**ALERTS/METRICS:** Alert on any contract signed without completed diligence, any vendor breach untriaged after 1 business day, and any overdue high-risk review. Target: 100% of vendors with NPI access under a contract containing the required clauses.

## IS-12 — Physical Security & Facilities {#is-12-physical-security-facilities}

**WHY (Reg cite):** [12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0) requires the security program to protect offices, and [Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), section III.C.1.b, addresses physical access to member information. [28 CFR Part 36](https://www.ecfr.gov/current/title-28/part-36) requires facility access that does not discriminate on the basis of disability.

**SYSTEM BEHAVIOR:** Badge controls limit entry by zone. Servers and media are kept in secure areas, and CCTV and alarms are monitored. Visitors are identified, logged, and escorted in restricted zones. Entry and visitor procedures must be usable by people with disabilities, with reasonable modifications where needed. A departing employee's badge is deactivated under this control even when system access has already been removed. Badge and zone permissions are write-restricted to Facilities, and CCTV footage is limited to authorized Facilities and security staff.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee separates (`employee.separated`) | Badge (`policy_party.credential_id` `from facility`) | Badge deactivated (`facility.badge_deactivated`) | 24 hours (enforced by `facility.badge_deactivation_due_at`) |
| Visitor arrives (`facility.visitor.arrived`) | Purpose of visit (`policy_decision.purpose` `from facility`), visitor identity (`policy_party.identity` `from facility`), zone (`facility.zone`) | Visitor log entry (`facility.visitor.logged`) | At time of arrival |
| Alarm triggers (`facility.alarm.triggered`) | CCTV reference (`facility.cctv_ref`) | Alarm resolved and documented (`facility.alarm.resolved`) | Immediate response; resolution documented same day |
| Annual facility security test falls due (`facility.annual.test.due`) | Facility contacts (`policy_party.contacts` `from facility`), test script (`policy_evidence.script` `from facility`) | Completed facility test (`facility.test.completed`) | Annual (enforced by `facility.test.due_at`) |

**ALERTS/METRICS:** Alert on badge use after separation, on badges active 24 hours after separation, and on alarms without a same-day resolution. Target: zero active badges for separated staff.

## IS-13 — AI Governance & Usage Disclosure {#is-13-ai-governance-usage-disclosure}

**WHY (Reg cite):** The safeguards duty in [15 USC §6801](https://www.law.cornell.edu/uscode/text/15/6801) and [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), sections III.B through III.E, applies to nonpublic personal information (NPI) processed by AI tools and calls for adjusting the program as technology changes.

**SYSTEM BEHAVIOR:** Pynthia encourages AI use by default, within controls. Every tool and use case is listed in the AI Use Register. A data protection impact assessment (DPIA) and a vendor or feature review come before production use. Members are told when they are using an AI feature. NPI may not be uploaded to an external AI tool unless that tool and use have been approved. A suspected NPI exposure is also handled as an incident under [IS-19](#is-19-incident-response-program-post-mortem). Tool approvals and the register are write-restricted to the CCO and the Information Security/IT lead, with Privacy consulted on the DPIA.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| AI tool or use case proposed (`ai.tool.proposed`) | DPIA (`ai.dpia_ref`), tool (`ai.tool`), use case (`ai.use_case`) | Tool approved (`ai.tool.approved`) or rejected (`ai.tool.rejected`) | Before production deployment |
| AI tool approved (`ai.tool.approved`) | Approval record (`ai.approval_record`), member-facing feature (`ai.member_feature`), use case (`ai.use_case`) | AI Use Register updated (`ai.register.updated`) | 5 business days (enforced by `ai.register.update.due_at`) |
| Member-facing AI feature launches (`ai.member_feature.launched`) | Disclosure channel (`policy_event.channel` `from ai`), disclosure text (`policy_evidence.disclosure` `from ai`) | Member disclosure published (`ai.disclosure.published`) | Before or at launch |
| AI use violation confirmed and dispositioned (`ai.violation.disposed`) | Data involved (`incident.data_scope`) | Violation disposition logged (`ai.violation.disposed`) | Same business day |

**ALERTS/METRICS:** Alert on traffic to unapproved AI tools, on any AI feature live without a disclosure, and on register updates past 5 business days. Target: zero production AI uses missing from the register and zero unapproved NPI uploads.

## IS-14 — Logging, Monitoring & Alerting {#is-14-logging-monitoring-alerting}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), section III.C.1.f, calls for monitoring systems and procedures that detect actual and attempted attacks on member information systems. The [FFIEC Information Security booklet](https://ithandbook.ffiec.gov/it-booklets/information-security/) covers log management.

**SYSTEM BEHAVIOR:** Security-relevant logs flow to a central security information and event management (SIEM) system with synchronized clocks. Critical events raise real-time alerts, and critical alerts are reviewed every day, including weekends and holidays. A log source that goes silent is treated as a fault until restored. Logs are kept at least 12 months, or longer where the records schedule requires. Expired logs are disposed of only when the conditions in [SC-02](#sc-02-record-retention-lifecycle-mechanics) are met. Logs cannot be edited; SIEM rules are write-restricted to Engineering/SecOps, and administrators cannot delete logs of their own activity.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Critical SIEM alert fires (`siem.alert_critical`) | Alert detail (`siem.alert_detail`), source last-seen time (`policy_event.observed_at` `from siem`), source inventory (`siem.source_inventory`) | Alert reviewed and dispositioned (`siem.alert.disposed`) | Daily (enforced by `siem.alert.review.due_at`) |
| Log source goes silent (`siem.source_silent`) | Source inventory (`siem.source_inventory`) | Log source restored (`siem.source.restored`) | Same business day |
| Security log retention expires (`record.retention.expired`) | Legal-hold flag (`record.legal_hold_flag`), record class (`policy_evidence.record_type` `from record/retention_class`) | Expired logs disposed (`record.disposed`) | Per records schedule (minimum 12 months) |

**ALERTS/METRICS:** Alert in real time on critical events and on any critical alert unreviewed after 24 hours. Track mean time to review and log-source coverage against the CMDB. Target: 100% daily review and zero log disposals before 12 months.

## IS-15 — Acceptable Use & Communications Systems {#is-15-acceptable-use-communications-systems}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), sections III.C.1.a and III.C.2, calls for access limits and staff training to implement the security program.

**SYSTEM BEHAVIOR:** The Acceptable Use Policy (AUP) states what is permitted for devices, email, messaging, internet, and removable media. It tells users that activity on credit union systems may be monitored. Users may not share credentials, install unauthorized software, attach unauthorized devices, or move member information to unapproved storage. Personal (BYOD) and remote devices must be encrypted and managed before they connect. Users must report suspected weaknesses or incidents promptly and leave the affected device as it is. No access is granted until the user acknowledges the current AUP. The AUP text is write-restricted to Compliance, and violations are referred to HR.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| User access requested (`user.access.requested`) | AUP version (`aup.version`), user (`policy_party.party_id` `from user`), role (`policy_party.role` `from user`) | Signed AUP acknowledgment (`aup.acknowledged`), then access granted (`access.granted`) | Before first access |
| AUP revised (`aup.revised`) | Summary of revisions (`aup.revision_summary`) | Renewed acknowledgment (`aup.reacknowledged`) | Within 30 days of revision |
| Personal device enrollment requested (`byod.enrollment.requested`) | Encryption status (`byod.encryption_status`), device-management status (`byod.mdm_status`) | Device enrolled (`byod.enrolled`) | Before device accesses credit union systems |

**ALERTS/METRICS:** Alert on access granted without an acknowledgment, on unmanaged devices reaching credit union systems, and on re-acknowledgments open at day 25. Target: 100% of active users on the current AUP.

## IS-16 — Social Media {#is-16-social-media}

**WHY (Reg cite):** [15 USC §6801](https://www.law.cornell.edu/uscode/text/15/6801) and [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), section II.B, require protection of member information against unauthorized access or use, which includes disclosure in posts and scams that impersonate the credit union.

**SYSTEM BEHAVIOR:** Corporate posts are approved before publication. Employees who discuss the credit union in personal posts must state that the views are their own. No post may reveal member information, including in replies to a member. Scams and impersonation accounts are documented and escalated to the platform for takedown. A disclosure of member information is also assessed as an incident under [IS-19](#is-19-incident-response-program-post-mortem). Publishing rights on corporate accounts are restricted to designated staff; advertising rules are outside this policy.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Corporate post drafted (`socialmedia.post.drafted`) | Approver (`policy_party.approved_by` `from socialmedia`), post content (`policy_event.statement` `from socialmedia`) | Approved post (`socialmedia.post.approved`) | Before publication |
| Scam or impersonation detected (`socialmedia.impersonation.detected`) | Captured evidence (`policy_evidence.source_material` `from socialmedia`), impersonation detail (`socialmedia.impersonation_detail`) | Takedown request escalated (`socialmedia.takedown.escalated`) | Same day (enforced by `socialmedia.takedown_due_at`) |
| Member information found in a post (`socialmedia.disclosure.detected`) | Copy of the post, member information exposed, account that posted it | Disclosure removed and dispositioned (`socialmedia.disclosure.disposed`) | Same business day |

**ALERTS/METRICS:** Alert on any corporate post without an approval and any impersonation report not escalated the same day. Track time from escalation to takedown. Target: zero unapproved corporate posts and zero member-information disclosures.

## IS-17 — Training, Awareness & Testing {#is-17-training-awareness-testing}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), section III.C.2, calls for training staff to implement the security program. [12 CFR §717.90](https://www.ecfr.gov/current/title-12/section-717.90#p-717.90(e)) requires staff training on the identity theft program.

**SYSTEM BEHAVIOR:** All staff complete security training after hire and a refresher each year. The curriculum covers this policy, phishing, incident reporting, red flags, and safe AI use. High-risk roles, such as administrators, wire staff, and executives, receive deeper role-based modules. Phishing simulations run each quarter, and repeated failures lead to assigned re-training. Curriculum and completion records are write-restricted to HR and the Information Security/IT lead; individual phishing results are visible only to them and the employee's manager.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee hired (`employee.hired`) | Hire date (`policy_party.hired_on` `from training`), required curriculum (`policy_evidence.curriculum` `from training`), role curriculum (`policy_evidence.curriculum` `from training/role`) | New-hire training completed (`training.onboarding.completed`) | 30 days of hire (enforced by `training.onboarding.due_at`) |
| Annual training cycle opens (`training.annual_cycle.opened`) | Annual cycle (`policy_obligation.cycle` `from training`) | Refresher completed (`training.refresher.completed`) | Annual (enforced by `training.annual_due_at`) |
| Phishing simulation launched (`phishing.simulation.launched`) | Simulation scenario (`policy_evidence.scenario` `from phishing`) | Simulation results (`phishing.results.recorded`) | Quarterly |
| Employee repeatedly fails phishing simulations (`phishing.repeat_failure`) | Failure history (`policy_evidence.history` `from phishing`), repeat-failure record (`phishing.repeat_failure`) | Re-training assigned (`training.remedial.assigned`) and completed (`training.remedial.completed`) | Re-training within 15 BD of results |

**ALERTS/METRICS:** Alert at day 25 for incomplete new-hire training and on overdue re-training. Track phishing click and report rates by quarter. Target: 100% on-time completion and a falling repeat-failure rate.

## IS-18 — Security Records Retention {#is-18-security-records-retention}

**WHY (Reg cite):** [12 CFR Part 749](https://www.ecfr.gov/current/title-12/part-749) governs records preservation, and its [Appendix A](https://www.ecfr.gov/current/title-12/part-749#Appendix-A-to-Part-749) gives record-retention guidelines. [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748), section III.C.4, addresses disposal of member information.

**SYSTEM BEHAVIOR:** This control covers security-specific records: SIEM and audit logs, incident-response records, vulnerability findings and POA&Ms, access-review evidence, AI Use Register entries, and physical security logs. Each class follows its Schedule A period in the Record Retention Policy. The retention clock is set only after the record class and the date that starts the clock have been verified. The security destruction queue is processed monthly. Hold, destruction, and permanent-record mechanics are governed by [SC-02](#sc-02-record-retention-lifecycle-mechanics), and data is rendered unreadable under [IS-07](#is-07-data-protection-encryption-disposal). Record-class assignments are write-restricted to the records-retention contact and the Information Security/IT lead.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Security record created | Retention timer (`policy_obligation.timer` `from record`), retention anchor date (`record.retention_anchor`), record class (`policy_evidence.record_type` `from record/retention_class`) | Retention clock set (`record.retention_clock_set`) | At record creation |
| Monthly security destruction queue runs | Disposal eligibility (`record.disposal_eligible`), disposal method (`policy_resource.disposal_method` `from record`), legal-hold flag (`record.legal_hold_flag`) | Destruction log entry (`destruction_log.entry.created`) | Monthly (unless legal hold active per SC-02) |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before record.retention_clock_set** Keep the opening prerequisite in place. Verify security record class and anchor.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert on any security record without a retention clock and on any month in which the queue did not run. Target: 100% of security records classified at creation.

## SC-02 — Record-Retention Lifecycle Mechanics {#sc-02-record-retention-lifecycle-mechanics}

**WHY (Reg cite):** [12 CFR Part 364, Appendix B](https://www.ecfr.gov/current/title-12/part-364#Appendix-B-to-Part-364) requires documented, auditable destruction processes and safeguards extending to all retained records. Failure to suspend destruction upon notice of litigation or investigation constitutes spoliation under common law and may result in sanctions and adverse inference instructions. This control implements [RR-03 — Document Destruction](../record-retention/record-retention.md#rr-03-document-destruction) and [RR-05 — Legal Holds](../record-retention/record-retention.md#rr-05-legal-holds) from the Record Retention Policy, which is the authoritative source for Schedule A retention periods, destruction procedures, and the permanent-record inventory.

**SYSTEM BEHAVIOR:** Once a retention clock is set by this policy's record-class-specific control, the following lifecycle mechanics apply to all records within scope. Legal holds take precedence over all scheduled destruction: upon notice of litigation, investigation, or subpoena, the CCO or General Counsel places a legal hold specifying scope (`legal_hold.hold_scope`) and matter reference (`legal_hold.matter_ref`); the system immediately sets `record.legal_hold_flag` = true for all in-scope records and suspends any queued disposal (`disposal.held`). Hold release requires written authorization from the CCO or General Counsel; upon release, `legal_hold.schedule.resumed` is set and the retention clock resumes. A record becomes eligible for disposal only when all three conditions are met: (a) `record.retention.expires_at` has passed, (b) `record.legal_hold_flag` is clear, and (c) the department records-retention contact has confirmed no pending regulatory inquiry (`record.disposal_eligible` = true). Destruction is executed by a licensed vendor in accordance with [12 CFR Part 364 App. B](https://www.ecfr.gov/current/title-12/part-364#Appendix-B-to-Part-364) with two associates initialing the Destruction Log (Exhibit 1) and the vendor's destruction certificate attached (`disposal.certificate`). Permanent records (`record.retention_class` = "Permanent") are excluded from all disposal runs by system enforcement; any attempt to queue a permanent record for disposal generates an immediate alert. Write access to legal-hold placement and release is restricted to the CCO and General Counsel; write access to `record.disposal_eligible` is restricted to the department records-retention contact with SVP Operations & Finance countersignature for batches exceeding 500 records.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Litigation, investigation, or subpoena identified (`legal_hold.created`) | Matter ID (`policy_evidence.matter_ref` `from legal_hold`), hold scope (`policy_resource.data_scope` `from legal_hold`), placed-at timestamp (`legal_hold.placed_at`), authorizing officer | Legal hold placed (`legal.hold.placed`); all in-scope records flagged (`record.hold.placed`, `record.legal_hold_flag` = true); disposal suspended (`disposal.held`) | Immediately upon notice |
| Hold scope updated — additional records identified (`record.hold.applied`) | Updated scope, matter ID, authorizing officer | Scope update logged (`record.hold.applied`); additional records flagged | Within 1 BD of identification |
| Legal hold released (`legal_hold.clear.confirmed`) | Release authorization (`policy_party.approved_by` `from legal_hold`), released-at timestamp (`legal_hold.released_at`), matter resolution basis | Hold released (`legal.hold.released`); `record.hold.released` for all in-scope records; `legal_hold.schedule.resumed` set; disposal clock resumed (`disposal.clock.resumed`) | Upon written authorization from CCO or General Counsel |
| Record meets all three disposal-eligibility conditions (`record.disposal_eligible` = true) | `policy_obligation.expires_at` `from record` passed, `record.legal_hold_flag` clear, department contact confirmation of no pending inquiry | Record queued for disposal (`disposal.scheduled`); destruction log entry initiated (`destruction_log.entry.created`) | Within 30 days of eligibility (enforced by `record.retention.expires_at`) |
| Destruction executed by licensed vendor (`disposal.executed`) | Vendor identity, batch manifest (`policy_evidence.manifest_id` `from disposal`), two-associate initials on Destruction Log (Exhibit 1), vendor certificate (`disposal.certificate`) | Destruction certified (`record.destruction.certified`); `record.destroyed` logged; certificate attached to `destruction_log.entry_id` | At time of destruction |
| Permanent record disposal attempted — system block | Attempted disposal action, record ID, `policy_evidence.record_type` `from record/retention_class` = "Permanent" | Disposal blocked; alert issued to SVP Operations & Finance and CCO; `destruction_log.mismatch.detected` logged | Immediately upon detection |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before destruction_log.mismatch.detected** Keep the opening prerequisite in place. Maintain immediate protection. Block disposal pending permanent status check.
<!-- policy-api:end -->



**ALERTS/METRICS:** Alert immediately if any record with `record.legal_hold_flag` = true is queued for disposal (target: zero). Alert when eligible records remain undestroyed more than 60 days past `record.retention.expires_at`. Alert immediately on any attempted disposal of a permanent record (target: zero successful permanent-record destructions). Monitor vendor certificate attachment rate; target 100% of destruction events have `disposal.certificate` attached within 5 BD.

## IS-19 — Incident Response Program & Post-Mortem {#is-19-incident-response-program-post-mortem}

**WHY (Reg cite):** [12 CFR Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748#Appendix-B-to-Part-748), section II, calls for a response program that assesses and contains incidents, notifies regulators and law enforcement, and notifies members when warranted.

**SYSTEM BEHAVIOR:** The Information Security/IT lead maintains the incident response (IR) plan, playbooks, and incident commander (IC) roster. Incident declaration and first-hour mechanics are governed by [SC-03](#sc-03-enterprise-incident-declaration-first-hour-response), embedded below. Facts gathered during response feed the reportability determination in [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification). Contact with law enforcement is documented with the agency, date, and information shared. Member notice may be delayed only when law enforcement determines that notice would interfere with a criminal investigation and asks for the delay in writing; notice goes out once that reason ends. Each closed incident receives a post-mortem covering root cause, timeline, recovery, and lessons learned, and resulting actions enter the POA&M. The IR plan and roster are write-restricted to the Information Security/IT lead and the CCO.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Incident closed (`incident.closed`) | Recovery confirmation (`incident.recovered`), root cause (`policy_finding.root_cause` `from incident`), timeline (`incident.timeline`) | Completed post-mortem (`incident.postmortem.completed`) | Within 30 days of closure |

**ALERTS/METRICS:** Alert when a post-mortem is open at day 25. Track repeat root causes and overdue corrective actions. Target: 100% of closed incidents with a post-mortem within 30 days.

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

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer, who holds central responsibility for these controls.
- **Approver:** Patrick Wilson, Chief Compliance Officer, followed by the Board approval required in [IS-01](#is-01-governance-oversight).
- **Required participants:** Information Security/IT lead, Engineering/SecOps, Risk, Privacy, HR, Facilities, and the Board/Supervisory Committee.
- **Review cadence:** At least annually, and sooner after a material incident, regulatory change, or significant change in technology or vendors.
- **Exceptions:** Any exception needs a written reason, a risk owner, and an end date, and is recorded in the risk register.
- **Framework references (non-regulatory):** NIST SP 800-53 Rev. 5 and NIST CSF 2.0.

| Topic outside this policy | Governing policy |
|---|---|
| Online and mobile banking channel governance | E-Commerce Policy |
| Electronic payment rails and payment-channel controls | Electronic Payment Systems Policy |
| Marketing compliance and advertising rules | Fair Lending Policy, where applicable |
| Enterprise risk appetite, taxonomy, and scoring | Enterprise Risk Management Policy |
| Vendor onboarding and oversight beyond security diligence | Third-Party Risk Policy |
| Detailed business continuity planning | Business Continuity Plan Policy |
| Privacy notices and member privacy rights | Privacy Policy |
| Schedule A retention periods and legal-hold process | Record Retention Policy |

| Sign-off | Name | Signature | Date |
|---|---|---|---|
| Owner and approver | Patrick Wilson, Chief Compliance Officer | | |
| Board of Directors | | | |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** The following codes used in this policy are not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `product.description`, `aup.version`. No new object prefixes or actions were coined.
- **Some triggers have no event code.** The monthly POA&M cycle, annual penetration test, annual DR exercise, security-record creation, monthly destruction queue, and blocked disposal of a permanent record are described in words only. Engineering needs to confirm how each one starts.
- **Two triggers do not mark the start of the work.** The AI-violation row uses the same event as its trigger and its result, so the same-business-day clock has no separate starting point. The repeat-phishing row is triggered by a data field instead of an event. Engineering should confirm a starting event for each.
- **Same-day SAR filing needs a decision.** The source notes call for SAR referral where applicable, while the published row records a filed SAR on the day the case is resolved. This policy limits that row to cases that warrant a SAR. Compliance must confirm whether the same-day duty is to refer or to file, because the regulation allows more time to file.
- **The NCUA clock may start earlier than the shared control says.** SC-01 counts 72 hours from the reportability determination. The regulation counts from when the credit union reasonably believes a reportable incident occurred, and it also covers notice received from a third party. Counsel should confirm that the determination is never delayed past that point.
- **SC-02 cites a rule for a different regulator.** 12 CFR Part 364, Appendix B applies to FDIC-supervised institutions. Pynthia adopts it here only as an internal standard; the credit union authorities are those cited in IS-07 and IS-18. The shared text should be corrected at its source.
- **Disposal timing is inconsistent in the shared control.** Disposal is due within 30 days of eligibility, but the SC-02 alert fires only after 60 days. The 30-day deadline governs; the alert should be aligned at its source.
- **AI register deadline.** The source notes say 5 days and the published row says 5 business days. This policy uses 5 business days.
- **Charter type is not stated.** This policy assumes a federally insured credit union subject to 12 CFR Parts 717, 748, and 749. If Pynthia is state-chartered, counsel must confirm which red-flag and disposal rules apply.
- **Part 749 appendices.** The supplied hints point to Appendix B for retention and vital records. This policy cites Appendix A for retention guidelines and Appendix B for catastrophic-act preparedness.
- **Approval structure.** The CCO is both owner and sole listed approver. Board approval is required by regulation, and the Board signatory has not been supplied.
- **Version and dates are assumed.** No version, effective date, or review date was supplied. The effective date is provisional until the Board approves the policy.
- **Role-change access.** The notes require mover automation but give no deadline. This policy assumes the same business day.
- **Cadences and limits not supplied.** Confirm the automated scan frequency, the remediation deadline for Low findings, the correction deadlines for configuration drift, the number of failures that counts as repeated, and how often the IR plan and roster are reviewed.
- **Alert thresholds are assumed.** Early-warning points in the IS controls, such as day 25 or 75% of a remediation window, are operating choices for the control owners to confirm.
- **Annual red-flag report.** The report in IS-10 has no event of its own. Compliance should confirm its recipient and whether it is delivered with a quarterly Board report.
- **Other source material.** Bank- and system-specific procedures in the reference documents were left out because they describe other institutions. Password-composition rules were also left out because this policy relies on SSO and MFA.
- **Control number IS-09 is not used.** NCUA and member notification is covered by shared control SC-01, and existing control numbers are kept unchanged.
