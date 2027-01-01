---
title: Liquidity Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: v1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Liquidity, Contingency Funding Plan, CFP, NCUA, ALM, BaaS]
---

# Liquidity Policy

## General Policy Statement

Pynthia Credit Union maintains a risk-based liquidity program and a written Contingency Funding Plan (CFP). The program applies to all funding and balance-sheet activity, including BaaS partner flows. In normal conditions, the Liquidity Policy sets what the credit union measures, limits, and reports. These measures are cash-flow mismatch, the Liquid Assets Ratio (LAR), survival horizon, funding concentration, collateral headroom, and wholesale reliance. When indicators breach triggers, the CFP sets how the credit union detects stress, escalates, communicates, and executes funding actions. Pynthia is a proposed California state-chartered credit union that intends to carry private share insurance through American Share Insurance. It adopts NCUA liquidity standards, centered on [12 CFR §741.12](https://www.ecfr.gov/current/title-12/section-741.12), as a voluntary internal standard. OCC and FDIC liquidity materials are excluded. The posture is conservative: federal contingent access is kept ready, limits are enforced daily, and every breach leaves an auditable record.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Policy and limit review | Annual review due or material change → `policy.review.due_at` | Annual; ad-hoc within 10 BD | Board-approved revision; limit registry | [LQ-01](#lq-01-policy-scope-risk-appetite-and-limit-registry) |
| Daily mismatch | EOD balances posted → `liquidity.eod.posted` | Daily by 16:00 | Cumulative gaps by bucket vs. limits | [LQ-02](#lq-02-maturity-mismatch-limits) |
| Intraday mismatch | Large unscheduled flow → `liquidity.large_flow.detected` | Immediate | Intraday gap recomputation | [LQ-02](#lq-02-maturity-mismatch-limits) |
| Daily LAR | EOD balances posted → `liquidity.eod.posted` | Daily by 16:00 | LAR value and band | [LQ-03](#lq-03-liquid-assets-ratio-bands) |
| LAR band change | Band moves → `lar.band.changed` | Immediate (real-time) | Band-change alert | [LQ-03](#lq-03-liquid-assets-ratio-bands) |
| Survival horizon (scheduled) | Quarter opens → `stress.quarter_open` | Quarterly | Survival days, idiosyncratic and combined | [LQ-04](#lq-04-survival-horizon-and-coverage-days) |
| Survival horizon (ad hoc) | EWI spike → `ewi.spike.flagged` | +2 BD | Ad-hoc survival recomputation | [LQ-04](#lq-04-survival-horizon-and-coverage-days) |
| Stress testing (scheduled) | Quarter opens → `stress.quarter_open` | Quarterly | Stress pack | [LQ-05](#lq-05-stress-testing) |
| Stress re-run | Major EWI event → `ewi.major_event.flagged` | +5 BD | Ad-hoc re-run | [LQ-05](#lq-05-stress-testing) |
| Concentration compute | Depositor file posted → `liquidity.depositor_file.posted` | Daily by 16:00 | Top-10 and single-provider reliance | [LQ-06](#lq-06-funding-concentration-and-counterparty-limits) |
| Concentration waiver | Limit breached → `liquidity.concentration.breached` | +2 BD | Waiver decision | [LQ-06](#lq-06-funding-concentration-and-counterparty-limits) |
| Daily ops pack | EOD balances posted → `liquidity.eod.posted` | 17:00 daily | Daily liquidity pack | [LQ-07](#lq-07-reporting-cadence) |
| Weekly ALCO digest | Weekly cutoff → `report.weekly_digest.published` | Friday 12:00 | EWI summary and weekly deltas | [LQ-07](#lq-07-reporting-cadence) |
| Quarterly Board deck | Quarter end → `report.board_due_at` | +5 BD | Board deck | [LQ-07](#lq-07-reporting-cadence) |
| GL tie-out | GL closes → `gl.eod.closed` | Daily | Data-quality variance check | [LQ-08](#lq-08-data-quality-and-model-governance) |
| Independent model review | Annual review due → `model.review.due_at` | Annual | Independent review report | [LQ-08](#lq-08-data-quality-and-model-governance) |
| Collateral headroom | Collateral file posted → `collateral.file.posted` | Daily | Eligible and unencumbered headroom | [LQ-09](#lq-09-collateral-encumbrance-and-federal-facility-readiness) |
| Federal facility test | Annual test due → `facility.test.due_at` | Annual | CLF / Discount Window test record | [LQ-09](#lq-09-collateral-encumbrance-and-federal-facility-readiness) |
| Crisis team | LAR band change → `lar.band.changed` | Within 60 min | Crisis team convened | [LQ-10](#lq-10-cfp-activation-escalation-and-draw-order) |
| CFP transition actions | Level changes → `cfp.level.changed` | Within 2 hours | Playbook transition started | [LQ-10](#lq-10-cfp-activation-escalation-and-draw-order) |
| First-line external draw | Draw requested → `funding.external_draw.requested` | Within 2 hours of Level 2 | Dual-authorized draw | [LQ-10](#lq-10-cfp-activation-escalation-and-draw-order) |
| NCUA notification | Notice criteria met → `ncua.notification_required` | 24 hours; after-hours by 10:00 next calendar day | Event memo and metrics snapshot | [LQ-11](#lq-11-ncua-notification) |
| Stakeholder communications | Level 2/3 → `cfp.level.changed` | Same day | Scripted notices | [LQ-12](#lq-12-external-communications-and-stakeholders) |
| Regulator request | Request received → `regulator.request.received` | 1 BD unless otherwise directed | Response | [LQ-13](#lq-13-regulator-liaison) |
| After-action review | Drill or test completed → `drill.completed` | +10 BD | AAR with owners and dates | [LQ-14](#lq-14-liquidity-drills-and-after-action-reviews) |
| Record indexing | Program artifact finalized | +2 BD | Indexed record; 10-year clock | [LQ-15](#lq-15-documentation-and-retention) |
| Legal hold | Litigation or investigation → `legal_hold.created` | Immediately upon notice | Hold placed; disposal suspended | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Catalogue sync | Daily sync due → `catalogue.sync_due_at` | Daily | Metric library synced to GL mapping | [LQ-16](#lq-16-definitions-and-ratios-catalogue) |
| Wholesale exposure | Exposure posted → `wholesale.exposure.posted` | Daily; monthly ALCO review | Exposure, tenor ladder, pricing check | [LQ-17](#lq-17-wholesale-and-listing-service-deposit-guardrails) |

## LQ-01 — Policy Scope, Risk Appetite and Limit Registry {#lq-01-policy-scope-risk-appetite-and-limit-registry}

**WHY (Reg cite):** [12 CFR §741.12(a)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(a)) and [§741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) require a board-approved written liquidity policy and, at $50 million or more in assets, a written CFP. Pynthia adopts both as a voluntary internal standard.

**SYSTEM BEHAVIOR:** One liquidity standard applies across every funding and balance-sheet activity in scope, including BaaS partner flows. No partner, product, or channel may run a separate limit set. The policy and every quantitative limit live in a single versioned registry. A limit takes effect only after its change is recorded in the registry; a pending request does not authorize operating against a new limit. The following count as material changes: a new BaaS partner, a new funding channel, a limit change, a regulatory change, or an AAR finding that affects policy. Each is flagged as `policy.material_change.flagged` and opens an ad-hoc review that must finish within 10 BD. Otherwise the policy is reviewed at least annually and re-approved by the Board. Write access to the limit registry is restricted to the CFO with CCO approval, and Board approval is required for policy revisions.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| CFO proposes a change to a policy limit (`policy.limit_change.requested`) | Change rationale (`policy_decision.change_reason` `from policy`), proposed limit (`policy.proposed_limit`) | New limit version recorded in the registry (`policy.limit.updated`) | Before effective date of change |
| Annual review due, or ad-hoc review opened after a material change (`policy.review.due_at`) | Change rationale (`policy_decision.change_reason` `from policy`), current policy revision (`policy_evidence.revision` `from policy`), limit registry (`policy.limit_registry`) | Board approval recorded (`policy.board.approved`); revised policy published (`policy.revision.published`) | Annual; ad-hoc within 10 BD of material change (enforced by `policy.review.due_at`) |

**ALERTS/METRICS:** `alert.policy_review_aging` fires 30 days before the review deadline and escalates to the CCO if the deadline passes. The target is zero limits in effect without a recorded registry version, and 100% of flagged material changes reviewed within 10 BD.

## LQ-02 — Maturity Mismatch Limits {#lq-02-maturity-mismatch-limits}

**WHY (Reg cite):** [12 CFR §741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) requires the CFP to identify projected cash-flow shortfalls and the strategies to address them. Cumulative gap limits by time bucket are the measure Pynthia uses to detect these shortfalls.

**SYSTEM BEHAVIOR:** Each business day, cumulative cash-flow gaps are computed in six buckets: O/N, 2–7d, 8–30d, 31–90d, 91–365d and >1y. Each bucket is compared with its registered limit (LQ-01). Inputs are GL balances and the catalogued behavioral assumptions (LQ-16). A large unscheduled inflow or outflow, including a BaaS partner sweep, triggers an immediate intraday recomputation. Every breach must carry a same-day disposition with either a corrective action or a documented acceptance. A breach that persists into a second business day is escalated to ALCO. Computation logic is maintained by Treasury Operations, and breach dispositions are recorded by the CFO.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| End-of-day liquidity data posted (`liquidity.eod.posted`) | GL balances (`policy_resource.balances` `from gl`), behavioral assumptions (`policy_evidence.assumptions` `from liquidity`), bucket limits (`policy_obligation.limit` `from mismatch`) | Cumulative gaps for all six buckets (`mismatch.gap_computed`); breach alert for any bucket over its limit (`alert.mismatch_breach`) | Daily by 16:00 (enforced by `mismatch.compute.due_at`) |
| Large unscheduled flow detected (`liquidity.large_flow.detected`) | Flow amount (`policy_event.amount` `from funding`), shortfall estimate (`policy_finding.shortfall` `from funding`), current gaps (`mismatch.current_gaps`) | Intraday recomputation (`mismatch.intraday_recomputed`); breach alert if any bucket breaches (`alert.mismatch_breach`) | Immediate |
| Breach disposition recorded (`mismatch.breach.dispositioned`) | Breach magnitude (`policy_finding.excursion` `from mismatch`), breached bucket (`mismatch.breached_bucket`) | Disposition with corrective action or acceptance logged (`mismatch.breach.dispositioned`) | Same day as breach |

**ALERTS/METRICS:** Targets are 100% of daily computations complete by 16:00 and zero `alert.mismatch_breach` events without a same-day disposition. Time from a large-flow detection to intraday recomputation is tracked, with a target of under 30 minutes.

## LQ-03 — Liquid Assets Ratio Bands {#lq-03-liquid-assets-ratio-bands}

**WHY (Reg cite):** [12 CFR §741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) requires the CFP to identify available liquidity sources. LAR measures the on-balance-sheet cushion, after haircuts, that can be drawn first.

**SYSTEM BEHAVIOR:** LAR is liquid assets after catalogued haircuts divided by total assets. It is computed each business day by 16:00 and classified into a policy-set band:

| Band | LAR |
|---|---|
| Normal | ≥10% |
| Watch | <10% |
| Low | <8% |
| Critical | <6% |

Any move between bands raises a real-time alert to the CFO, CEO and CCO. A move into Watch, Low or Critical feeds CFP activation in LQ-10. A reading below 6% records a Critical breach and also meets an NCUA notice criterion (LQ-11). Haircut tables are maintained by Treasury Operations, and band thresholds can change only through LQ-01.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| LAR moves from one band to another (`lar.band.changed`) | Current band (`lar.current_band`), prior band (`lar.prior_band`), LAR value (`policy_resource.indicator` `from lar`) | Real-time band-change alert (`alert.lar_band_change`) | Immediate (real-time) |
| End-of-day liquidity data posted (`liquidity.eod.posted`) | Haircut table (`liquidity.haircut_table`), liquid assets (`liquidity.liquid_assets`), total assets (`policy_resource.asset_total` `from liquidity`) | LAR computed (`lar.computed`); band alert (`lar.band_alert.issued`); Critical breach recorded when below 6% (`lar.critical.breached`) | Daily by 16:00 (enforced by `lar.compute.due_at`) |

**ALERTS/METRICS:** Targets are 100% of LAR computations complete by 16:00 and `alert.lar_band_change` delivered within 5 minutes of a band move. Days spent in each band are tracked, and any `lar.critical.breached` must match an NCUA notice in LQ-11.

## LQ-04 — Survival Horizon and Coverage Days {#lq-04-survival-horizon-and-coverage-days}

**WHY (Reg cite):** [12 CFR §741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) requires the CFP to assess the credit union's ability to meet emergency cash-flow requirements. Survival days express that ability as a single number.

**SYSTEM BEHAVIOR:** Each quarter, survival days are modeled under idiosyncratic and combined stress. The model uses the same scenario set and assumptions as LQ-05, with catalogued haircuts. An EWI spike triggers an ad-hoc recomputation within 2 BD. Pending Board confirmation, the policy-set targets are at least 30 survival days under idiosyncratic stress and at least 20 days under combined stress. A result below target is recorded as a below-threshold flag and reported through LQ-07. A combined result below 15 days also meets an NCUA notice criterion (LQ-11). Scenario parameters are owned by the CFO, and survival results are read-only for all other roles.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Early-warning indicator spikes (`ewi.spike.flagged`) | Indicator value (`policy_resource.indicator` `from ewi`), assumption values (`stress.assumption_value`) | Ad-hoc survival recomputation (`survival.adhoc_computed`) | +2 BD (enforced by `stress.rerun_due_at`) |
| New quarter opens for stress modeling (`stress.quarter_open`) | Haircut table (`liquidity.haircut_table`), stress assumptions (`policy_evidence.assumptions` `from stress`), scenario set (`policy_evidence.scenario_set` `from stress`) | Survival days computed (`survival.computed`); below-threshold flag where a target is missed (`survival.below_threshold`) | Quarterly (enforced by `survival.quarterly_due_at`) |

**ALERTS/METRICS:** `alert.survival_low` fires whenever idiosyncratic or combined survival falls below target. The target is zero quarters without a completed survival run and 100% of EWI spikes followed by a recomputation within 2 BD.

## LQ-05 — Stress Testing {#lq-05-stress-testing}

**WHY (Reg cite):** [12 CFR §741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) requires the CFP to address stress events and strategies for liquidity shortfalls. Scenario testing is how Pynthia evidences that the plan works.

**SYSTEM BEHAVIOR:** Three scenarios are run each quarter: idiosyncratic, systemic and combined. Each includes intraday peak profiles and BaaS shocks, such as a partner exit, a partner-driven outflow, or loss of partner settlement access. Results are issued as a stress pack. A major early-warning event triggers a full re-run within 5 BD. A changed assumption must be approved and versioned before the next scheduled run. The approver of an assumption change may not be the person who built the model (see LQ-08). Scenario design and execution are owned by the CFO, and assumption approval is restricted to a reviewer independent of the builder.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Major early-warning event flagged (`ewi.major_event.flagged`) | Indicator value (`policy_resource.indicator` `from ewi`), change rationale (`policy_decision.change_reason` `from stress`) | Ad-hoc stress re-run issued (`stress.adhoc_rerun.issued`) | +5 BD (enforced by `stress.rerun_due_at`) |
| Stress assumption changed (`stress.assumption.changed`) | Independent approver (`policy_party.approver_id` `from stress/approver_id`), new assumption value (`stress.assumption_value`) | New assumption version recorded (`stress.assumption_versioned`) | Before next scheduled run |
| New quarter opens for stress testing (`stress.quarter_open`) | BaaS shock parameters (`stress.baas_shock_params`), stress assumptions (`policy_evidence.assumptions` `from stress`), intraday profile (`stress.intraday_profile`), scenario set (`policy_evidence.scenario_set` `from stress`) | Quarterly stress pack issued (`stress.pack.issued`) | Quarterly (enforced by `stress.quarterly_due_at`) |

**ALERTS/METRICS:** Targets are zero stress runs on unversioned assumptions and 100% of major EWI events followed by a re-run within 5 BD. The age of each scenario assumption since its last approval is tracked.

## LQ-06 — Funding Concentration and Counterparty Limits {#lq-06-funding-concentration-and-counterparty-limits}

**WHY (Reg cite):** [12 CFR §741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) requires the CFP to consider the sources of liquidity and the credit union's dependence on them. Concentration in a few depositors, a BaaS partner, or one facility is the main idiosyncratic run risk.

**SYSTEM BEHAVIOR:** Each business day by 16:00, the following are computed against registered limits:
- top-10 depositor concentration;
- reliance on any single BaaS partner;
- reliance on any single provider or facility.

A breach opens a waiver request. The request must be approved or declined within 2 BD by a reviewer independent of the business owner of the exposure. A declined waiver requires a reduction plan. A waiver request that is open but not yet decided does not authorize continued growth of the exposure. ALCO reviews concentration and wholesale reliance monthly. Waiver decisions are restricted to the CFO, with CCO concurrence for partner-level exposures.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Monthly ALCO ratio review logged (`alco.ratio_review.logged`) | Wholesale exposure history (`policy_evidence.history` `from wholesale`), pricing authority (`policy_party.authority_id` `from wholesale`), tenor ladder (`wholesale.tenor_ladder`) | ALCO review logged (`alco.ratio_review.logged`) | Monthly |
| Concentration limit breached (`liquidity.concentration.breached`) | Excess amount (`policy_finding.variance` `from concentration`), independent reviewer (`policy_party.actor_id` `from concentration`), waiver request (`policy_decision.request` `from concentration`) | Waiver decision recorded (`concentration.waiver.decided`) | +2 BD (enforced by `concentration.waiver_due_at`) |
| Depositor file posted (`liquidity.depositor_file.posted`) | Computation state (`concentration.computed`), position (`policy_resource.resource_id` `from concentration`), top-10 depositors (`concentration.top10`) | Breach recorded for any limit exceeded (`liquidity.concentration.breached`) | Daily by 16:00 (enforced by `concentration.compute.due_at`) |

**ALERTS/METRICS:** `alert.concentration_breach` fires on every limit exceedance. The target is zero waivers undecided past 2 BD. The top-10 share and the largest single-partner share are trended daily.

## LQ-07 — Reporting Cadence {#lq-07-reporting-cadence}

**WHY (Reg cite):** [12 CFR §741.12(a)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(a)) requires a board-approved liquidity framework. Regular, signed reporting is how management and the Board show they are overseeing it.

**SYSTEM BEHAVIOR:** Three reports are generated automatically:

| Report | Deadline | Contents | Sign-off |
|---|---|---|---|
| Daily ops pack | 17:00 | LAR and band, cumulative gaps, top-10 concentration, collateral headroom | Treasury Operations lead |
| Weekly ALCO digest | Friday 12:00 | Weekly deltas and the EWI summary delivered to the CEO | CFO |
| Quarterly Board deck | Quarter end +5 BD | Limit registry status, stress pack, combined survival days | CFO and CCO |

The Board deck also reports policy-review status; an open `alert.policy_review_aging` is shown as an exception. A report that is late or unsigned is itself an exception in the next pack. Report templates are controlled by the CFO, and distribution is read-only for ALCO and the Board.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| End-of-day liquidity data posted (`liquidity.eod.posted`) | Collateral headroom (`policy_resource.available_margin` `from collateral`), top-10 depositors (`concentration.top10`), current band (`lar.current_band`), LAR value (`policy_resource.indicator` `from lar`), current gaps (`mismatch.current_gaps`) | Daily ops pack published (`report.daily_pack.published`) | 17:00 daily (enforced by `report.daily_due_at`) |
| Quarter-end Board deck due (`report.board_due_at`) | Limit registry (`policy.limit_registry`), stress pack (`policy_evidence.review_packet` `from stress`), combined survival days (`survival.days_combined`) | Board deck published (`report.board_deck.published`) | +5 BD of quarter end (enforced by `report.board_due_at`) |
| Weekly digest cutoff (`report.weekly_digest.published`) | EWI summary for the CEO (`policy_evidence.summary` `from ewi`), weekly deltas (`report.weekly_deltas`) | Weekly ALCO digest published (`report.weekly_digest.published`) | Friday 12:00 (enforced by `report.weekly_due_at`) |

**ALERTS/METRICS:** The target is 100% on-time, signed delivery for the daily, weekly and quarterly reports. The percentage of daily packs published after 17:00 is tracked, and a second consecutive miss escalates to the CFO.

## LQ-08 — Data Quality and Model Governance {#lq-08-data-quality-and-model-governance}

**WHY (Reg cite):** Every measure required under [12 CFR §741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) is only as reliable as its data and models. Pynthia therefore requires data lineage, GL tie-out and independent model review as an internal standard.

**SYSTEM BEHAVIOR:** Liquidity system balances are tied out to the GL trial balance every day. A variance opens a same-day investigation, resolved on a timeline set by its severity. Data lineage and the assumption catalogue are kept in the metrics library (LQ-16). An approved assumption change must be synced to the catalogue and versioned before the next metric run. The liquidity models receive an independent review at least annually. The reviewer must not appear on the model builder roster. A completed model run or a passing tie-out alone does not count as independent validation. Builders may not approve their own assumption changes, and review sign-off is restricted to the independent reviewer.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Model or behavioral assumption change approved | Assumption value (`stress.assumption_value`), change rationale (`policy_decision.change_reason` `from stress`) | Catalogue synced (`catalogue.sync.completed`); assumption version recorded (`stress.assumption_versioned`) | Before next metric run (enforced by `catalogue.sync_due_at`) |
| GL-to-system variance detected (`dq.variance.detected`) | Investigation record (`policy_evidence.test_findings` `from dq`), variance amount (`policy_finding.variance` `from dq`) | Tie-out completed with resolution (`dq.tieout.completed`) | Same day for investigation open; resolution per severity |
| General ledger closes for the day (`gl.eod.closed`) | Trial balance (`gl.trial_balance`), liquidity system balances (`policy_resource.balances` `from liquidity`) | Variance recorded where balances do not agree (`dq.variance.detected`) | Daily (enforced by `dq.tieout_due_at`) |
| Annual independent model review due (`model.review.due_at`) | Model builder roster (`model.builder_roster`) | Independent review completed (`model.review.completed`) | Annual (enforced by `model.review.due_at`) |

**ALERTS/METRICS:** `alert.dq_variance` fires on any tie-out difference above the registered tolerance. `alert.catalogue_sync.failed` fires when an approved assumption is not synced before the next run. The target is zero model reviews completed by anyone on the builder roster.

## LQ-09 — Collateral, Encumbrance and Federal Facility Readiness {#lq-09-collateral-encumbrance-and-federal-facility-readiness}

**WHY (Reg cite):** At $250 million or more in assets, [12 CFR §741.12(c)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(c)) requires documented access to at least one federal contingent liquidity source. The two sources are the Central Liquidity Facility ([12 U.S.C. §§1795–1795k](https://www.law.cornell.edu/uscode/text/12/chapter-14/subchapter-III)) and Federal Reserve Discount Window advances ([12 U.S.C. §347b](https://www.law.cornell.edu/uscode/text/12/347b)). Access to either depends on current, eligible collateral.

**SYSTEM BEHAVIOR:**
- **Collateral tracking.** Eligible and unencumbered balances, haircuts and pledge schedules are tracked by counterparty and updated daily. A large collateral movement triggers an immediate headroom recheck.
- **Dual control.** Every pledge, release or substitution requires two authorizers.
- **Federal readiness.** CLF membership (direct or through an agent) and Discount Window operational readiness are maintained. The collateral schedules and contact lists filed with each facility are kept current.
- **Annual test.** At least one federal facility is tested each year, funded or no-funds. The test must use the actual script, contacts and collateral schedule.
- **Disputed collateral.** Collateral under dispute or with uncertain eligibility is removed from headroom until cleared.
- **Investment Policy interface.** AFS marketability, haircut schedules and pledging restrictions are governed jointly with the Investment Policy.

Pledge and release actions are restricted to Treasury Operations under dual control, and facility contact records are maintained by the CFO.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Daily collateral file posted (`collateral.file.posted`) | Eligibility rules (`collateral.eligibility_rules`), pledge schedule (`policy_evidence.coverage_schedule` `from collateral`), unencumbered balance (`policy_resource.source_balance` `from collateral`) | Headroom computed (`collateral.headroom_computed`); low-headroom alert where headroom is below floor (`alert.headroom_low`) | Daily (enforced by `collateral.compute.due_at`) |
| Large collateral movement detected (`collateral.large_move.detected`) | Movement detail (`collateral.move_detail`) | Headroom rechecked (`collateral.headroom_rechecked`) | Immediate |
| Annual federal facility test due (`facility.test.due_at`) | Facility collateral schedule (`policy_evidence.coverage_schedule` `from facility`), facility contacts (`policy_party.contacts` `from facility`), test script (`policy_evidence.script` `from facility`) | Facility test completed and recorded (`facility.test.completed`) | Annual (enforced by `facility.annual.test.due`) |

**ALERTS/METRICS:** `alert.facility_readiness_aging` fires 60 days before the annual test deadline and whenever facility contacts or collateral schedules are more than 90 days old. `alert.headroom_low` targets zero unacknowledged events. The encumbrance percentage is trended daily.

## LQ-10 — CFP Activation, Escalation and Draw Order {#lq-10-cfp-activation-escalation-and-draw-order}

**WHY (Reg cite):** [12 CFR §741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) requires a CFP that clearly sets out strategies for liquidity shortfalls in emergencies. [§741.12(c)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(c)) requires federal sources to be part of those strategies: the CLF ([12 U.S.C. §1795](https://www.law.cornell.edu/uscode/text/12/1795)) and the Discount Window ([12 U.S.C. §347b](https://www.law.cornell.edu/uscode/text/12/347b)).

**SYSTEM BEHAVIOR:**

*Activation levels.* The CFP has three levels tied to the LAR bands in LQ-03:

| Level | Name | LAR band |
|---|---|---|
| 1 | Watch | Watch |
| 2 | Low | Low |
| 3 | Critical | Critical |

A survival result flagged as `survival.below_threshold` (LQ-04) is escalated to the CEO for a level decision.

*Early-warning monitoring.* The following are monitored daily and summarized weekly for the CEO through LQ-07:
- volatile-liability growth;
- depositor and partner concentration;
- negative press;
- asset-quality deterioration;
- rising funding costs;
- margin calls;
- early CD redemptions;
- correspondent line cuts.

*Crisis team.* At Level 2 or 3, the crisis team convenes within 60 minutes. Roles are fixed:

| Role | Responsibility |
|---|---|
| CEO | Chair and sole external spokesperson (LQ-12) |
| CFO | Liquidity operations |
| ALCO | Advisory |
| Board | Extraordinary measures |

An absent role holder is replaced under the succession matrix. Playbook transition actions start within 2 hours.

*Draw order.* Internal sources come first:
1. Cash, Fed and corporate credit union balances.
2. Unencumbered AFS, sold or pledged.
3. Saleable or participation-ready loans.

External sources follow:
4. FHLB, if eligible.
5. Discount Window.
6. CLF.
7. Listing-service CDs within LQ-17 limits.

First-line actions execute within 2 hours of Level 2 activation. Any departure from the draw order must be recorded as `funding.draw_order_deviated` with the CEO's rationale.

*Deactivation.* The CFP deactivates only after LAR returns to the Normal band and a documented rationale is recorded.

*Authorization.* Level 2 and 3 activation requires CEO authorization. Every external draw requires dual authorization by the CFO and a second, different authorized officer; an open activation record or pending review alone does not authorize a draw.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| CFP returned to normal operations (`cfp.deactivated`) | LAR back in the Normal band and a documented deactivation rationale | CFP deactivation recorded (`cfp.deactivated`) | Upon return to Normal band with documented rationale |
| CFP level changes (`cfp.level.changed`) | Crisis roster (`policy_evidence.roster` `from crisis`), succession matrix (`crisis.succession_matrix`), level playbook (`playbook.spec`) | Playbook transition started (`cfp.transition.started`) | Within 2 hours (enforced by `cfp.transition.due_at`) |
| External draw requested under the draw order (`funding.external_draw.requested`) | Crisis decision record (`crisis.decision_detail`), draw amount (`policy_event.amount` `from funding`), next source in draw order (`funding.next_source`) | Dual-authorized draw executed (`funding.draw.executed`) | Within 2 hours of Level 2 activation (enforced by `funding.first_line_due_at`) |
| LAR band changes, detected for CFP purposes (`lar.band.changed`) | Current CFP level (`cfp.level`), LAR value (`policy_resource.indicator` `from lar`), combined survival days (`survival.days_combined`) | CFP level changed (`cfp.level.changed`); crisis-team convening clock started (`crisis.convene_due_at`) | Immediate detection; team convened within 60 min (enforced by `crisis.convene_due_at`) |

**ALERTS/METRICS:** The following are tracked against their targets:

| Measure | Target |
|---|---|
| Time from band change to crisis-team convening | Under 60 minutes |
| Time from Level 2 to first executed action | Under 2 hours |
| External draws executed without dual authorization | Zero |
| Each `funding.draw_order_deviated` event | Reviewed by ALCO at its next meeting |

## LQ-11 — NCUA Notification {#lq-11-ncua-notification}

**WHY (Reg cite):** Timely supervisory notice supports the federal-source access planning in [12 CFR §741.12(c)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(c)). It also supports readiness to use the CLF ([12 U.S.C. §1795](https://www.law.cornell.edu/uscode/text/12/1795)). The 24-hour standard is an internal Pynthia requirement.

**SYSTEM BEHAVIOR:** NCUA must be notified within 24 hours when any of the following occurs:
- CFP Level 2 or 3 activates;
- a federal facility (CLF or Discount Window) is used or attempted;
- combined survival falls below 15 days;
- LAR falls below 6%.

A trigger after business hours must be notified by 10:00 the next calendar day. The CFO drafts the event memo and metrics snapshot. The CEO sends the notice to the registered examiner and regional contacts, with the Board Chair copied. NCUA's acknowledgment is logged on receipt. Sending is restricted to the CEO, and drafting to the CFO.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| NCUA acknowledgment received (`ncua.ack.received`) | Acknowledgment detail (`ncua.ack_detail`) | Acknowledgment logged (`ncua.ack.logged`) | Upon receipt |
| A notice criterion is met (`ncua.notification_required`) | Event memo (`ncua.memo`), metrics snapshot (`ncua.metrics_snapshot`), triggering condition (`policy_finding.trigger` `from ncua`), regulator contacts (`policy_party.contacts` `from regulator`) | Notification sent (`ncua.notification.sent`); acknowledgment logged when returned (`ncua.ack.logged`) | 24 hours ; after-hours by 10:00 next calendar day (enforced by `ncua.notification_due_at`) |

**ALERTS/METRICS:** `alert.ncua_notification_aging` fires at 12 hours after a trigger if the notice has not been sent, and escalates at 20 hours. The target is 100% of triggers notified within the deadline and each `lar.critical.breached` matched to a sent notice.

## LQ-12 — External Communications and Stakeholders {#lq-12-external-communications-and-stakeholders}

**WHY (Reg cite):** The CFP required by [12 CFR §741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) must be executable under stress. Controlled, consistent communication limits the reputational run risk that would undermine every funding strategy.

**SYSTEM BEHAVIOR:**
- **Spokesperson.** The CEO is the sole external spokesperson.
- **Level 2/3 notices.** At activation, scripted updates go the same day to major depositors and BaaS partners named in the stakeholder matrix. Each requires CEO approval before sending.
- **Media.** Inbound media inquiries receive the approved holding statement only.
- **Script changes.** Any script change must be approved before its next use.

Script editing is restricted to the communications lead, and release to the CEO.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| CFP moves to Level 2 or 3 (`cfp.level.changed`) | CEO approval (`policy_decision.approval` `from comms`), approved script (`policy_evidence.script` `from comms`), stakeholder matrix (`comms.stakeholder_matrix`) | Scripted notices sent to major depositors and partners (`comms.notices.sent`) | Same day (enforced by `comms.same_day_due_at`) |
| Media inquiry received (`comms.media_inquiry.received`) | Approved holding statement (`policy_event.statement` `from comms`) | Response logged (`comms.media_response.logged`) | Immediate; holding statement only |
| Script change requested (`comms.script_change.requested`) | Proposed script text and the reason for the change | Revised script approved (`comms.script.approved`) | Before next use |

**ALERTS/METRICS:** The target is 100% of Level 2/3 activations with notices sent the same day. Other targets are zero media responses outside the holding statement and zero notices sent on an unapproved script.

## LQ-13 — Regulator Liaison {#lq-13-regulator-liaison}

**WHY (Reg cite):** Supervisory examination of insured credit unions ([12 U.S.C. §1784](https://www.law.cornell.edu/uscode/text/12/1784)) and the documentation expectations of [12 CFR §741.12(c)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(c)) depend on accurate regulator contacts and prompt responses. Pynthia applies these voluntarily.

**SYSTEM BEHAVIOR:** Examiner and regional contacts are maintained and verified annually. A same-day event memo is filed for every liquidity event reported to a regulator. Regulator requests are answered within 1 BD unless the regulator sets a different date. The CCO coordinates liaison and the CFO supplies liquidity data. Contact records are editable only by the CCO.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Liquidity event reported to a regulator | Event facts, timeline and metrics as reported | Event memo filed (`regulator.memo.filed`) | Same day as event |
| Annual contact verification due (`regulator.contact.verification.due`) | Regulator contacts (`policy_party.contacts` `from regulator`) | Contacts verified (`regulator.contacts.verified`) | Annual (enforced by `regulator.verification.due_at`) |
| Regulator request received (`regulator.request.received`) | Request detail (`regulator.request_detail`) | Response sent (`regulator.response.sent`) | 1 BD unless otherwise directed (enforced by `regulator.response.due_at`) |

**ALERTS/METRICS:** `alert.regulator_request_aging` fires at 4 business hours on any request still open and escalates to the CCO at the deadline. The target is zero lapsed annual contact verifications.

## LQ-14 — Liquidity Drills and After-Action Reviews {#lq-14-liquidity-drills-and-after-action-reviews}

**WHY (Reg cite):** [12 CFR §741.12(c)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(c)) expects federal-source access to be demonstrated, and [§741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) requires a CFP that works in an emergency. Drills and AARs are the proof.

**SYSTEM BEHAVIOR:** Each year, Pynthia runs at least one tabletop CFP exercise, alongside the federal facility test in LQ-09. A `facility.test.completed` record counts as a drill input and gets its own AAR. Each AAR is published within 10 BD of completion and lists every failed element with a named remediation owner and target date. Remediation items stay open until closure evidence is recorded; a published AAR alone does not close them. AARs are published by the CFO and reviewed by the CCO, and remediation closure is attested by the item owner.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual drill window (`drill.aar_due_at`) | Drill objectives (`drill.objectives`), participant roster (`policy_evidence.roster` `from drill`) | Drill completed (`drill.completed`); failed elements recorded (`drill.element.failed`) | Annual |
| Drill or test completed (`drill.completed`) | Failure detail (`drill.failure_detail`) | AAR published with owners and dates (`drill.aar.published`) | +10 BD (enforced by `drill.aar_due_at`) |
| Corrective plan opened from the AAR (`drill.corrective_plan.opened`) | Target date (`policy_obligation.deadline_at` `from drill`), remediation item (`policy_obligation.required_action` `from drill`), remediation owner (`policy_party.owner` `from drill`) | Remediation closed with evidence (`drill.remediation.closed`) | Per AAR target date (enforced by `drill.remediation.due_at`) |

**ALERTS/METRICS:** The targets are 100% of AARs published within 10 BD and zero remediation items past their target date without CCO-approved extension. The percentage of drill elements passing is trended year over year.

## LQ-15 — Documentation and Retention {#lq-15-documentation-and-retention}

**WHY (Reg cite):** NCUA's records preservation program ([12 CFR Part 749](https://www.ecfr.gov/current/title-12/part-749)) expects vital records to be retained and retrievable. Demonstrating a working CFP under [12 CFR §741.12](https://www.ecfr.gov/current/title-12/section-741.12) depends on that evidence. The 10-year period is an internal standard.

**SYSTEM BEHAVIOR:** The following liquidity program artifacts are retained for 10 years:
- policies and limit registry versions;
- daily, weekly and quarterly packs;
- stress packs;
- NCUA notifications and acknowledgments;
- facility tests;
- drills and AARs.

Each finalized artifact is indexed within 2 BD, with the blob and metadata stored and the retention clock set at indexing. Legal-hold, destruction and permanent-record mechanics are governed exclusively by [SC-02](#sc-02-record-retention-lifecycle-mechanics). Indexing is performed by Treasury Operations, and retention classes are assigned by the CCO.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Liquidity program artifact finalized | Artifact content (`record.blob`), artifact metadata (`record.metadata`) | Record indexed (`record.indexed`); 10-year retention clock set (`record.retention_clock_set`) | +2 BD (enforced by `record.index_due_at`) |

**ALERTS/METRICS:** An indexing-latency alert fires when any finalized artifact is unindexed at 2 BD, with a target of 100% on time. A retention-gap alert fires when an expected periodic artifact has no indexed record, such as a missing daily pack or an annual facility test; the target is zero gaps.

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

## LQ-16 — Definitions and Ratios Catalogue {#lq-16-definitions-and-ratios-catalogue}

**WHY (Reg cite):** The board-approved framework in [12 CFR §741.12(a)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(a)) and the CFP in [§741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) are only enforceable if every ratio has one definition, one formula, and traceable source data.

**SYSTEM BEHAVIOR:** A central library holds the standard definition, formula and lineage for each metric:
- LAR;
- cumulative mismatch;
- survival horizon;
- concentration measures;
- collateral headroom;
- wholesale exposure.

The library is synced to the GL mapping every day. Any definition change needs an approver other than the requester and takes effect only from the next metric run. If the daily sync fails, affected metrics are published as provisional until a clean sync completes; provisional metrics cannot reset a breach or move a CFP level downward. Catalogue changes are approved by the CFO, and library write access is restricted to Treasury Operations.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Definition or formula change requested (`catalogue.change.requested`) | Independent approver (`policy_party.approver_id` `from catalogue`) | Catalogue definition updated (`catalogue.definition.updated`) | Before next metric run |
| Metrics flagged provisional after a failed sync (`catalogue.metrics_flagged_provisional`) | List of affected metrics and the failed sync reference | Affected metrics shown as provisional in the daily pack until a clean sync | Immediate |
| Daily catalogue sync due (`catalogue.sync_due_at`) | Metric definition (`policy_evidence.definition` `from catalogue`), formula (`catalogue.formula`), data lineage (`policy_evidence.provenance` `from catalogue`) | Sync completed (`catalogue.sync.completed`) or sync-failure alert (`alert.catalogue_sync.failed`) | Daily (enforced by `catalogue.sync_due_at`) |

**ALERTS/METRICS:** `alert.catalogue_sync.failed` targets zero consecutive-day failures. Other targets are zero definition changes applied mid-run and 100% of published metrics traceable to a catalogue version.

## LQ-17 — Wholesale and Listing-Service Deposit Guardrails {#lq-17-wholesale-and-listing-service-deposit-guardrails}

**WHY (Reg cite):** [12 CFR §741.12(b)](https://www.ecfr.gov/current/title-12/section-741.12#p-741.12(b)) requires the CFP to address the reliability of liquidity sources. Pynthia also adopts the nonmember-share limits in [12 CFR §701.32](https://www.ecfr.gov/current/title-12/section-701.32) as an internal benchmark only; that section governs federal credit unions and does not bind Pynthia as a state charter.

**SYSTEM BEHAVIOR:** Listing-service and other wholesale deposits may be raised only through approved listing services. Each service must be decisioned before first use. The rules are:
- **Tenor.** Placements follow the registered tenor ladder to avoid maturity clustering.
- **Pricing.** Rates must fall within the designated pricing authority's limits; an off-authority rate raises a pricing-violation alert.
- **Exposure.** Exposure is updated daily.
- **ALCO review.** ALCO reviews exposure history and the maturity calendar monthly.

Listing-service CDs are the last external source in the LQ-10 draw order. Listing-service approval is restricted to the CFO, and rate-setting to the designated pricing authority.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Monthly ALCO ratio review logged (`alco.ratio_review.logged`) | Wholesale exposure history (`policy_evidence.history` `from wholesale`), maturity calendar (`wholesale.maturity_calendar`) | ALCO review logged (`alco.ratio_review.logged`) | Monthly (enforced by `wholesale.monthly.review.due`) |
| Daily wholesale exposure posted (`wholesale.exposure.posted`) | Pricing authority (`policy_party.authority_id` `from wholesale`), tenor ladder (`wholesale.tenor_ladder`) | Exposure computed (`wholesale.exposure_computed`); pricing-violation alert for any off-authority rate (`alert.wholesale_pricing_violation`) | Daily (enforced by `wholesale.compute.due_at`) |
| New listing service requested (`wholesale.listing.requested`) | Service name, fee structure and due-diligence summary | Listing-service decision recorded (`wholesale.listing_decisioned`) | Before first use |

**ALERTS/METRICS:** Targets for `alert.wholesale_pricing_violation` are zero events unresolved at day end, and zero deposits placed through an undecisioned service. The share of wholesale maturities within any 30-day window is trended against the tenor ladder.

## Governance & Sign-Off {#governance}

- **Policy owner:** Patrick Wilson, Chief Compliance Officer. Governance of all controls in this policy is centralized with the CCO.
- **Program owner:** Chief Financial Officer, who runs daily liquidity operations, the CFP, stress testing and reporting.
- **Required participants:**

  | Participant | Responsibilities |
  |---|---|
  | CEO | Crisis chair, sole spokesperson, NCUA notice sender |
  | ALCO | Monthly review and advisory role |
  | Treasury Operations | Computation, collateral, indexing |
  | Board of Directors | Policy and limit approval, extraordinary measures |

- **Approvals:** Patrick Wilson, Chief Compliance Officer. Board approval of the policy and limit registry is required under LQ-01.
- **Review cadence:** At least annually, and ad hoc within 10 BD of a material change or a significant AAR finding ([LQ-01](#lq-01-policy-scope-risk-appetite-and-limit-registry)).
- **Cross-references (out of scope, governed elsewhere):**

  | Topic | Governing document |
  |---|---|
  | Investment credit, valuation and concentration | Investment Policy; jointly with LQ-09 for AFS marketability, haircuts and pledging |
  | Capital adequacy | Capitalization Policy; Basel-II Standardized Approach Framework Policy |
  | Physical cash and vault operations | Cash Policy |
  | Enterprise risk appetite | Enterprise Risk Management Policy |
  | Operational resilience | Business Continuity Plan |
  | Schedule A retention periods | Record Retention Policy (via [SC-02](#sc-02-record-retention-lifecycle-mechanics)) |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** The following code used in this policy is not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `stress.approver_id`. Every other code used in this policy is registered.
- **Regulatory applicability.** Pynthia is a proposed California state-chartered credit union with private share insurance through American Share Insurance. 12 CFR Part 741 binds federally insured credit unions, so it is adopted here voluntarily. California DFPI liquidity and reporting requirements, and ASI insurer requirements, are not yet mapped to controls. Which asset-size tier of §741.12 Pynthia treats as applicable also needs confirmation.
- **Federal facility eligibility.** CLF membership (direct or through an agent) and Discount Window eligibility must be confirmed for a privately insured state charter, with the NCUA CLF and the Federal Reserve Bank of San Francisco. FHLB membership eligibility, listed in the draw order "if eligible", is also unconfirmed.
- **NCUA notification recipient.** NCUA is not expected to be Pynthia's primary supervisor. Two points need confirmation: whether the 24-hour notice in LQ-11 goes to NCUA, to DFPI, to ASI, or to all of them; and which contacts apply. The 24-hour standard is internal, not regulatory.
- **Numeric limits not yet set.** The LAR bands come from PATRICK_NOTES. The following are placeholders in the limit registry and require Board approval: mismatch bucket limits, top-10 and single-provider concentration limits, large-flow and large-collateral-move thresholds, headroom floor, data-quality tolerance, and wholesale caps. The same applies to the survival targets of 30 days idiosyncratic and 20 days combined.
- **Survival-based CFP escalation.** PATRICK_NOTES tie CFP levels to the LAR bands only. LQ-10 escalates survival shortfalls to the CEO for a level decision, but no event row automates a level change driven by survival.
- **Early-warning indicators have no dedicated control.** PATRICK_NOTES item (o) calls for a daily EWI sweep and a weekly CEO summary. It is covered through LQ-04, LQ-05, LQ-07 and LQ-10, but no event row records the daily sweep itself or per-indicator threshold breaches for liquidity. A future revision should add an EWI control with its own rows.
- **Uncoded rows.** Some published rows have no trigger code, input codes or output code, so evidence for them is not captured in a structured way:
  - the LQ-08 assumption-change trigger;
  - the LQ-10 deactivation inputs;
  - the LQ-12 script-change inputs;
  - the LQ-13 event-memo trigger and inputs;
  - the LQ-15 artifact-finalized trigger;
  - the LQ-16 provisional-metrics output;
  - the LQ-17 listing-request inputs.
- **Approval chain.** OWNER & APPROVERS lists only the CCO. §741.12 expects board approval, and PATRICK_NOTES name the CFO, CEO, ALCO and Board as approvers. The formal approval list should be expanded before adoption.
- **Dual authorization and waiver authority.** The identity of the second authorizer for external draws (LQ-10) is assumed: any officer other than the CFO on the authorized-signer list. The CCO concurrence requirement for partner-level concentration waivers (LQ-06) is also an assumption. Both need confirmation.
- **Report sign-offs.** The sign-off assignments in LQ-07 are assumed: Treasury Operations lead for the daily pack, CFO for the weekly digest, CFO and CCO for the Board deck.
- **Duplicate ALCO review row.** The monthly ALCO review appears in both LQ-06 and LQ-17 with different inputs, as published. Engineering should confirm whether one review event serves both controls.
- **Retention period.** The 10-year retention period exceeds typical Part 749 guidelines for many liquidity artifacts. It is adopted as an internal standard and should be reconciled with Schedule A of the Record Retention Policy.
