---
title: Investment Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Investments, Part 703, ALM, Liquidity, Credit Risk, Concentration, Repurchase Agreements, Safekeeping]
---

# Investment Policy

## General Policy Statement {#general-policy-statement}

Pynthia Credit Union invests surplus funds only in instruments that the Federal Credit Union Act and NCUA Part 703 permit, and only within limits its Board has approved. Safety of principal comes first; liquidity, interest-rate-risk management, pledging capacity, and a reasonable risk-adjusted yield follow from it. This policy covers every investment, repurchase and reverse repurchase agreement, deposit, and other non-loan placement on the balance sheet, whether executed directly or through a third party. It does not authorize derivatives or retail nondeposit investment products. A trade that fails a control in this policy is blocked, not booked and explained later.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Policy approval | Board approves the policy → `policy.board.approved` | ≤ 12 months from prior approval | Approved version, redline, minutes | [IP-01](#ip-01-policy-objectives-scope-and-covered-instruments) |
| Policy review warnings | Review date approaches → `policy.review_warning.issued` | 60 and 30 days before next review | Current version and review date | [IP-01](#ip-01-policy-objectives-scope-and-covered-instruments) |
| Lapsed policy | Review date passes without approval → `policy.noncompliance.flagged` | Immediately on date passage | Non-compliance flag | [IP-01](#ip-01-policy-objectives-scope-and-covered-instruments) |
| Trade above delegated authority | Trade exceeds role limit → `trade.limit.blocked` | Before settlement; no grace period | Authority matrix | [IP-02](#ip-02-governance-board-oversight-and-delegations) |
| Allow-list review | Annual review completed → `instrument_list.review.completed` | ≤ 12 months | Instrument list and limits table | [IP-03](#ip-03-permissible-investments-and-prohibited-activities) |
| Prohibited instrument | Permissibility checked → `trade.permissibility.checked` | Immediate at trade entry | Allow-list and prohibited list | [IP-03](#ip-03-permissible-investments-and-prohibited-activities) |
| Interest-rate-risk simulation | Simulation run → `alm.irr_simulation.completed` | Quarterly minimum; within 5 business days of threshold breach | ALCO scenario results | [IP-04](#ip-04-interest-rate-risk-and-alm-integration) |
| Market depreciation test | Quarterly rate shocks run | Quarterly | Depreciation against 30% of Net Worth | [IP-04](#ip-04-interest-rate-risk-and-alm-integration) |
| Credit file | File approved → `credit_file.approved` | Before settlement | Credit analysis | [IP-05](#ip-05-credit-risk-standards-and-downgrade-management) |
| Credit re-analysis | Re-analysis completed → `credit_file.reanalysis.completed` | ≤ 12 months from last analysis | Updated analysis | [IP-05](#ip-05-credit-risk-standards-and-downgrade-management) |
| Downgrade | Security downgraded → `security.downgraded` | Review within 5 business days | Downgrade review | [IP-05](#ip-05-credit-risk-standards-and-downgrade-management) |
| Liquidity capacity report | Report published → `liquidity.report.published` | Monthly; daily under stress | On-demand and 30-day stress capacity | [IP-06](#ip-06-liquidity-and-marketability-limits) |
| Concentration limits review | Limit set reviewed → `limit_set.review.completed` | ≤ 12 months | Limit set | [IP-07](#ip-07-concentration-and-counterparty-limits) |
| Dealer and safekeeper review | Review completed → `intermediary.review.completed` | ≤ 12 months | Due-diligence file | [IP-08](#ip-08-approved-brokers-dealers-and-safekeepers) |
| Safekeeping reconciliation | Reconciliation completed → `safekeeping.reconciliation.completed` | Monthly | Safekeeping statement | [IP-08](#ip-08-approved-brokers-dealers-and-safekeepers) |
| Repo collateral mark | Collateral marked → `repo.collateral_marked` | Weekly; daily under stress | Mark and margin | [IP-09](#ip-09-repurchase-and-reverse-repurchase-agreements) |
| Repo margin shortfall | Shortfall detected → `repo.margin_shortfall.detected` | Immediately on detection | Margin call | [IP-09](#ip-09-repurchase-and-reverse-repurchase-agreements) |
| Fair-value update | Fair value updated → `security.fair_value.updated` | Monthly; independent verification quarterly | Pricing source and date | [IP-10](#ip-10-valuation-accounting-and-fair-value-measurement) |
| Impairment evaluation | Analysis completed → `security.otti_analysis.completed` | Quarterly | Security-by-security evaluation | [IP-10](#ip-10-valuation-accounting-and-fair-value-measurement) |
| Pre-trade checklist | Checklist completed → `trade.checklist.completed` | Before booking | Credit memo and valuation support | [IP-11](#ip-11-pre-purchase-due-diligence-and-exceptions) |
| Management report | Report issued → `portfolio.management_report.issued` | Monthly | ALCO report content | [IP-12](#ip-12-ongoing-monitoring-reporting-and-stress-testing) |
| Board report | Report issued → `portfolio.board_report.issued` | Quarterly; monthly preferred | Board report content | [IP-12](#ip-12-ongoing-monitoring-reporting-and-stress-testing) |
| Portfolio stress test | Test completed → `portfolio.stress_test.completed` | Annual minimum; more frequent as metrics approach limits | Stress results | [IP-12](#ip-12-ongoing-monitoring-reporting-and-stress-testing) |
| Performance attribution | Attribution completed → `performance.attribution.completed` | Quarterly | Return and income by segment | [IP-13](#ip-13-performance-measurement-and-benchmarks) |
| Trade reconciliation | Reconciliation completed → `trade.reconciliation.completed` | T+1 | Trade, confirmation, and ledger | [IP-14](#ip-14-trade-execution-controls-and-segregation-of-duties) |
| Trade documents | Required set checked → `document.required_set` | Within 2 business days of trade booking | Required document set | [IP-15](#ip-15-recordkeeping-and-documentation-retention) |
| Disposal of expired records | Record becomes eligible → `record.disposal_eligible` | Within 30 days of eligibility | Destruction log | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Conflict-of-interest certification | Annual cycle opens → `coi.annual_cycle.opened` | Annual cycle open date | Questionnaire | [IP-16](#ip-16-training-competency-and-conflicts-of-interest) |
| Contingency test | Test completed → `cfp.investment_test.completed` | Annual minimum | Liquidation hierarchy | [IP-17](#ip-17-contingency-planning-and-liquidity-stress-events) |
| Stress declaration | Stress declared → `liquidity.stress.declared` | Initial execution plan within 1 business day | Execution plan | [IP-17](#ip-17-contingency-planning-and-liquidity-stress-events) |
| Regulatory change | Analysis logged → `regulatory.change_analysis.logged` | As soon as practicable; before next affected trade | Proposed amendment | [IP-18](#ip-18-policy-review-amendments-and-version-control) |

## IP-01 — Policy Objectives, Scope, and Covered Instruments {#ip-01-policy-objectives-scope-and-covered-instruments}

**WHY (Reg cite):** [12 CFR §703.3](https://www.ecfr.gov/current/title-12/section-703.3) requires a written investment policy, consistent with the Act and Part 703, that states the purposes and objectives of the credit union's investment activities and is reviewed by the board at least annually. [12 USC §1757](https://www.law.cornell.edu/uscode/text/12/1757) sets the outer boundary of what a federal credit union may invest in.

**SYSTEM BEHAVIOR:** The system holds one canonical Investment Policy record with its effective and next-review dates, and tags every covered balance-sheet position to it at booking. All investment activity pursues five objectives: (1) *safety of principal*, the primary consideration at all times; (2) *liquidity*, so that anticipated share outflows and loan demand can be met by converting marketable securities to cash at fair value in a reasonable time; (3) *interest-rate-risk mitigation*, in line with Board-approved ALCO goals; (4) *earnings*, a reasonable risk-adjusted return from securities that individually and in combination give the total portfolio a superior risk/reward profile; and (5) *pledging capacity* for FHLB advances, public unit deposits, and other permissible funding. If the review date passes without Board approval, the prior policy still governs but is flagged non-compliant until the Board acts. Write access to the policy record is restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Board approves the policy (`policy.board.approved`) | Draft (`policy_evidence.document_id` `from policy/draft`), redline (`policy_evidence.redline` `from policy`), change summary (`policy_event.change_summary` `from policy`), minutes reference (`policy.minutes_reference`) | Approved version (`policy.version.approved`) published (`policy.revision.published`) with its effective date (`policy.effective_date`) and next review date (`policy.next_review_at`) | ≤ 12 months from prior approval `policy.board.approval.due_at` |
| Review date is 60 days away (`policy.review_warning.issued`) | Current version (`policy_evidence.revision` `from policy`), next review date (`policy_obligation.next_review_at` `from policy`) | First review warning to the policy owner (`policy.review_warning.issued`) | 60 days before `policy.next_review_at` |
| Review date is 30 days away (`policy.review_warning.issued`) | Current version (`policy_evidence.revision` `from policy`), next review date (`policy_obligation.next_review_at` `from policy`) | Second review warning to the policy owner (`policy.review_warning.issued`) | 30 days before `policy.next_review_at` |
| Review date passes without Board approval (`policy.noncompliance.flagged`) | Last Board approval date (`policy_event.activity_date` `from policy`), next review date (`policy_obligation.next_review_at` `from policy`) | Policy flagged non-compliant; prior version stays in force (`policy.noncompliance.flagged`) | Immediately on date passage `policy.review.due_at` |
| Analysis of a regulatory change is logged (`regulatory.change_analysis.logged`) | Change analysis (`policy_decision.change_analysis` `from regulatory`), source document (`policy_evidence.source_material` `from regulatory`) | Proposed policy amendment (`policy.amendment.proposed`) | As soon as practicable; no fixed deadline but must precede next affected trade |

**ALERTS/METRICS:** Target zero covered positions without a policy tag and zero days in lapsed status. Alert the owner and the CFO on each review warning and on any non-compliance flag.

## IP-02 — Governance, Board Oversight, and Delegations {#ip-02-governance-board-oversight-and-delegations}

**WHY (Reg cite):** [12 CFR §703.3](https://www.ecfr.gov/current/title-12/section-703.3) requires the policy to identify who holds investment authority and the extent of that authority, and [§703.5](https://www.ecfr.gov/current/title-12/section-703.5) limits delegation of discretionary control. [12 CFR §701.4](https://www.ecfr.gov/current/title-12/section-701.4) keeps ultimate responsibility for direction and control with the board.

**SYSTEM BEHAVIOR:** An authority matrix sets decision rights and single-trade and aggregate limits by role, and every trade and exception is linked to an authorized approver. The *Board* approves this policy, the authority matrix, the securities-dealer list, and safekeeping agents, and reviews investment activity at least quarterly (monthly preferred). *ALCO/Investment Committee*, at least monthly, develops strategy, monitors activity and risk, checks compliance, reviews economic conditions and interest rates, and reports all investment activity to the Board. The *CFO* (or designated Chief Investment Officer) runs the portfolio day to day: buying and selling within policy and overseeing accounting and safekeeping. The CFO's combined purchases and sales in a calendar month may not exceed the matrix limit; anything beyond it needs prior approval from the President/CEO or ALCO, as the matrix specifies. A trade over a role limit is blocked until the approval is recorded, and exceptions are documented and approved before settlement. The matrix changes only with Board approval.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Board completes its annual review of the policy and authority matrix | Current policy, authority matrix, and proposed changes | Board approval recorded (`policy.board.approved`) | ≤ 12 months |
| Trade exceeds the initiator's authority (`trade.limit.blocked`) | Role limits (`policy_obligation.limits` `from authority_matrix`), instrument type (`policy_resource.instrument_type` `from trade`), settlement amount (`policy_event.amount` `from trade`) | Trade blocked (`trade.limit.blocked`); higher approval requested (`trade.approval.requested`) | Before settlement; no grace period |
| CFO's calendar-month purchases and sales are totaled against the matrix limit | Instrument type (`policy_resource.instrument_type` `from trade`), settlement amounts (`policy_event.amount` `from trade`) | Aggregate-authority warning (`trade.limit_warning.issued`) | Monthly |
| Exception to policy or authority is logged (`trade.exception.logged`) | Exception description, reason, and authorized approver | Exception record (`trade.exception.logged`) and approval (`trade.exception.approved`) | Before settlement |
| Dealer list is reviewed for Board approval (`intermediary.review.completed`) | Approved list (`policy_evidence.approved_list` `from intermediary`), due-diligence file (`policy_evidence.due_diligence_file` `from intermediary`) | Completed review of the list (`intermediary.review.completed`) | ≤ 12 months `intermediary.review.due_at` |
| Board receives the investment activity report (`portfolio.board_report.issued`) | Gain/loss summary (`portfolio.gain_loss_summary`), performance metrics (`portfolio.performance_metrics`) | Board report (`portfolio.board_report.issued`) | Quarterly; monthly preferred `portfolio.board.report.due_at` |
| ALCO receives the monthly management report (`portfolio.management_report.issued`) | Performance metrics (`portfolio.performance_metrics`) | Management report (`portfolio.management_report.issued`) | Monthly `portfolio.report.due_at` |

**ALERTS/METRICS:** Target zero trades settled without an authorized approver and zero exceptions approved after settlement. Track the CFO's month-to-date use of aggregate authority and the count of authority blocks by role.

## IP-03 — Permissible Investments and Prohibited Activities {#ip-03-permissible-investments-and-prohibited-activities}

**WHY (Reg cite):** [12 CFR §703.13](https://www.ecfr.gov/current/title-12/section-703.13) and [§703.14](https://www.ecfr.gov/current/title-12/section-703.14) list permissible activities and investments; [§703.15](https://www.ecfr.gov/current/title-12/section-703.15) and [§703.16](https://www.ecfr.gov/current/title-12/section-703.16) list prohibited ones. [12 USC §1757](https://www.law.cornell.edu/uscode/text/12/1757) is the statutory source of investment authority.

**SYSTEM BEHAVIOR:** Every trade is checked at entry against a versioned allow-list that maps each instrument type to a category in §703.13 or §703.14. An instrument with no mapped category is blocked, even if the table below gives it a limit: **a limit is a ceiling, not a grant of authority**. Where Part 703 sets a lower limit than the table, the lower limit applies, including the municipal-security limits in [§703.14(e)](https://www.ecfr.gov/current/title-12/section-703.14#p-703.14(e)). ALCO chooses among permitted instruments by asking which combination gives the total portfolio the best risk/reward profile. The following are always blocked: derivatives (absent a separate Board-approved derivatives policy under Part 703 Subpart B); subordinated debt; instruments below the four highest NRSRO rating categories; stripped mortgage-backed securities unless specifically permitted; anything that would involve a §703.15 prohibited activity; and anything not on the allow-list. The list and the parameters below are reviewed at least annually and whenever Part 703 changes materially. Write access to the allow-list is restricted to Compliance.

*Portfolio and instrument limits. "NW" is Net Worth. "Not set" means no baseline has been approved; see [Assumptions & Gaps](#assumptions).*

| Instrument | Max % of portfolio | Max % of NW | Single security (% of NW) | Single issuer (% of NW) | Max maturity | Max weighted average life |
|---|---:|---:|---:|---:|---:|---:|
| **Obligations guaranteed by the U.S. Government, directly or indirectly** | | | | | | |
| U.S. Treasury bills, notes, and bonds | 100% | No limit | 25% | Not set | 15 years | Not set |
| Direct debt of U.S. agencies | 100% | No limit | 25% | 200% | 15 years | Not set |
| Agency mortgage-backed securities | 100% | No limit | Not set | 200% | 30 years | 20 years |
| Agency collateralized mortgage obligations | 100% | No limit | Not set | 200% | 30 years | 20 years |
| Agency securities backed by home equity conversion mortgages | 50% | No limit | Not set | 100% | 50 years | 20 years |
| Structured notes and callable agency securities | 50% | 100% | Not set | 100% | 20 years | 10 years |
| Other securities issued by U.S. agencies | 25% | 100% | Not set | Not set | Not set | Not set |
| **Obligations not guaranteed by the U.S. Government** | | | | | | |
| State and political subdivision: general obligation | 50%¹ | 200%¹ | 15% | 25% | 30 years | 20 years |
| State and political subdivision: essential purpose revenue | 50% | 100% | 15% | 25% | 30 years | 20 years |
| State and political subdivision: other revenue | 25% | 100% | 15% | 25% | 15 years | 10 years |
| Privately issued mortgage-backed securities | 25% | 100% | 15% | Not set | 30 years | 20 years |
| Privately issued asset-backed securities | 25% | 100% | 15% | Not set | 15 years | 10 years |
| Debt of private corporations | 25% | 100% | 15% | 15% | 20 years | Not set |
| **Money market instruments** | | | | | | |
| Overnight fed funds sold | Not used | 200% | Not set | 100% (25% if the counterparty is only adequately capitalized) | Overnight | Not set |
| Term fed funds sold | Not used | 200% | Not set | 100% (25% if the counterparty is only adequately capitalized) | 90 days | Not set |
| NCUA-insured or fully collateralized certificates of deposit | Not used | 200% | Not set | Fully insured or collateralized amount, per institution | 5 years | Not set |
| Uninsured, uncollateralized certificates of deposit | Not used | 50% | Not set | Not set | Not set | Not set |
| Repurchase agreements | Not used | 50% | Not set | 25% | 3 months | Not set |
| Commercial paper | Not used | 50% | Not set | 25% | 30 days | Not set |

*¹ Obligations of all U.S. states and political subdivisions combined may not exceed 50% of the total portfolio or 200% of Net Worth.*

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Trade is checked for permissibility and fails (`trade.permissibility.checked`) | Instrument type (`policy_resource.instrument_type` `from trade`), Part 703 category (`policy_resource.category` `from instrument_list`), allow-list version (`policy_evidence.revision` `from instrument_list`) | Trade blocked as prohibited or not permitted (`trade.blocked_prohibited`) | Immediate at trade entry |
| Trade would exceed a hard limit in the table (`trade.limit.blocked`) | Proposed trade, current holdings, and the hard limit | Trade blocked (`trade.limit.blocked`) | Immediate at trade entry |
| Trade would reach a warning level (`trade.limit_warning.issued`) | Limit parameters (`limit_set.parameters`) | Warning to the initiator and approver (`trade.limit_warning.issued`) | Immediate at trade entry |
| Annual review of the allow-list is completed (`instrument_list.review.completed`) | Allow-list version (`policy_evidence.revision` `from instrument_list`) | Reviewed allow-list and parameters (`instrument_list.review.completed`) | ≤ 12 months `instrument_list.review.due_at` |
| Analysis of a material Part 703 change is logged (`regulatory.change_analysis.logged`) | Change analysis and the affected instrument types | Out-of-cycle allow-list review (`instrument_list.review.completed`) | As soon as practicable before next affected trade |

**ALERTS/METRICS:** Target zero booked positions without a mapped Part 703 category. Report blocks by instrument type and reason, and headroom to every limit in the table.

## IP-04 — Interest Rate Risk and ALM Integration {#ip-04-interest-rate-risk-and-alm-integration}

**WHY (Reg cite):** [12 CFR §703.3](https://www.ecfr.gov/current/title-12/section-703.3) requires the policy to say how interest rate risk is managed, and [§703.12](https://www.ecfr.gov/current/title-12/section-703.12) requires monitoring of securities, including rate-shock estimates for certain holdings. [12 CFR §741.3](https://www.ecfr.gov/current/title-12/section-741.3) makes interest-rate-risk policy and management part of insurability.

**SYSTEM BEHAVIOR:** For each security the system captures effective duration, convexity, and cash-flow vectors and feeds them to the ALM model. The primary tool for choosing securities is prospective, scenario-based total return analysis: simulate income to a set horizon, then add or subtract projected market value at that horizon, which is equivalent to combining an income simulation with an economic-value-of-equity calculation. It lets unlike cash flows be compared on common terms of time, rate scenario, and assumptions. Management does not predict rates; it evaluates what could happen to each security and the whole portfolio across plausible scenarios. **Market depreciation limit:** under parallel shifts of +100, +200, and +300 basis points, aggregate price depreciation of the combined AFS and HTM portfolio may not exceed **30% of Net Worth**. The test runs at least quarterly and is reported to ALCO and the Board. Model assumptions are write-restricted to the ALM function under ALCO oversight.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Security position is booked (`position.booked`) | CUSIP (`policy_resource.cusip` `from position`), instrument type (`policy_resource.instrument_type` `from position`), coupon (`position.coupon`), book value (`policy_resource.book_value` `from position`), amortized cost (`position.amortized_cost`), fair value (`policy_resource.fair_value` `from position`), effective duration (`position.effective_duration`), convexity (`position.convexity`) | Position analytics, with cash-flow vectors for the ALM model (`position.analytics.updated`) | At booking; updated monthly `position.analytics.update.due` |
| ALCO interest-rate-risk simulation is run (`alm.irr_simulation.completed`) | Scenario set (`policy_evidence.scenario_set` `from alm`) | Simulation results for ALCO (`alm.irr_simulation.completed`) | Quarterly minimum ; more frequent on threshold breach `alm.irr.simulation.due_at` |
| An interest-rate-risk threshold is breached | Breached measure and current positions | Off-cycle simulation (`alm.irr_simulation.completed`) | Within 5 business days of threshold breach |
| Quarterly +100, +200, and +300 basis point shocks are run on the combined portfolio | Current positions, rate shocks, and Net Worth | Market depreciation result for ALCO and the Board (`portfolio.stress_test.completed`) | Quarterly `portfolio.stress.test.due_at` |
| Depreciation exceeds 30% of Net Worth (`stress_test.minimum.breached`) | Fair value (`policy_resource.fair_value` `from position`) | Breach logged (`stress_test.minimum.breached`) and escalated to ALCO and the Board (`stress_test.remediation.escalated`) | Immediate on detection |

**ALERTS/METRICS:** Report depreciation as a percent of Net Worth for each shock against the 30% limit. Target zero overdue simulations and zero positions with missing duration or convexity.

## IP-05 — Credit Risk Standards and Downgrade Management {#ip-05-credit-risk-standards-and-downgrade-management}

**WHY (Reg cite):** [12 CFR §703.6](https://www.ecfr.gov/current/title-12/section-703.6) requires a documented credit analysis before purchase, updated at least annually while the investment is held, except for investments issued or fully guaranteed by the U.S. government or its agencies, enterprises, or corporations, or fully insured. [§703.7](https://www.ecfr.gov/current/title-12/section-703.7) requires board notice when an investment falls outside policy or fails a Part 703 requirement.

**SYSTEM BEHAVIOR:** An investment not directly guaranteed by the U.S. government may be bought only if it is **investment grade**: the issuer can meet its commitments over the projected life, default risk is low, and full and timely repayment is expected. Management reaches that conclusion through its own credit analysis. NRSRO ratings may support it but may never be the sole basis. As a general floor, nothing below the four highest categories (AAA/Aaa, AA/Aa, A, BBB/Baa) is bought. No approved credit file means the trade is blocked. Files are re-analyzed at least annually. A downgrade from the internal investment-grade threshold is reviewed within 5 business days, with Board notification for material positions. Credit files are write-restricted to credit analysts, and the trade initiator cannot approve the file.

Due diligence by instrument:

- **Municipal general obligation:** spreads to Treasuries consistent with similar-quality bonds; low default risk; internal analysis of capacity to pay and of operating and financial performance; local demographics and economy; soundness of the budget and stability of tax revenues.
- **Municipal revenue (essential purpose and other):** everything above, plus sources and strength of the revenue structure, debt service coverage, and the issuer's ability to raise rates.
- **Private-label MBS and ABS:** low default risk and capacity to pay; tranche position and cash-flow waterfall; loss allocation rules, default definitions, performance triggers, and credit and liquidity enhancements; underwriting quality and concentrations in the collateral; whether current underwriting matches the historical performance; adequacy of subordination; tranche performance if collateral deteriorates under adverse conditions.
- **Corporate bonds:** spreads to Treasuries consistent with similar quality; low default risk; capacity to pay, through internal analysis of operating and financial performance.
- **Commercial paper and other short-term corporate obligations:** credit due diligence confirming investment-grade quality before any commitment.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Trade is checked for an approved credit file (`credit_file.approved`) | Credit file (`policy_resource.resource_id` `from credit_file`), instrument type (`policy_resource.instrument_type` `from trade`) | Approved file confirmed (`credit_file.approved`), or trade blocked when there is none (`trade.limit.blocked`) | Before settlement |
| Credit analysis is approved (`credit_file.approved`) | Issuer analysis (`policy_decision.assessment` `from credit_file`), internal rating (`policy_finding.risk_rating` `from credit_file`) | Approved credit file with investment-grade determination (`credit_file.approved`) | Before settlement |
| Annual re-analysis is completed (`credit_file.reanalysis.completed`) | Credit file (`policy_resource.resource_id` `from credit_file`) | Re-analysis (`credit_file.reanalysis.completed`), updated internal rating (`credit_file.internal_rating`), next due date (`credit_file.reanalysis_due_at`) | ≤ 12 months from last analysis `credit_file.reanalysis_due_at` |
| Security is downgraded from the internal threshold (`security.downgraded`) | Rating change (`policy_event.change` `from security`) | Downgrade logged (`security.downgraded`); hold-or-sell review (`security.downgrade.reviewed`) | Review completed within 5 business days `security.downgrade.review.due_at` |
| Downgrade review covers a material position (`security.downgrade.reviewed`) | Position size, review outcome, and recommendation | Completed review (`security.downgrade.reviewed`); Board notified (`board.notification.sent`) | Within 5 business days of downgrade detection |

**ALERTS/METRICS:** Target zero non-exempt positions without a current credit file and zero downgrade reviews past 5 business days. Alert 30 days before each re-analysis is due.

## IP-06 — Liquidity and Marketability Limits {#ip-06-liquidity-and-marketability-limits}

**WHY (Reg cite):** [12 CFR §703.3](https://www.ecfr.gov/current/title-12/section-703.3) requires the policy to address liquidity risk. [12 CFR §741.12](https://www.ecfr.gov/current/title-12/section-741.12) sets liquidity and contingency funding expectations by asset size, and the portfolio is a core contingent source.

**SYSTEM BEHAVIOR:** Liquidity risk is the risk that a position cannot be sold, unwound, or offset at a fair price because the market is too thin. Each investment is classified by liquidity bucket, days to liquidate, and stress haircut. The portfolio consists largely of securities with active secondary or resale markets, and enough of it must be convertible to cash to meet reasonably anticipated operating needs. AFS securities may be sold before maturity for this purpose. On-demand and 30-day stress capacity are reported at least monthly, and daily under stress. The haircut table is write-restricted to Risk.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Position is booked (`position.booked`) | Instrument type (`policy_resource.instrument_type` `from position`), liquidity bucket (`position.liquidity_bucket`), haircut table (`liquidity.haircut_table`) | Initial liquidity classification (`position.liquidity.classified`) | At booking |
| Classification is refreshed (`position.liquidity.classified`) | Market depth (`market.depth_indicator`) | Updated bucket, days to liquidate, and haircut (`position.liquidity.classified`) | Monthly `position.liquidity.classification.due` |
| Liquidity capacity report is published (`liquidity.report.published`) | Liquid assets (`liquidity.liquid_assets`), 30-day net outflows (`liquidity.net_outflows_30d`) | On-demand and 30-day stress capacity report (`liquidity.report.published`) | Monthly ; daily under stress `liquidity.report.due_at` |
| Liquidity stress is declared (`liquidity.stress.declared`) | Contingency funding level (`cfp.level`) | Contingency Funding Plan activated (`liquidity.cfp.activated`); level changed (`cfp.level.changed`) | Immediately on declaration |

**ALERTS/METRICS:** Alert when 30-day stress capacity falls below projected net outflows. Track the portfolio share in each liquidity bucket; target zero unclassified positions.

## IP-07 — Concentration and Counterparty Limits {#ip-07-concentration-and-counterparty-limits}

**WHY (Reg cite):** [12 CFR §703.3](https://www.ecfr.gov/current/title-12/section-703.3) requires the policy to address concentration risk, including single or related issuers, geographic areas, and obligations with similar characteristics. [§703.14](https://www.ecfr.gov/current/title-12/section-703.14) adds specific limits for some investment types.

**SYSTEM BEHAVIOR:** Issuer, sector, rating, product, and counterparty limits are held as parameters. A soft limit warns; a hard limit blocks at trade entry. The limits cover single or related issuers, geographic areas, and obligations with similar cash-flow or risk characteristics. The hard limits are those in the [IP-03 table](#ip-03-permissible-investments-and-prohibited-activities). ALCO may set tighter operating limits by sector but may not loosen a hard limit. A limit exceeded without a new trade, for example because Net Worth fell, opens a waiver case for decision. The limit set is reviewed at least annually, and write access is restricted to Risk.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Trade reaches a soft limit (`trade.limit_warning.issued`) | Exposure by issuer (`exposure.by_issuer`), sector (`exposure.by_sector`), and counterparty (`exposure.by_counterparty`); limit parameters (`limit_set.parameters`) | Warning at trade entry (`trade.limit_warning.issued`) | Immediate at trade entry |
| Trade would exceed a hard limit (`trade.limit.blocked`) | Post-trade exposure and the hard limit | Trade blocked (`trade.limit.blocked`) | Immediate at trade entry |
| Existing exposure is found over a limit (`concentration.limit_exceeded`) | Excess amount, affected exposure, and cause | Waiver case opened (`concentration.waiver.opened`) | Immediate on detection |
| ALCO sets a tighter sector operating limit | ALCO decision and the new limit | Updated limit set (`limit_set.review.completed`) | Effective at ALCO meeting |
| Annual review of limits is completed (`limit_set.review.completed`) | Current limits, utilization, and exceptions since the last review | Reviewed limit set (`limit_set.review.completed`) | ≤ 12 months `limit_set.review.due_at` |

**ALERTS/METRICS:** Show utilization of every limit daily. Target zero hard-limit overrides at trade entry; age every open waiver case.

## IP-08 — Approved Brokers, Dealers, and Safekeepers {#ip-08-approved-brokers-dealers-and-safekeepers}

**WHY (Reg cite):** [12 CFR §703.8](https://www.ecfr.gov/current/title-12/section-703.8) sets the background and financial analysis required before using a broker-dealer. [§703.9](https://www.ecfr.gov/current/title-12/section-703.9) requires a board-approved safekeeper, and [§703.9(c)](https://www.ecfr.gov/current/title-12/section-703.9#p-703.9(c)) requires monthly reconciliation of safekeeping statements.

**SYSTEM BEHAVIOR:** Trades run only through intermediaries on the approved list; any other is blocked. The Board approves the dealer list at least annually and approves every existing or additional safekeeping agent. The CFO keeps dealer information current. Dealer analysis covers: (1) ability of the dealer and its affiliates to meet commitments, shown by capital strength, liquidity, and operating results; (2) reputation for financial stability and fair, honest dealing; (3) formal enforcement actions reported by state or federal securities regulators or self-regulatory organizations such as FINRA against the dealer, its affiliates, or associated personnel; and (4) the sales representative's experience and expertise. Purchased securities never stay with the selling dealer; they move to an approved safekeeping agent. The person who reconciles safekeeping statements cannot be a trader, and list changes are write-restricted to Compliance after Board approval.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Trade names an intermediary not on the approved list (`trade.intermediary.blocked`) | Intermediary (`policy_party.party_id` `from trade`), approved list (`policy_evidence.approved_list` `from intermediary`) | Trade blocked (`trade.intermediary.blocked`) | Immediate at trade entry |
| Annual due-diligence review is completed (`intermediary.review.completed`) | Due-diligence file (`policy_evidence.due_diligence_file` `from intermediary`) | Completed intermediary review (`intermediary.review.completed`) | ≤ 12 months `intermediary.review.due_at` |
| Board acts on a new or additional safekeeping agent | Agent analysis and CFO recommendation | Board approval of the agent (`policy.board.approved`) | Before any securities are transferred to new agent |
| Purchased securities are delivered to the safekeeping agent | Safekeeping statement (`policy_evidence.statement` `from safekeeping`) | Receipt from the agent (`safekeeping.statement.received`) | At or before settlement |
| Safekeeping statement is reconciled to credit union records (`safekeeping.reconciliation.completed`) | Safekeeping statement (`policy_evidence.statement` `from safekeeping`) | Reconciliation with any breaks listed (`safekeeping.reconciliation.completed`) | Monthly `safekeeping.reconciliation.due_at` |

**ALERTS/METRICS:** Target zero trades with unapproved intermediaries, zero securities held by a selling dealer, and 100% of safekeeping statements reconciled each month. Alert 60 days before any intermediary review is due.

## IP-09 — Repurchase and Reverse Repurchase Agreements {#ip-09-repurchase-and-reverse-repurchase-agreements}

**WHY (Reg cite):** [12 CFR §703.13(c)](https://www.ecfr.gov/current/title-12/section-703.13#p-703.13(c)) sets collateral-value, margin, and contract conditions for investment repurchase transactions, and [§703.13(d)](https://www.ecfr.gov/current/title-12/section-703.13#p-703.13(d)) sets conditions, including maturity matching, for borrowing repurchase transactions. [§703.9](https://www.ecfr.gov/current/title-12/section-703.9) governs custody of repurchase collateral.

**SYSTEM BEHAVIOR:** Each agreement is recorded with explicit collateral, haircut, counterparty, and maturity-mismatch fields. A repurchase agreement is treated as a secured borrowing: the credit union sells securities and agrees to buy them back at a set price and date, so a liability goes on the balance sheet and the investment stays there as an asset. Maximum maturity is 3 months, and the single-issuer limit is 25% of Net Worth; any tighter regulatory mismatch or collateral rule governs. Bookings that break a mismatch or collateral rule are blocked. Collateral is marked at least weekly and daily in stress, or more often where Part 703 requires it, and a shortfall triggers a margin call. Haircut and mismatch settings are write-restricted to Risk.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Agreement is booked (`repo.booked`) | Collateral CUSIP (`policy_resource.cusip` `from repo`), haircut (`policy_resource.haircut` `from repo`), counterparty (`policy_party.party_id` `from repo`) | Booked agreement (`repo.booked`) with its first revaluation date (`repo.collateral_revaluation_due_at`) | At booking |
| Booking breaks a mismatch, collateral, or counterparty rule (`repo.booked`) | Maturity mismatch (`repo.maturity_mismatch_days`), counterparty (`policy_party.party_id` `from repo`), limit parameters (`limit_set.parameters`) | Booking blocked (`repo.blocked_rule_violation`) | Immediate at booking |
| Collateral is marked to market (`repo.collateral_marked`) | Collateral CUSIP (`policy_resource.cusip` `from repo`), haircut (`policy_resource.haircut` `from repo`), required margin (`policy_obligation.minimum` `from repo`) | Collateral mark (`repo.collateral_marked`); margin call if the mark falls short (`repo.margin_call.issued`) | Weekly ; daily under stress `repo.collateral_revaluation_due_at` |
| Margin shortfall is detected (`repo.margin_shortfall.detected`) | Shortfall amount (`policy_finding.variance` `from repo`) | Shortfall logged (`repo.margin_shortfall.detected`); margin call sent (`repo.margin_call.issued`) | Immediately on detection |

**ALERTS/METRICS:** Alert on any overdue collateral mark and any open margin call. Track open shortfall by counterparty and blocks by rule; target zero uncollateralized exposure.

## IP-10 — Valuation, Accounting, and Fair-Value Measurement {#ip-10-valuation-accounting-and-fair-value-measurement}

**WHY (Reg cite):** [12 CFR §703.11](https://www.ecfr.gov/current/title-12/section-703.11) requires fair values to be determined at least monthly and checked against independent sources. [§703.4](https://www.ecfr.gov/current/title-12/section-703.4) requires accounting for investments consistent with GAAP.

**SYSTEM BEHAVIOR:** Book value, amortized cost, and fair value are kept for each security with pricing source and date. Fair value is the price that would be received to sell the asset in an orderly transaction between market participants at the measurement date. It is updated at least monthly and verified at least quarterly against reputable, independent sources. At purchase each security is classified as **HTM** (positive intent and ability to hold to maturity; carried at amortized cost) or **AFS** (all others; carried at fair value, with unrealized gains and losses in a separate, tax-affected component of members' equity until realized). A security may leave HTM only for: (1) less than 3 months to maturity or effective call date; (2) less than 15% of purchase face remaining on an MBS or CMO; (3) deterioration of creditworthiness; (4) major regulatory change; or (5) a business combination or disposition that leaves an unacceptable asset/liability position. The CFO documents every transfer. AFS securities may be sold to improve risk/reward, adjust rate sensitivity, improve liquidity, or improve credit quality. Each quarter management evaluates every security for other-than-temporary impairment. For a loss position of 10% or more, it assesses whether the issuer will be unable to pay all contractual amounts; if probable, the security is written down to fair value and the credit impairment flows through income. Pricing overrides are restricted to the CFO and Controller under dual approval.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Security is purchased and classified HTM or AFS (`position.booked`) | Instrument type (`policy_resource.instrument_type` `from position`), book value (`policy_resource.book_value` `from position`), amortized cost (`position.amortized_cost`), classification | Classified position (`position.booked`) | At purchase |
| Fair value is updated (`security.fair_value.updated`) | CUSIP (`policy_resource.cusip` `from position`), fair value (`policy_resource.fair_value` `from position`), pricing source and date | Updated fair value (`security.fair_value.updated`) | Monthly `security.fair_value.update.due_at` |
| Quarterly verification against independent pricing sources is performed | Reported fair values and independent prices | Verified fair values (`security.fair_value.updated`) | Quarterly `security.fair_value.update.due_at` |
| CFO or Controller overrides a price | Original price, proposed price, rationale, and both approvals | Override (`override.recorded`) and second approval (`override.senior_decision.recorded`) | Before fair-value publication |
| Security is transferred between HTM and AFS | CFO's documented reason and the permitted ground | Updated position record (`position.analytics.updated`) | Before next reporting period |
| Quarterly impairment evaluation is completed (`security.otti_analysis.completed`) | Amortized cost (`position.amortized_cost`), fair value (`policy_resource.fair_value` `from position`) | Security-by-security impairment analysis (`security.otti_analysis.completed`) | Quarterly `portfolio.stress.test.due_at` |

**ALERTS/METRICS:** Alert on any fair value older than one month and any security in a loss position of 10% or more. Target zero single-approver overrides; report overrides and HTM transfers to ALCO.

## IP-11 — Pre-Purchase Due Diligence and Exceptions {#ip-11-pre-purchase-due-diligence-and-exceptions}

**WHY (Reg cite):** [12 CFR §703.6](https://www.ecfr.gov/current/title-12/section-703.6) requires credit analysis before purchase, and [§703.11](https://www.ecfr.gov/current/title-12/section-703.11) requires price support before a purchase or sale. [§703.4](https://www.ecfr.gov/current/title-12/section-703.4) requires documentation of each investment transaction.

**SYSTEM BEHAVIOR:** A trade cannot be booked until its pre-trade checklist is complete and approved, with a linked credit memo and valuation support. U.S. government and fully insured instruments are exempt from the credit memo. **Purchase file:** issuer; security type; CUSIP; issue size; issue, maturity, and call dates; coupon and frequency; trade and settlement dates; par value, original issue price, and purchase price; prospective total return profile; yield, duration, and weighted average life; CPR/PSA assumptions and analysis where applicable; credit memo for non-government instruments; AFS or HTM designation; and dealer. **Sale file:** issuer; security type; CUSIP; rationale for sale; total return profile at the sale price; trade and settlement dates; coupon; price; yield; par value; and dealer. An incomplete checklist raises an exception that must be approved before settlement, and exceptions above the Board's threshold go to the Board. The initiator cannot approve their own checklist or exception.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Pre-trade checklist is completed (`trade.checklist.completed`) | Credit memo (`policy_decision.assessment` `from credit_file`), valuation support (`policy_evidence.source_material` `from trade`) | Completed checklist linked to the trade (`trade.checklist.completed`) | Before booking |
| Checklist item is missing or fails (`trade.checklist_exception_raised`) | Missing item, reason, and authorized approver | Exception (`trade.checklist_exception_raised`) and its approval (`trade.exception.approved`) | Before settlement |
| Sale is entered | The sale file items listed above | Booked sale (`trade.booked`) | At trade entry; documents attached within 2 business days |
| Exception exceeds the Board's threshold | Exception log entry and approval | Board notified (`board.notification.sent`) | Next quarterly board meeting |

**ALERTS/METRICS:** Target zero trades booked without a completed checklist and zero exceptions approved after settlement. Trend exceptions by type, initiator, and approver.

## IP-12 — Ongoing Monitoring, Reporting, and Stress Testing {#ip-12-ongoing-monitoring-reporting-and-stress-testing}

**WHY (Reg cite):** [12 CFR §703.12](https://www.ecfr.gov/current/title-12/section-703.12) requires monthly written reports on securities, delivered to the board or an investment-related committee. [§703.10](https://www.ecfr.gov/current/title-12/section-703.10) sets monitoring requirements for non-security investments.

**SYSTEM BEHAVIOR:** The system generates composition, duration, liquidity, gain/loss, and limit-adherence reports. **ALCO, at least monthly:** current and desired composition; prospective total return over one or more horizons; analysis of risk considerations; liquidity objectives; total return results, current effective duration, and current average life; and Net Worth levels. **Board, at least quarterly (monthly preferred):** all purchases; all sales with net gains or losses; composition; prospective total return profile; total return results; yield, current effective duration, and current average life; credit risk considerations; and market appreciation or depreciation in dollars and as a percent of Net Worth. Portfolio stress scenarios run at least annually and more often as metrics approach limits; the rate-shock test in [IP-04](#ip-04-interest-rate-risk-and-alm-integration) runs on its own quarterly schedule. Issued reports are read-only.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Monthly management report is issued (`portfolio.management_report.issued`) | Gain/loss summary (`portfolio.gain_loss_summary`), performance metrics (`portfolio.performance_metrics`) | Management and ALCO report (`portfolio.management_report.issued`) | Monthly `portfolio.report.due_at` |
| Board report is issued (`portfolio.board_report.issued`) | The Board report items listed above | Board report (`portfolio.board_report.issued`) | Quarterly; monthly preferred `portfolio.board.report.due_at` |
| Portfolio stress test is completed (`portfolio.stress_test.completed`) | Stress scenarios, positions, and applicable limits | Stress results for ALCO and the Board (`portfolio.stress_test.completed`) | Annual minimum ; more frequent as metrics approach limits `portfolio.stress.test.due_at` |
| Monitoring finds a metric near its limit | Limit parameters (`limit_set.parameters`) | Limit warning (`trade.limit_warning.issued`) | Immediate on detection |

**ALERTS/METRICS:** Track on-time issue of both reports (target 100%) and stress results against limits. Alert on any report overdue by one day.

## IP-13 — Performance Measurement and Benchmarks {#ip-13-performance-measurement-and-benchmarks}

**WHY (Reg cite):** [12 CFR §703.3](https://www.ecfr.gov/current/title-12/section-703.3) requires stated investment objectives, so results must be measured against them. [§703.12](https://www.ecfr.gov/current/title-12/section-703.12) supplies the monitoring data used here.

**SYSTEM BEHAVIOR:** Return and income are attributed to benchmarks by segment each quarter. The measure is total return, using the method described in [IP-04](#ip-04-interest-rate-risk-and-alm-integration), so that unlike cash flows are judged on the same terms. Results tell ALCO whether the portfolio's risk/reward profile still matches approved strategy. A target may not reward breaching a risk limit: targets are checked for that at each attribution and before any change takes effect. Portfolio managers cannot set or change their own benchmarks or targets.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Quarterly attribution is completed (`performance.attribution.completed`) | Performance targets (`policy_obligation.targets` `from performance`), performance metrics (`portfolio.performance_metrics`) | Return and income attribution by segment (`performance.attribution.completed`) | Quarterly `performance.attribution_due_at` |
| Existing targets are checked for incentives to breach limits | Current targets, results, and limit utilization | Target risk review (`performance.target_risk.reviewed`) | At quarterly attribution |
| Change to a target is proposed (`performance.target_change.proposed`) | Proposed target, rationale, and affected limits | Target risk review (`performance.target_risk.reviewed`) | Before target change takes effect |

**ALERTS/METRICS:** Report return against benchmark by segment beside limit utilization. Target zero target changes in effect without a completed risk review.

## IP-14 — Trade Execution, Controls, and Segregation of Duties {#ip-14-trade-execution-controls-and-segregation-of-duties}

**WHY (Reg cite):** [12 CFR §703.13(a)](https://www.ecfr.gov/current/title-12/section-703.13#p-703.13(a)) sets settlement and delivery conditions for investment trades. [12 CFR §715.3](https://www.ecfr.gov/current/title-12/section-715.3) makes the Supervisory Committee responsible for determining whether controls safeguard members' assets against error, conflict of interest, self-dealing, and fraud.

**SYSTEM BEHAVIOR:** Initiation, approval, confirmation, settlement, and accounting are performed by different people. The system records who performs each step and blocks anyone who tries to take a conflicting one, so no single user controls a full transaction. Dealer confirmations are matched to the trade ticket by someone other than the initiator, and a discrepancy is resolved before settlement. Trades are reconciled to the ledger within T+1. The segregation matrix is write-restricted to Compliance and cannot be changed by Treasury.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Trade step is performed (`trade.step.recorded`) | User (`policy_party.party_id` `from user`), role (`policy_party.role` `from user`) | Step logged with user and role (`trade.step.recorded`) | At each step |
| User attempts a conflicting step (`trade.sod.blocked`) | Step attempted (`trade.step_attempted`), role (`policy_party.role` `from user`), segregation matrix version (`policy_evidence.revision` `from sod`) | Step blocked (`trade.sod.blocked`); violation logged (`sod.violation.logged`) | Immediate at step attempt |
| Dealer confirmation arrives (`trade.confirmation.received`) | Trade ticket (`trade.ticket`), dealer confirmation | Confirmation matched (`trade.confirmation_matched`) or discrepancy flagged (`trade.confirmation_discrepancy.flagged`) | Same business day as confirmation receipt |
| Discrepancy is worked to resolution (`trade.confirmation_discrepancy.flagged`) | Disputed terms and dealer response | Discrepancy record with its resolution (`trade.confirmation_discrepancy.flagged`) | Before settlement |
| Trade is reconciled (`trade.reconciliation.completed`) | Trade ticket, confirmation, settlement, and ledger entry | Completed reconciliation (`trade.reconciliation.completed`) | T+1 `trade.reconciliation.due_at` |

**ALERTS/METRICS:** Alert Compliance on every segregation block. Target zero trades settled with an open discrepancy and 100% reconciled by T+1.

## IP-15 — Recordkeeping and Documentation Retention {#ip-15-recordkeeping-and-documentation-retention}

**WHY (Reg cite):** [12 CFR §703.4](https://www.ecfr.gov/current/title-12/section-703.4) requires documentation of each investment transaction and of dealer and safekeeper selection. [12 CFR Part 749](https://www.ecfr.gov/current/title-12/part-749) sets the credit union record preservation program.

**SYSTEM BEHAVIOR:** Trade tickets, confirmations, credit memos, approvals, safekeeping statements, and reports are stored and indexed to the trade or period they support. Each purchase or sale is checked against its required document set in [IP-11](#ip-11-pre-purchase-due-diligence-and-exceptions), and every document must be attached within 2 business days of the trade. A missed date raises an overdue alert. Attached documents cannot be altered; a correction is added as a new version.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Purchase is booked and its document set is checked (`document.required_set`) | Trade reference (`policy_evidence.subject_ref` `from document`), document types attached (`policy_evidence.record_type` `from document`) | Required-set result: complete, or missing items listed (`document.required_set`) | Within 2 business days of trade booking `document.attachment_due_at` |
| Sale is booked and its document set is checked | The sale file items in IP-11 | Required-set result for the sale (`document.required_set`) | Within 2 business days of trade |
| Attachment due date passes with items missing (`document.attachment_due_at`) | Trade reference and list of missing items | Attachment-overdue alert to the CFO and Compliance | Immediately on due-date passage |

**ALERTS/METRICS:** Target 100% of trades with a complete document set within 2 business days. Report overdue attachments by age and responsible desk.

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

## IP-16 — Training, Competency, and Conflicts of Interest {#ip-16-training-competency-and-conflicts-of-interest}

**WHY (Reg cite):** [12 CFR §703.17](https://www.ecfr.gov/current/title-12/section-703.17) prohibits officials, senior management, and their immediate family members from receiving anything of value in connection with the credit union's investment transactions. [12 CFR §701.4](https://www.ecfr.gov/current/title-12/section-701.4) sets the duties and financial-literacy expectations for directors.

**SYSTEM BEHAVIOR:** Covered staff and Board members complete role-based training and an annual conflict-of-interest certification. Trading-system access is granted only when both are current; completing one does not unlock access while the other is outstanding. Access is suspended automatically when either lapses. A person with a conflict discloses it and is recused before taking part in the affected decision. Certifications and recusal records are visible only to Compliance and the Supervisory Committee, and no one can clear their own record.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Person joins a covered role (`employee.hired`) | Role (`policy_party.role` `from covered_person`), required curriculum (`policy_evidence.curriculum` `from training`), role curriculum (`policy_evidence.curriculum` `from training/role`) | Training assigned (`training.assignment.created`) | Before system access granted |
| Required training is completed (`training.completed`) | Module (`training.module_id`), completion status (`training.completion_status`) | Completion logged (`training.completed`); access provisioned if the certification is also current (`access.provisioned`) | Immediately on completion |
| Annual certification cycle opens (`coi.annual_cycle.opened`) | Covered-person roster (`policy_evidence.roster` `from covered_person`), questionnaire version (`policy_evidence.revision` `from coi`) | Questionnaire sent (`coi.questionnaire.issued`) | Annual cycle open date `coi.questionnaire_due_at` |
| Covered person certifies (`coi.certified`) | Questionnaire responses (`policy_evidence.questionnaire` `from coi`), signature (`coi.attestation_signature`) | Certification logged (`coi.certified`); access provisioned or continued if training is also current (`access.provisioned`) | Within 1 business day of completion |
| Certification due date passes without a certification | Certification state (`coi.certified`), due date (`policy_obligation.deadline_at` `from coi`) | Access suspended (`access.suspended`) | Immediately on due-date passage |
| Conflict is identified (`coi.conflict.identified`) | Interest description (`policy_finding.observed_condition` `from coi`), matter (`policy_evidence.matter_ref` `from coi`) | Disclosure filed (`coi.disclosure.filed`), register entry created (`coi.register_entry.created`), recusal carried out (`coi.recusal.executed`) | Before participation in affected decision |

**ALERTS/METRICS:** Target 100% training and certification before access, and zero active users with a lapsed item. Send reminders 30 and 7 days before each due date.

## IP-17 — Contingency Planning and Liquidity Stress Events {#ip-17-contingency-planning-and-liquidity-stress-events}

**WHY (Reg cite):** [12 CFR §741.12](https://www.ecfr.gov/current/title-12/section-741.12) requires liquidity policy and, at higher asset tiers, a written contingency funding plan that identifies contingent sources and how they will be used.

**SYSTEM BEHAVIOR:** The credit union keeps predefined liquidity stress scenarios and an investment-liquidation hierarchy tied to its Contingency Funding Plan (CFP). The hierarchy ranks what is sold first by liquidity bucket and haircut. Enough AFS securities are held that contingent funding needs can be met without fire-sale pricing. The hierarchy is tested at least annually and again after a material change. A failed test opens a finding with a remediation plan. When stress is declared, an initial execution plan is documented within 1 business day. Only the officers named in the CFP may declare stress or change its level; the hierarchy is write-restricted to Treasury with ALCO approval.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual contingency test is completed (`cfp.investment_test.completed`) | Liquidation hierarchy (`cfp.liquidation_hierarchy`), liquidity bucket (`position.liquidity_bucket`), stress haircut (`policy_resource.haircut` `from position`) | Test results (`cfp.investment_test.completed`) | Annual minimum `cfp.investment.test.due_at` |
| Test shows a deficiency (`cfp.investment_test.completed`) | Test results, deficiency, and responsible owner | Finding opened (`finding.opened`); remediation plan reported (`finding.remediation.reported`) | Remediation plan within 10 business days of test completion |
| Portfolio, market, or CFP changes materially | Description of the change and affected positions | Updated hierarchy (`cfp.liquidation_hierarchy`) and retest (`cfp.investment_test.completed`) | Within 30 days of material change |
| Liquidity stress is declared (`liquidity.stress.declared`) | CFP level (`cfp.level`), liquidation hierarchy (`cfp.liquidation_hierarchy`) | Level changed (`cfp.level.changed`); initial execution plan documented (`cfp.execution_plan.documented`) | Initial execution plan within 1 business day `cfp.execution.plan.due_at` |

**ALERTS/METRICS:** Track tested proceeds against projected stress need, and time from declaration to documented plan (target ≤ 1 business day). Alert on any overdue test or remediation plan.

## IP-18 — Policy Review, Amendments, and Version Control {#ip-18-policy-review-amendments-and-version-control}

**WHY (Reg cite):** [12 CFR §703.3](https://www.ecfr.gov/current/title-12/section-703.3) requires board review of the investment policy at least annually. [12 CFR §741.3](https://www.ecfr.gov/current/title-12/section-741.3) ties sound investment policies and practices to insurability.

**SYSTEM BEHAVIOR:** Every version is kept with its redline and approval metadata. The policy is reviewed at least annually, with no more than 12 months between Board approvals, and earlier when Part 703 or related guidance changes materially. An amendment takes effect only on Board approval; until then the current version governs. Published versions are read-only, and only Compliance may draft or publish.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Board review begins (`policy.board_review.started`) | Current version (`policy_evidence.revision` `from policy`) | Proposed amendment (`policy.amendment.proposed`) with redline (`policy.redline.recorded`) | ≤ 12 months from prior approval `policy.board.approval.due_at` |
| Board approves the new version (`policy.board.approved`) | Final draft, redline, and minutes | Version approved (`policy.version.approved`) and published (`policy.revision.published`); next review date set (`policy.next_review_at`) | At board meeting |
| New version is published | Superseded version, redline, and approval metadata | Superseded version kept in the history (`record.retained`) | Immediately on new version publication |
| Analysis of a regulatory change is logged (`regulatory.change_analysis.logged`) | Change analysis and affected sections | Material change flagged (`policy.material_change.flagged`); amendment proposed (`policy.amendment.proposed`) | As soon as practicable; before next affected trade |

**ALERTS/METRICS:** Target zero versions published without Board approval and a redline. Track days from regulatory-change analysis to Board action.

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer, holds central responsibility for these controls.
- **Approver:** Patrick Wilson, Chief Compliance Officer. The Board of Directors adopts the policy as set out in [IP-02](#ip-02-governance-board-oversight-and-delegations).
- **Required participants:** Chief Financial Officer/Chief Investment Officer (or equivalent), ALCO/Investment Committee, Treasury, Risk, Finance, and the Internal Audit/Supervisory Committee.
- **Review cadence:** set by [IP-01](#ip-01-policy-objectives-scope-and-covered-instruments) and [IP-18](#ip-18-policy-review-amendments-and-version-control).

**Out of scope, and where it is covered:**

| Topic | Governing policy |
|---|---|
| Derivative authority under Part 703 Subpart B | Separate Derivatives Policy |
| Retail nondeposit investment product sales | Separate NDIP/retail investment sales policy |
| Enterprise liquidity program and Contingency Funding Plan governance | Liquidity Policy |
| Asset-liability and capital adequacy frameworks | Capitalization Policy; Basel-II Standardized Approach Framework Policy |
| Record retention schedules generally | Record Retention Policy |
| Broker and custodian vendor risk beyond investment due diligence | Third-Party Risk Policy |

| Sign-off | Name and title | Date |
|---|---|---|
| Owner and approver | Patrick Wilson, Chief Compliance Officer | ____________ |
| Board of Directors | ____________ | ____________ |

## Assumptions & Gaps {#assumptions}

**Decisions needed before the Board adopts this policy**

- **Municipal limits exceed Part 703.** The table allows state and local obligations up to 200% of Net Worth. §703.14(e) is understood to cap a federal credit union's total municipal holdings at 75% of net worth and any single issuer at 25%. IP-03 applies the lower limit; the table should be corrected.
- **Some listed instruments may not be permitted at all.** The source gives limits for corporate bonds, commercial paper, privately issued asset-backed securities, and uninsured certificates of deposit. A federal credit union has no general authority to buy corporate debt or commercial paper, and its authority for the others is narrow. IP-03 blocks anything without a mapped Part 703 category. Counsel should confirm each one or remove it.
- **Repo collateral marking may be too infrequent.** The approved cadence is weekly, and daily under stress. §703.13(c) is understood to require a daily market-value assessment for investment repurchase transactions. The deadline needs its own policy revision.
- **Repo direction and maturity are unclear.** The source describes repos as borrowings (selling securities and buying them back) but also limits them as money market investments. It sets a 3-month maximum maturity while citing a 30-day mismatch baseline. Confirm which transactions are authorized and which mismatch limit applies to each.
- **Impairment method is out of date.** The source requires an OTTI evaluation. Current GAAP for credit losses (ASC 326, CECL) replaced OTTI. Finance should confirm the accounting method and restate IP-10.
- **Board approval.** The only named approver is the Chief Compliance Officer, who also owns the policy. Part 703 puts policy review with the Board, so a Board signature line was added.
- **Charter type.** The policy assumes Part 703 applies directly, as it does to a federal credit union. If the charter is state-issued, state investment law and the nonconforming-investment reserve provisions in 12 CFR §741.3 also need to be addressed.

**Limits and definitions not supplied**

- **Instrument parameters marked "Not set"** in IP-03 were not supplied. The reference policy, written for a different bank, has values for some; they were not adopted. ALCO should propose values and the Board approve them, as part of the permissible-instruments appendix the source requires.
- **CFO monthly authority.** No dollar limit was supplied. The $10 million figure in the reference policy belongs to another institution and was not used.
- **Undefined thresholds:** a "material" position for downgrade notice, the Board's exception threshold, the interest-rate-risk thresholds that force an off-cycle simulation, and all soft-limit warning levels.
- **Net Worth** is assumed to mean net worth as defined in [12 CFR §702.2](https://www.ecfr.gov/current/title-12/section-702.2).
- **Dates and version.** No version, effective date, or review date was supplied. The front-matter values are placeholders to be replaced on Board approval.
- **Write-access restrictions and alert lead times** were inferred where the source was silent.
- **Approved dealers and safekeeping agents.** No names were supplied. Those in the reference policy belong to another institution.

**Regulatory steps with no control yet**

- **Notice of non-compliant investments.** §703.7 is understood to require Board notice by the next regular meeting and written notice to NCUA within 5 days after that meeting when an investment fails a Part 703 requirement. The source has no NCUA notice step, and the exception row in IP-11 says "next quarterly board meeting", which could be later than the next regular one.
- **Monthly rate-shock estimate.** §703.12 is understood to require a monthly 300 basis point estimate when certain complex or longer-term securities exceed net worth. IP-04 tests quarterly. Confirm whether the trigger applies.
- **Annual safekeeper analysis.** §703.9 is understood to require a yearly analysis of the safekeeper's ability to perform. It is assumed to fall within the annual intermediary review in IP-08.

**Schedules and records**

- **Shared timer for three duties.** `portfolio.stress.test.due_at` is attached to the quarterly depreciation test (IP-04), the annual stress test (IP-12), and the quarterly impairment evaluation (IP-10). One timer cannot track three different duties; engineering should confirm separate schedules.
- **Retention clock.** SC-02 relies on a retention clock set by this policy's record-specific control, but IP-15 is limited to document attachment. The Record Retention Policy is assumed to set the clock and the retention periods for investment records.
- **Authority cited in SC-02.** Its text is shared across policies and was copied unchanged. It cites 12 CFR Part 364, an FDIC rule that does not bind a federally insured credit union. It is adopted here as an internal standard; the equivalent NCUA guidance is in [12 CFR Part 748](https://www.ecfr.gov/current/title-12/part-748).
- **Uncoded steps.** Some existing event rows have no trigger or input code. They were kept as published and described in words, so engineering has no code for those triggers yet.
- **Guidance not linked.** NCUA IRPS 1985-2, LCU 2013-05, and the NCUA Examiner's Guide informed the source but have no eCFR or LII page, so they are not cited in the controls. Compliance should confirm that each is current.
- **Regulatory paraphrases** should be checked against the current eCFR text before adoption.

**Vocabulary**

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
