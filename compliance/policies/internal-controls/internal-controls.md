---
title: Internal Controls Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Internal Controls, Segregation of Duties, Authorization Limits, Reconciliation, Access Control, Change Management, Overrides, Control Self-Assessment, Audit Trail]
---

## General Policy Statement

Pynthia Credit Union maintains a system of internal controls that safeguards assets, keeps financial reporting reliable, and promotes compliance with law. The policy covers every operational and financial process, business unit, employee and supporting system, including work third-party service providers perform on the credit union's behalf. Its posture is preventive first: no one person may initiate, approve, record and conceal a transaction, incompatible duties are blocked before they are granted, and authority is proven before execution. Where prevention is not practical, a documented compensating control is required. Internal controls give reasonable assurance, not certainty, so management tests them, records what fails, and reports the results to the board and the Supervisory Committee.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Annual framework review | Board cycle opens → `governance.board_cycle.opened` | Annual (internal: 30 days before year-end) | Control register, open findings, responsibility registry | [IC-01](#ic-01-control-environment-and-governance) |
| Framework reported to the board | Framework approved → `control.framework.approved` | Same meeting cycle | Board minutes | [IC-01](#ic-01-control-environment-and-governance) |
| Control owner vacancy filled | Owner assigned → `control.owner.assigned` | 5 business days (internal SLA) | Control register, vacancy reason | [IC-01](#ic-01-control-environment-and-governance) |
| Duty-conflict check on a role request | Role requested → `access.role.requested` | Real-time (before grant executes) | Segregation-of-duties matrix | [IC-02](#ic-02-segregation-of-duties) |
| Attempted duty violation | Violation logged → `sod.violation.logged` | Immediate | Initiator, transaction type | [IC-02](#ic-02-segregation-of-duties) |
| Compensating control | Control proposed → `sod.compensating_control.proposed` | Before conflicting access is granted | Conflict, risk rationale | [IC-02](#ic-02-segregation-of-duties) |
| Duty matrix review | Review timer fires → `sod.review.timer` | Annual | Matrix version | [IC-02](#ic-02-segregation-of-duties) |
| Transaction approval | Approval recorded → `transaction.approval.recorded` | Before execution | Role limits, amount, type | [IC-03](#ic-03-authorization-and-approval-limits) |
| High-risk transaction | Dual control completed → `transaction.dual_control.completed` | Before execution | Initiator, second person | [IC-03](#ic-03-authorization-and-approval-limits) |
| Change to authority limits | Change proposed → `authority.matrix_change.proposed` | Before new limits take effect | Rationale, Finance concurrence | [IC-03](#ic-03-authorization-and-approval-limits) |
| Authority matrix review | Framework review due → `control.framework.review.due_at` | Annual | Role limits | [IC-03](#ic-03-authorization-and-approval-limits) |
| Cash and high-volume accounts | End of day closes → `gl.eod.closed` | Daily | Cash reconciliation, ledger balances | [IC-04](#ic-04-reconciliations) |
| All other accounts | Period closes → `gl.period.closed` | Monthly | Trial balance | [IC-04](#ic-04-reconciliations) |
| Aged reconciling item | Item escalated → `recon.item.escalated` | Per defined aging threshold (internal: 30 days for suspense/clearing) | Item, age, owner, research | [IC-04](#ic-04-reconciliations) |
| Escalated item resolved | Item resolved → `recon.item.resolved` | Per escalation due date | Research notes | [IC-04](#ic-04-reconciliations) |
| New-hire access | Employee hired → `employee.hired` | Before system access is needed; SOD check must clear first | Justification, manager approval | [IC-05](#ic-05-access-and-change-controls) |
| Entitlement review, scheduled | Review due → `access.review.due` | Annual minimum | Entitlements, user roster | [IC-05](#ic-05-access-and-change-controls) |
| Separation | Employee separated → `employee.separated` | Same day as separation | Entitlements to remove | [IC-05](#ic-05-access-and-change-controls) |
| System or control-configuration change | Request submitted → `change.rfc.submitted` | Before deployment; CAB review within defined change window | Request, risk rating, test evidence, backout plan | [IC-05](#ic-05-access-and-change-controls) |
| Post-deployment review | Change completed → `change.completed` | Within 5 business days of deployment | Deployment record | [IC-05](#ic-05-access-and-change-controls) |
| Control override | Override invoked → `control.override.invoked` | Real-time, before overridden action proceeds | Control, rationale, user | [IC-06](#ic-06-exception-and-override-management) |
| Above-limit override | Override exceeds the approver's authority | Before execution | Senior approver, decision | [IC-06](#ic-06-exception-and-override-management) |
| Control exception | Exception registered → `exception.registered` | Before the exception takes effect | Approver, scope, expiry, rationale | [IC-06](#ic-06-exception-and-override-management) |
| Exception nearing expiry | Expiry warning → `exception.expiring` | Per defined expiry warning period | Registered exception | [IC-06](#ic-06-exception-and-override-management) |
| Override analytics | Analytics due → `override.analytics_due` | Per defined cycle (internal: monthly) | Overrides and exceptions for the period | [IC-06](#ic-06-exception-and-override-management) |
| Control self-assessment | Cycle opens → `csa.cycle.opened` | Per defined CSA cycle (internal: semi-annual minimum) | Control register, prior results | [IC-07](#ic-07-monitoring-and-self-assessment) |
| Management testing | Review completed → `monitoring.review.completed` | Per monitoring plan cycle | Sample specification, scope | [IC-07](#ic-07-monitoring-and-self-assessment) |
| Remediation plan | Deficiency logged → `deficiency.logged` | Within 5 business days of identification | Owner, severity, source | [IC-07](#ic-07-monitoring-and-self-assessment) |
| Remediation completed | Plan timer fires → `deficiency.plan.timer` | Per assigned due date | Retest result | [IC-07](#ic-07-monitoring-and-self-assessment) |
| Deficiency reporting | Board cycle opens → `governance.board_cycle.opened` | Quarterly minimum | Deficiency aging report | [IC-07](#ic-07-monitoring-and-self-assessment) |
| Audit entry | Transaction or control event occurs | Real-time, synchronous with the event | Actor, role | [IC-08](#ic-08-audit-trail-and-recordkeeping) |
| Retention clock | Control document created or closed | At document creation or closure | Anchor date, record class | [IC-08](#ic-08-audit-trail-and-recordkeeping) |
| Log integrity test | Test due → `record.integrity.test.due` | Per defined schedule (internal: monthly) | Audit-log population | [IC-08](#ic-08-audit-trail-and-recordkeeping) |
| Legal hold placed | Hold created → `legal_hold.created` | Immediately upon notice | Matter, scope | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Hold scope updated | Hold applied → `record.hold.applied` | Within 1 BD of identification | Updated scope | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Legal hold released | Release confirmed → `legal_hold.clear.confirmed` | Upon written authorization from CCO or General Counsel | Release authorization | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Record eligible for disposal | Eligibility recorded → `record.disposal_eligible` | Within 30 days of eligibility | Expiry, hold status | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Destruction | Disposal executed → `disposal.executed` | At time of destruction | Manifest, certificate | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Attempted disposal of a permanent record | System block | Immediately upon detection | Record class | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |

## IC-01 — Control Environment and Governance {#ic-01-control-environment-and-governance}

**WHY (Reg cite):** The board keeps ultimate responsibility for the credit union's direction and control even when it delegates operations ([12 U.S.C. §1761b](https://www.law.cornell.edu/uscode/text/12/1761b); [12 CFR §701.4(a)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(a))). The Supervisory Committee must determine whether internal controls are established and effectively maintained ([12 CFR §715.3(b)(1)](https://www.ecfr.gov/current/title-12/section-715.3#p-715.3(b)(1))).

**SYSTEM BEHAVIOR:** The control register is the framework's single inventory. It lists each material process, its controls, and one named owner per control, and it is organized around control environment, risk assessment, control activities, information and communication, and monitoring. Once a year, in one board cycle, the Chief Compliance Officer presents the register, open findings and the responsibility registry; the board approves the framework and the Supervisory Committee receives the same report. When an owner leaves or changes roles, the vacancy timer runs until a new owner is assigned, and the reason for the vacancy stays on file. Every employee is responsible for the controls in their own function. Write access to the control register is restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Board cycle for the annual framework review opens (`governance.board_cycle.opened`) | Control register (`policy_evidence.register` `from control`), open finding descriptions (`policy_finding.description` `from finding`), remediation status (`policy_finding.remediation_status` `from finding`), responsibility registry (`policy_evidence.register` `from governance`) | Approved control framework (`control.framework.approved`) | Annual (internal: 30 days before year-end; enforced by `control.framework.review.due_at`) |
| Board approves the control framework (`control.framework.approved`) | Board minutes recording the approval (`policy_evidence.minutes` `from board`) | Framework report delivered to the board and Supervisory Committee (`governance.board_report.delivered`) | Same meeting cycle |
| Control owner assigned to a new or vacated control (`control.owner.assigned`) | Control register (`policy_evidence.register` `from control`), reason for the vacancy (`policy_finding.failure_reason` `from control`) | Named owner recorded in the register (`control.owner.assigned`) | 5 business days (internal SLA; enforced by `control.owner_vacancy_timer`) |

**ALERTS/METRICS:** Alert on any control without an owner past 5 business days (target: zero) and on an annual framework review not approved 30 days before year-end. Track the share of material processes with a named control owner (target: 100%).

## IC-02 — Segregation of Duties {#ic-02-segregation-of-duties}

**WHY (Reg cite):** Policies and control procedures must be sufficient to safeguard against error, conflict of interest, self-dealing and fraud ([12 CFR §715.3(b)(4)](https://www.ecfr.gov/current/title-12/section-715.3#p-715.3(b)(4))). NCUA's safeguarding guidelines name dual control procedures and segregation of duties as measures for staff with access to member information ([12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748)).

**SYSTEM BEHAVIOR:** No person may hold more than one of these phases for the same transaction: initiation, authorization, custody, recording, reconciliation. The segregation-of-duties matrix lists the incompatible combinations. The system checks each role request against the current matrix version, blocks a conflicting grant, and records the conflict. An attempt to perform an incompatible step on a transaction is also stopped and logged with the person who initiated it. Where staffing makes separation impractical, a compensating control such as job rotation or close supervisory review may be approved, but only with the conflict and risk rationale documented and only before the conflicting access is granted. Write access to the matrix and to compensating-control approvals is restricted to Compliance, and no one may approve a compensating control over their own access.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Role or entitlement requested (`access.role.requested`) | Requested role (`access.role_id`), entitlements it carries (`access.role_entitlements`), matrix version in force (`policy_evidence.revision` `from sod`) | Check outcome (`sod.check_result`); on a conflict, the conflict record (`sod.conflict.detected`) and blocked grant (`sod.grant.blocked`) | Real-time (before grant executes) |
| Attempt to perform incompatible duties on a transaction (`sod.violation.logged`) | Matrix version in force (`policy_evidence.revision` `from sod`), initiator (`policy_party.initiator` `from transaction`), transaction type (`transaction.type`) | Violation entry (`sod.violation.logged`) | Immediate |
| Compensating control proposed for an unavoidable conflict (`sod.compensating_control.proposed`) | Proposed control (`sod.compensating_control`), conflict (`policy_finding.conflict` `from sod`), risk rationale (`policy_decision.risk_reason` `from sod`) | Approved compensating control (`sod.compensating_control.approved`) | Before conflicting access is granted |
| Annual matrix review comes due (`sod.review.timer`) | Matrix version under review (`policy_evidence.revision` `from sod`) | Updated authority and duty matrix (`authority.matrix.updated`) | Annual (`sod.review.timer`) |

**ALERTS/METRICS:** Alert immediately on every logged violation and on any conflicting access that is live without an approved compensating control (target: zero). Trend blocked grants by business unit and compensating controls outstanding.

## IC-03 — Authorization and Approval Limits {#ic-03-authorization-and-approval-limits}

**WHY (Reg cite):** The board may delegate the execution of operations but not its responsibility for them, so delegated authority has to be written down and bounded ([12 CFR §701.4(a)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(a))). The Supervisory Committee must determine whether the board's plans, policies and control procedures are properly administered ([12 CFR §715.3(b)(3)](https://www.ecfr.gov/current/title-12/section-715.3#p-715.3(b)(3))).

**SYSTEM BEHAVIOR:** The authority matrix sets transaction and approval limits by role. Before a transaction executes, the system compares its amount and type with the approver's role limit and requires a recorded approval; an approval above that limit does not count, and the request follows [IC-06](#ic-06-exception-and-override-management). A transaction flagged as high-risk also needs dual control, meaning a second authorized person who is not the initiator. Transactions may not be split to stay under a limit. A change to the matrix needs a written rationale and Finance concurrence, and new limits do not apply until the updated matrix is recorded. Write access to the authority matrix is restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Approval given on a transaction (`transaction.approval.recorded`) | Role limits (`policy_obligation.limits` `from authority_matrix`), amount (`policy_event.amount` `from transaction`), transaction type (`transaction.type`), approver's role (`policy_party.role` `from user`) | Documented approval (`transaction.approval.recorded`) | Before execution |
| Second person completes dual control on a high-risk transaction (`transaction.dual_control.completed`) | Amount (`policy_event.amount` `from transaction`), dual-control requirement (`policy_decision.additional_control` `from transaction`), initiator (`policy_party.initiator` `from transaction`), second person (`policy_party.party_id` `from user`) | Dual-control record (`transaction.dual_control.completed`) | Before execution |
| Change to authority limits proposed (`authority.matrix_change.proposed`) | Change rationale (`policy_decision.change_reason` `from authority`), Finance concurrence (`policy_decision.approval` `from authority`) | Updated authority matrix (`authority.matrix.updated`) | Before new limits take effect |
| Annual review of the authority matrix comes due (`control.framework.review.due_at`) | Current role limits (`policy_obligation.limits` `from authority_matrix`) | Reviewed and updated authority matrix (`authority.matrix.updated`) | Annual |

**ALERTS/METRICS:** Alert on any transaction executed without a recorded approval, above the approver's limit without a senior decision, or without required dual control (target: zero for each). Report dual-control cases in which the initiator and second person match (target: zero).

## IC-04 — Reconciliations {#ic-04-reconciliations}

**WHY (Reg cite):** Accounting records and financial reports must be prepared promptly and accurately reflect operations and results ([12 CFR §715.3(b)(2)](https://www.ecfr.gov/current/title-12/section-715.3#p-715.3(b)(2))). Reconciled ledgers also support the reports filed under [12 CFR §741.6](https://www.ecfr.gov/current/title-12/section-741.6) and the Supervisory Committee's verification of member accounts under [12 CFR §715.8](https://www.ecfr.gov/current/title-12/section-715.8).

**SYSTEM BEHAVIOR:** Cash and high-volume accounts are reconciled every day after end-of-day close. All other general ledger, subsidiary ledger, suspense and clearing accounts are reconciled every month after period close. Each unmatched amount becomes a reconciling item with an owner and an age. An item that reaches its aging threshold is escalated with its research to date and given a resolution due date; it closes only when the research explains the difference. Items may not be written off, netted or re-dated to avoid escalation. The preparer of a reconciliation may not have posted the entries being reconciled. Write access to reconciliation records is restricted to Finance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| End-of-day close (`gl.eod.closed`) | Cash reconciliation (`cash.recon`), general ledger balances (`policy_resource.balances` `from gl`) | Completed daily reconciliation (`recon.daily.completed`); each unmatched amount recorded (`recon.item`) | Daily (`recon.daily_due`) |
| Accounting period close (`gl.period.closed`) | Trial balance (`gl.trial_balance`) | Completed monthly reconciliation (`recon.monthly.completed`) | Monthly (`recon.monthly_due`) |
| Reconciling item reaches its aging threshold (`recon.item.escalated`) | Item (`policy_evidence.custody_item` `from recon`), age in days (`policy_resource.measure_period` `from recon`), item owner (`policy_party.owner` `from recon`), research to date (`policy_finding.investigation_notes` `from recon`) | Escalation with a resolution due date (`recon.item.escalated`) | Per defined aging threshold (internal: 30 days for suspense/clearing; enforced by `recon.item_aging_timer`) |
| Reconciling item explained and cleared (`recon.item.resolved`) | Research supporting the resolution (`policy_finding.investigation_notes` `from recon`) | Resolved item (`recon.item.resolved`) | Per escalation due date |

**ALERTS/METRICS:** Alert on any daily or monthly reconciliation past due, any suspense or clearing item older than 30 days without an escalation, and any escalated item past its due date (target: zero for each). Track the count, value and age distribution of open items.

## IC-05 — Access and Change Controls {#ic-05-access-and-change-controls}

**WHY (Reg cite):** A credit union's security program must protect member records and guard against embezzlement ([12 CFR §748.0(b)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b))). NCUA's safeguarding guidelines call for access limited to authorized individuals and for system modifications that stay consistent with the security program ([12 CFR Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748#Appendix-A-to-Part-748)); the [FFIEC Information Security booklet](https://ithandbook.ffiec.gov/it-booklets/information-security/) describes examiner expectations.

**SYSTEM BEHAVIOR:** Access is granted by role, at the least privilege the job needs, and only with a business justification, manager approval and a cleared segregation-of-duties check. Entitlements are reviewed at least once a year and again whenever someone changes roles; access the new role does not need is removed. Access ends the day employment ends. A change to a financial system or a control configuration needs a change request with a risk rating, test evidence and a backout plan, and the Change Advisory Board (CAB) must decide it before deployment. Every completed change gets a post-deployment review. No one may approve their own access or deploy a change they alone approved. Technical access standards belong to the Information Security Policy. Provisioning rights are restricted to the access administrators, and CAB decisions to CAB members.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee hired into a role needing access (`employee.hired`) | Business justification (`policy_decision.justification` `from access`), manager approval (`policy_decision.approval` `from access`), employee (`policy_party.party_id` `from employee`), duty-conflict check outcome (`policy_decision.check_result` `from sod`), role (`policy_party.role` `from user`) | Provisioned access (`access.provisioned`); entitlement record (`access_right.recorded`) | Before system access is needed; SOD check must clear first |
| Entitlement review comes due (`access.review.due`) | Last review time (`policy_event.observed_at` `from access`), role entitlements (`access.role_entitlements`), user roster (`access.user_roster`) | Completed entitlement review (`access_review.completed`) | Annual minimum ; on role change, within 5 business days (`access.review.due`) |
| Employee separated (`employee.separated`) | Entitlements to remove (`access.role_entitlements`), employee (`policy_party.party_id` `from employee`) | Access removed (`access.deprovisioned`) | Same day as separation (`access.deprovision.due_at`) |
| Change request submitted for a financial system or control configuration (`change.rfc.submitted`) | Change request (`policy_decision.request` `from change`), risk rating (`policy_finding.risk_rating` `from change`), test evidence (`change.test_evidence`), backout plan (`change.backout_plan`) | CAB decision (`change.cab_decision.recorded`) | Before deployment; CAB review within defined change window (`change.cab.review.due_at`) |
| Change completed (`change.completed`) | Deployment record (`change.deployment_record`) | Post-deployment review (`change.post_review.completed`) | Within 5 business days of deployment (`change.post.review.due_at`) |

**ALERTS/METRICS:** Alert on any active access after the separation date, any role-change review past 5 business days, and any deployment without a prior CAB decision (target: zero for each). Track annual entitlement-review completion (target: 100%) and post-deployment reviews completed on time.

## IC-06 — Exception and Override Management {#ic-06-exception-and-override-management}

**WHY (Reg cite):** An override is the point where a control can be defeated by someone with authority, so it must be visible if controls are to safeguard against self-dealing and fraud ([12 CFR §715.3(b)(4)](https://www.ecfr.gov/current/title-12/section-715.3#p-715.3(b)(4))). The record also lets the Supervisory Committee judge whether control procedures are properly administered ([12 CFR §715.3(b)(3)](https://www.ecfr.gov/current/title-12/section-715.3#p-715.3(b)(3))).

**SYSTEM BEHAVIOR:** An override is a one-time departure from a control; an exception is a departure that stays open for a stated period. An override is captured with its control, rationale and user before the overridden action proceeds. When it exceeds the approver's authority, it goes to a senior approver, and the action waits for that person's recorded decision; a declined or missing decision means the action does not execute. An exception takes effect only once its approver, scope, rationale, risk acceptance and expiry are registered. At expiry the exception reverts to the standard control; continuing it takes a new registration. No one may approve their own override or exception. Write access to override and exception records is restricted to Compliance and the assigned approvers, and entries may not be edited after they are recorded.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Control override invoked (`control.override.invoked`) | Control being overridden (`control.id`), rationale (`policy_decision.exception_reason` `from override`), user invoking it (`policy_party.party_id` `from user`) | Override record (`override.recorded`) | Real-time, before overridden action proceeds |
| Override exceeds the approver's authority and is routed for senior approval | Senior approver (`policy_party.approver_id` `from override`), senior decision (`policy_decision.determination` `from override`) | Recorded senior decision (`override.senior_decision.recorded`) | Before execution (`override.escalation.timer`) |
| Time-limited exception registered (`exception.registered`) | Approver (`policy_party.approver_id` `from exception/approver_id`), scope (`policy_resource.access_scope` `from exception/scope`), rationale (`policy_decision.exception_reason` `from exception`), risk acceptance (`policy_decision.acceptance` `from exception`), expiry (`policy_obligation.expires_at` `from exception/expires_at`) | Exception register entry (`exception.registered`) | Before the exception takes effect |
| Exception approaches expiry (`exception.expiring`) | The registered exception and the standard control to restore | Exception reverted to the standard control (`exception.reverted`) | Per defined expiry warning period (`exception.expiry.timer`) |
| Override analytics come due (`override.analytics_due`) | All overrides and exceptions recorded in the period, by control, user, approver and business unit | Override analytics for management and audit (`override.analytics.published`) | Per defined cycle (internal: monthly; enforced by `override.analytics_due`) |

**ALERTS/METRICS:** Alert on any overridden action executed without an override record, any above-limit override executed without a senior decision, and any exception live past its expiry (target: zero for each). Trend override volume and repeat overrides by control, user and approver.

## IC-07 — Monitoring and Self-Assessment {#ic-07-monitoring-and-self-assessment}

**WHY (Reg cite):** The Supervisory Committee must determine whether controls are effectively maintained, not only designed ([12 CFR §715.3(b)(1)](https://www.ecfr.gov/current/title-12/section-715.3#p-715.3(b)(1)); [12 U.S.C. §1761d](https://www.law.cornell.edu/uscode/text/12/1761d)). Safe and sound condition and policies are also part of NCUA's insurability criteria ([12 CFR §741.3](https://www.ecfr.gov/current/title-12/section-741.3)).

**SYSTEM BEHAVIOR:** Control owners assess their own controls each cycle against the control register and prior results. Management separately tests a defined sample under the monitoring plan. A weakness from any source, including self-assessment, management testing, an examination, an audit or an employee report, is logged as a deficiency with an owner, severity and source. The owner then records a remediation plan with a due date. A deficiency closes only on a passing retest; a failed retest reopens it. Results go to the board and the Supervisory Committee at least quarterly. Internal Audit relies on this evidence but sets its own scope under the Audit Policy. Severity and due dates may be changed only by Compliance, and a control owner may not close their own deficiency.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Control self-assessment (CSA) cycle opens (`csa.cycle.opened`) | Control register (`policy_evidence.register` `from control`), prior results (`csa.prior_results`) | Completed self-assessment (`csa.completed`) | Per defined CSA cycle (internal: semi-annual minimum; enforced by `csa.cycle_timer`) |
| Management testing completed (`monitoring.review.completed`) | Sample specification (`monitoring.sample_spec`), testing scope (`policy_obligation.scope` `from monitoring`) | Reported test findings (`monitoring.findings.reported`) | Per monitoring plan cycle (`monitoring.review.due_at`) |
| Deficiency logged (`deficiency.logged`) | Owner (`policy_party.owner_id` `from deficiency`), severity (`policy_finding.severity` `from deficiency/severity`), source (`policy_finding.source` `from deficiency`) | Remediation plan with owner and due date (`deficiency.plan.recorded`) | Within 5 business days of identification (`deficiency.plan.timer`) |
| Remediation due date arrives (`deficiency.plan.timer`) | Retest result (`policy_decision.check_result` `from deficiency`) | Deficiency closed on a passing retest (`deficiency.closed`) or reopened on a failing one (`deficiency.reopened`) | Per assigned due date |
| Board cycle opens (`governance.board_cycle.opened`) | Deficiency aging report (`policy_evidence.report` `from deficiency`) | Monitoring and deficiency report to the board and Supervisory Committee (`governance.board_report.delivered`) | Quarterly minimum |

**ALERTS/METRICS:** Alert on any deficiency without a plan after 5 business days, any plan past its due date, and any overdue self-assessment (target: zero for each). Report open deficiencies by severity and age, and the retest failure rate.

## IC-08 — Audit Trail and Recordkeeping {#ic-08-audit-trail-and-recordkeeping}

**WHY (Reg cite):** The Supervisory Committee's determination that accounting records are accurate depends on a complete record of who did what ([12 CFR §715.3(b)(2)](https://www.ecfr.gov/current/title-12/section-715.3#p-715.3(b)(2))). NCUA requires a program to preserve vital records ([12 CFR §749.2](https://www.ecfr.gov/current/title-12/section-749.2)) and sets the conditions for keeping required records electronically ([12 CFR §749.5](https://www.ecfr.gov/current/title-12/section-749.5)).

**SYSTEM BEHAVIOR:** Every transaction and control event writes an audit entry naming the actor and role at the moment it happens; if the entry cannot be written, the event does not complete. Entries are append-only and tamper-evident, so a correction is a new entry that points to the original. A scheduled integrity test checks the log for gaps and alterations, and a failed test is logged as a deficiency under [IC-07](#ic-07-monitoring-and-self-assessment). When a control document is created or closed, its record class and anchor date set the retention clock; what happens after that is governed by [SC-02](#sc-02-record-retention-lifecycle-mechanics). No user, including administrators, may edit or delete an audit entry; read access is restricted to Compliance, Internal Audit, the Supervisory Committee and examiners.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Transaction or control event occurs | Actor (`policy_party.actor_id` `from record`), actor's role (`policy_party.role` `from record`) | Tamper-evident audit entry (`record.audit_entry_written`) | Real-time, synchronous with the event |
| Control document created or closed | Retention anchor date (`record.retention_anchor`), record class (`policy_evidence.record_type` `from record/retention_class`) | Retained document (`record.retained`); retention clock set (`record.retention_clock_set`) | At document creation or closure |
| Audit-log integrity test comes due (`record.integrity.test.due`) | Audit-log population for the period and the prior test result | Completed integrity test (`record.integrity_test.completed`) | Per defined schedule (internal: monthly; enforced by `record.integrity.test.due`) |

**ALERTS/METRICS:** Alert immediately on any integrity-test failure, any gap in the audit sequence, and any attempt to alter an entry (target: zero for each). Track control documents without a retention clock (target: zero).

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

- **Owner:** Patrick Wilson, Chief Compliance Officer. Governance of these controls is centralized with this role.
- **Required participants:** process owners, Finance, Internal Audit and the Supervisory Committee.
- **Policy review:** at least every 12 months, and sooner after a material change in operations, systems, regulation or control failures.
- **Related policies:**
  - Information Security Policy: information security and logical access technical controls.
  - Enterprise Risk Management Policy: risk appetite and taxonomy.
  - Audit Policy: Internal Audit and Supervisory Committee audit execution and scope.
  - BSA Policy: BSA/AML program controls.
  - Third-Party Risk Policy: vendor control assurance, including SOC reports.
  - Record Retention Policy: retention schedules.

| Role | Name | Signature | Date |
|---|---|---|---|
| Owner | Patrick Wilson, Chief Compliance Officer | Pending | Pending |
| Approver | Patrick Wilson, Chief Compliance Officer | Pending | Pending |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** The following codes used in this policy are not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `control.id`, `transaction.type`, `exception.scope`, `exception.approver_id`, `exception.expires_at`.
- **The owner is also the only approver.** One person owns and approves a policy whose central rule is that no one approves their own work. Confirm whether the board, or another officer, must approve it.
- **Version and dates are placeholders.** No version, effective date or approval date was supplied. Set them when the policy is approved.
- **Charter type is not stated.** The policy assumes a federally chartered, federally insured credit union. If Pynthia is state-chartered, confirm which of the cited federal credit union provisions apply through its insurance rules and which state rules apply.
- **Supervisory Committee statute.** The authority list supplied for this policy describes 12 U.S.C. §1761b as the source of Supervisory Committee duties. That section covers the board; the Supervisory Committee section is §1761d. The policy cites each for its own subject. Counsel should confirm.
- **The shared retention control cites a bank rule.** 12 CFR Part 364 is an FDIC rule for the banks it supervises and does not bind a credit union. It is treated here as an internal standard. The NCUA counterpart is 12 CFR Part 748, Appendix A. The shared text is copied unchanged, so a correction has to be made in the shared control itself.
- **Examiner guidance is not cited specifically.** The supplied authorities refer to general FFIEC and NCUA guidance on internal controls without naming a document. Confirm the letter or guide section to cite.
- **Bank-only and state rules in the reference policy were not carried over.** These are the Minnesota rules and the FDIC annual audit and reporting rule, 12 CFR Part 363.
- **BSA controls are excluded.** The BSA requirements in 12 CFR Part 748 are left to the BSA Policy.
- **Limits and lists still to be set.** Management must approve dollar limits by role, the transaction types that count as high-risk, the accounts that count as high-volume, and the list of incompatible duties.
- **Time periods still to be set.** These are the aging threshold for reconciling items outside suspense and clearing, resolution due dates after escalation, the change-review window, the exception expiry warning period, the monitoring plan cycle, and remediation due dates by severity.
- **Senior approval path.** The notes require senior approval of above-limit exceptions but do not name the approver or a fallback when that person is unavailable or conflicted.
- **Access restrictions are inferred.** The notes do not say who may edit the control register, authority matrix, override records or reconciliation records, or who may read audit logs. Confirm the assignments in each control.
- **Supporting rules are inferred.** The bans on splitting transactions, on approving one's own override and on closing one's own deficiency, and the need to re-register a continuing exception, follow from the notes' purpose but were not stated.
- **Role-change review added.** The notes require an entitlement review on role change, so a separate row now covers that trigger. It uses the deadline already in force.
- **Some triggers have no registered event.** These are an override routed for senior approval, the occurrence of an auditable event, the creation or closure of a control document, and an attempted disposal of a permanent record. Until engineering registers them, these steps cannot be timed from a recorded trigger.
- **Some inputs have no recorded field in this policy.** These are the exception being reverted, the period's override population, the integrity-test population, and the updated scope of a legal hold.
- **Some outcomes are recorded as data, not as events.** A reopened deficiency, a written audit entry and a retained control document have no distinct registered event. Engineering should confirm how each will appear in the audit log.
