---
title: Audit Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Audit, Internal Audit, Audit Committee, Independence, Findings, Risk Acceptance, Work Papers]
---

## General Policy Statement

Pynthia Credit Union performs regular, risk-focused audits of its operational, compliance, financial, and IT functions to confirm that key controls work and that risk management is sound. Audits are conducted or reviewed by people independent of those who develop or maintain what is being tested. The audit function reports to the Audit Committee, not to management, and has unrestricted access to records, personnel, and systems. Every finding is rated, owned, tracked, and closed only after verified remediation or formally approved risk acceptance. This policy binds internal and external auditors alike.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Board review of audit results | Annual results reach the Board → `board.audit_review.recorded` | At least annually, coinciding with Audit Committee delivery | Results summary and resource assessment | [AU-01](#au-01-board-of-directors-oversight) |
| Board approval of this policy | Annual review starts → `policy.board_review.started` | Annually (internal: before plan-year start) | Current policy version | [AU-01](#au-01-board-of-directors-oversight) |
| Audit Committee meeting | Meeting scheduled → `audit.committee_meeting.scheduled` | Monthly (internal: within 5 BD of month-end) | Minutes, reports, open findings | [AU-02](#au-02-audit-committee-governance-and-independence) |
| External auditor engagement | Engagement proposed → `audit.external_engagement.proposed` | Before engagement commences | Scope and cost | [AU-02](#au-02-audit-committee-governance-and-independence) |
| Audit report approval | Report submitted → `audit.report.submitted` | Promptly; internal SLA: within 10 BD of submission | Rated report with exit responses | [AU-02](#au-02-audit-committee-governance-and-independence) |
| Auditor access request | Auditor asks for records, personnel, or systems | Immediately upon request; denial escalated same day | Approved audit plan | [AU-03](#au-03-internal-auditor-independence-and-reporting) |
| Report submission by Internal Audit | Fieldwork is finished | Promptly after fieldwork; internal SLA: within 15 BD of fieldwork completion | Rated findings with root cause | [AU-03](#au-03-internal-auditor-independence-and-reporting) |
| Auditor independence attestation | Plan year starts | Annually (internal: at plan-year start) | Signed attestation | [AU-03](#au-03-internal-auditor-independence-and-reporting) |
| Annual audit plan submission | Plan cycle opens → `audit.plan_cycle.opened` | Annually, before plan year opens | Scope, frequency schedule, risk assessment | [AU-04](#au-04-risk-based-audit-scope-and-frequency) |
| Frequency increase after a poor rating | Poor rating recorded → `audit.poor_rating.recorded` | At next schedule review; internal SLA: within 30 days of rating | Rating and findings | [AU-04](#au-04-risk-based-audit-scope-and-frequency) |
| Required audit types and network assessments | Plan cycle opens → `audit.plan_cycle.opened` | Annually per approved schedule | Seven required audit and assessment types | [AU-05](#au-05-audit-types-and-network-assessments) |
| Draft audit report | Fieldwork completed → `audit.fieldwork.completed` | Internal SLA: within 15 BD of fieldwork completion | Required report elements | [AU-06](#au-06-audit-reporting-and-work-papers) |
| Monthly finding review | Review recorded → `finding.monthly_review.recorded` | Monthly | Open findings and aging | [AU-07](#au-07-finding-tracking-and-escalation) |
| Aged finding escalation | Aging threshold breached → `finding.aging_threshold.breached` | Immediately upon 90-day threshold breach | Aged finding detail | [AU-07](#au-07-finding-tracking-and-escalation) |
| Quarterly finding report | Report delivered → `finding.quarterly_report.delivered` | Quarterly | All findings | [AU-07](#au-07-finding-tracking-and-escalation) |
| Management action plan | Final report issued → `audit.report.issued` | Within 30 days of final report date | Remediation action plan | [AU-08](#au-08-management-response-and-risk-acceptance) |
| Risk acceptance | Acceptance proposed → `finding.risk_acceptance.proposed` | Within 30 days of final report date; Board approval before closure | Documented rationale | [AU-08](#au-08-management-response-and-risk-acceptance) |
| Remediation retest | Remediation reported → `finding.remediation.reported` | Internal SLA: within 15 BD of remediation assertion | Remediation evidence | [AU-09](#au-09-follow-up-audits) |
| Work paper and report retention | Final report issued → `audit.report.issued` | Seven years after the audit report date | Reports and work papers | [AU-10](#au-10-work-paper-retention-and-physical-control) |
| Outside request to see work papers | Request received → `audit.workpaper_access.requested` | At next Audit Committee meeting or sooner if urgent | Access request | [AU-10](#au-10-work-paper-retention-and-physical-control) |
| Record destruction | Record becomes eligible → `record.disposal_eligible` | Within 30 days of eligibility | Disposal eligibility conditions | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |

## AU-01 — Board of Directors Oversight {#au-01-board-of-directors-oversight}

**WHY (Reg cite):** The Board has general direction and control of the credit union under [12 CFR §701.4](https://www.ecfr.gov/current/title-12/section-701.4) and appoints the supervisory committee under [12 USC §1761](https://www.law.cornell.edu/uscode/text/12/1761). It also receives the annual audit report under [12 USC §1761d](https://www.law.cornell.edu/uscode/text/12/1761d).

**SYSTEM BEHAVIOR:** The Board establishes the Audit Committee and records that action in its minutes. At least once a year it reviews audit and testing results and decides whether enough resources are invested to implement and test approved controls. It also reviews and approves this policy every year, even when nothing has changed. Only the Board can approve this policy; management may propose changes but cannot put them into effect.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Board reviews annual audit and testing results (`board.audit_review.recorded`) | Annual results summary (`audit.annual_results_summary`), resource assessment (`policy_decision.assessment` `from audit`), record of delivery to the Board (`policy_event.transmission` `from audit`) | Board review of results and resources (`board.audit_review.recorded`); minutes (`board.minutes.recorded`) | At least annually, coinciding with Audit Committee delivery |
| Annual Board review of this policy starts (`policy.board_review.started`) | Last Board approval date (`policy_event.activity_date` `from policy`), policy document (`policy_evidence.document_id` `from policy`), policy version (`policy_evidence.revision` `from policy`) | Approved policy (`policy.board.approved`); minutes (`board.minutes.recorded`) | Annually (internal: before plan-year start; enforced by `policy.board.approval.due_at`) |

**ALERTS/METRICS:** Alert when Board approval of this policy is not recorded by its due date (target: zero lapses). Track the days since the last Board review of audit results; more than 365 is a breach.

## AU-02 — Audit Committee Governance and Independence {#au-02-audit-committee-governance-and-independence}

**WHY (Reg cite):** [12 CFR §715.3](https://www.ecfr.gov/current/title-12/section-715.3) makes the supervisory committee responsible for determining whether internal controls are established and maintained, and [12 CFR §715.4](https://www.ecfr.gov/current/title-12/section-715.4) requires it to obtain an annual audit. Outside auditors are engaged under the terms in [12 CFR §715.9](https://www.ecfr.gov/current/title-12/section-715.9).

**SYSTEM BEHAVIOR:** The Audit Committee meets at least monthly, manages the audit program, and approves audit frequencies, schedules, objectives, and scope. It engages external auditors, delivers results to the Board, and oversees responses to reports. A submitted report starts the approval clock at once, but the report is not approved until the exit responses have been reconciled to it. To protect independence, the committee alone hires, evaluates, and removes the Chief Audit Executive and controls the audit budget; any management attempt to influence either is escalated to the Board. Write access to report approval, engagement approval, and Chief Audit Executive actions is restricted to the Audit Committee.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Monthly Audit Committee meeting is scheduled (`audit.committee_meeting.scheduled`) | Committee minutes (`policy_evidence.minutes` `from audit`), audit report (`policy_evidence.report_id` `from audit`), open findings report (`policy_evidence.report` `from finding`) | Committee minutes (`audit.committee_minutes.recorded`); finding review (`finding.monthly_review.recorded`) | Monthly (internal: within 5 BD of month-end; enforced by `audit.monthly_schedule_due`) |
| External audit engagement is proposed (`audit.external_engagement.proposed`) | Engagement cost (`audit.engagement_cost`), engagement scope (`policy_obligation.scope` `from audit`) | Approved engagement (`audit.external_engagement.approved`) | Before engagement commences |
| Audit report is submitted to the committee (`audit.report.submitted`) | Engagement scope (`policy_obligation.scope` `from audit`), exit responses (`finding.management_response` `from audit/management_responses`), overall rating (`policy_decision.rating` `from audit`), report (`policy_evidence.report_id` `from audit`) | Approved report (`audit.report.approved`); results delivered to the Board (`audit.results_delivered_to_board`) | Promptly; internal SLA: within 10 BD of submission |
| Committee decides to hire, evaluate, or remove the Chief Audit Executive | Personnel action (`audit.cae_personnel_action`) | Committee decision on the Chief Audit Executive (`audit.cae_action.recorded`) | Per Audit Committee decision; no regulatory deadline |
| A threat to audit independence is identified | Independence escalation (`audit.independence_escalation_raised`) | Independence gap (`audit.gap.detected`); Board review (`board.audit_review.recorded`) | Immediately upon identification |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before audit.report.approved** Register submission and run the ten-day clock. Reconcile exit responses before report approval.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert when a calendar month closes without recorded committee minutes, and when a submitted report passes 10 BD without a decision. Target zero external engagements started before approval and zero open independence escalations.

## AU-03 — Internal Auditor Independence and Reporting {#au-03-internal-auditor-independence-and-reporting}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748) calls for key-control tests to be conducted or reviewed by independent third parties or by staff independent of those who develop or maintain the security program. [12 CFR §715.3](https://www.ecfr.gov/current/title-12/section-715.3) supports extending that independence to all internal controls under committee oversight.

**SYSTEM BEHAVIOR:** The Internal Auditor reports functionally to the Audit Committee, holds no operational responsibilities, and does not audit work they designed or performed. The auditor carries out the approved scope and schedule and reports findings and recommendations on a timely basis. Access to records, personnel, and systems is unrestricted for engagements under the approved plan; a denial is logged as an audit gap and escalated to the Audit Committee the same day. Auditor access is read-only in operational systems, and management cannot narrow or revoke it.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Scheduled audit engagement starts (`audit.engagement.started`) | Approved annual plan (`policy_evidence.plan_id` `from audit`), engagement scope (`policy_obligation.scope` `from audit`), audit schedule (`policy_evidence.schedule` `from audit`) | Engagement opened (`audit.engagement.started`); auditor access in place (`auditor.access_grant`) | Per approved schedule |
| Auditor requests access to records, personnel, or systems | Approved annual plan (`policy_evidence.plan_id` `from audit`) | Access granted (`auditor.access_grant`), or denial logged (`auditor.access.denied`) and gap escalated (`audit.gap.detected`) | Immediately upon request; denial escalated same day |
| Internal Auditor reports results after fieldwork | Fieldwork completion (`audit.fieldwork.completed`), finding description (`policy_finding.description` `from finding`), finding risk rating (`policy_finding.risk_rating` `from finding`), root cause (`policy_finding.root_cause` `from finding`) | Report submitted to the Audit Committee (`audit.report.submitted`) | Promptly after fieldwork; internal SLA: within 15 BD of fieldwork completion |
| Annual independence attestation falls due | Signed attestation (`policy_evidence.attestation` `from auditor`) | Attestation on file (`auditor.independence_attestation`) | Annually (internal: at plan-year start; enforced by `audit.assessment_annual_due_at`) |

**ALERTS/METRICS:** Alert the Audit Committee immediately on any access denial (target: zero unresolved after one business day). Track fieldwork-to-submission time against 15 BD, and target 100% of auditors attested before their first engagement of the plan year.

## AU-04 — Risk-Based Audit Scope and Frequency {#au-04-risk-based-audit-scope-and-frequency}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748) provides that the frequency and nature of control tests should follow the credit union's risk assessment. [12 CFR §715.4](https://www.ecfr.gov/current/title-12/section-715.4) sets the annual audit as the floor.

**SYSTEM BEHAVIOR:** Each year Internal Audit submits a general audit scope, a frequency schedule, and a risk assessment for Audit Committee approval. Within the approved plan, audits are tentatively scheduled each month and then finalized. Weak controls or a poor rating shorten the interval between audits; strong controls may lengthen it, but never beyond one year for a required audit type. A poor rating opens a scheduling review, and frequency increases only once the rating is verified against the completed engagement. Every scope or frequency change is explained in the work papers, including the circumstances and reasons. Internal Audit maintains the plan and schedule; only the Audit Committee can approve them.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual planning cycle opens (`audit.plan_cycle.opened`) | Prior overall ratings (`policy_decision.rating` `from audit`), poor-rating flags (`audit.poor_rating`), tentative schedule (`policy_evidence.schedule` `from audit`), risk assessment results (`risk.assessment_results`) | Annual scope, schedule, and risk assessment submitted (`audit.annual_plan.submitted`) | Annually, before plan year opens (enforced by `audit.assessment_annual_due_at`) |
| Annual plan is submitted to the Audit Committee (`audit.annual_plan.submitted`) | Annual plan (`policy_evidence.plan_id` `from audit`), planned scope (`policy_obligation.scope` `from audit`) | Approved plan (`audit.annual_plan.approved`); finalized schedule (`audit.schedule_finalized`) | At the Audit Committee meeting immediately following submission |
| A change to audit scope or frequency is identified (`audit.scope_change.identified`) | Reason for the change (`policy_decision.change_reason` `from audit`) | Change explained in work papers (`audit.scope_change.documented`) | Before or during the affected audit engagement |
| A poor audit rating is recorded (`audit.poor_rating.recorded`) | Overall rating (`policy_decision.rating` `from audit`), finding description (`policy_finding.description` `from finding`) | Increased audit frequency (`audit.frequency_increased`) | At next schedule review; internal SLA: within 30 days of rating |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before audit.frequency_increased** Open scheduling review. Verify poor rating before increasing frequency.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert when a plan year opens without an approved plan, and when a poor rating passes 30 days without a scheduling decision. Report planned against completed audits monthly, and target zero undocumented scope changes.

## AU-05 — Audit Types and Network Assessments {#au-05-audit-types-and-network-assessments}

**WHY (Reg cite):** [12 CFR §748.0(b)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)) requires a written security program, and [Appendix A to Part 748](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748) calls for regular testing of its key controls, systems, and procedures. The [FFIEC IT Handbook Audit booklet](https://ithandbook.ffiec.gov/it-booklets/audit/) describes the expected coverage of an IT audit program.

**SYSTEM BEHAVIOR:** Each type below is completed at least annually, either by independent staff or by an independent contractor. Internal Audit schedules the work and confirms coverage; how IT tests are executed is governed by the Information Security Policy. Audit work programs draw on examination manuals published by the CFPB, OCC, FDIC, and Federal Reserve and are updated when that guidance changes. Only Internal Audit may mark an assessment complete, and an assessor with a missing independence attestation is not assigned.

- **Administrative audit:** confirms that current processes follow documented policies.
- **Baseline compliance audit:** confirms that policies and processes meet regulations and standards.
- **Social engineering assessment:** tests whether employees recognize and respond properly to attacks.
- **Acceptable use assessment:** tests awareness of, and compliance with, acceptable use and confidentiality agreements.
- **Vulnerability assessment:** identifies known weaknesses in internal and external systems and checks that patching works.
- **Penetration test:** probes internal and external systems and networks for exploitable weaknesses.
- **System configuration assessment:** compares systems with an industry-accepted standard or baseline.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual planning cycle opens (`audit.plan_cycle.opened`) | Annual plan (`policy_evidence.plan_id` `from audit`), prior-year results (`audit.annual_results_summary`), audit or assessment type (`policy_decision.review_type` `from audit`) | Each required type scheduled (`audit.assessment.scheduled`) | Annually per approved schedule (enforced by `audit.cycle_timer`) |
| An audit or assessment starts (`audit.engagement.started`) | Audit or assessment type (`policy_decision.review_type` `from audit`), engagement scope (`policy_obligation.scope` `from audit`), independence attestation (`policy_evidence.attestation` `from auditor`) | Fieldwork record (`audit.fieldwork.logged`) | Per schedule |
| Fieldwork is completed (`audit.fieldwork.completed`) | Finding description (`policy_finding.description` `from finding`), finding risk rating (`policy_finding.risk_rating` `from finding`) | Completed assessment (`audit.assessment.completed`); draft report (`audit.report.drafted`) | Promptly after fieldwork |
| A regulatory change affecting an audit work program is identified | Identified change (`policy_finding.identified` `from regulatory`) | Updated audit scope (`audit.scope_change.documented`) | Upon identification of regulatory change |

**ALERTS/METRICS:** Alert when any of the seven required types is within 60 days of its annual deadline and not yet scheduled. Target 100% annual completion by type.

## AU-06 — Audit Reporting and Work Papers {#au-06-audit-reporting-and-work-papers}

**WHY (Reg cite):** [12 CFR §715.10(a)](https://www.ecfr.gov/current/title-12/section-715.10#p-715.10(a)) governs delivery of the audit report, and [12 CFR §715.10(b)](https://www.ecfr.gov/current/title-12/section-715.10#p-715.10(b)) requires a complete set of original working papers supporting each audit.

**SYSTEM BEHAVIOR:** Every report states the audit scope and objective, dates of coverage, findings and deficiencies, recommendations, root cause, management responses, responsible party, and implementation date. It carries an overall rating and a rating for each finding: **High** when a critical control is missing or failing, policy is violated, or the exposure is material, regulatory, or legal; **Moderate** when impact is isolated or other controls mitigate it; **Low** when impact is small and the point is an improvement. Work papers cover every area in scope, describe the procedures followed, and hold enough evidence to support each conclusion. The draft may be prepared while exit responses are outstanding, but its rating is verified and the responses reconciled before the draft is complete, and only the approved, rated edition is issued. Limits on the work performed are disclosed in the scope. Only Internal Audit may edit reports and work papers; management supplies responses but cannot change findings or ratings.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Fieldwork is completed (`audit.fieldwork.completed`) | Exit responses (`finding.management_response` `from audit/management_responses`), overall rating (`policy_decision.rating` `from audit`), finding description (`policy_finding.description` `from finding`), implementation date (`policy_event.activity_date` `from finding`), responsible party (`policy_party.owner` `from finding`), finding risk rating (`policy_finding.risk_rating` `from finding`), root cause (`policy_finding.root_cause` `from finding`) | Completed work papers (`audit.record_written`); draft report (`audit.report.drafted`) | Internal SLA: within 15 BD of fieldwork completion |
| Management answers the findings at the exit meeting | Report (`policy_evidence.report_id` `from audit`), implementation date (`policy_event.activity_date` `from finding`), management response (`finding.management_response`), responsible party (`policy_party.owner` `from finding`) | Exit responses received (`audit.management_responses.received`) | Before final report issuance |
| Final report is issued (`audit.report.issued`) | Distribution list (`audit.distribution_list`), overall rating (`policy_decision.rating` `from audit`), report (`policy_evidence.report_id` `from audit`), finding risk rating (`policy_finding.risk_rating` `from finding`) | Report distributed (`audit.report_distributed`); findings opened for tracking (`finding.opened`) | Promptly after Audit Committee approval |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before audit.report.drafted** Prepare draft on the fieldwork clock. Verify draft rating then reconcile exit responses.
- **Before audit.management_responses.received** Conduct exit meeting with answers outstanding. Verify exit responses before final issue.
- **Before audit.report.issued** Keep the opening prerequisite in place. Verify approved rated edition before issue.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert when a draft passes 15 BD from fieldwork completion. Target zero issued reports with a missing required element, a missing rating, or no supporting work papers.

## AU-07 — Finding Tracking and Escalation {#au-07-finding-tracking-and-escalation}

**WHY (Reg cite):** [12 CFR §715.3](https://www.ecfr.gov/current/title-12/section-715.3) charges the supervisory committee with determining that internal controls are effectively maintained, which depends on knowing which deficiencies remain open. The monthly, 90-day, and quarterly intervals are Pynthia's own standards.

**SYSTEM BEHAVIOR:** Findings from internal audits, external audits, and examinations are tracked in one population and followed up with department supervisors. Each has a responsible party at supervisor level or above. The Compliance Committee reviews open findings monthly. A finding still open at 90 days is escalated to the Audit Committee and Board whatever its rating, and an extended implementation date does not stop that clock. All findings, open or closed in the period, are formally reported to the Audit Committee at least quarterly. Departments may update remediation progress; only Internal Audit may change a finding's rating, source, or opening date.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A finding is opened from an audit or examination (`finding.opened`) | Source (`policy_finding.source` `from deficiency`), description (`policy_finding.description` `from finding`), responsible party (`policy_party.owner` `from finding`), risk rating (`policy_finding.risk_rating` `from finding`), root cause (`policy_finding.root_cause` `from finding`), severity (`policy_finding.severity` `from finding`) | Tracked finding (`finding.opened`); department supervisor informed (`finding.communicated`) | Immediately upon identification |
| Compliance Committee reviews open findings (`finding.monthly_review.recorded`) | Aging report (`policy_evidence.report` `from deficiency`), open findings report (`policy_evidence.report` `from finding`), remediation status (`policy_finding.remediation_status` `from finding`) | Monthly review on record (`finding.monthly_review.recorded`) | Monthly (enforced by `finding.monthly.review.due`) |
| A finding passes the aging threshold (`finding.aging_threshold.breached`) | Aging report (`policy_evidence.report` `from deficiency`), description (`policy_finding.description` `from finding`), responsible party (`policy_party.owner` `from finding`), risk rating (`policy_finding.risk_rating` `from finding`) | Escalation to the Audit Committee and Board (`finding.escalated`); critical findings marked separately (`finding.critical.escalated`) | Immediately upon 90-day threshold breach (enforced by `finding.escalation.due_at`) |
| Quarterly findings report is delivered to the Audit Committee (`finding.quarterly_report.delivered`) | Open findings report (`policy_evidence.report` `from finding`), remediation status (`policy_finding.remediation_status` `from finding`), risk rating (`policy_finding.risk_rating` `from finding`) | Quarterly report of all findings (`finding.quarterly_report.delivered`) | Quarterly (enforced by `finding.quarterly.report.due`) |

**ALERTS/METRICS:** Warn the responsible party at 60 days open and alert at 90 days (target: zero findings past 90 days without escalation). Report open findings by rating, age, source, and department each month.

## AU-08 — Management Response and Risk Acceptance {#au-08-management-response-and-risk-acceptance}

**WHY (Reg cite):** [12 CFR §715.3](https://www.ecfr.gov/current/title-12/section-715.3) looks to controls that are effectively maintained, so each deficiency must be fixed or knowingly accepted at the right level. [12 CFR §701.4](https://www.ecfr.gov/current/title-12/section-701.4) places responsibility for the credit union's direction and control with the Board.

**SYSTEM BEHAVIOR:** Within 30 days of the final report date, management either records a remediation action plan or formally proposes to accept the risk. This is separate from the exit response given before the report is issued. An action plan names the corrective action, the people involved, the implementation date, and the procedures to be updated. A risk acceptance states management's full rationale, names an accountable owner, and goes to the Audit Committee. It generally needs Board-level approval, and the finding stays open until the required approval is recorded. Management may propose an acceptance but cannot approve its own.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Final report is issued and the response clock starts (`audit.report.issued`) | Report (`policy_evidence.report_id` `from audit`), finding description (`policy_finding.description` `from finding`), responsible party (`policy_party.owner` `from finding`), risk rating (`policy_finding.risk_rating` `from finding`) | Findings sent to management for response (`finding.communicated`) | Response due within 30 days of final report date (enforced by `finding.response.due_at`) |
| Management commits to remediate (`finding.management_response.recorded`) | Corrective action (`policy_obligation.required_action` `from audit_detail`), implementation date (`policy_event.activity_date` `from finding`), responsible party (`policy_party.owner` `from finding`) | Remediation action plan (`finding.management_response.recorded`); remediation clock running (`audit.remediation.timer`) | Within 30 days of final report date |
| Management proposes to accept the risk (`finding.risk_acceptance.proposed`) | Rationale on the finding (`policy_decision.risk_reason` `from finding`), accountable owner (`policy_party.owner_id` `from risk_acceptance`), rationale on the acceptance record (`policy_decision.risk_reason` `from risk_acceptance`) | Risk acceptance package (`finding.risk_acceptance_package`); decision (`finding.risk_acceptance.decided`) | Within 30 days of final report date; Board approval before closure |
| Risk acceptance is decided at the required level (`risk_acceptance.decided`) | Risk acceptance package (`policy_evidence.review_packet` `from finding`) | Recorded decision (`risk_acceptance.decided`); finding closed when accepted (`finding.closed`) | Per Board/Audit Committee meeting schedule |

**ALERTS/METRICS:** Remind management at day 20 and alert the Audit Committee at day 31 when neither a plan nor a proposed acceptance exists. Target zero findings closed by risk acceptance without the required approval, and report accepted risks by rating each quarter.

## AU-09 — Follow-Up Audits {#au-09-follow-up-audits}

**WHY (Reg cite):** [12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748) calls for independent testing or review of key controls, and a corrected control is not proven until it has been retested. [12 CFR §715.3](https://www.ecfr.gov/current/title-12/section-715.3) supports the same discipline for all internal controls.

**SYSTEM BEHAVIOR:** Management's statement that a finding is fixed does not close it. Internal Audit reviews the evidence and retests the control before any remediated finding closes. If the fix is inadequate, the finding stays open, goes back to the responsible party, and receives a new implementation date without resetting its age. A poor prior rating leads to more frequent audits once the prior engagement and its rating have been verified. Open items from earlier audits and examinations are also checked during the next audit of the same area. Only Internal Audit may verify or reject closure, and no one may verify their own remediation work.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Management reports that remediation is complete (`finding.remediation.reported`) | Implementation date (`policy_event.activity_date` `from finding`), remediation evidence (`finding.remediation_evidence`), responsible party (`policy_party.owner` `from finding`) | Retest result (`deficiency.retest_result`) | Internal SLA: within 15 BD of remediation assertion |
| Internal Audit verifies the remediation (`finding.closure.verified`) | Retest result (`policy_decision.check_result` `from deficiency`), closure evidence (`finding.closure_evidence`), finding description (`policy_finding.description` `from finding`) | Finding closed (`finding.closed`); closure record (`finding.closure.logged`) | Upon satisfactory verification |
| Internal Audit rejects the remediation (`finding.closure.rejected`) | Retest result (`policy_decision.check_result` `from deficiency`), finding description (`policy_finding.description` `from finding`) | Rejection sent to the responsible party (`finding.communicated`); new implementation date (`finding.implementation_date`) | Immediately upon determination |
| A poor audit rating is recorded (`audit.poor_rating.recorded`) | Overall rating (`policy_decision.rating` `from audit`) | Enhanced audit frequency (`audit.frequency_increased`) | At next schedule review (see AU-04) |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before audit.frequency_increased** Prepare scheduling review. Verify prior engagement before increasing frequency.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert when a remediation claim passes 15 BD without a retest result. Target zero remediated findings closed without verification, and track the closure rejection rate and repeat findings by department.

## AU-10 — Work Paper Retention and Physical Control {#au-10-work-paper-retention-and-physical-control}

**WHY (Reg cite):** [12 CFR §715.10(b)](https://www.ecfr.gov/current/title-12/section-715.10#p-715.10(b)) makes the supervisory committee responsible for maintaining original working papers and giving NCUA access to them. [12 CFR Part 749](https://www.ecfr.gov/current/title-12/part-749) covers credit union record preservation; the seven-year period is Pynthia's own standard.

**SYSTEM BEHAVIOR:** Work papers and audit reports are retained for seven years after the audit report date. Work papers belong to Internal Audit, stay under its control, and are kept in a secure location; the auditor knows where they are at all times during an audit. Anyone outside Internal Audit who asks to see them needs Audit Committee approval first, and the request is logged when it arrives. That approval step does not limit or delay access NCUA is entitled to by regulation. What happens after the retention clock is set is governed by [SC-02](#sc-02-record-retention-lifecycle-mechanics). Write access to work papers is restricted to Internal Audit.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Final report is issued (`audit.report.issued`) | Report (`policy_evidence.report_id` `from audit`) | Seven-year retention applied to the report and work papers (`audit.retention.applied`); expiry date set (`audit.retention.expires_at`) | Immediately upon report issuance (enforced by `audit.retention.expires_at`) |
| Someone outside Internal Audit asks to see work papers (`audit.workpaper_access.requested`) | Requester, purpose, and papers sought (`audit.access_request_detail`) | Logged request (`audit.workpaper_access.requested`) | Immediately upon receipt |
| Audit Committee decides the request (`audit.workpaper_access.decided`) | Requester, purpose, and papers sought (`audit.access_request_detail`) | Approval or denial (`audit.workpaper_access.decided`) | At next Audit Committee meeting or sooner if urgent |

**ALERTS/METRICS:** Alert when an issued report has no retention expiry date (target: zero). Alert immediately on any work paper access from outside Internal Audit without an approval on record.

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

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer, maintains this policy and coordinates its controls. Ownership of the document gives no authority over audit scope, findings, ratings, audit staff, or the audit budget.
- **Approver:** Patrick Wilson, Chief Compliance Officer. Board approval is also required, as set out in [AU-01](#au-01-board-of-directors-oversight).
- **Required participants:** Board of Directors, Audit Committee, and Internal Audit.
- **Review cadence:** At least annually, and sooner after a material change in regulation, charter, or audit structure.
- **Related policies:** Information Security Policy (security control testing and IT audit execution); BSA Policy, control BA-15 (BSA/AML independent testing); Internal Controls Policy (control design and ownership); Enterprise Risk Management Policy (risk taxonomy and assessment method); Record Retention Policy (retention schedules and destruction).
- **Outside this policy:** Work paper preparation, sample sizing, exit interview technique, and audit work programs are kept as operating procedures.

| Role | Name | Signature | Date |
|---|---|---|---|
| Owner and approver | Patrick Wilson, Chief Compliance Officer | Pending | Pending |
| Board of Directors | Board Chair | Pending | Pending |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **Version and dates are proposed.** The source material gave no version, effective date, or review date. The policy takes effect only when the Board approves it, and the dates should then be corrected.
- **The Audit Committee is assumed to be the supervisory committee.** NCUA rules assign the annual audit and work paper duties to a supervisory committee. Pynthia must confirm that its Audit Committee is that body and meets the membership limits in federal law or its state equivalent.
- **Charter type needs confirmation.** The source material does not say whether Pynthia is federally or state chartered. A state charter would change which of the Part 715, Part 701, and Federal Credit Union Act provisions apply directly.
- **Compliance ownership may weaken audit independence.** The Chief Compliance Officer owns this policy and is its only listed approver, yet compliance is itself audited. The Board should confirm this arrangement or name the Audit Committee as owner or co-approver.
- **Seven-year retention may be too short for some records.** NCUA's record preservation guidance in Part 749, Appendix A should be checked for audit reports and committee records it recommends keeping permanently. Any such record must be classed as permanent before a disposal date is set.
- **The shared retention control cites a bank rule.** Part 364, Appendix B applies to FDIC-supervised institutions, not credit unions. Pynthia follows it here only as an internal standard; the NCUA counterpart is Part 748, Appendix A. The shared text should be corrected at its source.
- **Three months is treated as 90 days.** The source notes say three months; the existing deadline says 90 days. This policy uses 90 days.
- **Two response points are assumed.** Exit responses are due before the final report is issued, while the action plan or risk acceptance is due within 30 days after the final report date. Management should confirm that both are intended.
- **Report drafting and submission share one 15-business-day limit.** Both run from fieldwork completion, leaving no reserved time between draft and submission. The Audit Committee should confirm the limit is workable.
- **Board approval of risk acceptance has no stated exceptions.** The source says it is "generally" required. Until the Board defines which findings the Audit Committee may accept alone, every acceptance goes to the Board.
- **Risk acceptance may miss its 30-day limit.** The decision depends on Board and Audit Committee meeting dates. This policy assumes the proposal is due in 30 days and the finding stays open until the decision.
- **Some triggers have no event code.** Chief Audit Executive actions, independence threats, access requests, post-fieldwork reporting, annual attestations, exit responses, regulatory changes, and blocked permanent-record disposals are described in words only. Engineering must decide how each is detected.
- **Some timers are shared.** The committee meeting deadline uses the monthly audit scheduling timer, and the independence attestation uses the annual assessment timer. Engineering should confirm that each duty can still be tracked and alerted on separately.
- **Some evidence has no dedicated field.** Board establishment of the Audit Committee, audit budget control, dates of coverage, recommendations, and work paper location are required here but are not separate inputs in the event tables. For now they are evidenced in minutes, reports, and work papers.
- **Alert thresholds are proposed.** Warning points such as 60 days for aging findings, day 20 for responses, and 60 days for unscheduled assessments were set for this policy and need owner confirmation.
- **Audit manual sources omit NCUA.** The source list names CFPB, OCC, FDIC, and Federal Reserve manuals. NCUA's examination guidance should probably be added for a credit union.
