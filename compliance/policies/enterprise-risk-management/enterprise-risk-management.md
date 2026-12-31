---
title: Enterprise Risk Management Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Enterprise Risk Management, Risk Appetite, Risk Register, Key Risk Indicators, Risk Acceptance, Board Reporting]
---

## General Policy Statement

Pynthia Credit Union manages risk deliberately and transparently across financial, operational, compliance, technology, model, strategic and reputational risk. This Framework sets one way to state risk appetite, rate risks, escalate breaches, accept exceptions and report to management and the Board, so that risks are comparable and the Board sees a complete, reconciled picture. It applies to all three lines of defense. It does not set limits for individual risk types; the appetite statements, registers and committee charters that do so must conform to it.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Publish approved appetite statement | Board approves the statement → `risk_appetite.approved` | Same session as Board approval | Approved statement and effective dates | [ERM-01](#erm-01-enterprise-risk-appetite-statement) |
| Flag upcoming appetite review | Review window opens → `risk_appetite.review_window.opened` | 30 days before review date | Current version and review date | [ERM-01](#erm-01-enterprise-risk-appetite-statement) |
| Re-review appetite after strategic change | Material change declared → `strategy.material_change.declared` | Open within 1 business day; re-review due within 90 calendar days | Summary of the strategic change | [ERM-01](#erm-01-enterprise-risk-appetite-statement) |
| Extend taxonomy for a new product | Product or business line added → `product.line.added` | Before product go-live | Affected categories and subcategories | [ERM-02](#erm-02-risk-taxonomy-and-categories) |
| Review taxonomy | Review falls due → `taxonomy.review.due_at` | Annual | Active taxonomy version | [ERM-02](#erm-02-risk-taxonomy-and-categories) |
| Review rating scale | Review falls due → `risk_scale.review.due_at` | Every 3 years or on major change | Scale definition and usage | [ERM-03](#erm-03-risk-scoring-matrix-and-rating-scale) |
| Assess risk of a new product | Product or business line added → `product.line.added` | Within 5 business days of trigger event | Affected register entries | [ERM-04](#erm-04-risk-assessment-and-register-maintenance) |
| Reassess High/Very High residual risk | Reassessment falls due → `risk.reassessment_due_at` | Quarterly | Results, owner and residual rating | [ERM-04](#erm-04-risk-assessment-and-register-maintenance) |
| Reassess Moderate residual risk | Reassessment falls due → `risk.reassessment_due_at` | Annual | Results, owner and residual rating | [ERM-04](#erm-04-risk-assessment-and-register-maintenance) |
| Reassess Low/Very Low residual risk | Reassessment falls due → `risk.reassessment_due_at` | Biennial | Results, owner and residual rating | [ERM-04](#erm-04-risk-assessment-and-register-maintenance) |
| Flag stale KRI data | Staleness check runs → `kri.staleness_check_at` | At 1.5× the refresh interval | Data source and last observation | [ERM-05](#erm-05-key-risk-indicators-and-thresholds) |
| Realign KRI thresholds to appetite | Appetite statement approved → `risk_appetite.approved` | Within 30 calendar days of approval | Approved appetite statement | [ERM-05](#erm-05-key-risk-indicators-and-thresholds) |
| Triage breach and notify CRO | Triage falls due → `risk_breach.triage.due_at` | 1 business day | Severity, excursion and impact | [ERM-06](#erm-06-risk-appetite-breach-escalation-and-incident-management) |
| Present breach to committee | Presentation falls due → `risk_breach.committee_due_at` | 30 calendar days from breach opening | Remediation plan and status | [ERM-06](#erm-06-risk-appetite-breach-escalation-and-incident-management) |
| Review open breach | Status review falls due → `risk_breach.review.due_at` | Monthly until closed | Remediation plan and status | [ERM-06](#erm-06-risk-appetite-breach-escalation-and-incident-management) |
| Decide risk acceptance | Decision falls due → `risk_acceptance.decision.due_at` | 30 calendar days from request | Acceptance request | [ERM-07](#erm-07-risk-acceptance-and-exceptions) |
| First expiry alert | First alert time reached → `risk_acceptance.expiry_alert_at` | 30 days before expiry | Acceptance, owner and expiry date | [ERM-07](#erm-07-risk-acceptance-and-exceptions) |
| Final expiry alert | Final warning reached → `risk_acceptance.expiry.warning` | 7 days before expiry | Acceptance, owner and expiry date | [ERM-07](#erm-07-risk-acceptance-and-exceptions) |
| Return lapsed acceptance to breach | Acceptance expires → `risk_acceptance.expired` | Immediately at expiry | Risk and lapsed acceptance | [ERM-07](#erm-07-risk-acceptance-and-exceptions) |
| Issue management risk report | Report falls due → `risk_report.management_due_at` | Monthly | Register, KRIs, breaches and acceptances | [ERM-08](#erm-08-risk-reporting-and-governance-oversight) |
| Issue Board risk report | Report falls due → `risk_report.board_due_at` | Quarterly | Heatmap, top risks, summaries and trends | [ERM-08](#erm-08-risk-reporting-and-governance-oversight) |
| Resolve conflicting figures | Reconciliation break found → `risk_report.reconciliation_break.detected` | Before report distribution | Explanation or correction | [ERM-08](#erm-08-risk-reporting-and-governance-oversight) |

## ERM-01 — Enterprise Risk Appetite Statement {#erm-01-enterprise-risk-appetite-statement}

- **WHY (Reg cite):** [12 CFR §741.3(b)(5)](https://www.ecfr.gov/current/title-12/section-741.3#p-741.3(b)(5)) requires covered credit unions to have a written interest rate risk policy and program, and [Appendix A to Part 741](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20A%20to%20Part%20741) looks for Board-approved limits and at least an annual evaluation of that policy. Pynthia adopts the same discipline for every risk category as an internal standard.

- **SYSTEM BEHAVIOR:** The system holds one authoritative appetite statement, stored as a document plus structured data for each risk category. Every version keeps its effective and expiry dates and its approval history, and publishing a new version supersedes the last without erasing it. The statement is reviewed at least annually and after any material strategic change; a review that changes nothing still ends in Board approval. Appetite settings are write-restricted to authorized roles.

- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Board approves the appetite statement (`risk_appetite.approved`) | Approved statement (`policy_evidence.document` `from risk_appetite`), effective date (`policy_resource.effective_on` `from risk_appetite`), next review date (`policy_obligation.followup_date` `from risk_appetite`), user recording the approval (`policy_party.party_id` `from user`) | Authoritative version published (`risk_appetite.version.published`) | Same session as Board approval |
| Review window opens ahead of the next review date (`risk_appetite.review_window.opened`) | Next review date (`policy_obligation.followup_date` `from risk_appetite`), current version (`policy_evidence.revision` `from risk_appetite`), responsible user (`policy_party.party_id` `from user`) | Upcoming-review flag (`risk_appetite.review.flagged`) | 30 days before review date `risk_appetite.review.due_at` |
| Material strategic change declared (`strategy.material_change.declared`) | Summary of the change (`policy_event.change_summary` `from strategy`) | Re-review opened (`risk_appetite.rereview.opened`) and its due date set (`risk_appetite.rereview_due_at`) | Within 1 business day of declaration (re-review due within 90 calendar days; enforced by) `risk_appetite.rereview_due_at` |

- **ALERTS/METRICS:** Target zero days without a current approved statement, zero reviews past due, and zero strategic-change re-reviews open beyond 90 calendar days. Alert on any attempted appetite change by an unauthorized role.

## ERM-02 — Risk Taxonomy and Categories {#erm-02-risk-taxonomy-and-categories}

- **WHY (Reg cite):** [Appendix A to Part 741](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20A%20to%20Part%20741) expects the interest rate risk of new business activities to be assessed before the credit union engages in them. Pynthia extends that expectation to all risk types, which requires one shared set of categories.

- **SYSTEM BEHAVIOR:** The system keeps one canonical list of categories (financial, operational, compliance, technology, model, strategic and reputational) and their subcategories. Every risk, KRI and incident record must select from the active list; a record with a missing or unlisted value is not saved. The list is reviewed at least annually and whenever a product type or business line is added, and earlier versions are kept so past records stay readable. Taxonomy changes are write-restricted to authorized roles.

- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A risk, KRI or incident record is saved with a missing or unlisted category | Category (`policy_evidence.category_code` `from taxonomy`), subcategory (`policy_evidence.category_code` `from taxonomy/subcategory`) | Save refused with the reason (`taxonomy.validation.rejected`) | Immediate (blocking) |
| A taxonomy change request is approved | Change request (`policy_decision.request` `from taxonomy`) | Updated taxonomy version (`taxonomy.version.published`) | Before next affected record is created |
| New product type or business line added (`product.line.added`) | Description of the product or business line and the categories it affects | Taxonomy version covering the new line (`taxonomy.version.published`) | Before product go-live |
| Annual taxonomy review falls due (`taxonomy.review.due_at`) | Active version (`policy_evidence.revision` `from taxonomy`) | Reviewed taxonomy version (`taxonomy.version.published`) | Annual `taxonomy.review.due_at` |

- **ALERTS/METRICS:** Target zero saved risk, KRI or incident records without a valid category and zero products live before their taxonomy update. Track rejected saves by category to find gaps in the list.

## ERM-03 — Risk Scoring Matrix and Rating Scale {#erm-03-risk-scoring-matrix-and-rating-scale}

- **WHY (Reg cite):** [Appendix A to Part 741](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20A%20to%20Part%20741) treats sound risk measurement as a core element of an effective interest rate risk program. The common 5x5 scale is Pynthia's internal standard for making measurement comparable across all risk types.

- **SYSTEM BEHAVIOR:** Every enterprise assessment scores likelihood from 1 to 5 and impact from 1 to 5. The system multiplies them into a score from 1 to 25 and maps the score to a qualitative band from Very Low to Very High. An assessment that does not use the active scale is refused unless the CRO has granted an exemption that names the alternative method and the reason. The scale is reviewed at least every three years or on major change. Scale settings are write-restricted to authorized roles, and only the CRO may grant an exemption.

- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| CRO grants an exemption from the standard scale | Alternative method (`risk_scale.alternative_method`), reason (`policy_decision.exception_reason` `from risk_scale`), user granting it (`policy_party.party_id` `from user`) | Exemption record (`risk_scale.exemption.recorded`) | Same session as exemption grant |
| An assessment is submitted off the active scale with no exemption | Active scale version (`policy_evidence.revision` `from risk_scale`) | Assessment refused with the reason (`taxonomy.validation.rejected`) | Immediate (blocking) |
| Scale review falls due (`risk_scale.review.due_at`) | Scale definition (`policy_evidence.definition` `from risk_scale`), usage statistics (`risk_scale.usage_stats`), current version (`policy_evidence.revision` `from risk_scale`) | Reviewed scale version (`risk_scale.version.published`) | Every 3 years or on major change `risk_scale.review.due_at` |

- **ALERTS/METRICS:** Target zero assessments completed off-scale without a recorded exemption and zero overdue scale reviews. Report the number of active exemptions to the Management Risk Committee.

## ERM-04 — Risk Assessment and Register Maintenance {#erm-04-risk-assessment-and-register-maintenance}

- **WHY (Reg cite):** [12 CFR §741.3(b)(5)](https://www.ecfr.gov/current/title-12/section-741.3#p-741.3(b)(5)) requires covered credit unions to run a program that carries out their interest rate risk policy, and [Appendix A to Part 741](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20A%20to%20Part%20741) calls for periodic review of material changes in exposure. The central register applies that practice to every material risk as an internal standard.

- **SYSTEM BEHAVIOR:** One enterprise register holds every material risk with its description, category, ratings, controls and owner. Each risk moves through registered, assessed, monitored and closed. The approved residual rating sets the reassessment cycle, and a trigger event brings a reassessment forward whatever the rating. Opening a reassessment does not complete it: the rating must be approved before the next due date is set from it. The system flags any risk that has no owner or is past its review date. Risk owners update their own entries; ratings and closure are restricted to authorized risk roles.

- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A risk is saved without an owner | Risk description (`policy_finding.description` `from risk`), risk identifier (`policy_resource.resource_id` `from risk`), category (`policy_evidence.category_code` `from taxonomy`) | Missing-owner flag (`risk.ownership_gap.detected`) | Immediate on save |
| A risk passes its reassessment date without a completed review | Risk identifier (`policy_resource.resource_id` `from risk`), owner (`policy_party.owner_id` `from risk`), due date (`policy_obligation.deadline_at` `from risk`) | Overdue-review flag (`risk.review.overdue`) | Day after `risk.reassessment_due_at` |
| New product type or business line added (`product.line.added`) | Affected risk (`policy_resource.resource_id` `from risk`) | Published assessment (`risk.assessment.published`) and next reassessment date (`risk.reassessment_due_at`) | Within 5 business days of trigger event |
| Scheduled reassessment falls due (`risk.reassessment_due_at`) | Assessment results (`risk.assessment_results`), risk identifier (`policy_resource.resource_id` `from risk`), owner (`policy_party.owner_id` `from risk`), residual rating (`policy_finding.risk_rating` `from risk`) | Completed assessment (`risk.assessment.completed`) and next reassessment date (`risk.reassessment_due_at`) | Quarterly (High/Very High), Annual (Moderate), Biennial (Low/Very Low) — enforced by `risk.reassessment_due_at` |

<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before risk.assessment.completed** Begin reassessment. Verify approved rating before setting cadence.
<!-- policy-api:end -->

- **ALERTS/METRICS:** Target zero risks without an owner and zero overdue High/Very High reassessments. Report overdue reviews by rating band and age, and the share of new products assessed within 5 business days.

## ERM-05 — Key Risk Indicators and Thresholds {#erm-05-key-risk-indicators-and-thresholds}

- **WHY (Reg cite):** [Appendix A to Part 741](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20A%20to%20Part%20741) expects exposure to be measured and monitored against Board-approved limits. KRIs give Pynthia that monitoring for every risk category as an internal standard.

- **SYSTEM BEHAVIOR:** Each KRI is linked to a risk and carries green, amber and red thresholds aligned to appetite, a direction of risk (whether higher or lower is worse), a data source and a refresh interval. The system evaluates each new value on receipt; a value outside appetite raises a breach under [ERM-06](#erm-06-risk-appetite-breach-escalation-and-incident-management). A KRI with no update by the staleness check is marked stale, and its last value is not presented as current. Thresholds are write-restricted to authorized roles; data providers cannot change them.

- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Scheduled KRI observation received (`kri.observation.received`) | Data source (`policy_evidence.provenance` `from kri`), observation time (`policy_event.observed_at` `from kri`), thresholds (`policy_evidence.thresholds` `from kri`), value (`policy_resource.indicator` `from kri`), linked risk (`policy_resource.resource_id` `from risk`) | Refreshed KRI (`kri.version.published`) | At configured `kri.refresh_interval` |
| KRI observation received with a value outside appetite (`kri.observation.received`) | Direction of risk (`kri.direction`), thresholds (`policy_evidence.thresholds` `from kri`), value (`policy_resource.indicator` `from kri`), linked risk (`policy_resource.resource_id` `from risk`), risk owner (`policy_party.owner_id` `from risk`) | Breach detection (`risk_breach.detected`) | Immediate on data receipt |
| Staleness check finds no update (`kri.staleness_check_at`) | Data source (`policy_evidence.provenance` `from kri`), last observation time (`policy_event.observed_at` `from kri`), expected interval (`kri.refresh_interval`) | Stale-data flag (`kri.stale.flagged`) | At 1.5× `kri.refresh_interval` |
| New appetite statement approved (`risk_appetite.approved`) | KRI identifier (`kri.id`), approved statement (`policy_evidence.document` `from risk_appetite`) | Realigned thresholds (`kri.thresholds.updated`) | Within 30 calendar days of RAS approval |

- **ALERTS/METRICS:** Track stale KRIs by source and the count of KRIs at green, amber and red. Target zero out-of-appetite values without a breach detection and zero KRIs still on old thresholds 30 calendar days after an appetite approval.

## ERM-06 — Risk Appetite Breach Escalation and Incident Management {#erm-06-risk-appetite-breach-escalation-and-incident-management}

- **WHY (Reg cite):** [Appendix A to Part 741](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20A%20to%20Part%20741) looks for periodic review of compliance with Board-approved policy and risk limits, supporting the program required by [12 CFR §741.3(b)(5)](https://www.ecfr.gov/current/title-12/section-741.3#p-741.3(b)(5)). The escalation deadlines below are Pynthia's internal standard.

- **SYSTEM BEHAVIOR:** When a position falls outside appetite, the system confirms the basis against the approved statement and opens a breach record with a severity, an owner and an escalation path. Major and Critical breaches must be triaged and notified to the CRO, then presented to the appropriate committee, by the deadlines below. Every open breach is reviewed at least monthly. Presenting or reviewing a breach does not close it; closure requires confirmed remediation. Severity and closure are write-restricted to authorized risk roles, and history cannot be edited.

- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Remediation of a breach is confirmed | Remediation status (`policy_finding.remediation_status` `from risk_breach`) | Closed breach record (`risk_breach.closed`) | Upon confirmed remediation |
| Committee presentation falls due (`risk_breach.committee_due_at`) | Breach identifier (`policy_finding.finding_id` `from risk_breach`), remediation plan (`risk_breach.remediation_plan`), remediation status (`policy_finding.remediation_status` `from risk_breach`) | Breach presented to the committee (`risk_breach.committee.presented`) | 30 calendar days from breach opening `risk_breach.committee_due_at` |
| Position outside appetite detected (`risk_breach.detected`) | KRI value (`policy_resource.indicator` `from kri`), risk owner (`policy_party.owner_id` `from risk`), residual rating (`policy_finding.risk_rating` `from risk`), approved appetite statement (`policy_evidence.document` `from risk_appetite`), category (`policy_evidence.category_code` `from taxonomy`) | Breach record (`risk_breach.opened`) | Immediate on detection |
| Status review falls due (`risk_breach.review.due_at`) | Breach identifier (`policy_finding.finding_id` `from risk_breach`), remediation plan (`risk_breach.remediation_plan`), remediation status (`policy_finding.remediation_status` `from risk_breach`) | Next review date (`risk_breach.review.due_at`) and status review (`risk_breach.status.reviewed`) | Monthly until `risk_breach.closed` |
| Initial triage falls due (`risk_breach.triage.due_at`) | Current excursion (`policy_finding.excursion` `from risk_breach`), breach identifier (`policy_finding.finding_id` `from risk_breach`), impact summary (`policy_finding.description_of_impact` `from risk_breach`), severity (`policy_finding.severity` `from risk_breach`), user notified (`policy_party.party_id` `from user`) | CRO notification (`risk_breach.cro.notified`) | 1 business day `risk_breach.triage.due_at` |

<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before risk_breach.opened** Keep the opening prerequisite in place. Verify breach basis at detection.
<!-- policy-api:end -->

- **ALERTS/METRICS:** Target zero Major/Critical breaches past the 1-business-day triage or 30-calendar-day presentation deadline, and zero open breaches without a review in the past month. Report open breaches by severity and age.

## ERM-07 — Risk Acceptance and Exceptions {#erm-07-risk-acceptance-and-exceptions}

- **WHY (Reg cite):** [Appendix A to Part 741](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20A%20to%20Part%20741) relies on internal controls that monitor adherence to Board-approved limits. A time-bounded acceptance keeps any departure from appetite visible, approved and temporary; the time limits are Pynthia's internal standard.

- **SYSTEM BEHAVIOR:** A risk outside appetite may be accepted only for a fixed period. Each acceptance records the approver, rationale, compensating controls and expiry date, and a request with no rationale or no expiry date is not admitted. Logging a request, or letting its decision date pass, accepts nothing: the approver decides after the remediation evidence is verified. Owners are alerted twice before expiry. A lapsed acceptance returns to breach status at once, and continuing it takes a new request. Only an authorized approver may decide, and no one may decide their own request.

- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Acceptance decision falls due (`risk_acceptance.decision.due_at`) | Acceptance identifier (`policy_decision.decision_id` `from risk_acceptance`), approver (`policy_party.party_id` `from user`) | Decision to accept or decline (`risk_acceptance.decided`) | 30 calendar days from request `risk_acceptance.decision.due_at` |
| Acceptance expires (`risk_acceptance.expired`) | Risk identifier (`policy_resource.resource_id` `from risk`), expiry date (`policy_obligation.expiration` `from risk_acceptance`), acceptance identifier (`policy_decision.decision_id` `from risk_acceptance`) | Breach record for the lapsed acceptance (`risk_breach.opened`) | Immediately at `risk_acceptance.expiry_date` |
| Final expiry warning reached (`risk_acceptance.expiry.warning`) | Expiry date (`policy_obligation.expiration` `from risk_acceptance`), acceptance identifier (`policy_decision.decision_id` `from risk_acceptance`), acceptance owner (`policy_party.owner_id` `from risk_acceptance`) | Final alert to the owner (`risk_acceptance.expiry_alerted`) | 7 days before `risk_acceptance.expiry_date` |
| First expiry alert time reached (`risk_acceptance.expiry_alert_at`) | Expiry date (`policy_obligation.expiration` `from risk_acceptance`), acceptance identifier (`policy_decision.decision_id` `from risk_acceptance`), acceptance owner (`policy_party.owner_id` `from risk_acceptance`) | First alert to the owner (`risk_acceptance.expiry_alerted`) | 30 days before `risk_acceptance.expiry_date` |
| Risk acceptance requested (`risk_acceptance.requested`) | Risk identifier (`policy_resource.resource_id` `from risk`), remediation evidence (`policy_evidence.source_material` `from risk`), expiry date (`policy_obligation.expiration` `from risk_acceptance`), rationale (`policy_decision.risk_reason` `from risk_acceptance`), requesting user (`policy_party.party_id` `from user`) | Request logged and decision due date set (`risk_acceptance.decision.due_at`) | Immediate on submission |

<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before risk_acceptance.decided** Log receipt and clock. Check rationale and expiry before admitting request. Verify remediation evidence before risk acceptance.
<!-- policy-api:end -->

- **ALERTS/METRICS:** Target zero acceptances without an expiry date, zero decisions older than 30 calendar days, and zero lapsed acceptances without a breach record. Report active acceptances by category and time to expiry.

## ERM-08 — Risk Reporting and Governance Oversight {#erm-08-risk-reporting-and-governance-oversight}

- **WHY (Reg cite):** [Appendix A to Part 741](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20A%20to%20Part%20741) expects the policy to state how often management reports to the Board, so that the Board routinely reviews timely and sufficient information. Pynthia applies that expectation to all enterprise risks.

- **SYSTEM BEHAVIOR:** The system produces standard reports and dashboards with a heatmap, top risks, breach and acceptance summaries and KRI trends, each with drill-down to the underlying records. Management reports go to the Management Risk Committee; Board reports go to the Board or Board Risk Committee. Figures that conflict are reconciled or explained before distribution, and incomplete or stale data carries a visible caveat. Report issuance is restricted to authorized risk roles, and issued reports are read-only.

- **EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Quarterly Board report falls due (`risk_report.board_due_at`) | Heatmap, top risks, breach and acceptance summaries, KRI trends, and any data caveats | Board risk report (`risk_report.board.issued`) | Quarterly `risk_report.board_due_at` |
| Monthly management report falls due (`risk_report.management_due_at`) | KRI status (`kri.status_evaluated`), register snapshot (`risk.register_snapshot`), acceptance expiry dates (`policy_obligation.expiration` `from risk_acceptance`), breach remediation status (`policy_finding.remediation_status` `from risk_breach`), reconciliation record (`risk_report.reconciliation_record`) | Management risk report (`risk_report.management.issued`) | Monthly `risk_report.management_due_at` |
| Figures in a report conflict (`risk_report.reconciliation_break.detected`) | The conflicting figures, their sources, and the correction or explanation | Reconciliation logged (`risk_report.reconciliation.recorded`) and record kept with the report (`risk_report.reconciliation_record`) | Before report distribution |

- **ALERTS/METRICS:** Target zero late management or Board reports and zero reports distributed with an unexplained conflict. Track the number of reconciliation breaks and data caveats per report.

## Governance & Sign-Off {#governance}

**Ownership.** The Chief Compliance Officer owns this Framework and centralizes governance of its controls.

| Role | Line of defense | Responsibility |
|---|---|---|
| Business and risk owners | First | Own risks, KRIs, remediation and acceptance requests |
| Chief Compliance Officer | Second | Owns and maintains this Framework |
| Chief Risk Officer | Second | Grants scale exemptions and receives breach notifications |
| Management Risk Committee | Management oversight | Reviews management reports and breaches brought to it |
| Board Risk Committee | Board oversight | Reviews Board reports and breaches brought to it |
| Board of Directors | Board oversight | Approves the enterprise risk appetite statement |
| Internal Audit | Third | Independently tests whether these controls work |

**Review.** This Framework is reviewed at least every 12 months. A change to any deadline requires a formal revision of this policy.

**Boundaries.** These subjects stay in their own documents, which must conform to this Framework where they set appetite or limits:

- Appetite statements and limits by risk type: Interest Rate Risk, Liquidity, Credit, and Operational/Technology.
- Model development, validation and governance: Model Risk Management Program.
- Liquidity and ALM limits: Liquidity Policy.
- Capital adequacy and regulatory capital: Capitalization Policy and Basel II Standardized Approach Framework Policy.
- Vendor onboarding and oversight: Third-Party Risk Policy.
- Control design and testing: Internal Controls Policy and Audit Policy.

The Board Charter, Risk Committee Charter and ALCO Charter must also align to this Framework.

**Sign-off.**

| Approver | Title | Signature | Date |
|---|---|---|---|
| Patrick Wilson | Chief Compliance Officer | Pending | Pending |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** The following code used in this policy is not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `kri.id`. No new object prefixes or actions were coined.
- **Some triggers and inputs have no code.** Seven event rows have a trigger described only in words: two each in ERM-02, ERM-03 and ERM-04, and one in ERM-06. Three rows have inputs described only in words: one in ERM-02 and two in ERM-08. They are published rows and were kept unchanged. Engineering should confirm how each is detected.
- **Version and dates are placeholders.** No version, effective date or prior approval date was supplied. The effective and review dates are left as TBD until approval.
- **Owner and sole approver are the same person.** The Chief Compliance Officer is the only listed approver. Confirm whether the Board or Board Risk Committee must also approve this Framework.
- **The Chief Risk Officer role is unconfirmed.** Governance sits with the Chief Compliance Officer, but exemptions and breach notifications go to a CRO. Confirm who holds that role or who acts in its place.
- **The cited rule covers interest rate risk only.** The authorities supplied do not include a regulation requiring an enterprise-wide program. This policy applies the interest rate risk expectations to other risk types by choice. Counsel should confirm that reading, whether the credit union meets the rule's coverage threshold, and its charter type.
- **NCUA guidance is a benchmark, not a requirement.** The [NCUA Examiner's Guide](https://publishedguides.ncua.gov/examiner) informed the structure. NCUA's own risk appetite statement describes the agency's appetite, not a standard for credit unions. Confirm the exact Examiner's Guide page before approval.
- **Model risk guidance is not used as an authority.** [Federal Reserve SR 11-7](https://www.federalreserve.gov/supervisionreg/srletters/sr1107.htm) is addressed to banks, and model controls are out of scope here. Confirm its current status in the Model Risk Management Program. That program was supplied as reference material, but its model-specific content was left out.
- **Rating bands need cut points.** The score is assumed to be likelihood times impact. The score range for each band from Very Low to Very High was not supplied.
- **First-time scoring has no event row of its own.** Scores appear in the log when an assessment is completed. Confirm that this is enough evidence that a new risk was rated.
- **"Material" is undefined.** The tests for a material risk and a material strategic change must be set.
- **Off-scale refusals share the taxonomy rejection event.** Reports must separate the two causes by reason.
- **The overdue-review flag is stored on the risk, not logged as its own event.** Confirm that the audit log captures when it was set.
- **Red is assumed to mean outside appetite.** Amber is treated as a warning that does not open a breach.
- **Breaches found outside KRI monitoring lack a defined route.** Opening a detected breach calls for a KRI value, so a breach found by audit, an incident or a qualitative review needs an agreed path.
- **Breach severity and routing need definition.** Only Major and Critical were named. The severity criteria, lower levels, choice of committee and person who confirms remediation were not supplied. The triage and presentation deadlines are assumed to be mandatory for Major and Critical breaches only.
- **Acceptance authority and maximum term are open.** The approver for each risk level and the longest permitted term were not supplied. The bar on deciding one's own request is an added assumption.
- **Compensating controls have no listed input.** The acceptance request must record them, but its event row has no field for them. The register's link from risks to controls has the same gap.
- **System capability is assumed.** This policy assumes a risk system that can store these fields, run these timers and restrict access by role.
