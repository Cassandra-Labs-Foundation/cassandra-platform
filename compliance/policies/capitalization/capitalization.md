---
title: Capitalization Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: "TBD (set at approval)"
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Capitalization, Capital Adequacy, Net Worth, PCA, Stress Testing, ICAAP]
---

# Capitalization Policy

## General Policy Statement

Pynthia Credit Union maintains enough capital to support its activities, meet member needs, absorb losses, and keep the confidence of members, employees, and regulators. It holds capital at or above every standard required to be classified well capitalized, sets internal targets and triggers so that corrective action starts before a regulatory minimum is breached, and plans and stress-tests capital every quarter. This policy applies to every decision across the balance sheet that affects capital.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Ratio compared with target | Ratios verified → `capital.ratios.verified` | Within 15 calendar days of quarter-end | [§702.102](https://www.ecfr.gov/current/title-12/section-702.102) | [CP-01](#cp-01-capital-adequacy-targets) |
| Targets approved | Board approves targets → `capital.targets.approved` | At least annually or upon any regulatory change to PCA thresholds | [§702.102](https://www.ecfr.gov/current/title-12/section-702.102) | [CP-01](#cp-01-capital-adequacy-targets) |
| Ratios computed | Quarter-end ratios verified → `capital.ratios.verified` | Within 15 calendar days of quarter-end | [§702.2](https://www.ecfr.gov/current/title-12/section-702.2) | [CP-02](#cp-02-capital-components-and-measurement) |
| Ratio computation signed off | Ratios verified → `capital.ratios.verified` | Same day as computation | [§702.2](https://www.ecfr.gov/current/title-12/section-702.2) | [CP-02](#cp-02-capital-components-and-measurement) |
| Internal trigger breached | Ratio crosses internal trigger → `capital.internal_trigger.breached` | Same business day as ratio computation | Internal standard | [CP-03](#cp-03-pca-thresholds-and-internal-triggers) |
| PCA threshold breached | Ratio crosses PCA threshold → `capital.pca_threshold.breached` | Same business day as ratio computation | [§702.102](https://www.ecfr.gov/current/title-12/section-702.102) | [CP-03](#cp-03-pca-thresholds-and-internal-triggers) |
| PCA response | Response recorded → `capital.pca_response.recorded` | Within 2 business days of classification | [§702.106](https://www.ecfr.gov/current/title-12/section-702.106) to [§702.109](https://www.ecfr.gov/current/title-12/section-702.109) | [CP-03](#cp-03-pca-thresholds-and-internal-triggers) |
| Buffer assessed | Buffer status recorded → `capital.buffer_status.recorded` | Same day as ratio computation | [§324.11](https://www.ecfr.gov/current/title-12/section-324.11) (internal standard) | [CP-04](#cp-04-capital-conservation-buffer) |
| Distributions restricted | Restriction applied → `capital.distribution_restriction.applied` | Same business day as buffer breach | [§324.11](https://www.ecfr.gov/current/title-12/section-324.11) (internal standard) | [CP-04](#cp-04-capital-conservation-buffer) |
| Restricted distribution decided | Buffer restored → `capital.restricted_distribution.decided` | Same business day as restoration confirmed | Internal standard | [CP-04](#cp-04-capital-conservation-buffer) |
| Capital plan updated | Plan updated → `capital.plan.updated` | Within 30 calendar days of quarter-end | [§702.304](https://www.ecfr.gov/current/title-12/section-702.304) | [CP-05](#cp-05-capital-planning) |
| Capital plan presented | Plan presented → `capital.plan.presented` | Within 30 calendar days of quarter-end | [§702.304](https://www.ecfr.gov/current/title-12/section-702.304) | [CP-05](#cp-05-capital-planning) |
| Capital plan reviewed | Plan reviewed → `capital.plan.reviewed` | Same meeting at which plan is presented | [§702.304](https://www.ecfr.gov/current/title-12/section-702.304) | [CP-05](#cp-05-capital-planning) |
| Stress report issued | Report issued → `capital.stress_report.issued` | Within 30 calendar days of quarter-end | [§702.306](https://www.ecfr.gov/current/title-12/section-702.306) | [CP-06](#cp-06-capital-stress-testing) |
| Stress report presented | Report presented → `capital.stress_report.presented` | Within 30 calendar days of quarter-end | [§702.306](https://www.ecfr.gov/current/title-12/section-702.306) | [CP-06](#cp-06-capital-stress-testing) |
| Stress report reviewed | Report reviewed → `capital.stress_report.reviewed` | Same meeting at which report is presented | [§702.306](https://www.ecfr.gov/current/title-12/section-702.306) | [CP-06](#cp-06-capital-stress-testing) |
| Quarterly capital report issued | Report issued → `capital.quarterly_report.issued` | Within 30 calendar days of quarter-end | [§702.101](https://www.ecfr.gov/current/title-12/section-702.101) | [CP-07](#cp-07-quarterly-monitoring-and-reporting) |
| Quarterly capital report reviewed | Report reviewed → `capital.quarterly_report.reviewed` | Within 30 calendar days of quarter-end | [§702.101](https://www.ecfr.gov/current/title-12/section-702.101) | [CP-07](#cp-07-quarterly-monitoring-and-reporting) |
| Projection below target | Contingency memo issued → `capital.contingency_memo.issued` | Within 5 business days of trigger | Internal standard | [CP-08](#cp-08-contingency-actions-and-escalation) |
| Projection below well capitalized | Board escalation issued → `capital.board_escalation.issued` | Within 2 business days of trigger | [§702.102](https://www.ecfr.gov/current/title-12/section-702.102) | [CP-08](#cp-08-contingency-actions-and-escalation) |
| Contingency action carried out | Action executed → `capital.contingency_action.executed` | Within timeline specified in contingency memo or Board resolution | Internal standard | [CP-08](#cp-08-contingency-actions-and-escalation) |
| Capital action proposed | Action proposed → `capital.action.proposed` | Before any execution step | [§702.114](https://www.ecfr.gov/current/title-12/section-702.114) | [CP-09](#cp-09-capital-actions-governance) |
| Capital action decided | Board decides → `capital.action_board.decided` | Before execution | [§702.114](https://www.ecfr.gov/current/title-12/section-702.114) | [CP-09](#cp-09-capital-actions-governance) |
| NCUA approval for subordinated debt | Board decides → `capital.action_board.decided` | Per NCUA application timeline under 12 CFR Part 702 Subpart D | [§702.408](https://www.ecfr.gov/current/title-12/section-702.408) | [CP-09](#cp-09-capital-actions-governance) |
| Capital action executed | Action executed → `capital.action.executed` | Per Board resolution timeline | Internal standard | [CP-09](#cp-09-capital-actions-governance) |
| ICAAP cycle opened | Cycle opened → `capital.icaap_cycle.opened` | Within 30 calendar days of fiscal year-end | [§702.101(b)](https://www.ecfr.gov/current/title-12/section-702.101#p-702.101(b)) | [CP-10](#cp-10-internal-capital-adequacy-assessment) |
| ICAAP report issued | Report issued → `capital.icaap_report.issued` | Within 60 calendar days of fiscal year-end | [§702.101(b)](https://www.ecfr.gov/current/title-12/section-702.101#p-702.101(b)) | [CP-10](#cp-10-internal-capital-adequacy-assessment) |
| ICAAP presented | ICAAP presented → `capital.icaap.presented` | Within 60 calendar days of fiscal year-end | [§702.101(b)](https://www.ecfr.gov/current/title-12/section-702.101#p-702.101(b)) | [CP-10](#cp-10-internal-capital-adequacy-assessment) |
| ICAAP reviewed | ICAAP reviewed → `capital.icaap.reviewed` | Same meeting at which ICAAP is presented | [§702.101(b)](https://www.ecfr.gov/current/title-12/section-702.101#p-702.101(b)) | [CP-10](#cp-10-internal-capital-adequacy-assessment) |

## CP-01 — Capital Adequacy Targets {#cp-01-capital-adequacy-targets}

**WHY (Reg cite):** [12 CFR §702.102](https://www.ecfr.gov/current/title-12/section-702.102) sets the well-capitalized standard at a net worth ratio of 7% or more and adds a risk-based measure for complex credit unions as defined in [§702.103](https://www.ecfr.gov/current/title-12/section-702.103); the statutory basis is [12 USC §1790d](https://www.law.cornell.edu/uscode/text/12/1790d). Any higher state minimum under the [California Financial Code](https://leginfo.legislature.ca.gov/faces/codesTOCSelected.xhtml?tocCode=FIN) governs where it applies.

**SYSTEM BEHAVIOR:** The Board approves the capital targets by resolution. The net worth ratio target is never set below 7%, and the credit union must also meet every other standard that applies to it for well-capitalized status. Each quarter's verified ratios are compared with the approved targets, and any ratio below target is recorded as a breach. A breach of an internal target is not by itself a change in PCA category. Target values are write-restricted to Compliance and change only under a Board resolution.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Quarter-end ratios are verified and compared with target (`capital.ratios.verified`) | PCA category (`policy_event.category` `from capital`), ratio record (`policy_evidence.record_id` `from capital`), approved targets (`policy_obligation.targets` `from capital`) | Target breach record when a ratio is below target (`capital.target.breached`) | Within 15 calendar days of quarter-end `capital.ratio_calc_due_at` |
| Board approves the capital targets (`capital.targets.approved`) | Board resolution (`policy_decision.resolution_id` `from capital`), regulatory minimums (`policy_obligation.minimum` `from capital`), proposed targets (`policy_obligation.targets` `from capital`) | Approved target set (`capital.targets.approved`) | At least annually or upon any regulatory change to PCA thresholds |

**ALERTS/METRICS:** Alert on any ratio below target and on a target set older than 12 months. Target zero quarters without a completed comparison.

## CP-02 — Capital Components and Measurement {#cp-02-capital-components-and-measurement}

**WHY (Reg cite):** [12 CFR §702.2](https://www.ecfr.gov/current/title-12/section-702.2) defines net worth, total assets, and the net worth ratio. A consistent calculation supports the financial reports required by [§741.6](https://www.ecfr.gov/current/title-12/section-741.6).

**SYSTEM BEHAVIOR:** The CFO computes the net worth ratio as net worth divided by total assets. Net worth is retained earnings and undivided earnings plus any other amount Part 702 allows; an amount Part 702 does not allow is excluded. Total assets are the average of total assets as reported on the most recent call report. Each computation creates one ratio record, which every later control in this policy uses. The computation is signed off the same day. Ratio records are write-restricted to Finance, and a correction creates a new record instead of overwriting the old one.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Verified ratios are ready for sign-off (`capital.ratios.verified`) | Compliance sign-off (`policy_decision.approval` `from capital`), ratio record (`policy_evidence.record_id` `from capital`) | Sign-off held with the ratio record (uncoded) | Same day as computation |
| Quarter-end ratios are computed and verified (`capital.ratios.verified`) | Capital components (`capital.components`), retained earnings (`capital.retained_earnings`), undivided earnings (`capital.undivided_earnings`), total assets (`policy_resource.asset_total` `from gl`) | Ratio record (`capital.ratio_record_id`) and verified ratios (`capital.ratios.verified`) | Within 15 calendar days of quarter-end `capital.ratio_calc_due_at` |

**ALERTS/METRICS:** Alert when ratios are not verified by the due date or a ratio record has no same-day sign-off. Track the difference between the recorded ratio and the ratio on the filed call report; target zero.

## CP-03 — PCA Thresholds and Internal Triggers {#cp-03-pca-thresholds-and-internal-triggers}

**WHY (Reg cite):** [12 CFR §702.102](https://www.ecfr.gov/current/title-12/section-702.102) defines the five PCA categories. Required actions follow by category in [§702.106](https://www.ecfr.gov/current/title-12/section-702.106), [§702.107](https://www.ecfr.gov/current/title-12/section-702.107), [§702.108](https://www.ecfr.gov/current/title-12/section-702.108), and [§702.109](https://www.ecfr.gov/current/title-12/section-702.109), and [§702.111](https://www.ecfr.gov/current/title-12/section-702.111) governs net worth restoration plans.

**SYSTEM BEHAVIOR:** Each verified net worth ratio is classified by the lowest category it falls into: well capitalized (7% or more), adequately capitalized (6% or more), undercapitalized (below 6%), significantly undercapitalized (below 4%), or critically undercapitalized (below 2%). An internal trigger sits above each regulatory threshold so that corrective action starts first. Crossing an internal trigger is recorded even when the PCA category has not changed. Crossing a PCA threshold records the new category and the mandatory actions that come with it, and the response is then approved and recorded. Trigger levels and classifications are write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A ratio crosses an internal trigger (`capital.internal_trigger.breached`) | Trigger breached (`policy_finding.trigger` `from capital`), related PCA threshold (`policy_obligation.threshold` `from capital`), ratio record (`policy_evidence.record_id` `from capital`) | Internal trigger breach record (`capital.internal_trigger.breached`) | Same business day as ratio computation |
| The PCA response is approved and recorded (`capital.pca_response.recorded`) | Compliance sign-off (`policy_decision.approval` `from capital`), PCA category (`policy_event.category` `from capital`), mandatory actions (`capital.pca_mandatory_actions`) | PCA response record (`capital.pca_response.recorded`) | Within 2 business days of classification |
| A ratio crosses a PCA threshold (`capital.pca_threshold.breached`) | PCA category (`policy_event.category` `from capital`), ratio record (`policy_evidence.record_id` `from capital`), regulatory minimums (`policy_obligation.minimum` `from capital`) | PCA classification (`capital.pca_classification.recorded`) and mandatory action list (`capital.pca_mandatory_actions`) | Same business day as ratio computation |

**ALERTS/METRICS:** Page the CCO and CFO on any internal trigger or PCA threshold breach. Target zero PCA breaches that were not preceded by an internal trigger breach, and zero PCA responses older than 2 business days.

## CP-04 — Capital Conservation Buffer {#cp-04-capital-conservation-buffer}

**WHY (Reg cite):** The 2.5% buffer follows the Basel III standardized approach as written for banks in [12 CFR §324.11](https://www.ecfr.gov/current/title-12/section-324.11). That rule does not bind credit unions; Pynthia adopts it as an internal standard.

**SYSTEM BEHAVIOR:** The credit union holds a capital conservation buffer of 2.5% on top of minimum ratios. Buffer status is recorded each time ratios are computed. When the buffer is eroded, distributions are restricted to the maximum payout ratio applied to eligible retained income, and a payout restriction schedule is recorded. The restriction stays in force until the buffer is confirmed restored, when any distribution held under it is decided. If the buffer is intact, no restriction applies under this control, but [CP-09](#cp-09-capital-actions-governance) still governs the distribution. Buffer status and restrictions are write-restricted to Finance and Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Buffer status is assessed (`capital.buffer_status.recorded`) | Buffer requirement (`capital.buffer_requirement`), shortfall (`policy_finding.shortfall` `from capital`), ratio record (`policy_evidence.record_id` `from capital`) | Buffer status (`capital.buffer_status.recorded`) and, when eroded, a buffer breach record (`capital.buffer.breached`) | Same day as ratio computation |
| Distributions are restricted (`capital.distribution_restriction.applied`) | Shortfall (`policy_finding.shortfall` `from capital`), eligible retained income (`capital.eligible_retained_income`), maximum payout ratio (`policy_resource.ratio` `from capital/max_payout`) | Active restriction (`capital.distribution_restriction.applied`) and payout schedule (`capital.payout_restriction_schedule`) | Same business day as buffer breach `capital.payout_restriction_due_at` |
| A restricted distribution is decided after restoration (`capital.restricted_distribution.decided`) | Buffer status (`capital.buffer_status`), ratio record (`policy_evidence.record_id` `from capital`) | Decision on the restricted distribution (`capital.restricted_distribution.decided`) | Same business day as restoration confirmed |

**ALERTS/METRICS:** Alert on any buffer breach without a same-day restriction. Target zero distributions above the maximum payout ratio while a restriction is active.

## CP-05 — Capital Planning {#cp-05-capital-planning}

**WHY (Reg cite):** [12 CFR §702.304](https://www.ecfr.gov/current/title-12/section-702.304) sets capital planning requirements for covered credit unions, and [§702.101(b)](https://www.ecfr.gov/current/title-12/section-702.101#p-702.101(b)) calls for a written strategy to maintain capital at complex credit unions. Pynthia applies both as internal standards where they do not bind it.

**SYSTEM BEHAVIOR:** The CFO updates the capital plan at least quarterly with a multi-year forward look. Projections cover expected asset growth, earnings trends, dividends, asset quality, economic conditions, and regulatory requirements. The update compares the new plan with the prior plan and tests projected ratios against regulatory minimums and internal targets. The plan is presented to the ALM Committee, the Board, or both, and the review is recorded with its resolution. Plan versions are write-restricted to Finance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| The plan is presented to the ALM Committee and/or Board (`capital.plan.presented`) | Current plan (`policy_evidence.plan_id` `from capital`), projected ratios (`capital.proforma_ratios`), regulatory minimums (`policy_obligation.minimum` `from capital`), targets (`policy_obligation.targets` `from capital`) | Presentation record (`capital.plan.presented`) | Within 30 calendar days of quarter-end |
| The plan is reviewed (`capital.plan.reviewed`) | Resolution (`policy_decision.resolution_id` `from capital`), current plan (`policy_evidence.plan_id` `from capital`) | Review record (`capital.plan.reviewed`) | Same meeting at which plan is presented |
| The CFO updates the plan (`capital.plan.updated`) | Budget assumptions (`policy_evidence.assumptions` `from capital`), prior plan (`policy_evidence.plan_id` `from capital/prior`), projected ratios (`capital.proforma_ratios`), retained earnings (`capital.retained_earnings`), year-over-year loan growth (`gl.loan_growth_yoy`) | Updated plan (`capital.plan.updated`) and plan ID (`capital.plan_id`) | Within 30 calendar days of quarter-end `capital.plan.due_at` |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before capital.plan.updated** Begin plan comparison. Compare prior approved plan before signing.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert when the plan is not updated or presented by its due date. Track projected against actual net worth ratio each quarter.

## CP-06 — Capital Stress Testing {#cp-06-capital-stress-testing}

**WHY (Reg cite):** [12 CFR §702.306](https://www.ecfr.gov/current/title-12/section-702.306) sets supervisory stress testing for covered credit unions. Pynthia applies quarterly stress testing as an internal standard where the rule does not bind it.

**SYSTEM BEHAVIOR:** The CFO prepares a capital projection and stress report each quarter under three scenarios: base, adverse, and severely adverse. The report tests projected ratios against targets and identifies any failing scenario and its projected shortfall. It is presented to the ALM Committee, the Board, or both, and the review is recorded with its resolution. A failing scenario is reported even when current ratios are above target; a projection below target also starts [CP-08](#cp-08-contingency-actions-and-escalation). Stress assumptions are write-restricted to Finance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| The stress report is issued (`capital.stress_report.issued`) | Projected ratios (`capital.proforma_ratios`), ratio record (`policy_evidence.record_id` `from capital`), stress assumptions (`policy_evidence.assumptions` `from capital/stress`), targets (`policy_obligation.targets` `from capital`) | Stress report (`capital.stress_report.issued`) and report ID (`capital.stress_report_id`) | Within 30 calendar days of quarter-end `capital.stress.report.due_at` |
| The stress report is presented (`capital.stress_report.presented`) | Failing scenario (`policy_evidence.scenario` `from capital`), projected shortfall (`policy_finding.shortfall` `from capital/projected`), stress report (`policy_evidence.report_id` `from capital/stress`) | Presentation record (`capital.stress_report.presented`) | Within 30 calendar days of quarter-end |
| The stress report is reviewed (`capital.stress_report.reviewed`) | Resolution (`policy_decision.resolution_id` `from capital`), stress report (`policy_evidence.report_id` `from capital/stress`) | Review record (`capital.stress_report.reviewed`) | Same meeting at which report is presented |

**ALERTS/METRICS:** Alert on a late report or any scenario that falls below target. Track the lowest projected net worth ratio by scenario, quarter over quarter.

## CP-07 — Quarterly Monitoring and Reporting {#cp-07-quarterly-monitoring-and-reporting}

**WHY (Reg cite):** [12 CFR §702.101](https://www.ecfr.gov/current/title-12/section-702.101) sets the capital measures and when a capital classification takes effect. [§741.6](https://www.ecfr.gov/current/title-12/section-741.6) requires the regular financial reports from which those measures are drawn.

**SYSTEM BEHAVIOR:** The CFO reviews capital ratios at least quarterly and reports them to the ALM Committee with the PCA category, buffer status, and prior-period ratios. If ratios approach the established guidelines, management drafts a plan to keep them above acceptable levels, and the committee reviews that draft with the report. When ratios are not near the guidelines, the review records that no plan is needed. Issued reports are read-only.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| The quarterly capital report is issued (`capital.quarterly_report.issued`) | Buffer status (`capital.buffer_status`), PCA category (`policy_event.category` `from capital`), prior ratios (`capital.prior_ratios`), ratio record (`policy_evidence.record_id` `from capital`), targets (`policy_obligation.targets` `from capital`) | Quarterly capital report (`capital.quarterly_report.issued`) and report ID (`capital.quarterly_report_id`) | Within 30 calendar days of quarter-end `capital.quarterly.report.due_at` |
| The ALM Committee reviews the report (`capital.quarterly_report.reviewed`) | Quarterly report (`policy_evidence.report_id` `from capital/quarterly`), below-target status (`capital.ratio_below_target`), draft plan to maintain ratios (`policy_evidence.draft` `from capital`) | Review record (`capital.quarterly_report.reviewed`) | Within 30 calendar days of quarter-end |

**ALERTS/METRICS:** Alert when a report is issued or reviewed late. Target zero below-target quarters reviewed without a draft plan.

## CP-08 — Contingency Actions and Escalation {#cp-08-contingency-actions-and-escalation}

**WHY (Reg cite):** [12 USC §1790d](https://www.law.cornell.edu/uscode/text/12/1790d) directs prompt corrective action to resolve capital problems at the least long-term cost, so management acts before a [§702.102](https://www.ecfr.gov/current/title-12/section-702.102) category is lost.

**SYSTEM BEHAVIOR:** If the net worth ratio is projected to fall below the internal target, management issues a contingency memo and considers slowing loan growth, selling loans or securities, reducing operating expenses, and soliciting additional capital. If it is projected to fall below the well-capitalized threshold, management escalates to the Board and also considers selling other assets, a merger or acquisition, and issuing subordinated debt. Management structures real estate loans to secondary-market standards so they can be sold for liquidity or to reduce assets. If both conditions are met, both deadlines apply. A subordinated debt proposal also follows [CP-09](#cp-09-capital-actions-governance). Contingency records are write-restricted to Finance and Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A projection below well capitalized is escalated to the Board (`capital.board_escalation.issued`) | Action analysis (`capital.action_analysis_id`), action type (`policy_event.transaction_type` `from capital`), projected shortfall (`policy_finding.shortfall` `from capital/projected`), below-well-capitalized projection (`capital.projection_below_well_capitalized`), subordinated debt (`capital.subordinated_debt`) | Board escalation (`capital.board_escalation.issued`) | Within 2 business days of trigger `capital.contingency_due_at` |
| A contingency action is executed (`capital.contingency_action.executed`) | Action amount (`policy_event.amount` `from capital`), contingency action (`capital.contingency_action_id`), expected capital impact (`capital.expected_capital_impact`) | Execution record (`capital.contingency_action.executed`) | Within timeline specified in contingency memo or Board resolution |
| A contingency memo is issued for a projection below target (`capital.contingency_memo.issued`) | Action analysis (`capital.action_analysis_id`), action type (`policy_event.transaction_type` `from capital`), projected shortfall (`policy_finding.shortfall` `from capital/projected`), below-target projection (`capital.projection_below_target`) | Contingency memo (`capital.contingency_memo.issued`) and action ID (`capital.contingency_action_id`) | Within 5 business days of trigger `capital.contingency_memo_due_at` |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before capital.board_escalation.issued** Prepare escalation on the original deadline. Confirm debt proposal before citing principal.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert at 1 business day before each memo and escalation deadline. Track open contingency actions by age, and actual against expected capital impact.

## CP-09 — Capital Actions Governance {#cp-09-capital-actions-governance}

**WHY (Reg cite):** [12 CFR §702.114](https://www.ecfr.gov/current/title-12/section-702.114) limits dividend payments. For subordinated debt under Part 702 Subpart D, [§702.408](https://www.ecfr.gov/current/title-12/section-702.408) requires NCUA approval before issuance and [§702.411](https://www.ecfr.gov/current/title-12/section-702.411) requires it before prepayment.

**SYSTEM BEHAVIOR:** This control covers dividend declarations, capital raises, and redemptions. Each proposal states the action type, amount, and terms, and tests any distribution against eligible retained income and any restriction active under [CP-04](#cp-04-capital-conservation-buffer). No action is executed until the Board has decided it and any required NCUA approval has been granted; a pending or denied approval does not permit execution. An action that needs no regulatory approval still needs the Board decision. Execution must match the approved amount and terms. Execution records are write-restricted to Finance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| An approved action is executed (`capital.action.executed`) | Action amount (`policy_event.amount` `from capital`), Board resolution (`policy_decision.resolution_id` `from capital`), instrument terms (`capital.instrument_terms`) | Execution record (`capital.action.executed`) | Per Board resolution timeline |
| A capital action is proposed (`capital.action.proposed`) | Action type (`policy_event.transaction_type` `from capital`), active distribution restriction (`policy_obligation.restriction` `from capital`), eligible retained income (`capital.eligible_retained_income`), instrument terms (`capital.instrument_terms`), proposed distribution (`policy_event.amount` `from capital/proposed_distribution`) | Capital action proposal (`capital.action.proposed`) | Before any execution step |
| The Board decides the action (`capital.action_board.decided`) | Action analysis (`capital.action_analysis_id`), Board resolution (`policy_decision.resolution_id` `from capital`), regulatory approval ID (`policy_decision.decision_id` `from capital`) | Board decision (`capital.action_board.decided`) | Before execution |
| The Board's decision involves subordinated debt that needs NCUA approval (`capital.action_board.decided`) | Instrument terms (`capital.instrument_terms`), approval status (`policy_decision.authority_status` `from capital`), subordinated debt (`capital.subordinated_debt`) | NCUA approval reference (`capital.regulatory_preapproval_id`) | Per NCUA application timeline under 12 CFR Part 702 Subpart D |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before capital.action_board.decided** Keep the opening prerequisite in place. Verify debt terms at Board decision.
<!-- policy-api:end -->


**ALERTS/METRICS:** Target zero actions executed without a Board resolution or, where required, a granted NCUA approval. Alert on any executed amount that differs from the approved amount.

## CP-10 — Internal Capital Adequacy Assessment {#cp-10-internal-capital-adequacy-assessment}

**WHY (Reg cite):** [12 CFR §702.101(b)](https://www.ecfr.gov/current/title-12/section-702.101#p-702.101(b)) requires complex credit unions to hold capital commensurate with their risks and to have a process for assessing it; Pynthia applies this as an internal standard if it is not complex. [§741.3(b)(5)](https://www.ecfr.gov/current/title-12/section-741.3#p-741.3(b)(5)) addresses interest rate risk policy and programs.

**SYSTEM BEHAVIOR:** Each year the credit union assesses the capital it needs beyond regulatory minimums. The internal capital adequacy assessment process (ICAAP) covers concentration risk, interest rate risk, and any other material risk identified. The report combines the risk measures with capital projections and carries the CCO's sign-off. The same report is then presented to the Board and reviewed at that meeting. A material risk found after the cycle opens is assessed in the report for that cycle. ICAAP reports are write-restricted to Finance and Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| The ICAAP is presented to the Board (`capital.icaap.presented`) | Board resolution (`policy_decision.resolution_id` `from capital`), ICAAP report (`policy_evidence.report_id` `from capital/icaap`) | Presentation record (`capital.icaap.presented`) | Within 60 calendar days of fiscal year-end |
| The Board reviews the ICAAP (`capital.icaap.reviewed`) | Board resolution (`policy_decision.resolution_id` `from capital`), ICAAP report (`policy_evidence.report_id` `from capital/icaap`) | Review record (`capital.icaap.reviewed`) | Same meeting at which ICAAP is presented |
| The annual ICAAP cycle opens (`capital.icaap_cycle.opened`) | Concentration exposures (`policy_resource.allocation` `from capital`), ICAAP report ID (`policy_evidence.report_id` `from capital/icaap`), interest rate risk measures (`policy_evidence.measurement` `from capital`), material risks identified (`policy_finding.identified` `from icaap`) | Open ICAAP cycle (`capital.icaap_cycle.opened`) | Within 30 calendar days of fiscal year-end |
| The ICAAP report is issued (`capital.icaap_report.issued`) | Concentration exposures (`policy_resource.allocation` `from capital`), CCO sign-off (`policy_decision.approval` `from capital`), interest rate risk measures (`policy_evidence.measurement` `from capital`), capital projections (`icaap.capital_projections`), new risk assessment (`policy_decision.assessment` `from icaap`) | ICAAP report (`capital.icaap_report.issued`) | Within 60 calendar days of fiscal year-end `capital.icaap_due_at` |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before capital.icaap.presented** Keep the opening prerequisite in place. Verify signed edition before Board presentation.
- **Before capital.icaap.reviewed** Keep the opening prerequisite in place. Match reviewed edition to Board meeting.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert at 15 calendar days before the ICAAP due date if no report is issued. Track assessed capital need against actual capital, and the number of material risks without an assessment.

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer. Governance of all controls in this policy is centralized with this role.
- **Approver:** Patrick Wilson, Chief Compliance Officer.
- **Required participants:** Chief Financial Officer, ALM Committee, and Board of Directors, each in the role stated in the controls above.
- **Review cadence:** At least every 12 months, and whenever NCUA changes the PCA thresholds.
- **Related policies:**
  - Basel II Standardized Approach Framework Policy: risk-weight methodology and risk-weighted asset tables.
  - Liquidity Policy: liquidity management and contingency funding.
  - Enterprise Risk Management Policy: the risk taxonomy that includes capital.
  - Investment Policy: portfolio composition and limits.

| Role | Name | Signature | Date |
|---|---|---|---|
| Owner and approver, Chief Compliance Officer | Patrick Wilson | ____________________ | ____________________ |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **Ratio sign-off has no event.** The same-day sign-off in CP-02 is a published step with no event code, so it cannot be confirmed from the event log. Engineering needs to decide how it is evidenced.
- **Sign-off source.** The sign-off used for ratio computation and PCA response draws on the field held for the ICAAP sign-off. Engineering needs to confirm that one field can evidence three separate approvals.
- **Trigger levels are not set.** No numeric internal trigger was supplied for any PCA category. The Board needs to approve a value above each threshold before CP-03 can operate.
- **Target equals the regulatory threshold.** The internal target is stated as at or above 7%, the same as the well-capitalized threshold. At exactly 7%, the two projections in CP-08 occur together and the target gives no early warning. The Board needs to confirm the target value.
- **Buffer base is not defined.** The notes do not say which minimum ratio carries the 2.5% buffer, or how a buffer designed for risk-weighted ratios applies to the net worth ratio. The payout limits and the definition of eligible retained income are assumed to follow the bank rule cited in CP-04.
- **Total assets method.** The policy uses the average of total assets as reported on the most recent call report, as instructed. Part 702 lists specific measurement methods for total assets; Finance needs to confirm which one this wording selects.
- **Net worth restoration plan filing.** An undercapitalized or lower category brings a duty to file a restoration plan with NCUA, generally within 45 calendar days. The notes and published rows do not track that filing. Compliance needs to decide whether to add it.
- **Size-based rules.** Asset size was not supplied. Confirm whether Pynthia is a complex credit union (more than $500 million in assets), which adds a risk-based capital measure, and whether it is a covered credit union subject to the NCUA capital planning and stress testing rules.
- **Charter and California minimums.** The charter type was not stated. If Pynthia is state-chartered, Compliance needs to identify the specific California provision and minimum, which may exceed the federal one.
- **Approval authority.** The owner is also the only listed approver, although the Board is a required participant and approves the targets. Confirm whether the Board must approve this policy.
- **Version and dates.** The version, effective date, and next review date were not supplied and must be set at approval.
- **Access restrictions and alert lead times.** The notes do not say who may change capital records or when to warn before a deadline. The write restrictions and alert timings in the controls are assumptions to confirm.
- **Reference policy.** The reference is a bank policy. Its 9% leverage and 12% total risk-based targets and its stock offering option were not carried over because they do not fit a credit union's net worth framework.
