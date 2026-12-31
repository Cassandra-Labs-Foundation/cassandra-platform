---
title: Lending Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Lending, Fair Lending, Underwriting, ECOA, Reg B, ATR/QM, Adverse Action, HPML, OFAC, Insider Lending]
---

# Lending Policy

## General Policy Statement {#general-policy-statement}

Pynthia Credit Union extends credit on a safe-and-sound, non-discriminatory basis. Every acceptance and denial rests on neutral, documented creditworthiness factors. This policy covers all credit products and all channels: direct, fintech-partner, and white-label/BaaS programs. It is also the design spec for Pynthia's lending systems and partner integrations. Steering, discriminatory product placement and preferential insider loans are prohibited. Where a control below sets a gate, the system holds the loan until the gate is met.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Annual policy review | Review falls due → no event code | ≤ 12 months from last review | Reviewed policy, ownership register | [LP-01](#lp-01-governance-roles-and-program-scope) |
| New product or program | Program activated → `lending_program.activated` | 30 days of activation | Governance mapping | [LP-01](#lp-01-governance-roles-and-program-scope) |
| Credit box review | Review falls due → no event code | ≤ 12 months from last review | Credit box definition | [LP-02](#lp-02-product-eligibility-and-prohibited-practices) |
| Product screen at intake | Application created → `loan_application.created` | Immediately (real-time) | Prohibited-product list | [LP-02](#lp-02-product-eligibility-and-prohibited-practices) |
| Decision on a completed application | Application decisioned → `loan_application.decisioned` | Within 30 calendar days of completion | Sealed underwriting bundle | [LP-03](#lp-03-applications-acceptance-and-denial-standards) |
| Incomplete application | Missing items detected → `loan_application.incomplete.detected` | Within 5 business days (internal) | Reg B §1002.9(c) notice | [LP-03](#lp-03-applications-acceptance-and-denial-standards) |
| Credit report age | Report received → `credit_report.received` | Before the bundle is sealed; report ≤ 6 months old at decision | Freshness check | [LP-04](#lp-04-credit-scoring-and-adverse-credit-history) |
| ATR/QM on covered mortgages | Closing documents requested → no event code | Before docs print | Eight-factor checklist, QM classification | [LP-05](#lp-05-atr-qm-and-mortgage-underwriting) |
| Appraisal copy | Appraisal completed → `appraisal.completed` | Promptly; no later than 3 business days before consummation | Free copy of appraisal | [LP-06](#lp-06-appraisals-valuations-and-collateral) |
| Reconsideration of value | Applicant asks → `valuation.rov.requested` | 10 business days (internal) | Decision on valuation | [LP-06](#lp-06-appraisals-valuations-and-collateral) |
| Denial of a completed application | Second review completed → `aan.second_review.completed` | Within 30 calendar days of completion | Adverse action notice (AAN) | [LP-07](#lp-07-adverse-action--notifications) |
| Adverse action on an existing account | Action decided → `loan_account.adverse_action.decided` | Within 30 calendar days | AAN | [LP-07](#lp-07-adverse-action--notifications) |
| Counteroffer not accepted | Counteroffer expired → `loan_application.counteroffer.expired` | Within 90 days of counteroffer date | AAN | [LP-07](#lp-07-adverse-action--notifications) |
| Oral denial | Adverse decision given orally → `loan_application.oral_adverse_decision` | Written AAN within 30 calendar days | Oral-notice log and AAN | [LP-07](#lp-07-adverse-action--notifications) |
| Underwriting exception | Exception decided → `loan_exception.decided` | Before closing documents generated | Mitigants and approval | [LP-08](#lp-08-exceptions-mitigating-factors-and-overrides) |
| Exception analytics | Analytics published → `loan_exception.analytics.published` | Quarterly, within 15 days of quarter close | Portfolio exception report | [LP-08](#lp-08-exceptions-mitigating-factors-and-overrides) |
| Booking | Booking requested → `loan.booking.requested` | Before booking | Complete credit package | [LP-09](#lp-09-documentation-recordkeeping-and-retention) |
| Retention clock | Final action recorded → `application.final_action.recorded` | Immediately; ≥ 25 months retained | Credit package | [LP-09](#lp-09-documentation-recordkeeping-and-retention) |
| Legal hold | Matter identified → `legal_hold.created` | Immediately upon notice | Hold scope and matter | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Scheduled disposal | Record eligible → `record.disposal_eligible` | Within 30 days of eligibility | Destruction log | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Rate sheet refresh | Refresh falls due → `rate_sheet.refresh.due_at` | Every 7 days | APOR-tied rate sheet | [LP-10](#lp-10-pricing-rate-sheets-and-hpml-controls) |
| HPML and points-and-fees tests | Rate locked → `loan_pricing.locked` | Before closing documents generated | Test results | [LP-10](#lp-10-pricing-rate-sheets-and-hpml-controls) |
| OFAC screening | Party added → `loan_party.added` | Immediately, before any credit decision | Screening result | [LP-11](#lp-11-ofac-and-sanctions-gate) |
| OFAC clearance | Apparent match cleared → `loan_party.ofac.cleared` | Before funding | Clearance and rationale | [LP-11](#lp-11-ofac-and-sanctions-gate) |
| Discouragement report | Concern reported → `fair_lending.discouragement.reported` | Within 2 business days of detection | Remediation item | [LP-12](#lp-12-prequalification-marketing-and-steering-controls) |
| Steering review | Review completed → `steering_review.completed` | Semi-annually (internal) | Product-menu outcomes | [LP-12](#lp-12-prequalification-marketing-and-steering-controls) |
| Fair-lending risk assessment | Assessment falls due → no event code | ≤ 12 months from last assessment | Full risk assessment | [LP-13](#lp-13-fair-lending-risk-assessment-and-monitoring) |
| HMDA filing | LAR quality check completed → `hmda.lar_qc.completed` | Per Reg C submission deadline | Loan application register | [LP-13](#lp-13-fair-lending-risk-assessment-and-monitoring) |
| Insider credit | Insider screened → `loan_application.insider.screened` | Before credit decision | Terms-parity check | [LP-14](#lp-14-insider-lending-and-employee-conflicts) |
| Insider reporting | Report issued → `insider.board_report.issued` | Quarterly, within 15 days of quarter close | Insider and employee lending report | [LP-14](#lp-14-insider-lending-and-employee-conflicts) |

## LP-01 — Governance, Roles and Program Scope {#lp-01-governance-roles-and-program-scope}

**WHY (Reg cite):** [12 CFR §701.21(c)(2)](https://www.ecfr.gov/current/title-12/section-701.21#p-701.21(c)(2)) requires board-established written loan policies, and [12 CFR §741.3(b)(2)](https://www.ecfr.gov/current/title-12/section-741.3#p-741.3(b)(2)) makes written lending policies a condition of federal share insurance. Clear ownership keeps partner programs inside the same rules as direct lending.

**SYSTEM BEHAVIOR:** Every lending and fair-lending control maps to a named owner in the ownership register. Every product and program, BaaS partners included, is tagged with its scope: channel, partner and applicable controls. A change to a credit parameter or price is held until an authorized role's approval is recorded. A program that is live but unmapped at day 30 is escalated to the Chief Compliance Officer. The authority matrix is write-restricted to Compliance; credit and pricing parameters can be changed only by roles the matrix names.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual policy review falls due | Current policy version (`policy_evidence.revision` `from policy`), next review date (`policy_obligation.next_review_at` `from policy`), ownership register (`policy_evidence.register` `from policy`) | Review recorded (`policy.review.completed`); approved version published (`policy.version.published`) | ≤ 12 months from last review `policy.review.due_at` |
| Authority matrix is changed (`authority.matrix.updated`) | Reason for the change (`policy_decision.change_reason` `from authority`), matrix entry (`policy_evidence.entry` `from authority`) | Proposal logged (`authority.matrix_change.proposed`); matrix updated (`authority.matrix.updated`) | Immediately on change |
| Credit or pricing parameter change requested (`credit_config.change.requested`) | Requester's authority (`policy_evidence.entry` `from authority`), approval (`policy_decision.decision_id` `from credit_config`), before-and-after difference (`policy_evidence.difference` `from credit_config`) | Approved configuration change (`credit_config.changed`) | Before configuration is applied — no deadline, but change is blocked until approval recorded |
| New product or program goes live (`lending_program.activated`) | Channel (`policy_event.channel` `from lending_program`), program (`policy_resource.resource_id` `from lending_program`), partner (`policy_party.party_id` `from lending_program`) | Controls and owners mapped to the program (`lending_program.governance.mapped`) | 30 days of activation (internal SLA; enforced by) `lending_program.governance_due_at` |

**ALERTS/METRICS:** Alert at day 20 on any active program without governance mapping; target zero unmapped at day 30. Target zero configuration changes without a recorded approval and zero controls without an owner.

## LP-02 — Product Eligibility and Prohibited Practices {#lp-02-product-eligibility-and-prohibited-practices}

**WHY (Reg cite):** [12 CFR §701.21(c)](https://www.ecfr.gov/current/title-12/section-701.21#p-701.21(c)) sets the general rules for credit union loans and lines of credit. Stated-income and no-doc mortgage lending cannot meet the third-party verification duty in [12 CFR §1026.43(c)(4)](https://www.ecfr.gov/current/title-12/section-1026.43#p-1026.43(c)(4)), and private education loans carry separate duties under [12 CFR §1026.46](https://www.ecfr.gov/current/title-12/section-1026.46).

**SYSTEM BEHAVIOR:** Each product has a machine-readable credit box that states its collateral, loan-to-value (LTV) and term limits. Intake checks every application against the credit box and the prohibited list: payday loans, vehicle-title loans, tax refund anticipation loans (RALs), defined private education loans, and stated-income or no-doc loans. A prohibited product is blocked at intake in every channel and cannot be approved as an exception. The underwriting engine uses only the current approved configuration. Credit-box definitions are write-restricted to roles authorized in the matrix under [LP-01](#lp-01-governance-roles-and-program-scope).

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual credit-box review falls due | Credit-box definition (`policy_evidence.definition` `from credit_box`), next review date (`policy_obligation.next_review_at` `from credit_box`), version (`policy_evidence.revision` `from credit_box`) | Credit-box review recorded (`credit_box.review.completed`) | ≤ 12 months from last review `credit_box.review.due` |
| Approved configuration change is released (`credit_config.changed`) | Approval (`policy_decision.decision_id` `from credit_config`), debt-to-income (DTI) tiers (`credit_config.dti_tiers`), FICO bands (`credit_config.fico_bands`), LTV matrix (`credit_config.ltv_matrix`) | Versioned configuration in force (`credit_config.changed`) | Before change takes effect in underwriting engine |
| Application created (`loan_application.created`) | Approved configuration (`policy_decision.decision_id` `from credit_config`), product code (`policy_evidence.category_code` `from loan_application`), product type (`policy_resource.product_type` `from loan_application`) | Eligibility result: pass or blocked (`loan_application.product.screened`) | Immediately at intake — no regulatory deadline; internal SLA: real-time |

**ALERTS/METRICS:** Target zero prohibited-product applications reaching underwriting. Alert 30 days before a credit-box review falls due, and report blocked applications by product, channel and partner each month.

## LP-03 — Applications, Acceptance and Denial Standards {#lp-03-applications-acceptance-and-denial-standards}

**WHY (Reg cite):** Reg B bars discrimination in any aspect of a credit transaction ([12 CFR §1002.4(a)](https://www.ecfr.gov/current/title-12/section-1002.4#p-1002.4(a))) and limits how applicant information may be evaluated ([12 CFR §1002.6](https://www.ecfr.gov/current/title-12/section-1002.6)). It requires notice of action within 30 days of a completed application ([12 CFR §1002.9(a)(1)](https://www.ecfr.gov/current/title-12/section-1002.9#p-1002.9(a)(1))) and sets the rules for incomplete ones ([12 CFR §1002.9(c)](https://www.ecfr.gov/current/title-12/section-1002.9#p-1002.9(c))).

**SYSTEM BEHAVIOR:** Every application is underwritten from one standard bundle: application data, credit, income and assets, DTI, collateral and LTV, OFAC status, and the ability-to-repay/qualified-mortgage (ATR/QM) result where the loan is covered. The bundle is sealed into a single credit approval record (CAR), and no decision is recorded without it. Decisions use neutral creditworthiness factors only, in every channel; the guardrails strip prohibited bases and known proxies. Government monitoring information (GMI) is stored for monitoring and is never shown to the decision engine or underwriter. The 5-business-day target for an incompleteness notice does not extend the 30-day Reg B limit. A sealed CAR is read-only, and only authorized underwriting roles can record a decision.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Final action recorded (`application.final_action.recorded`) | Final action (`policy_decision.determination` `from application/final_action`), channel (`policy_event.channel` `from loan_application`), GMI held apart from the decision (`loan_application.gmi`) | Final action logged (`application.final_action.recorded`); retention clock started (`credit_package.retention.started`) | Immediately on decision |
| Application is complete (`loan_application.completed`) | Credit report freshness (`credit_report.freshness`), LTV (`loan.ltv`), ATR/QM result (`policy_decision.check_result` `from loan_application`), application data (`loan_application.data`), DTI (`policy_resource.ratio` `from loan_application`), income and assets (`loan_application.income_assets`), OFAC status (`policy_party.screening_status` `from loan_party`) | Sealed CAR (`car.sealed`) | Before decision is recorded |
| Credit decision made (`loan_application.decisioned`) | Sealed CAR (`car.id`), fair-lending guardrails (`policy_obligation.protection` `from compliance`), basis for the action (`loan_application.action_basis`) | Decision logged (`loan_application.decisioned`); AAN clock set (`loan_application.aan_due_at`) | Within 30 calendar days of application completion `loan_application.decision.due_at` |
| Application found incomplete (`loan_application.incomplete.detected`) | Application (`policy_resource.resource_id` `from loan_application`), aging flag (`loan_application.incomplete_aged`) | Notice listing missing items and response date (`loan_application.incompleteness_notice.sent`) | Per Reg B §1002.9(c) — reasonable notice; internal SLA: within 5 business days of detection |

**ALERTS/METRICS:** Alert at days 20 and 25 on any completed application without a decision; target zero past day 30. Target zero decisions without a sealed CAR. Track time to decision by product, channel and partner.

## LP-04 — Credit Scoring and Adverse Credit History {#lp-04-credit-scoring-and-adverse-credit-history}

**WHY (Reg cite):** Reg B defines an empirically derived, demonstrably and statistically sound scoring system ([12 CFR §1002.2(p)](https://www.ecfr.gov/current/title-12/section-1002.2#p-1002.2(p))) and limits the use of age in scoring ([12 CFR §1002.6(b)(2)](https://www.ecfr.gov/current/title-12/section-1002.6#p-1002.6(b)(2))). The FCRA requires score disclosure when a consumer report drives adverse action ([15 USC §1681m(a)](https://www.law.cornell.edu/uscode/text/15/1681m)). Medical debt may be considered only within [12 CFR §1022.30](https://www.ecfr.gov/current/title-12/section-1022.30).

**SYSTEM BEHAVIOR:** Scores are a secondary check on the full credit picture and never the sole reason to approve or deny. FICO bands and derogatory-credit tolerances, such as bankruptcy seasoning and small medical judgments, are configurable. A result outside tolerance goes to [LP-08](#lp-08-exceptions-mitigating-factors-and-overrides) instead of causing an automatic denial. A credit report must be no more than 6 months old at decision; a stale report must be refreshed before the CAR is sealed. A thin-file applicant is evaluated with alternative credit data on the same terms in every channel. Score bands and seasoning rules are write-restricted under [LP-01](#lp-01-governance-roles-and-program-scope).

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| AAN sent on a decision that used a credit report (`aan.issued`) | Score disclosure (`policy_evidence.disclosure` `from credit_report`), basis for the action (`loan_application.action_basis`) | AAN with score and bureau disclosures (`aan.issued`) | Within AAN deadline (see [LP-07](#lp-07-adverse-action--notifications)) |
| Credit report received (`credit_report.received`) | Freshness status (`credit_report.freshness`), report date (`policy_event.activity_date` `from credit_report`), stale date (`policy_obligation.expires_at` `from credit_report`) | Freshness result (`credit_report.freshness.checked`) | Before underwriting bundle is sealed |
| Score or credit history falls outside tolerance (`credit_score.tolerance.breached`) | FICO bands (`credit_config.fico_bands`), seasoning rules (`credit_config.seasoning_rules`), score (`credit_report.score`) | Breach logged (`credit_score.tolerance.breached`); exception raised (`loan_exception.detected`) | Immediately on evaluation |
| Applicant has little or no credit history (`loan_application.thin_file.flagged`) | Thin-file flag (`loan_application.thin_file`) | Alternative credit data used in the CAR (`car.alternative_data.used`) | Before CAR is sealed |

**ALERTS/METRICS:** Target zero decisions on a report older than 6 months and zero denials based on score alone. Monitor tolerance-breach rates and thin-file approval rates by product, channel and partner.

## LP-05 — ATR/QM and Mortgage Underwriting {#lp-05-atr-qm-and-mortgage-underwriting}

**WHY (Reg cite):** Reg Z requires a reasonable, good-faith determination of repayment ability using eight listed factors ([12 CFR §1026.43(c)(2)](https://www.ecfr.gov/current/title-12/section-1026.43#p-1026.43(c)(2))) and defines qualified mortgages ([12 CFR §1026.43(e)](https://www.ecfr.gov/current/title-12/section-1026.43#p-1026.43(e))).

**SYSTEM BEHAVIOR:** For covered closed-end loans secured by a 1–4 family dwelling, the system requires the eight-factor ATR checklist and a QM classification. The consumer DTI limit defaults to 43%, and stricter tiers can be configured, such as 35% for mortgages. These DTI limits are Pynthia's own underwriting standards; meeting them does not by itself make a loan a QM. A DTI above the configured tier opens an exception under [LP-08](#lp-08-exceptions-mitigating-factors-and-overrides), but no exception can waive the ATR determination. Closing documents stay blocked until the checklist and classification are complete. Loans outside the ATR rule, such as open-end credit, skip the checklist and record why. Only underwriting can complete the checklist, and no user can clear the document block by hand.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Closing documents are requested on a covered loan | ATR/QM result (`policy_decision.check_result` `from loan_application`), document block state (`policy_decision.block_state` `from loan_application`) | Documents released if the checklist is complete; otherwise the block stays in place and the refusal is logged | Before docs print — hard gate |
| Covered application decisioned (`loan_application.decisioned`) | First-lien indicator (`application.first_lien`), DTI tiers (`credit_config.dti_tiers`), ATR/QM result (`policy_decision.check_result` `from loan_application`), DTI (`policy_resource.ratio` `from loan_application`) | Completed ATR checklist and QM classification (`loan_application.atr_qm.completed`) | Before closing documents generated — enforced by `loan_application.doc_block_state` |
| DTI exceeds the configured tier (`loan_application.dti.breached`) | DTI tiers (`credit_config.dti_tiers`), DTI (`policy_resource.ratio` `from loan_application`), product type (`policy_resource.product_type` `from loan_application`) | Breach logged (`loan_application.dti.breached`); exception case opened (`loan_exception.case.opened`) | Immediately on underwriting evaluation |

**ALERTS/METRICS:** Target zero covered loans with documents generated before `loan_application.atr_qm.completed`. Track the share of loans above the DTI tier and the mix of QM and non-QM loans each month.

## LP-06 — Appraisals, Valuations and Collateral {#lp-06-appraisals-valuations-and-collateral}

**WHY (Reg cite):** Reg B requires free copies of appraisals and other written valuations on first-lien dwelling loans ([12 CFR §1002.14(a)](https://www.ecfr.gov/current/title-12/section-1002.14#p-1002.14(a))). Appraiser independence is required by [12 CFR §1026.42](https://www.ecfr.gov/current/title-12/section-1026.42) and [12 CFR §722.5](https://www.ecfr.gov/current/title-12/section-722.5), and [12 CFR §701.31(c)](https://www.ecfr.gov/current/title-12/section-701.31#p-701.31(c)) bars discriminatory appraisals.

**SYSTEM BEHAVIOR:** Appraisals are ordered only from the approved-appraiser list, and lending staff cannot choose, pay or influence the appraiser. Each completed appraisal is screened for bias, and a free copy goes to the applicant automatically. The delivery deadline is the earlier of prompt delivery on completion and 3 business days before consummation. Where the applicant waives that timing, the copy is still delivered at or before consummation; if the loan does not close, it is delivered within 30 days after Pynthia determines that. An LTV above the product matrix raises an exception. A reconsideration-of-value request is decided by someone independent of the loan's production. The appraiser list is write-restricted to Compliance, and production staff have read-only access to valuations.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Appraisal completed (`appraisal.completed`) | Appraisal (`policy_evidence.document` `from appraisal`), value (`appraisal.value`), bias-screen rules (`valuation.bias_screen_rules`) | Valuation accepted for use (`valuation.completed`); free copy delivered to applicant (`appraisal.copy.delivered`) | Promptly; no later than 3 business days before consummation `appraisal.delivery.due_at` |
| Appraisal ordered (`appraisal.ordered`) | First-lien indicator (`application.first_lien`), approved-appraiser list (`policy_evidence.approved_list` `from intermediary`), application (`policy_resource.resource_id` `from loan_application`) | Order logged with appraiser and requester (`appraisal.order.logged`); delivery clock set (`appraisal.delivery.due_at`) | Immediately on order |
| LTV tested against the product matrix (`collateral.ltv.checked`) | LTV matrix (`credit_config.ltv_matrix`), LTV (`loan.ltv`), product code (`policy_evidence.category_code` `from loan_application`) | LTV result (`collateral.ltv.checked`); exception raised if over the limit (`loan_exception.detected`) | Before CAR is sealed |
| Retention starts on the credit package (`credit_package.retention.started`) | Appraisal (`policy_evidence.document` `from appraisal`) | Appraisal retained with an expiry date (`credit_package.retention.expires_at`) | Immediately on final action; retention ≥ 25 months |
| Applicant asks for reconsideration of value (`valuation.rov.requested`) | Applicant (`loan_application.applicant`), valuation report (`policy_evidence.report` `from valuation`) | Written decision on the value (`valuation.rov.decided`) | Within (internal SLA: 10 business days) `valuation.rov_due_at` |

**ALERTS/METRICS:** Alert 5 business days before consummation if no appraisal copy has been delivered; target zero late copies. Target zero orders to unlisted appraisers. Track reconsideration requests and outcomes by geography.

## LP-07 — Adverse Action & Notifications {#lp-07-adverse-action--notifications}

**WHY (Reg cite):** Reg B sets the timing ([12 CFR §1002.9(a)(1)](https://www.ecfr.gov/current/title-12/section-1002.9#p-1002.9(a)(1))) and content ([12 CFR §1002.9(a)(2)](https://www.ecfr.gov/current/title-12/section-1002.9#p-1002.9(a)(2)), [§1002.9(b)](https://www.ecfr.gov/current/title-12/section-1002.9#p-1002.9(b))) of adverse action notices. The FCRA adds bureau, score and dispute-rights disclosures when a consumer report is used ([15 USC §1681m(a)](https://www.law.cornell.edu/uscode/text/15/1681m)).

**SYSTEM BEHAVIOR:** Each adverse decision queues one notice that combines the ECOA and FCRA content. The notice gives the specific principal reasons, drawn from the actual basis for the decision; a vague reason such as "internal standards" is rejected. Every denial gets a second-level review for consistency and fair-lending concerns before its notice goes out. GMI is available to that reviewer for monitoring only. A deadline is met when the notice is sent, not when it is queued, and the second review does not extend it. Each notice follows the clock for its own case: completed application, existing account or counteroffer. A counteroffer accepted within 90 days needs no notice. An oral denial is logged and still followed by a written notice. The second reviewer cannot be the original decision-maker, and notice templates are write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Second-level review of a denial completed (`aan.second_review.completed`) | Reviewer's conclusion on consistency and fair-lending concerns, and the queued notice | AAN sent to applicant (`aan.issued`) | Within 30 calendar days of application completion `loan_application.aan_due_at` |
| Adverse action decided on an existing account (`loan_account.adverse_action.decided`) | Basis for the action (`policy_decision.grounds` `from loan_account`) | AAN queued (`aan.queued`) | Within 30 calendar days `loan_account.aan_due_at` |
| Adverse decision on an application (`loan_application.adverse_action.decided`) | Score disclosure (`policy_evidence.disclosure` `from credit_report`), basis for the action (`loan_application.action_basis`), applicant (`loan_application.applicant`), GMI for second-level review only (`loan_application.gmi`) | AAN queued for second-level review (`aan.queued`) | Immediately on adverse decision |
| Counteroffer lapses without acceptance (`loan_application.counteroffer.expired`) | Counteroffer status (`policy_decision.status_code` `from loan_application`), counteroffer terms (`loan_application.counteroffer_terms`) | AAN queued (`aan.queued`) | Within 90 days of counteroffer date `loan_application.counteroffer_aan_due_at` |
| Adverse decision given orally (`loan_application.oral_adverse_decision`) | Oral-decision flag (`loan_application.oral_adverse_decision`), what was said (`policy_event.statement` `from loan_application`) | Oral notice logged (`notice.oral.logged`); written AAN queued (`aan.queued`) | Written AAN within 30 calendar days `loan_application.aan_due_at` |

**ALERTS/METRICS:** Alert at days 20 and 25 on any unsent 30-day notice, and at day 75 on any open counteroffer; target zero late notices. Target 100% of denials with a second-level review, and track how often that review overturns a denial.

## LP-08 — Exceptions, Mitigating Factors and Overrides {#lp-08-exceptions-mitigating-factors-and-overrides}

**WHY (Reg cite):** Uneven exceptions are a direct source of disparate treatment under [12 CFR §1002.4(a)](https://www.ecfr.gov/current/title-12/section-1002.4#p-1002.4(a)) and [42 USC §3605](https://www.law.cornell.edu/uscode/text/42/3605). Lending inside documented policy is an insurability standard under [12 CFR §741.3(b)(2)](https://www.ecfr.gov/current/title-12/section-741.3#p-741.3(b)(2)).

**SYSTEM BEHAVIOR:** The system detects every breach of a numeric or qualitative rule: DTI, FICO, LTV, bankruptcy seasoning and product restrictions. Staff cannot suppress a detection. The submitter picks mitigating factors from a standard list, and the case routes to the approval tier for that breach. The loan cannot close until the exception is decided. A product on the prohibited list in [LP-02](#lp-02-product-eligibility-and-prohibited-practices) is not eligible for an exception. Portfolio analytics show exceptions by rule, product, channel, partner and approver. An approver cannot decide their own submission, and approval tiers are write-restricted under [LP-01](#lp-01-governance-roles-and-program-scope).

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Quarterly exception analytics published (`loan_exception.analytics.published`) | All exceptions for the quarter with rule, mitigants, approver and outcome | Portfolio exception report (`loan_exception.analytics.published`) | Quarterly (internal SLA: within 15 days of quarter close; enforced by) `loan_exception.analytics_due` |
| Exception approved or declined (`loan_exception.decided`) | Submitted case, selected mitigants and the approver's decision with reasons | Decision logged (`loan_exception.decided`) | Before closing documents generated `loan_exception.closing_block_state` |
| Rule breach detected (`loan_exception.detected`) | Application (`policy_resource.resource_id` `from loan_application`), observed value (`loan_exception.observed_value`), rule breached (`policy_decision.exception_rule` `from loan_exception`) | Case opened (`loan_exception.case.opened`); closing blocked (`loan_exception.closing_block_state`) | Immediately on detection |
| Exception submitted for approval (`loan_exception.submitted`) | Approval tier (`loan_exception.approval_tier`), case with mitigants (`loan_exception.case`) | Submission routed to approver (`loan_exception.submitted`) | Before closing — no fixed calendar deadline; closing is blocked until resolved |

**ALERTS/METRICS:** Target zero loans closed with an open exception. Track exception volume, approval rate and mitigant use by product, channel, partner and approver, and alert when any approver's rate departs materially from peers.

## LP-09 — Documentation, Recordkeeping and Retention {#lp-09-documentation-recordkeeping-and-retention}

**WHY (Reg cite):** Reg B requires applications, monitoring information, evaluation data and notices to be kept for 25 months after notice of action ([12 CFR §1002.12(b)](https://www.ecfr.gov/current/title-12/section-1002.12#p-1002.12(b))). Reg Z requires three years for ATR/QM evidence ([12 CFR §1026.25(c)(3)](https://www.ecfr.gov/current/title-12/section-1026.25#p-1026.25(c)(3))). Member records must be kept secure and confidential ([12 CFR §748.0(b)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b))).

**SYSTEM BEHAVIOR:** Every loan and prequalification has a credit package checked against a required-document schema. A loan cannot book until its package validates; `loan_application.doc_block_state` is a hard block with no manual bypass. At final action the system starts the retention clock and stamps an expiry date. The period is at least 25 months from the date the applicant was notified, and longer where another rule or Pynthia's own standard requires it. Final action covers approvals, denials, withdrawals and incomplete files. Loan Operations maintains packages, and the schema is write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Final action recorded (`application.final_action.recorded`) | Final action (`policy_decision.determination` `from application/final_action`), package schema (`credit_package.schema`), GMI (`loan_application.gmi`), notification date (`policy_event.activity_date` `from loan_application`) | Retention clock started (`credit_package.retention.started`); expiry date stamped (`credit_package.retention.expires_at`) | Immediately on final action |
| Booking requested (`loan.booking.requested`) | Package validation (`credit_package.validated`), document block state (`policy_decision.block_state` `from loan_application`) | Package confirmed complete (`credit_package.validated`) | Before booking — hard gate |

**ALERTS/METRICS:** Target zero loans booked with an incomplete package; alert on any package incomplete when booking is requested. Alert daily on any final action without `credit_package.retention.expires_at`; target zero.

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

## LP-10 — Pricing, Rate Sheets and HPML Controls {#lp-10-pricing-rate-sheets-and-hpml-controls}

**WHY (Reg cite):** Reg Z defines a higher-priced mortgage loan (HPML) by its margin over the average prime offer rate (APOR) ([12 CFR §1026.35(a)](https://www.ecfr.gov/current/title-12/section-1026.35#p-1026.35(a))), caps points and fees for QMs ([12 CFR §1026.43(e)(3)](https://www.ecfr.gov/current/title-12/section-1026.43#p-1026.43(e)(3))), and sets the high-cost tests ([12 CFR §1026.32(a)](https://www.ecfr.gov/current/title-12/section-1026.32#p-1026.32(a))). It also bars loan-originator pay based on loan terms ([12 CFR §1026.36(d)](https://www.ecfr.gov/current/title-12/section-1026.36#p-1026.36(d))).

**SYSTEM BEHAVIOR:** Direct and partner pricing engines both price from the current approved rate sheet, which is refreshed weekly against APOR. HPML and points-and-fees tests run on every covered mortgage at rate lock, and closing documents wait for the results. A price that departs from the sheet is an exception: it needs a documented reason, mitigants and an authorized approver before it applies. If a rate or fee changes after lock, the tests run again. Closed exception periods are reviewed for demographic disparities. Rate sheets are write-restricted to authorized pricing roles, and loan originators cannot approve their own pricing exceptions.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Pricing exception approved or declined (`loan_pricing.exception.decided`) | Exception request, mitigants and the authorized approver's decision | Decision logged (`loan_pricing.exception.decided`) | Before rate lock confirmation |
| Pricing exception requested (`loan_pricing.exception.requested`) | Departure from the sheet (`policy_finding.excursion` `from loan_pricing`), approver (`policy_party.approved_by` `from pricing`), reason (`policy_decision.exception_reason` `from pricing`) | Request routed for approval (`pricing.exception.requested`) | Before exception price is applied |
| Rate locked on a covered mortgage (`loan_pricing.locked`) | APR (`loan_pricing.apr`), points and fees (`policy_resource.charges` `from loan_pricing`), APOR values (`rate_sheet.apor_values`) | HPML and points-and-fees results (`loan_pricing.hpml.tested`) | Before closing documents generated |
| Exception review period closes (`pricing.exception_period.closed`) | Demographic summary of exceptions (`pricing.exception_demographics_summary`) | Pricing-exception review (`pricing.exception_review.completed`) | Per configured review period (internal SLA: quarterly; enforced by) `pricing.exception.review.due_at` |
| Weekly rate-sheet refresh falls due (`rate_sheet.refresh.due_at`) | APOR values (`rate_sheet.apor_values`) | APOR table published (`rate_sheet.apor.published`); rate sheet published (`rate_sheet.published`) | Every 7 days `rate_sheet.refresh.due_at` |

**ALERTS/METRICS:** Alert when a rate sheet is more than 7 days old or a partner engine is on a superseded sheet. Target zero covered mortgages with documents generated before testing and zero unapproved price departures. Track exception rates and average concession by channel and partner.

## LP-11 — OFAC and Sanctions Gate {#lp-11-ofac-and-sanctions-gate}

**WHY (Reg cite):** OFAC rules bar dealings with blocked persons, and lending is not exempt ([31 CFR Chapter V](https://www.ecfr.gov/current/title-31/subtitle-B/chapter-V)). Blocked property must be reported under [31 CFR §501.603](https://www.ecfr.gov/current/title-31/section-501.603).

**SYSTEM BEHAVIOR:** Every new borrower, co-borrower and guarantor is screened against the current sanctions list when added to the application. An apparent match blocks funding until BSA/Compliance clears it, and the reason for clearing it is recorded. A confirmed match is escalated at once, and funding stays blocked while BSA/Compliance handles blocking and reporting under the BSA Policy. Adding a party late in the process triggers a new screen, and one uncleared party holds the whole loan. Only BSA/Compliance can clear a match; lending staff and partners cannot.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Disbursement is requested | Funding block state (`policy_decision.block_state` `from loan`), OFAC status of every party (`policy_party.screening_status` `from loan_party`) | Funds released only if every party is clear; otherwise the block stays in place and the refusal is logged | Before disbursement |
| Borrower, co-borrower or guarantor added (`loan_party.added`) | Contact details (`loan_party.contact`), identity (`loan_party.identity`), sanctions list version (`policy_evidence.revision` `from ofac`) | Screening result (`loan_party.ofac.screened`); potential match flagged (`loan_party.ofac_potential_match`) | Immediately on party addition — before any credit decision |
| Apparent match cleared (`loan_party.ofac.cleared`) | Match score (`policy_decision.score` `from ofac_result`), lists matched (`ofac_result.matched_lists`) | Clearance logged (`loan_party.ofac.cleared`) | Before funding — enforced by `loan.funding_block_state` |
| Match confirmed or unresolved (`loan_party.ofac.escalated`) | Screening result (`policy_decision.check_result` `from loan_party`) | Escalation to BSA/Compliance (`loan_party.ofac.escalated`) | Immediately on confirmation |

**ALERTS/METRICS:** Target zero loans funded with an unscreened or uncleared party, and zero clearances without a recorded reason. Alert when a potential match is open more than 1 business day, and track the false-positive rate.

## LP-12 — Prequalification, Marketing and Steering Controls {#lp-12-prequalification-marketing-and-steering-controls}

**WHY (Reg cite):** Reg B bars statements that would discourage applicants on a prohibited basis ([12 CFR §1002.4(b)](https://www.ecfr.gov/current/title-12/section-1002.4#p-1002.4(b))), and Reg Z bars steering for originator gain ([12 CFR §1026.36(e)](https://www.ecfr.gov/current/title-12/section-1026.36#p-1026.36(e))). Advertising must meet [12 CFR §1026.24](https://www.ecfr.gov/current/title-12/section-1026.24) and [12 CFR §701.31(d)](https://www.ecfr.gov/current/title-12/section-701.31#p-701.31(d)).

**SYSTEM BEHAVIOR:** Prequalification uses neutral, versioned criteria and shows every product the person appears to qualify for. No channel may steer a person to a less favorable product on a prohibited basis or a proxy for one. A change to an online or partner product menu cannot go live until its steering review is complete. Live menus are reviewed again on a schedule using actual outcomes. A discouragement concern from any source opens a remediation item. A prequalification that declines a person is treated as an adverse decision under [LP-07](#lp-07-adverse-action--notifications). Prequalification criteria and menu releases are write-restricted, and partners cannot change either one directly.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Discouragement concern reported (`fair_lending.discouragement.reported`) | Details of the concern (`fair_lending.discouragement`) | Report logged (`fair_lending.discouragement.reported`); remediation opened (`fair_lending.remediation.opened`) | Within 2 business days of detection (internal SLA; enforced by) `fair_lending.remediation.due_at` |
| Prequalification requested (`prequal.requested`) | Fair-lending guardrails (`policy_obligation.protection` `from compliance`), criteria version (`policy_evidence.revision` `from prequal`), inputs (`prequal.inputs`), product mapping (`prequal.product_mapping`) | Prequalification result with eligible products (`prequal.decided`) | Immediately; no regulatory deadline — internal SLA: same business day |
| Product-menu change requested (`product_menu.change.requested`) | Proposed change (`policy_event.change` `from product_menu`), before-and-after difference (`policy_evidence.difference` `from product_menu`) | Steering review of the change (`steering_review.completed`) | Before menu deployed — hard gate |
| Product menu released (`product_menu.deployed`) | Outcome metrics baseline (`product_menu.outcome_metrics`), completed steering review (`steering_review.completed`) | Menu live (`product_menu.deployed`) | After steering review is complete |
| Scheduled steering review completed (`steering_review.completed`) | Menu outcomes by group and channel (`product_menu.outcome_metrics`) | Steering review findings (`steering_review.completed`) | Per review schedule (internal SLA: semi-annually; enforced by) `steering_review.due` |

**ALERTS/METRICS:** Target zero menus deployed without a completed steering review. Alert on any discouragement report open past 2 business days. Monitor product placement by group, channel and partner among similarly qualified applicants.

## LP-13 — Fair Lending Risk Assessment and Monitoring {#lp-13-fair-lending-risk-assessment-and-monitoring}

**WHY (Reg cite):** Nondiscrimination duties under [42 USC §3605](https://www.law.cornell.edu/uscode/text/42/3605) and [12 CFR §701.31(b)](https://www.ecfr.gov/current/title-12/section-701.31#p-701.31(b)) can only be shown with data. Reg B requires monitoring information on certain home loans ([12 CFR §1002.13](https://www.ecfr.gov/current/title-12/section-1002.13)), and Reg C requires covered institutions to file loan data ([12 CFR §1003.5](https://www.ecfr.gov/current/title-12/section-1003.5)).

**SYSTEM BEHAVIOR:** Pynthia keeps reproducible, versioned data on applications, approvals, denials, pricing and losses, with GMI, by product, channel, partner and geography. The Fair Lending Officer runs a full risk assessment at least annually, including disparity and redlining analysis. A breached disparity threshold leads to a file review and, where needed, a tracked remediation item with an owner and due date. GMI is collected only where the law requires or allows it. HMDA filing applies in years when Pynthia is a covered reporter. Methods are set in the Fair Lending Policy. Access to GMI and monitoring datasets is restricted to Compliance and is denied to underwriting and pricing staff.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual fair-lending risk assessment falls due | Assessment area (`policy_evidence.operating_scope` `from analytics`), dataset version (`policy_evidence.revision` `from fair_lending`) | Full risk assessment (`fair_lending.assessment.completed`) | ≤ 12 months from last assessment `fair_lending.next_assessment_at` |
| Disparity analysis completed (`analytics.disparity_report.completed`) | Minimum cohort size (`policy_obligation.threshold` `from analytics`), group estimators (`analytics.group_estimators`), lending dataset (`policy_evidence.dataset` `from analytics`), disparity thresholds (`policy_evidence.thresholds` `from compliance`) | Disparity report (`analytics.disparity_report.completed`); breaches flagged (`analytics.threshold.breached`) | Per assessment schedule `analytics.disparity_due_at` |
| Redlining review completed (`analytics.redlining_review.completed`) | Assessment area (`policy_evidence.operating_scope` `from analytics`), geographic lending dataset (`policy_evidence.dataset` `from analytics/geo`) | Redlining review (`analytics.redlining_review.completed`) | Per assessment schedule `analytics.redlining_due_at` |
| Remediation opened (`fair_lending.remediation.opened`) | Finding (`policy_finding.finding_id` `from fair_lending`), due date (`policy_obligation.deadline_at` `from fair_lending`) | Remediation closed with evidence (`fair_lending.remediation.closed`) | Per remediation plan `fair_lending.remediation.due_at` |
| HMDA register quality check completed (`hmda.lar_qc.completed`) | Coverage flag (`application.hmda_covered`), GMI (`loan_application.gmi` `from hmda/gmi`), register row (`hmda.lar_row`) | Quality check logged (`hmda.lar_qc.completed`); register filed (`hmda.lar.submitted`) | Per Reg C submission deadline `hmda.submission.due_at` |

**ALERTS/METRICS:** Alert 60 days before the annual assessment falls due and on any remediation item past its due date. Track GMI completeness on covered applications and the number of open threshold breaches by product and partner.

## LP-14 — Insider Lending and Employee Conflicts {#lp-14-insider-lending-and-employee-conflicts}

**WHY (Reg cite):** Loans to officials and related parties cannot carry better terms than comparable loans to other members ([12 CFR §701.21(d)(5)](https://www.ecfr.gov/current/title-12/section-701.21#p-701.21(d)(5))), and larger loans to officials need board approval ([12 CFR §701.21(d)(3)](https://www.ecfr.gov/current/title-12/section-701.21#p-701.21(d)(3))). [12 CFR §741.203](https://www.ecfr.gov/current/title-12/section-741.203) extends the nonpreferential-treatment rule to federally insured state-chartered credit unions.

**SYSTEM BEHAVIOR:** Each application is checked at creation against the roster of employees, officers, directors and related parties. A flagged application stays blocked from decision until the insider flag is resolved, its terms are compared with those for similar members, and any required board approval is recorded. Underwriting and pricing are never loosened for an insider, so an exception that would do so is declined. Insiders take no part in decisions on their own or a related party's credit. Insider and employee lending activity is reported to governance each quarter. The insider roster is write-restricted to Compliance, and insider files are visible only to assigned reviewers.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Board acts on an insider credit (`insider.board_approval.recorded`) | Total insider credit (`policy_resource.total` `from insider`), board approval (`policy_decision.approval` `from insider`) | Board decision logged (`insider.board_approval.recorded`) | Before credit decision |
| Quarterly insider lending report issued (`insider.board_report.issued`) | Insider and employee loans for the quarter, with terms comparison and approvals | Report to governance (`insider.board_report.issued`) | Quarterly (internal SLA: within 15 days of quarter close; enforced by) `insider_report.due` |
| Applicant matches the insider roster (`loan_application.insider.flagged`) | Insider roster (`policy_evidence.roster` `from covered_person`), applicant (`loan_application.applicant`), insider indicator (`loan_application.insider`) | Insider flag set (`loan_application.insider.flagged`) | Immediately on application creation |
| Insider application screened (`loan_application.insider.screened`) | Total insider credit (`policy_resource.total` `from insider`), comparable member terms (`insider.comparable_terms`), proposed terms (`insider.proposed_terms`) | Terms-parity result (`insider.terms_parity.checked`) | Before credit decision — enforced by decision block |

**ALERTS/METRICS:** Target zero insider applications decisioned with an open flag and zero insider loans on better-than-comparable terms. Alert on any insider flag open more than 5 business days and on any late quarterly report.

## Governance & Sign-Off {#governance}

| Role | Responsibility |
|---|---|
| Chief Compliance Officer (Fair Lending Officer), Patrick Wilson | Owns and approves this policy; owns fair-lending monitoring and insider screening |
| Chief Lending Officer | Owns credit boxes, underwriting standards, exceptions and pricing |
| Loan Operations | Owns credit packages, booking gates and notice delivery |
| Underwriting | Seals the credit approval record, completes ATR/QM checklists and records decisions |
| BSA/Compliance | Clears or escalates sanctions matches |
| Board, or its Lending/Fair Lending Committee | Oversees the program; acts on insider credit; receives exception, fair-lending and insider reports |

**Review cadence:** Set in [LP-01](#lp-01-governance-roles-and-program-scope). A material change in law, product or partner program prompts an earlier review.

**Handled in other policies:**

| Topic | Policy |
|---|---|
| Delinquency, non-accrual, charge-off and collections | Collections Policy |
| BSA/AML program beyond the lending OFAC gate | BSA Policy |
| Fair-lending program governance and analytics methods | Fair Lending Policy |
| Member eligibility, onboarding and identity verification | Member and BSA Policies |
| Deposit disclosures | Truth-in-Savings Policy |
| General retention schedules | Record Retention Policy |
| Partner onboarding and ongoing due diligence | Third-Party Risk Policy |

| Approver | Title | Signature | Date |
|---|---|---|---|
| Patrick Wilson | Chief Compliance Officer | ____________________ | ____________________ |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** The following codes used in this policy are not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `car.id`, `credit_report.score`, `loan_party.ofac_potential_match`. No new object prefixes or actions were coined.
- **ATR/QM timing is circular.** The published rows need the ATR/QM result before the credit approval record is sealed and a decision is made (LP-03), but complete the ATR checklist only after the decision (LP-05). This draft keeps both rows and assumes LP-03 reads the underwriting-stage result while LP-05 confirms the final one before documents. The Chief Lending Officer and engineering need to confirm the order.
- **Decision and notice share one 30-day clock.** A denial made on day 30 leaves no time for the second-level review and the notice. An earlier internal decision deadline is needed; this draft sets none because the published deadline is fixed.
- **Five published triggers have no event code.** They are the annual policy review, the credit-box review, the closing-document request, the disbursement request and the annual fair-lending assessment. The document and disbursement gates also have no code for their result, so an examiner cannot yet trace either gate to a logged event.
- **Some required facts have no confirmed field.** These are program scope flags, the standard mitigating factors on an exception, and a points-and-fees result separate from the HPML test. The published rows cannot be widened, so engineering needs to say where each is stored.
- **One timer carries two deadlines.** The same fair-lending remediation timer enforces both the 2-business-day response to a discouragement report and the due date of the remediation plan. Confirm that the two can be tracked separately.
- **One row was added.** LP-11 now records why an apparent OFAC match was cleared, because the source notes require it and no published row captured it.
- **The shared retention control cites a rule that does not govern credit unions.** SC-02 is copied unchanged and cites 12 CFR Part 364, an FDIC rule. It can apply here only as an internal standard. The NCUA counterpart is 12 CFR Part 748, Appendix A. The shared text should be corrected at its source.
- **Charter type is not stated.** This draft assumes a federal credit union. If Pynthia is state-chartered, much of 12 CFR §701.21 and §701.31 would not apply directly, and state law must be added.
- **No control tests the federal loan-rate ceiling.** If Pynthia is federally chartered, 12 CFR §701.21(c)(7) caps loan rates. The source notes do not mention it, so management needs to decide where that test belongs.
- **Board approval is not provided for.** The only named approver is also the policy owner. Written loan policies are a board responsibility for a federal credit union, so board adoption should be added before this policy takes effect.
- **DTI limits are internal.** The 43% and 35% limits come from the source notes. The general QM definition now turns on price, not a 43% DTI cap, so the QM classification needs its own test logic.
- **Limits still need values.** The source notes give no FICO bands, bankruptcy seasoning periods, medical-judgment tolerance, LTV limits, exception approval tiers, disparity thresholds or board-approval threshold for insiders.
- **"Defined private education loans" needs a definition.** This draft assumes the Reg Z definition of a private education loan.
- **Retention beyond 25 months is not set.** ATR/QM evidence needs three years, and HMDA registers and originator-pay records also run longer than 25 months. A single 25-month expiry would be too short for those files. Pynthia's longer standard must be stated.
- **Prequalification files may lack a retention clock.** The published rows start retention at final action on an application. No row starts it for a prequalification that never becomes one.
- **HMDA reporter status is not confirmed.** LP-13 assumes filing applies only if Pynthia meets the Reg C coverage tests.
- **Disparity and redlining schedules are not defined.** The published deadline is "per assessment schedule". This draft assumes at least annually, with the risk assessment.
- **Originator pay and advertising review have no separate control.** LP-10 and LP-12 cite those rules, but review of pay plans and individual ads is assumed to sit in the Fair Lending Policy.
- **Reg B text needs a legal check.** The CFPB proposed changes in November 2025 to the discouragement and disparate-impact provisions. Counsel should confirm the current text before sign-off.
- **Role assignments and alert thresholds are drafting judgments.** The source notes name the participating roles but not who may edit each setting or when alerts fire. The owners listed above need to confirm both.
- **Version and dates are placeholders.** The source material gave none. The effective date should be the date of final approval, with the next review 12 months later.
