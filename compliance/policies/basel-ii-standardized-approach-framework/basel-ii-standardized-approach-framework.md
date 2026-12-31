---
title: Basel II Standardized Approach Framework Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Basel II, Capital Adequacy, Risk-Weighted Assets, Liquidity, Capital Buffers, ICAAP, Pillar 3]
---

## General Policy Statement {#general-policy-statement}

Pynthia Credit Union holds enough loss-absorbing capital and stable funding to operate through normal and stressed conditions. This policy covers all assets, liabilities and off-balance-sheet exposures. It adopts Basel II's three pillars, with selected Basel III liquidity and buffer standards, as internal risk-management standards. Basel standards do not bind Pynthia. NCUA rules do, and wherever an NCUA requirement is stricter than a target in this policy, the NCUA requirement controls. The policy does not cover secondary capital for low-income designated credit unions, advanced approaches such as IRB, or the detailed work owned by the Capitalization, Liquidity, Enterprise Risk Management and Investment Policies.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Quarterly capital ratios | Ratios verified → `capital.ratios.verified` | 15 calendar days after quarter-end | Quarterly capital report | [BA-01](#ba-01-minimum-capital-requirements) |
| Capital target missed | Ratio falls below target → `capital.target.breached` | 10 calendar days | Board escalation | [BA-01](#ba-01-minimum-capital-requirements) |
| PCA threshold crossed | PCA threshold breached → `capital.pca_threshold.breached` | Immediate upon detection | PCA classification and mandatory actions | [BA-01](#ba-01-minimum-capital-requirements) |
| Capital contingency action | Contingency activated → `capital.contingency.activated` | Per Capitalization Policy SLA | Contingency action record | [BA-01](#ba-01-minimum-capital-requirements) |
| Capital components classified | Components classified → `capital.components.classified` | Same quarter as quarter-end close | Tier 1 and Tier 2 totals | [BA-02](#ba-02-components-of-capital) |
| Capital instrument changed | Instrument terms change → `capital.instrument.changed` | Before next quarterly computation run | Updated tier classification | [BA-02](#ba-02-components-of-capital) |
| RWA computed | Mapping run starts → `rwa.mapping_run.started` | 15 calendar days after quarter-end | RWA total and components | [BA-03](#ba-03-risk-weighted-assets) |
| Trading assets cross 10% | Threshold crossed → `rwa.trading_threshold_crossed` | Immediate upon threshold crossing | Market risk inclusion record | [BA-03](#ba-03-risk-weighted-assets) |
| Delinquent loan re-weighted | Loan reaches day 90 → `loan.delinquency_day_90` | Within the same quarterly mapping run | 150% risk weight | [BA-04](#ba-04-risk-weight-schedule) |
| Risk weight change proposed | Change proposed → `rwa.schedule_change.proposed` | Before next quarterly mapping run | Schedule change review | [BA-04](#ba-04-risk-weight-schedule) |
| Risk weight change takes effect | Schedule approved → `rwa.schedule.approved` | Effective for next mapping run after approval | New schedule version | [BA-04](#ba-04-risk-weight-schedule) |
| Weekly liquidity position | Report published → `liquidity.report.published` | Monday by close of business | Liquidity position report | [BA-05](#ba-05-liquidity-requirements) |
| Liquidity below 20% of shares | CFP trigger breached → `liquidity.cfp_trigger.breached` | Immediate upon threshold breach | CFP activation | [BA-05](#ba-05-liquidity-requirements) |
| CFP level changes | Level changed → `cfp.level.changed` | Within 1 business day of level change | CFP transition | [BA-05](#ba-05-liquidity-requirements) |
| Funding source too concentrated | Concentration breached → `liquidity.concentration.breached` | Same business day as detection | Diversification plan | [BA-05](#ba-05-liquidity-requirements) |
| CFP investment test | Test completed → `cfp.investment_test.completed` | Annually | CFP test record | [BA-05](#ba-05-liquidity-requirements) |
| Buffer breached | Buffer breached → `capital.buffer.breached` | Next business day after quarter-end computation | Distribution restriction | [BA-06](#ba-06-buffer-ratios) |
| Payout under restriction | Restriction applied → `capital.distribution_restriction.applied` | Before any dividend or discretionary payout is processed | Payout decision | [BA-06](#ba-06-buffer-ratios) |
| Credit growth above 10% | Growth threshold crossed → `capital.credit_growth_threshold_crossed` | Within 30 calendar days of threshold crossing | Countercyclical buffer level | [BA-06](#ba-06-buffer-ratios) |
| ICAAP opened | Cycle started → `icaap.cycle.started` | Within 30 days of fiscal year-end | ICAAP cycle record | [BA-07](#ba-07-pillar-2-icaap-and-stress-testing) |
| ICAAP completed | ICAAP completed → `icaap.completed` | Within 90 calendar days of fiscal year-end | Signed ICAAP report | [BA-07](#ba-07-pillar-2-icaap-and-stress-testing) |
| Annual stress test | Stress report issued → `capital.stress_report.issued` | Within 90 calendar days of fiscal year-end | Stress test report | [BA-07](#ba-07-pillar-2-icaap-and-stress-testing) |
| Stress result below minimum | Minimum breached → `stress_test.minimum.breached` | Within 30 calendar days of stress test completion | Contingency activation | [BA-07](#ba-07-pillar-2-icaap-and-stress-testing) |
| ALCO ratio review | Review logged → `alco.ratio_review.logged` | Within 30 calendar days of quarter-end | ALCO review and minutes | [BA-08](#ba-08-monitoring-reporting-and-pillar-3-disclosures) |
| Board told of shortfall | Target breach notified → `capital.target_breach.notified` | 10 calendar days after breach detection | Shortfall notice and recovery plan | [BA-08](#ba-08-monitoring-reporting-and-pillar-3-disclosures) |
| Annual Pillar 3 disclosure | Disclosure published → `disclosure.pillar3.published` | Within 120 calendar days of fiscal year-end | Ratios, RWA and exposures | [BA-08](#ba-08-monitoring-reporting-and-pillar-3-disclosures) |
| NCUA reporting | Filing sent → `ncua.notification.sent` | Per NCUA filing calendar | 5300 Call Report | [BA-08](#ba-08-monitoring-reporting-and-pillar-3-disclosures) |
| Annual capital training | Training cycle starts → `training.capital_cycle.started` | Within 90 calendar days of cycle open | Training assignments | [BA-08](#ba-08-monitoring-reporting-and-pillar-3-disclosures) |

## BA-01 — Minimum Capital Requirements {#ba-01-minimum-capital-requirements}

- **WHY (Reg cite):** NCUA sets the binding capital categories in [12 CFR §702.102](https://www.ecfr.gov/current/title-12/section-702.102) and the risk-based capital ratio in [12 CFR §702.104](https://www.ecfr.gov/current/title-12/section-702.104), under the prompt corrective action statute, [12 USC §1790d](https://www.law.cornell.edu/uscode/text/12/1790d). The 8% total capital target follows [Basel II, Pillar 1](https://www.bis.org/publ/bcbs128.htm).
- **SYSTEM BEHAVIOR:** Each quarter, Finance calculates four ratios using NCUA's RBC calculator and compares them with the internal targets: Total Risk-Based Capital at least 8% of RWA, Tier 1 at least 6% of RWA, CET1 at least 4.5% of RWA, and Leverage (Tier 1 / total assets) at least 4%. NCUA classification is tested separately on NCUA's own measures, so meeting these targets does not establish a "well capitalized" category. A ratio below target is escalated to the Board and triggers contingency plans, such as dividend restrictions or asset sales, which are carried out under the Capitalization Policy. Changes to ratio records and targets are restricted to the Chief Financial Officer and Chief Compliance Officer.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Capital contingency plan is activated (`capital.contingency.activated`) | Contingency action (`capital.contingency_action_id`), capital plan (`policy_evidence.plan_id` `from capital`) | Contingency action carried out (`capital.contingency_action.executed`) | Per Capitalization Policy SLA |
  | A PCA threshold is breached (`capital.pca_threshold.breached`) | PCA category (`policy_event.category` `from capital`), PCA threshold (`policy_obligation.threshold` `from capital`), regulatory minima (`policy_obligation.minimum` `from capital`) | PCA classification (`capital.pca_classification.recorded`) and list of mandatory actions (`capital.pca_mandatory_actions`) | Immediate upon detection |
  | Quarterly ratios are verified (`capital.ratios.verified`) | CET1 ratio (`policy_resource.ratio` `from capital/cet1`), leverage ratio (`capital.ratio_tier1_leverage`), Tier 1 ratio (`capital.ratio_tier1_rwa`), total risk-based ratio (`capital.ratio_total_rbc`), RWA total (`policy_resource.total` `from capital/rwa`), targets (`policy_obligation.targets` `from capital`), Tier 1 total (`policy_resource.total` `from capital/tier1`), Tier 2 total (`policy_resource.total` `from capital/tier2`) | Quarterly capital report (`capital.quarterly_report.issued`) and its identifier (`capital.quarterly_report_id`) | 15 calendar days after quarter-end `capital.ratio_computation_due_at` |
  | A ratio falls below its target (`capital.target.breached`) | Prior ratios (`capital.prior_ratios`), ratio below target (`capital.ratio_below_target`), leverage target (`capital.target_tier1_leverage`), Tier 1 target (`capital.target_tier1_rwa`), total risk-based target (`capital.target_total_rbc`) | Board escalation record (`capital.board_escalation`) and issued escalation (`capital.board_escalation.issued`) | 10 calendar days `capital.contingency_memo_due_at` |

- **ALERTS/METRICS:** Track headroom between each ratio and its target every quarter. Target zero late ratio computations, zero late Board escalations and zero unclassified PCA breaches.

## BA-02 — Components of Capital {#ba-02-components-of-capital}

- **WHY (Reg cite):** NCUA defines the risk-based capital numerator, including its deductions, in [12 CFR §702.104(b)](https://www.ecfr.gov/current/title-12/section-702.104#p-702.104(b)). The Tier 1 and Tier 2 split follows [Basel II, Part 1](https://www.bis.org/publ/bcbs128.htm) and is an internal standard.
- **SYSTEM BEHAVIOR:** Total Capital equals Tier 1 plus Tier 2. Tier 1 is retained and undivided earnings plus qualifying perpetual preferred, less goodwill and the part of deferred tax assets above 10% of Tier 1. Tier 2 is subordinated debt, general loan loss reserves up to 1.25% of RWA, and revaluation reserves. Reserves above the 1.25% cap do not count. A new or amended instrument is classified before it enters a ratio, and secondary capital for low-income designated credit unions is excluded. Tier classifications are write-restricted to Finance and approved by the Chief Financial Officer.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Deferred tax assets are found to exceed 10% of Tier 1 (uncoded) | Deferred tax asset balance (`capital.dta_balance`), Tier 1 total (`policy_resource.total` `from capital/tier1`) | Capital components with the excess deducted (`capital.components`) | Immediate upon detection during computation |
  | Capital components are classified (`capital.components.classified`) | Deferred tax assets (`capital.dta_balance`), general reserves (`capital.general_reserves`), goodwill (`capital.goodwill`), intangibles (`capital.intangibles_balance`), perpetual preferred (`capital.perpetual_preferred`), retained earnings (`capital.retained_earnings`), revaluation reserves (`capital.revaluation_reserves`), RWA total (`policy_resource.total` `from capital/rwa`), subordinated debt (`capital.subordinated_debt`), undivided earnings (`capital.undivided_earnings`) | Approved classification (`capital.classification.approved`), Tier 1 total (`capital.tier1_total`), Tier 2 total (`capital.tier2_total`) | Same quarter as quarter-end close `capital.ratio_computation_due_at` |
  | A capital instrument is added or its terms change (`capital.instrument.changed`) | Instrument terms (`capital.instrument_terms`), proposed tier (`capital.proposed_tier`) | Updated component classification (`capital.components.classified`) | Before next quarterly computation run |

- **ALERTS/METRICS:** Alert when deferred tax assets or general reserves approach their caps. Target zero unclassified instruments at the start of a computation run.

## BA-03 — Risk-Weighted Assets {#ba-03-risk-weighted-assets}

- **WHY (Reg cite):** NCUA defines risk-weighted assets, including off-balance-sheet conversion, in [12 CFR §702.104(c)](https://www.ecfr.gov/current/title-12/section-702.104#p-702.104(c)). The operational and market risk components come from [Basel II, Pillar 1](https://www.bis.org/publ/bcbs128.htm) and are internal additions.
- **SYSTEM BEHAVIOR:** Total RWA is the sum of credit, operational and market risk components. Credit RWA is each exposure multiplied by its weight in [BA-04](#ba-04-risk-weight-schedule), after conversion of off-balance-sheet items. The operational component uses the Basic Indicator Approach at 15% of average annual gross income over three years. The market component uses the standardized method, applies only when trading assets exceed 10% of total assets, and carries a capital charge of 8% of Market RWA. RWA prepared for NCUA filings uses NCUA's definition without the internal additions. Mapping runs are restricted to Finance, and results cannot be overwritten without a new run.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Quarterly operational risk component is computed (uncoded) | Balance sheet snapshot (`gl.balance_sheet_snapshot`) | Operational risk component (`rwa.operational_calculated`) | Each quarter, before mapping run completes |
  | Quarterly RWA mapping run starts (`rwa.mapping_run.started`) | Total assets (`policy_resource.asset_total` `from gl`), total loans (`gl.total_loans`), credit conversion factors (`rwa.ccf_map`), exposure category (`policy_resource.category` `from rwa`), risk weight map (`rwa.risk_weight_map`) | RWA total (`capital.rwa_total`), credit RWA (`rwa.credit_calculated`), market RWA (`rwa.market_calculated`), operational RWA (`rwa.operational_calculated`), applied weights (`rwa.weights.applied`) | 15 calendar days after quarter-end `capital.ratio_computation_due_at` |
  | Trading assets cross 10% of total assets (`rwa.trading_threshold_crossed`) | Total assets (`policy_resource.asset_total` `from gl`) | Threshold crossing record that brings market risk into RWA (`rwa.trading_threshold_crossed`) | Immediate upon threshold crossing |

- **ALERTS/METRICS:** Target 100% of exposures mapped to a category and zero unexplained differences between mapped exposures and the general ledger. Alert on large quarter-over-quarter moves in any RWA component.

## BA-04 — Risk Weight Schedule {#ba-04-risk-weight-schedule}

- **WHY (Reg cite):** NCUA's binding weights for on-balance-sheet assets are in [12 CFR §702.104(c)(2)](https://www.ecfr.gov/current/title-12/section-702.104#p-702.104(c)(2)), and its treatment of CUSOs is in [12 CFR §702.105](https://www.ecfr.gov/current/title-12/section-702.105). The internal schedule follows the [Basel II standardized approach](https://www.bis.org/publ/bcbs128.htm).
- **SYSTEM BEHAVIOR:** The internal schedule applies these weights:
  - **0%:** cash and government claims.
  - **20%:** claims on banks and short-term off-balance-sheet items (20% credit conversion factor).
  - **50%:** qualifying 1–4 family residential mortgages with LTV of 80% or less.
  - **100%:** commercial and member business loans.
  - **150%:** loans more than 90 days past due.
  - **300%:** high-risk equities and speculative real estate.
  - **1,250%:** low-rated securitization tranches.

  Collateral and sovereign adjustments may change a weight, and CUSOs and derivatives use NCUA-specific weights. Where NCUA assigns a different weight, the NCUA weight is used for regulatory filings. IRB and other advanced approaches are not used unless NCUA approves them, and security-level weighting sits in the Investment Policy. A proposed schedule change has no effect until it is approved and versioned. Schedule edits are restricted to the designated change authority.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | A loan reaches the 90-day delinquency mark (`loan.delinquency_day_90`) | Days past due (`loan.days_past_due`), aging measure (`policy_resource.measure_period` `from loan`), risk weight map (`rwa.risk_weight_map`) | Past-due weight applied (`rwa.weights.applied`) | Within the same quarterly mapping run |
  | Mapping run applies the schedule (`rwa.mapping_run.started`) | Exposure category (`policy_resource.category` `from rwa`), weights (`rwa.weights`) | Credit RWA (`rwa.credit_calculated`) | Within the same quarterly mapping run |
  | A schedule change is approved (`rwa.schedule.approved`) | Regulatory pre-approval (`policy_decision.decision_id` `from capital`), proposed change (`policy_event.change` `from rwa`) | New schedule version (`rwa.schedule_version`) and applied weights (`rwa.weights.applied`) | Effective for next mapping run after approval |
  | A schedule change is proposed (`rwa.schedule_change.proposed`) | Change authority (`policy_party.deciding_authority` `from rwa`), proposed change (`policy_event.change` `from rwa`), current schedule version (`policy_evidence.revision` `from rwa`) | Schedule change held for decision (uncoded) | Before next quarterly mapping run |

- **ALERTS/METRICS:** Target zero exposures weighted under a superseded schedule and zero loans more than 90 days past due carried below 150%. Report the count of pending schedule changes before each run.

## BA-05 — Liquidity Requirements {#ba-05-liquidity-requirements}

- **WHY (Reg cite):** [12 CFR §741.12](https://www.ecfr.gov/current/title-12/section-741.12) requires a written, board-approved liquidity policy and, by asset size, a contingency funding plan and access to a federal liquidity source. [12 CFR Part 725](https://www.ecfr.gov/current/title-12/part-725) governs the Central Liquidity Facility. LCR and NSFR are internal targets drawn from the Basel III [LCR](https://www.bis.org/publ/bcbs238.htm) and [NSFR](https://www.bis.org/bcbs/publ/d295.htm) standards.
- **SYSTEM BEHAVIOR:** The Board-approved Liquidity Policy sets out sources and uses of funds. This control sets the measures it must meet: LCR (high-quality liquid assets / 30-day net outflows) at least 100%, NSFR (available / required stable funding) at least 100%, loan-to-share ratio no more than 85%, and less than 50% of funding from any single source. A liquidity position report is produced weekly. The Contingency Funding Plan (CFP) covers moderate and severe stress, including CLF access, and is activated if liquidity falls below 20% of shares. Detailed CFP operations remain in the Liquidity Policy. CFP level changes are restricted to the Chief Financial Officer and ALCO.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | CFP investment test is completed (`cfp.investment_test.completed`) | Scheduled test date (`policy_obligation.deadline_at` `from cfp`) | CFP test record (uncoded) | Annually `cfp.investment.test.due_at` |
  | CFP level changes (`cfp.level.changed`) | Documented execution plan (`cfp.execution_plan.documented`), CFP level (`cfp.level`), stress condition (`liquidity.stress`) | CFP transition begins (`cfp.transition.started`) | Within 1 business day of level change `cfp.transition.due_at` |
  | Liquidity falls below 20% of shares (`liquidity.cfp_trigger.breached`) | CFP level (`cfp.level`), total shares (`gl.total_shares`), liquidity-to-shares ratio (`liquidity.ratio_to_shares`) | CFP level set (`cfp.level`), liquidation order (`cfp.liquidation_hierarchy`), CFP activated (`liquidity.cfp.activated`) | Immediate upon threshold breach `liquidity.cfp.activation.due_at` |
  | A funding source breaches its concentration limit (`liquidity.concentration.breached`) | Diversification plan (`policy_evidence.plan` `from liquidity`) | Diversification plan logged (`liquidity.diversification_plan.logged`) | Same business day as detection |
  | Weekly liquidity report is published (`liquidity.report.published`) | Total shares (`gl.total_shares`), available stable funding (`policy_resource.total` `from liquidity/asf`), CLF capacity (`liquidity.clf_capacity`), funding concentration (`policy_resource.allocation` `from liquidity`), high-quality liquid assets (`policy_resource.source_balance` `from liquidity`), 30-day net outflows (`liquidity.net_outflows_30d`), liquidity-to-shares ratio (`liquidity.ratio_to_shares`), required stable funding (`policy_resource.total` `from liquidity/rsf`) | Liquidity position report (`liquidity.report`) | Monday by close of business `liquidity.report.due_at` |

- **ALERTS/METRICS:** Alert as LCR or NSFR nears 100%, loan-to-share nears 85%, a single source nears 50%, or liquidity nears 20% of shares. Target zero late weekly reports and zero CFP triggers without activation.

## BA-06 — Buffer Ratios {#ba-06-buffer-ratios}

- **WHY (Reg cite):** The conservation and countercyclical buffers come from [Basel III](https://www.bis.org/publ/bcbs189.htm) and are internal standards. NCUA's own limits on dividends are in [12 CFR §702.114](https://www.ecfr.gov/current/title-12/section-702.114) and apply regardless of buffer status.
- **SYSTEM BEHAVIOR:** Pynthia holds a Capital Conservation Buffer of 2.5% of RWA in CET1, for a combined CET1 of at least 7%. A Countercyclical Buffer of 0–2.5% is set when credit growth exceeds 10%, and it raises the combined requirement by the level set. A breach restricts dividends and discretionary payouts on a sliding scale, including a 60% restriction when the buffer is below 1.25%. The restriction stays in force until a later computation confirms the buffer is restored. The systemic buffer does not apply to credit unions. No payout is processed while a restriction decision is outstanding, and only the Board may decide a restricted distribution.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | The capital buffer is breached (`capital.buffer.breached`) | Buffer requirement (`capital.buffer_requirement`), shortfall (`policy_finding.shortfall` `from capital`), buffer status (`capital.buffer_status`), CET1 ratio (`policy_resource.ratio` `from capital/cet1`) | Buffer status (`capital.buffer_status.recorded`), restriction applied (`capital.distribution_restriction.applied`), maximum payout ratio (`capital.max_payout_ratio`), payout restriction flag (`capital.payout_restricted`) | Next business day after quarter-end computation |
  | Buffer restoration is recorded (`capital.buffer_status.recorded`) | Buffer status (`capital.buffer_status`), CET1 ratio (`policy_resource.ratio` `from capital/cet1`) | Payout restriction flag updated (`capital.payout_restricted`) | Same quarter as restoration confirmed |
  | Credit growth exceeds 10% (`capital.credit_growth_threshold_crossed`) | Proposed buffer level (`capital.proposed_ccyb_level`), year-over-year loan growth (`gl.loan_growth_yoy`) | Countercyclical buffer activated (`capital.ccyb.activated`) at a set level (`capital.ccyb_level`) | Within 30 calendar days of threshold crossing |
  | A distribution restriction is applied (`capital.distribution_restriction.applied`) | Shortfall (`policy_finding.shortfall` `from capital`), dividend schedule (`policy_evidence.schedule` `from capital`), maximum payout ratio (`policy_resource.ratio` `from capital/max_payout`), proposed distribution (`policy_event.amount` `from capital/proposed_distribution`) | Restriction schedule (`capital.payout_restriction_schedule`) and distribution decision (`capital.restricted_distribution.decided`) | Before any dividend or discretionary payout is processed `capital.payout_restriction_due_at` |

- **ALERTS/METRICS:** Target zero payouts above the maximum payout ratio. Alert when combined CET1 nears 7% plus any countercyclical buffer, or when year-over-year credit growth nears 10%.

## BA-07 — Pillar 2 ICAAP and Stress Testing {#ba-07-pillar-2-icaap-and-stress-testing}

- **WHY (Reg cite):** The Internal Capital Adequacy Assessment Process (ICAAP) follows [Basel II, Pillar 2](https://www.bis.org/publ/bcbs128.htm). NCUA's capital planning and stress testing rules, [12 CFR §702.304](https://www.ecfr.gov/current/title-12/section-702.304) and [12 CFR §702.306](https://www.ecfr.gov/current/title-12/section-702.306), bind only covered credit unions and are otherwise used here as benchmarks.
- **SYSTEM BEHAVIOR:** Once a year, Pynthia assesses risks beyond Pillar 1, including concentration and interest rate risk, and projects the capital needed to cover them. It also stress tests defined scenarios, including a 20% member share outflow and a 10% GDP drop. The ICAAP is complete only when the Chief Compliance Officer's sign-off is verified against the exact report edition being issued. A review status alone does not complete it or release it to the Board. A stress result below a minimum activates the contingency plan and goes to the Board. Assumptions and signed reports are write-restricted to Finance and Compliance.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Annual stress test report is issued (`capital.stress_report.issued`) | Capital stress assumptions (`policy_evidence.assumptions` `from capital/stress`), stress test assumptions (`policy_evidence.assumptions` `from stress_test`), test cycle (`policy_obligation.cycle` `from stress_test`) | Stress test report (`capital.stress_report.issued`), its identifier (`capital.stress_report_id`), completed test (`stress_test.completed`) | Within 90 calendar days of fiscal year-end `capital.stress.report.due_at` |
  | ICAAP is completed (`icaap.completed`) | Chief Compliance Officer sign-off (`policy_decision.approval` `from capital`), ICAAP report edition (`policy_evidence.report_id` `from capital/icaap`) | ICAAP presented to the Board (`capital.icaap.presented`) and report issued (`capital.icaap_report.issued`) | Within 90 calendar days of fiscal year-end `capital.icaap_due_at` |
  | Annual ICAAP cycle starts (`icaap.cycle.started`) | Concentration exposures (`policy_resource.allocation` `from capital`), ICAAP cycle (`policy_obligation.cycle` `from capital`), prior capital plan (`policy_evidence.plan_id` `from capital/prior`), capital projections (`icaap.capital_projections`), interest rate risk measures (`policy_evidence.measurement` `from icaap`), material risks (`policy_finding.identified` `from icaap`), new risk assessment (`policy_decision.assessment` `from icaap`) | ICAAP cycle opened (`capital.icaap_cycle.opened`) | Within 30 days of fiscal year-end |
  | A stress result falls below a minimum (`stress_test.minimum.breached`) | Failing scenario (`policy_evidence.scenario` `from capital`), pro forma ratios (`capital.proforma_ratios`), projected shortfall (`policy_finding.shortfall` `from capital/projected`) | Contingency plan activated (`capital.contingency.activated`) and stress report presented (`capital.stress_report.presented`) | Within 30 calendar days of stress test completion `capital.remediation.plan.due_at` |

<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before icaap.completed** Keep the opening prerequisite in place. Verify signed report edition at completion.
<!-- policy-api:end -->

- **ALERTS/METRICS:** Alert at 30 days before the ICAAP and stress report deadlines if either is open. Target 100% of defined scenarios run each year and zero ICAAP reports issued without a matching sign-off.

## BA-08 — Monitoring, Reporting, and Pillar 3 Disclosures {#ba-08-monitoring-reporting-and-pillar-3-disclosures}

- **WHY (Reg cite):** [12 CFR §741.6](https://www.ecfr.gov/current/title-12/section-741.6) requires Call Report filing. NCUA's corrective action steps begin at [12 CFR §702.106](https://www.ecfr.gov/current/title-12/section-702.106) for existing credit unions, with the restoration plan rule at [12 CFR §702.111](https://www.ecfr.gov/current/title-12/section-702.111) and the matching steps for certain new credit unions at [12 CFR §702.204](https://www.ecfr.gov/current/title-12/section-702.204). Annual public disclosure follows [Basel II, Pillar 3](https://www.bis.org/publ/bcbs128.htm).
- **SYSTEM BEHAVIOR:** ALCO reviews capital and liquidity ratios quarterly, and the review is minuted for the Board. When a ratio falls below target, the Board receives a shortfall notice with a draft recovery plan that follows the PCA steps for Pynthia's NCUA category. Pynthia reports to NCUA through the 5300 Call Report. It publishes annual Pillar 3 disclosures covering capital ratios, RWA breakdown and risk exposures. Staff with capital or liquidity duties complete annual training. Publication and NCUA filing are restricted to the Chief Financial Officer and Chief Compliance Officer.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | ALCO's quarterly ratio review is logged (`alco.ratio_review.logged`) | Meeting record (`alco.meeting_convened`), quarterly capital report (`policy_evidence.report_id` `from capital/quarterly`), liquidity report (`policy_evidence.report` `from liquidity`) | ALCO review (`alco.ratio_review.logged`) and minutes (`board.minutes.recorded`) | Within 30 calendar days of quarter-end |
  | A target breach is notified (`capital.target_breach.notified`) | Ratio below target (`capital.ratio_below_target`), draft recovery plan (`policy_evidence.draft` `from capital`) | Board shortfall notice (`board.shortfall.notified`) and escalation (`capital.board_escalation.issued`) | 10 calendar days after breach detection `capital.contingency_memo_due_at` |
  | Annual Pillar 3 disclosure is published (`disclosure.pillar3.published`) | CET1 ratio (`policy_resource.ratio` `from capital/cet1`), concentration exposures (`policy_resource.allocation` `from capital`), leverage ratio (`capital.ratio_tier1_leverage`), Tier 1 ratio (`capital.ratio_tier1_rwa`), total risk-based ratio (`capital.ratio_total_rbc`), credit RWA (`rwa.credit_calculated`), market RWA (`rwa.market_calculated`), operational RWA (`rwa.operational_calculated`) | Pillar 3 disclosure (`disclosure.pillar3.published`) and disclosure due date (`disclosure.pillar3_due_at`) | Within 120 calendar days of fiscal year-end `disclosure.pillar3_due_at` |
  | NCUA filing is sent (`ncua.notification.sent`) | Call Report account codes (`bookkeeping_entry.account_code_5300` `from bookkeeping/account_code_5300`), quarterly capital report (`policy_evidence.report_id` `from capital/quarterly`), liquidity report (`policy_evidence.report` `from liquidity`) | NCUA acknowledgment (`ncua.ack.logged`) and filing record (`ncua.notification.sent`) | Per NCUA filing calendar |
  | Annual capital training cycle starts (`training.capital_cycle.started`) | Annual training deadline (`policy_obligation.deadline_at` `from training/annual`), capital training module (`training.capital`), required curriculum (`policy_evidence.curriculum` `from training`) | Training assignments (`training.assignment.created`) and capital training record (`training.capital`) | Within 90 calendar days of cycle open `training.annual_due_at` |

- **ALERTS/METRICS:** Target zero late Board notices, Call Reports and Pillar 3 disclosures, and 100% annual training completion. Report overdue items to ALCO each quarter.

## Governance & Sign-Off {#governance}

| Role | Responsibility |
|---|---|
| Chief Compliance Officer (Patrick Wilson) | Owns and approves this policy, and coordinates its controls |
| Chief Financial Officer | Ratio, RWA, liquidity and Call Report production |
| Asset-Liability Committee (ALCO) | Quarterly ratio review and liquidity oversight |
| Board of Directors | Liquidity Policy approval, shortfall oversight and restricted distribution decisions |

- **Review cadence:** At least every 12 months, and sooner if NCUA capital or liquidity rules change.
- **Related policies:** Capitalization Policy (capital planning, capital actions, PCA category management), Liquidity Policy (contingency funding operations), Enterprise Risk Management Policy (risk taxonomy and aggregation), Investment Policy (security-level risk weighting).

| Approver | Title | Signature | Date |
|---|---|---|---|
| Patrick Wilson | Chief Compliance Officer | ____________________ | ____________________ |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **Four published event cells have no code.** The deferred tax asset check, the quarterly operational risk trigger, the outcome of a proposed schedule change and the CFP investment test outcome are uncoded. They are kept as published. Engineering should confirm how each is evidenced.
- **Some targets do not exceed NCUA minima.** The source notes say targets exceed NCUA minima. NCUA's "well capitalized" category requires a 7% net worth ratio and, for complex credit unions that use the risk-based measure, a 10% risk-based capital ratio. The 8% total and 4% leverage targets sit below those levels. The authority hints also describe 8% as the well-capitalized level, which matches the adequately capitalized level instead. Management should decide whether to raise the targets.
- **NCUA applicability is unconfirmed.** Asset size, complex credit union status, use of the Complex Credit Union Leverage Ratio, new credit union status and covered credit union status need confirmation. They decide which Part 702 and §741.12 requirements bind Pynthia.
- **PCA citation.** The source notes cite §702.204 as the PCA matrix. That section covers certain new credit unions, so this policy also cites the rules for existing credit unions. Counsel should confirm which set applies.
- **Basel III content under a Basel II title.** CET1, LCR, NSFR and the capital buffers come from Basel III. NCUA does not define CET1 or Tier 1 for credit unions, so Finance must confirm how each is derived, including which Tier 1 items are excluded from CET1.
- **NCUA's calculator may not produce every ratio.** The notes require NCUA's RBC calculator for all ratios. A supplementary calculation is likely needed for CET1, Tier 1, and operational and market risk RWA.
- **Operational and market risk scaling.** The notes call 15% of gross income "operational risk RWA". Under Basel II that figure is a capital charge, converted to RWA by multiplying by 12.5. Finance must confirm which is intended. The published operational risk row also takes only a balance sheet snapshot, with no three-year gross income input.
- **Trading asset input.** The published threshold row takes total assets but no trading asset balance, so the evidence for the 10% test needs confirmation.
- **Internal weights differ from NCUA weights.** NCUA varies mortgage and commercial loan weights by concentration and treats some past-due loans differently. Finance must keep the internal and regulatory results separate. The collateral and sovereign adjustments, and the rating that makes a tranche "low-rated", are not defined in the notes.
- **Day 90 versus more than 90 days.** The event fires at day 90, while the notes apply the 150% weight to loans more than 90 days past due. This policy follows the notes for the weight.
- **Schedule change approval evidence.** The published approval row cites a regulatory pre-approval. Whether every internal schedule change needs one should be confirmed.
- **Payout restriction scale.** Only one step is given: 60% when the buffer is below 1.25%. Basel III's comparable band retains 80% of earnings. The full scale, and whether 60% is the share withheld or the share payable, need confirmation.
- **Liquidity breaches without events.** No published row covers LCR or NSFR below 100% or loan-to-share above 85%. They are monitored through the weekly report until a response is defined. The scale for liquidity below 20% of shares also needs a precise definition of "liquidity".
- **CLF capacity and guidance.** The hint that CLF access runs up to 25% of shares was not verified and is not used as a limit. NCUA Letter to Credit Unions 13-CU-10 informed the liquidity control but is guidance, so it is not cited as authority.
- **Capital exclusions.** The notes refer to "specified exclusions" without listing them. Only the exclusions named in the notes are applied.
- **Two Board notice rows share one deadline.** BA-01 and BA-08 both record the 10-day Board escalation. They are treated as one duty with two pieces of evidence.
- **Access restrictions and named roles.** The notes do not assign write access or approval of tier classifications. The assignments in each control are minimum assumptions and need management confirmation.
- **Sole approver.** The policy owner is also its only listed approver. Management should confirm whether Board approval is also required.
- **Version and dates.** No version, effective date or fiscal year-end was supplied. The front-matter values are placeholders until sign-off.
