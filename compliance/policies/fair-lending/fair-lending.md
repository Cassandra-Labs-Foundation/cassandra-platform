---
title: Fair Lending Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Fair Lending, ECOA, Reg B, Fair Housing, HMDA, Reg C, Reg Z, NCUA 701.31, ADA]
---

# Fair Lending Policy — Pynthia Credit Union

## General Policy Statement {#general-policy-statement}

Pynthia Credit Union makes credit available to every creditworthy applicant without regard to race, color, religion, national origin, sex, marital status, age (if the applicant can contract), familial status, disability, receipt of public-assistance income, or good-faith exercise of Consumer Credit Protection Act rights. The Credit Union prohibits disparate treatment, unjustified disparate impact, redlining, steering, and inquiry-stage discouragement at every stage of the credit lifecycle. That lifecycle covers marketing, inquiries, application, evaluation, pricing, appraisal, action-taken notices, servicing, collections conduct, monitoring-data collection and record retention. The prohibition applies equally to third parties acting for the Credit Union. Each control combines system enforcement with documented human review. Each control is owned by the Chief Compliance Officer (CCO) and is reported to the Board at least quarterly. Controls are built to satisfy the FFIEC Interagency Fair Lending Examination Procedures (`references/FFIEC Fair Lending Exam Procedures.pdf`), including the Compliance Management Analysis Checklist (Appendix §A–B).

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Suspected discouragement reported | Staff, applicant or third-party report → `fair_lending.discouragement.reported` | Immediate to CCO; investigation opened within 1 BD | Discouragement report and investigation file | [FL-01](#fl-01-prohibited-bases-and-discouragement) |
| Board fair-lending reporting | Quarterly cycle → `compliance.board.report.due_at` | Quarterly | Board compliance report, including complaint section | [FL-01](#fl-01-prohibited-bases-and-discouragement) |
| Sensitive application fields displayed | Form rendered → `application.form.rendered` | Before sensitive fields display | Reg B inquiry disclosures | [FL-02](#fl-02-permissible-inquiries) |
| Pricing-exception review | Monthly period closes → `pricing.exception.review.due_at` | By 10th of following month | Exception analytics and findings | [FL-03](#fl-03-evaluation-and-pricing) |
| Valuation rights disclosure | First-lien application → `application.first_lien.created` | At application; before appraisal ordered | §1002.14 notice | [FL-04](#fl-04-appraisal-independence-and-rov) |
| Appraisal / valuation copy | Appraisal completed → `appraisal.completed` | Promptly; ≥3 BD before consummation | Copy of each valuation | [FL-04](#fl-04-appraisal-independence-and-rov) |
| Reconsideration of value | ROV requested → `valuation.rov.requested` | 15 calendar days | ROV decision and rationale | [FL-04](#fl-04-appraisal-independence-and-rov) |
| Completed application: approve / counter / deny | Adverse decision → `loan_application.adverse_action.decided` | 30 days | Notice of action taken with specific reasons, ECOA notice, score block | [FL-05](#fl-05-action-taken-notices) |
| Incomplete application | Incompleteness determined → `loan_application.incomplete.detected` | 30 days | Notice of incompleteness or AAN | [FL-05](#fl-05-action-taken-notices) |
| Existing-account adverse action | Account action → `account.adverse_action.decided` | 30 days | AAN | [FL-05](#fl-05-action-taken-notices) |
| Unaccepted counteroffer | Counteroffer lapses → `loan_application.counteroffer.expired` | 90 days from counteroffer | AAN | [FL-05](#fl-05-action-taken-notices) |
| Small-business credit (≤$1MM revenue), oral | Oral adverse decision → `loan_application.oral_adverse_decision` | Reasonable time; written within 30 days if requested | Oral notice log and written statement | [FL-05](#fl-05-action-taken-notices) |
| LAR quality control | Quarter closes → `analytics.quarter.closed` | Within 30 days of quarter close | LAR QC results | [FL-06](#fl-06-government-monitoring-and-hmda) |
| HMDA submission | Submission window opens → `hmda.submission_window_open` | Reg C calendar (generally March 1) | Annual LAR | [FL-06](#fl-06-government-monitoring-and-hmda) |
| Advertisement launch | Preflight submitted → `ad.preflight.submitted` | Before launch | Preflight checklist, targeting and accessibility results | [FL-07](#fl-07-advertising-accessibility-and-marketing-reach) |
| Marketing-reach review | Annual or material change → `advertising.reach.review.due` | Annually or on material change | Reach review and findings | [FL-07](#fl-07-advertising-accessibility-and-marketing-reach) |
| Loan finalization | Decisioning → `loan_application.decisioned` | At decisioning; blocked without evidence | Option presentation or Compliance waiver | [FL-08](#fl-08-lo-compensation-and-anti-steering) |
| Third-party MI pack | Monthly → `vendor.mi_due_at` | 5th business day | Fair-Lending MI pack review | [FL-09](#fl-09-third-party-fair-lending-oversight) |
| Quarterly disparity analytics | Quarter closes → `analytics.quarter.closed` | Within 30 days of quarter close | Disparity report; CAP where thresholds breached | [FL-10](#fl-10-monitoring-disparity-and-redlining-reviews) |
| Annual redlining review | Annual cycle → `analytics.redlining_due_at` | By end of Q1 | Redlining review | [FL-10](#fl-10-monitoring-disparity-and-redlining-reviews) |
| Onboarding training | Role start → `employee.hired` | Within 30 days of role start | Role-based curriculum completion | [FL-11](#fl-11-training) |
| Annual training | Cycle opens → `training.annual_cycle.opened` | By December 31 | Annual completion ≥98% | [FL-11](#fl-11-training) |
| Retention clock | Action taken → `loan_application.decisioned` | At time of action | Retention class and expiry | [FL-12](#fl-12-fair-lending-record-retention) |
| Legal hold | Litigation or investigation → `legal_hold.created` | Immediately upon notice | Hold placed; disposal suspended | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |
| Complaint logged | Complaint received → `complaint.received` | 1 business day | Complaint log entry and acknowledgment | [FL-13](#fl-13-fair-lending-complaint-monitoring) |
| Prohibited-basis triage | Complaint logged → `complaint.logged` | 3 business days | Prohibited-basis flag | [FL-13](#fl-13-fair-lending-complaint-monitoring) |
| Compliance assessment | Escalated to Compliance → `complaint.initial.response.due_at` | 10 business days | Issue Register entry and severity | [FL-13](#fl-13-fair-lending-complaint-monitoring) |
| CCO escalation | High / Potential Pattern classification → `escalation.created` | 2 business days | CCO escalation | [FL-13](#fl-13-fair-lending-complaint-monitoring) |
| Complaint pattern CAP | Pattern identified → `complaint.trend.reported` | 30 days of identification | Root-cause investigation and CAP | [FL-13](#fl-13-fair-lending-complaint-monitoring) |

---

## FL-01 — Prohibited Bases and Discouragement {#fl-01-prohibited-bases-and-discouragement}

**WHY (Reg cite):** [ECOA, 15 U.S.C. §1691(a)](https://www.law.cornell.edu/uscode/text/15/1691) and [Reg B §1002.4(a)](https://www.ecfr.gov/current/title-12/section-1002.4#p-1002.4(a)) prohibit discrimination on a [prohibited basis (§1002.2(z))](https://www.ecfr.gov/current/title-12/section-1002.2#p-1002.2(z)) in any aspect of a credit transaction. [§1002.4(b)](https://www.ecfr.gov/current/title-12/section-1002.4#p-1002.4(b)) bars discouraging applicants or prospective applicants. The [Fair Housing Act, 42 U.S.C. §3605](https://www.law.cornell.edu/uscode/text/42/3605), [24 CFR §100.120](https://www.ecfr.gov/current/title-24/section-100.120), [24 CFR §100.500](https://www.ecfr.gov/current/title-24/section-100.500) (discriminatory effect) and [12 CFR §701.31](https://www.ecfr.gov/current/title-12/section-701.31) extend these prohibitions to residential real-estate-related credit. *Examiner readiness:* this control addresses FFIEC risk factors O1–O5, R6 and R10, and compliance-program factors C5–C6, and satisfies Checklist §A.1a–d.

**SYSTEM BEHAVIOR:** Staff and systems must not use protected traits or their proxies at any stage of the credit lifecycle. Proxies include ZIP code or neighborhood, property age or location, neighborhood income level, surname and given name. Every decision, pricing, marketing-targeting and collections rule must avoid unjustified disparate impact and redlining. For real-estate-related credit, no rule may consider dwelling age or location, neighborhood characteristics, or the applicant's current ZIP code unless Compliance has documented a business-necessity exception and reviewed less discriminatory alternatives. The CCO approves the protected-trait list and proxy guardrail set (`compliance.guardrails`). That set is drawn from the guarded-attribute register (`compliance.guarded_attributes`). Decision, pricing and targeting systems read only the published set, and a guardrail change takes effect only on publication.

Staff may not discourage inquiries or applications on a prohibited basis by any means, including:
- oral statements;
- delays or discourtesy;
- differential referrals to other lenders, channels or costlier products;
- selective disclosure of products, requirements or willingness to negotiate;
- unequal assistance in overcoming credit deficiencies.

Every inquirer receives the same product and requirement information.

*Reporting and escalation procedure.*
- **Reporting.** Any employee, contractor or third party who observes suspected discouragement, or receives an allegation of it, reports it immediately through the fair-lending reporting channel. Reporters are protected from retaliation.
- **Escalation and investigation.** Compliance escalates each report to the CCO immediately and opens an investigation within 1 business day.
- **Documentation.** The investigation records the information required by FFIEC Part III.B:
  - the precise statement or practice;
  - the person responsible and who authorized it;
  - how and when it was disseminated;
  - how widely it was applied;
  - the effect on applicants.
- **Complaints.** Reports arising from a complaint also follow [FL-13](#fl-13-fair-lending-complaint-monitoring).

*Governance.* This policy is reviewed annually, and fair-lending results are reported to the Board quarterly.

*Access.* Write access to the guardrail set is restricted to Compliance, and publication requires CCO approval.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual policy review cycle reaches the policy anniversary | Current policy text, prior-year examination and audit findings, regulatory changes identified during the year | CCO-approved policy revision with change summary (`policy.review.completed`) | Annual; next review by `policy.next_review_at` |
| Quarterly Board compliance report falls due (`compliance.board.report.due_at`) | Fair-lending results from FL-05, FL-10 and FL-13, open CAPs, discouragement investigations | Quarterly Board fair-lending report delivered (`compliance.board_report.delivered`) | Quarterly; enforced by `compliance.board.report.due_at` |
| CCO approves a new or revised protected-trait list and proxy guardrail set (`compliance.guardrails.published`) | Rationale for the change (`policy_decision.change_reason` `from compliance`), guarded-attribute list (`compliance.guarded_attributes`) | Guardrail set published to decision, pricing and targeting systems (`compliance.guardrails.published`) | Immediately upon CCO approval; annual review by policy anniversary |
| Staff member, applicant or third party reports suspected inquiry-stage discouragement (`fair_lending.discouragement.reported`) | Reporter, date, branch or channel, description of the statement or conduct, affected person if known | Discouragement report logged and routed to the CCO (`fair_lending.discouragement.reported`) | Immediate escalation to CCO; investigation opened within 1 business day |

**ALERTS/METRICS:**
- **Guardrail compliance.** Target zero decision, pricing or targeting configurations that reference a guarded attribute outside the published `compliance.guardrails` set.
- **Investigation timeliness.** Target 100% of discouragement reports with an investigation opened within 1 business day.
- **Board reporting.** Target 100% on-time quarterly Board delivery.

---

## FL-02 — Permissible Inquiries {#fl-02-permissible-inquiries}

**WHY (Reg cite):** [Reg B §1002.5(b)–(e)](https://www.ecfr.gov/current/title-12/section-1002.5) limits inquiries about:
- race, color, religion and national origin;
- spouse or former spouse;
- marital status;
- alimony and child support;
- sex;
- childbearing.

The same section permits questions about permanent residence and immigration status. [§1002.7](https://www.ecfr.gov/current/title-12/section-1002.7) governs signature requirements. *Examiner readiness:* this control addresses FFIEC risk factor O2 and Checklist §A.1b (improper inquiries, spousal signatures).

**SYSTEM BEHAVIOR:** Application forms and intake scripts in every channel show sensitive fields only under the conditions Reg B permits:

| Subject | What may be asked, and when |
|---|---|
| Marital status | Only for joint or secured credit, or where community property is relied on. Permitted terms are married, unmarried and separated. |
| Spouse or former spouse | Only under the four §1002.5(c)(2) conditions. |
| Sex | Only as an optional courtesy title. |
| Birth control and childbearing | Never. |
| Dependents | Number and ages may be asked without regard to any prohibited basis. |
| Race, color, religion, national origin | Never, except government monitoring under [FL-06](#fl-06-government-monitoring-and-hmda). |
| Permanent residence and immigration status | May be asked. |
| Alimony, child support and maintenance | The form must state that this income need be disclosed only if the applicant relies on it. |

A form gate, keyed to applicant state, channel and product, presents the required disclosures before any sensitive field is displayed.

Every change to a form or script is screened against the guarded-attribute list. Compliance must approve it before it reaches production.

Compliance samples completed applications (`loan_application.completed`) each quarter to find improper inquiries and missing disclosures. The target is 100% of applications with proper disclosures.

[CONTROL NEEDED: system check that no spouse or co-signer signature is required when the individual applicant qualifies, and that evidence of intent to apply jointly is captured (§1002.7(b)(1), (d)); FFIEC Checklist §A.1b]

*Access.* Production release of form templates is restricted to the Compliance-approved release path.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Quarterly inquiry-compliance sample review of completed applications closes | Sample of completed applications with the rendered forms, scripts and disclosure timestamps | Finding opened for each improper inquiry or missing disclosure (`finding.opened`) | Within 30 days of quarter close |
| Change to an application form or intake script is proposed | Guarded-attribute list used to screen proposed fields (`compliance.guarded_attributes`) | Compliance-approved form template (`form.template.approved`) | Before deployment; no production change without approval event |
| Application form is rendered to an applicant in any channel (`application.form.rendered`) | Applicant state for community-property logic (`policy_party.jurisdiction` `from applicant`), channel (`policy_event.channel` `from loan_application`), product (`policy_resource.product_type` `from loan_application`) | Required Reg B disclosures presented before sensitive fields (`application.disclosures.presented`) | Before sensitive fields are displayed; enforced by form gate |

**ALERTS/METRICS:**
- **Disclosure gate.** Target zero sensitive-field renders without a preceding disclosure event, and 100% disclosure rate on sampled applications.
- **Change control.** Target zero production form changes without an approval event.

---

## FL-03 — Evaluation and Pricing {#fl-03-evaluation-and-pricing}

**WHY (Reg cite):** [Reg B §1002.6(a)–(b)](https://www.ecfr.gov/current/title-12/section-1002.6) governs how applications are evaluated:
- scoring systems that use age must be [empirically derived and demonstrably and statistically sound (§1002.2(p))](https://www.ecfr.gov/current/title-12/section-1002.2#p-1002.2(p));
- age may not be a [negative factor for elderly applicants](https://www.ecfr.gov/current/title-12/section-1002.6#p-1002.6(b)(2));
- [public-assistance income must be treated equally](https://www.ecfr.gov/current/title-12/section-1002.6#p-1002.6(b)(5)).

[24 CFR §100.130](https://www.ecfr.gov/current/title-24/section-100.130) prohibits discriminatory loan terms. *Examiner readiness:* this control addresses FFIEC risk factors U4–U7 and P1–P4, Checklist §A.1a (pricing within confined ranges, documented rate-sheet deviations), and Appendix "Considering Automated Underwriting and Credit Scoring" Parts A, C, E and F.

**SYSTEM BEHAVIOR:**

*Evaluation standards.* Credit decisions use either a validated scoring system that is empirically derived and demonstrably and statistically sound, or documented judgmental criteria approved under the Lending Policy.

- Any scoring system that considers age is validated and periodically revalidated.
- The age of an elderly applicant is never assigned a negative factor.
- Public-assistance, part-time, pension, annuity and alimony income that the applicant relies on is evaluated like other income.

*Change control.* Changes to scorecards, cut-offs, judgmental criteria or rate sheets deploy only after Compliance screens them for prohibited bases and proxies.

*Decision record.* At each decision the system records:
- the model used;
- the score block;
- the basis of the action;
- the income relied on.

An adverse decision carries the factors actually relied on, and these feed the reasons in [FL-05](#fl-05-action-taken-notices).

*Pricing exceptions.* Prices follow the rate sheet. Any deviation requires a pricing exception with a rationale (`pricing.exception_rationale`) and a decision by an authorized approver other than the requesting loan officer. The loan may not proceed until that decision is recorded. The exception demographics summary is used only for monitoring aggregation and must not be shown to the approver deciding an individual exception.

*Monthly review.* Compliance reviews all exceptions by the 10th of the following month, aggregated by prohibited-basis group, branch and loan officer. It publishes exception analytics and opens findings for unexplained patterns.

[CONTROL NEEDED: capture, rationale and monthly review of underwriting exceptions and credit-score overrides (high-side and low-side), compared across prohibited-basis groups; FFIEC U5–U7 and Appendix "Considering Automated Underwriting" Part C]

*Access.* Write access to rate sheets and credit configuration is restricted to Lending Operations and requires a Compliance screen. Approval of pricing exceptions is restricted to designated approvers.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Change to a scorecard, cut-off, judgmental criterion or rate sheet is proposed | Proposed change, validation evidence, Compliance prohibited-basis and proxy screen result | Approved credit configuration deployed (`credit_config.changed`) | Before deployment |
| Monthly pricing-exception review period closes | Exception demographics summary (`pricing.exception_demographics_summary`), review period (`policy_obligation.period` `from pricing`) | Exception analytics published (`loan_exception.analytics.published`); findings opened for unexplained disparities (`finding.opened`) | By 10th of following month; enforced by `pricing.exception.review.due_at` |
| Application decisioned (`loan_application.decisioned`) | Model used (`decision.model_id`), score block (`decision.score_block`), basis of action (`loan_application.action_basis`), income and assets relied on (`loan_application.income_assets`) | Adverse decision recorded with the factors actually relied on, where the outcome is adverse (`loan_application.adverse_action.decided`) | At time of decision |
| Loan officer requests a price outside the rate sheet (`pricing.exception.requested`) | Approver (`policy_party.approved_by` `from pricing`), exception demographics summary for monitoring (`pricing.exception_demographics_summary`), rationale (`policy_decision.exception_reason` `from pricing`), proposed price (`pricing.proposed_price`), rate-sheet price (`policy_resource.reference_price` `from pricing`) | Exception request logged (`pricing.exception.requested`); approver decision recorded (`pricing.exception.decided`) | Before loan proceeds; approval required |

**ALERTS/METRICS:**
- **Pricing gate.** Target zero loans proceeding with an undecided pricing exception.
- **Review timeliness.** Target 100% of monthly reviews delivered by the 10th.
- **Exception monitoring.** Alert when a branch's or loan officer's exception rate exceeds twice the institution average.
- **Change control.** Target zero credit-configuration deployments without a change event.

---

## FL-04 — Appraisal Independence and ROV {#fl-04-appraisal-independence-and-rov}

**WHY (Reg cite):**
- [Reg B §1002.14(a)(1)–(2)](https://www.ecfr.gov/current/title-12/section-1002.14) requires a valuation-rights notice and prompt copies of appraisals and written valuations for first-lien dwelling credit.
- [42 U.S.C. §3605(b)(2)](https://www.law.cornell.edu/uscode/text/42/3605) and [24 CFR §100.135](https://www.ecfr.gov/current/title-24/section-100.135) prohibit discriminatory appraisal practices.
- [Reg Z §1026.42](https://www.ecfr.gov/current/title-12/section-1026.42) protects valuation independence.
- [12 CFR §701.31(c)](https://www.ecfr.gov/current/title-12/section-701.31) applies to credit unions.

*Examiner readiness:* this control addresses FFIEC risk factor R8 and Checklist §A.1c (different procedures to obtain and evaluate appraisals).

**SYSTEM BEHAVIOR:**

*Independence.* Valuation staff who are separate from production assign valuation orders (`valuation.order.assigned`). Loan officers and production staff may not select appraisers, pressure them on value, or communicate value targets. Appraisers known to consider prohibited bases improperly are removed from the panel.

*Rights disclosure.* The valuation-rights disclosure is sent when a first-lien application is received.

*Bias screen.* Every completed appraisal is screened against bias rules before the Credit Union relies on it. The screen looks for references to the race, national origin, religion or familial status of the neighborhood or occupants, and for coded neighborhood descriptors. A flagged report is not relied on until Compliance resolves the flag.

*Copies.* Copies go to the applicant promptly, and no later than 3 business days before consummation.

*Reconsideration of value (ROV).* An applicant may request reconsideration of value at any time before closing and may submit additional comparables or information.
- Valuation staff decide each ROV within 15 calendar days.
- Each outcome and its rationale is appended to the fair-lending record.
- ROV volume and outcomes are included in the [FL-10](#fl-10-monitoring-disparity-and-redlining-reviews) quarterly analytics.

*Access.* Order assignment and panel maintenance are restricted to valuation staff, and production roles have no write access.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Bias screen flags an appraisal report | Appraised value (`appraisal.value`), bias screen rules (`valuation.bias_screen_rules`) | Bias concern escalated through the fair-lending reporting channel (`fair_lending.discouragement.reported`); finding opened (`finding.opened`) | Immediate; before reliance on appraisal |
| First-lien dwelling application received (`application.first_lien.created`) | Product (`policy_resource.product_type` `from loan_application`), applicant identity and delivery address (`loan_party.identity`) | Valuation-rights disclosure sent (`valuation.rights_disclosure.sent`) | At application; before appraisal is ordered |
| Appraisal or written valuation completed (`appraisal.completed`) | Appraisal document (`policy_evidence.document` `from appraisal`), bias screen rules (`valuation.bias_screen_rules`) | Copy delivered to applicant (`valuation.copy.sent`) | Promptly after completion; no later than 3 BD before consummation; enforced by `appraisal.delivery.due_at` |
| Applicant requests reconsideration of value (`valuation.rov.requested`) | Applicant's request with supporting comparables or information, original appraisal | ROV decision with rationale (`valuation.rov.decided`); outcome appended to fair-lending record (`fair_lending.record_appended`) | Within 15 calendar days of request; enforced by `valuation.rov_due_at` |

**ALERTS/METRICS:**
- **Independence.** Target zero valuation orders assigned by production users.
- **Timeliness.** Target 100% of rights disclosures on time, and 100% of ROVs decided within 15 days.
- **Bias screen.** Track the count of bias-screen flags and their median time to resolution.

---

## FL-05 — Action-Taken Notices {#fl-05-action-taken-notices}

**WHY (Reg cite):**
- [ECOA, 15 U.S.C. §1691(d)](https://www.law.cornell.edu/uscode/text/15/1691) and [Reg B §1002.9](https://www.ecfr.gov/current/title-12/section-1002.9) require notices of action taken within the [§1002.9(a)(1)](https://www.ecfr.gov/current/title-12/section-1002.9#p-1002.9(a)(1)) timeframes.
- Notices must state [specific reasons (§1002.9(b)(2))](https://www.ecfr.gov/current/title-12/section-1002.9#p-1002.9(b)(2)).
- [§1002.9(c)](https://www.ecfr.gov/current/title-12/section-1002.9#p-1002.9(c)) governs incomplete applications, and [§1002.9(a)(3)](https://www.ecfr.gov/current/title-12/section-1002.9#p-1002.9(a)(3)) governs business credit.
- [FCRA §615(a), 15 U.S.C. §1681m](https://www.law.cornell.edu/uscode/text/15/1681m) adds consumer-report and credit-score disclosures.

*Examiner readiness:* this control addresses Checklist §A.1a (denial reasons accurately and promptly communicated) and Appendix "Considering Automated Underwriting" Part B.

**SYSTEM BEHAVIOR:** Notices are generated from the decision record. Each notice contains:
- the specific principal reasons (no more than four) drawn from the basis of action;
- the ECOA anti-discrimination notice;
- the FCRA disclosures when a consumer report was used;
- a credit-score block whenever a score was used.

A timer starts for each notice type.

*Counteroffers.* A counteroffer that is accepted or used within 90 days needs no adverse action notice (AAN). Otherwise an AAN issues when the counteroffer lapses, or it may be combined with the counteroffer notice.

*Incomplete applications.* The Credit Union sends one of two notices:
- a notice of incompleteness that names the missing items, gives a reasonable deadline, and states that the application will not be considered further if the items are not provided; or
- an AAN.

*Small-business credit (gross revenue ≤$1MM).* Oral notice is permitted and is logged with the statement given. A written statement of reasons follows within 30 days if the applicant requests it.

*Performance standard.* The target on-time rate is at least 99.5%, with zero regulatory breaches.

*Access.* Notice templates and reason-code mappings are write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Adverse action taken on an existing account (`account.adverse_action.decided`) | Adverse action on the account (`policy_decision.adverse_action` `from account`) | AAN with specific reasons and ECOA notice (`aan.issued`) | 30 calendar days of action; enforced by `loan_account.aan_due_at` |
| Completed application decisioned adversely (`loan_application.adverse_action.decided`) | Score block (`decision.score_block`), basis of action (`loan_application.action_basis`), adverse action (`policy_decision.adverse_action` `from loan_application`), applicant identity and address (`loan_party.identity`) | AAN with specific reasons, ECOA notice, FCRA and score disclosures (`aan.issued`) | 30 calendar days of completed application; enforced by `loan_application.aan_due_at` |
| Counteroffer neither accepted nor used (`loan_application.counteroffer.expired`) | Counteroffer terms (`loan_application.counteroffer_terms`) | AAN for the original request (`aan.issued`) | 90 calendar days from counteroffer; enforced by `loan_application.counteroffer_aan_due_at` |
| Application determined incomplete (`loan_application.incomplete.detected`) | Incompleteness notice content (`policy_evidence.disclosure` `from loan_application`) | Notice of incompleteness naming missing items (`notice.incompleteness.sent`) or AAN (`aan.issued`) | 30 calendar days of incompleteness determination; enforced by `application.notice.due_at` |
| Adverse decision communicated orally to a business applicant (`loan_application.oral_adverse_decision`) | Revenue tier (`applicant.business_revenue_tier`), oral statement given (`policy_event.statement` `from loan_application`) | Oral notice logged (`notice.oral.logged`); written statement queued for issue on request (`aan.queued`) | Oral: reasonable time; written: 30 days if requested |

**ALERTS/METRICS:**
- **Aging.** Alert on any open notice timer at day 20 for 30-day notices and at day 80 for 90-day notices.
- **Timeliness.** Target at least 99.5% of notices on time, with zero breaches.
- **Accuracy.** Track reason-code mismatches found in quality-control sampling, with a target of zero.

---

## FL-06 — Government Monitoring and HMDA {#fl-06-government-monitoring-and-hmda}

**WHY (Reg cite):**
- [Reg B §1002.13(a)–(c)](https://www.ecfr.gov/current/title-12/section-1002.13) requires the Credit Union to request monitoring information, but not require it, for principal-residence purchase and refinance credit, with the required disclosure.
- [Reg C §1003.4(a)(10)(i)](https://www.ecfr.gov/current/title-12/section-1003.4#p-1003.4(a)(10)(i)) and [Appendix B](https://www.ecfr.gov/current/title-12/part-1003#Appendix-B-to-Part-1003) require collection by visual observation or surname when an applicant declines in person.
- [§1003.4(f)](https://www.ecfr.gov/current/title-12/section-1003.4#p-1003.4(f)) sets quarterly recording, and [§1003.5(a)(1)](https://www.ecfr.gov/current/title-12/section-1003.5#p-1003.5(a)(1)) sets annual submission.

*Examiner readiness:* this control addresses FFIEC risk factors C2–C3 and Part III.A (data accuracy).

**SYSTEM BEHAVIOR:**

*Collection.* For covered applications, the system requests government monitoring information (GMI) and never requires it:
- ethnicity;
- race;
- sex;
- age;
- marital status, where Reg B requires it.

It presents the required federal-monitoring disclosure. Responses are stored in `loan_application.gmi` and the applicant's response record. Underwriting and pricing users cannot see GMI.

*Applicant declines in person.* If an applicant declines during a face-to-face application, staff record ethnicity, race and sex by visual observation or surname and record the collection method.

*LAR.* LAR rows, including geography, are recorded within the Reg C quarterly period.

*Quality control.* Each quarter, a sample of LAR rows is tested against loan files, and errors open findings.

*Submission.* The LAR is submitted annually on the Reg C calendar. If Pynthia is not a HMDA reporter for a given year, §1002.13 collection still applies.

*Access.* GMI fields are hidden from decision and pricing roles. LAR edits are restricted to the HMDA coordinator.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Applicant declines GMI in a face-to-face covered application | Collection method (visual observation or surname) and the observing staff member | GMI recorded with collection basis (`hmda.gmi.recorded`) | At application |
| Calendar quarter closes (`analytics.quarter.closed`) | Quarter's LAR rows and a sample of the matching loan files | LAR QC completed (`hmda.lar_qc.completed`); findings opened for errors (`finding.opened`) | Within 30 days of quarter close; enforced by `hmda.lar_qc_due_at` |
| HMDA-covered application created (`application.hmda_covered.created`) | First-lien indicator (`application.first_lien`) | Applicant GMI responses captured (`applicant.gmi_responses`); GMI recorded (`hmda.gmi.recorded`) | At application |
| LAR row recorded for an application (`hmda.lar_row.recorded`) | Property geography (`policy_party.geographic_area` `from loan_application`) | LAR row with geography recorded (`hmda.lar_row.recorded`) | Within Reg C required period |
| Annual HMDA submission window opens (`hmda.submission_window_open`) | Final, QC-reviewed annual LAR | LAR submitted (`hmda.lar.submitted`) | Per Reg C calendar (generally March 1); enforced by `hmda.submission.due_at` |

**ALERTS/METRICS:**
- **LAR accuracy.** Keep the LAR QC field error rate below the agency resubmission tolerance.
- **GMI visibility.** Target zero GMI exposures in decision or pricing interfaces.
- **Submission.** Target 100% on-time submission.

---

## FL-07 — Advertising, Accessibility and Marketing Reach {#fl-07-advertising-accessibility-and-marketing-reach}

**WHY (Reg cite):**
- [Reg Z §1026.24(c)–(d)](https://www.ecfr.gov/current/title-12/section-1026.24) requires APR prominence and trigger-term disclosures.
- [42 U.S.C. §3604(c)](https://www.law.cornell.edu/uscode/text/42/3604) and [24 CFR §100.75](https://www.ecfr.gov/current/title-24/section-100.75) prohibit discriminatory housing advertisements.
- [12 CFR §701.31(d)](https://www.ecfr.gov/current/title-12/section-701.31) requires the Equal Housing Lender legend and lobby notice.
- [28 CFR Part 36](https://www.ecfr.gov/current/title-28/part-36) and [24 CFR §100.204](https://www.ecfr.gov/current/title-24/section-100.204) require accessible services and reasonable accommodation.

*Examiner readiness:* this control addresses FFIEC risk factors M1–M7, Checklist §A.1e and Appendix Special Analyses Part C.

**SYSTEM BEHAVIOR:**

*Scope.* Pynthia does not anticipate significant consumer advertising. These controls are nonetheless always on and scale with activity: a single advertisement gets the same review as a campaign. Covered advertising includes:
- print, digital and social advertising;
- direct mail and prescreened offers;
- partner co-branded materials.

*Preflight.* Every advertisement passes preflight before launch. Preflight checks:
- trigger-term disclosures and APR prominence;
- the Equal Housing Lender logo or legend on real-estate advertisements;
- absence of prohibited-basis limitations, code words or exclusionary imagery.

*Targeting screen.* The screen rejects audience definitions that use protected traits or platform proxies such as interest and lookalike segments. It also rejects definitions that exclude geographies with materially higher minority concentration but similar credit characteristics, and distribution through intermediaries known to serve only one group.

*Accessibility.* Digital creative and application flows must pass an accessibility check. Reasonable accommodations, such as alternative formats or assisted application, are available on request in every channel.

*Publication.* Nothing is published without an approved preflight, and every publication is logged.

*Marketing-reach review.* A review runs annually, or on any material program change. It covers:
- media selection;
- geo-targeting;
- prescreen lists and intermediary relationships;
- the share of applicants from prohibited-basis groups compared with the market (M6).

*Digital channel review.* Digital channels receive an accessibility review at launch or material redesign, and at least annually.

[CONTROL NEEDED: periodic verification that the Equal Housing Lender lobby notice is posted at each office making real-estate loans (§701.31(d))]

[CONTROL NEEDED: logging and tracking to resolution of reasonable-accommodation requests from applicants with disabilities (24 CFR §100.204; 28 CFR Part 36)]

*Access.* Advertising approval is restricted to Compliance, and Marketing cannot self-approve.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| New digital channel launches, a channel is materially redesigned, or the annual accessibility review falls due | Channel inventory, accessibility test results against the adopted standard | Accessibility check recorded (`ad.accessibility_check`); findings opened for defects (`finding.opened`) | At launch of new digital channel or material redesign; at least annually |
| Marketing submits an advertisement for preflight (`ad.preflight.submitted`) | Audience definition (`ad.audience_definition`), creative (`ad.creative`), targeting screen inputs (`ad.targeting_screen`) | Targeting screen completed (`ad.targeting_screen.completed`); accessibility check recorded (`ad.accessibility_check`); preflight decision (`ad.preflight.decided`) | Before launch; no publication without approval |
| Approved advertisement is published (`advertising.published`) | Publication details: medium, placement, dates and geography (`advertising.publication`) | Publication logged (`advertising.publication.logged`) | At publication |
| Marketing-reach review completed (`advertising.reach_review.completed`) | Media, geo-targeting, intermediary and applicant-share analysis for the review period | Findings opened for exclusionary reach (`finding.opened`) | Annually or upon material program change; enforced by `advertising.reach.review.due` |

**ALERTS/METRICS:**
- **Preflight.** Target 100% of advertisements with a completed preflight checklist, and zero publications without approval.
- **Reach review.** Target 100% of reach reviews on time.
- **Accessibility.** Alert on accessibility defects open more than 30 days.

---

## FL-08 — LO Compensation and Anti-Steering {#fl-08-lo-compensation-and-anti-steering}

**WHY (Reg cite):**
- [Reg Z §1026.36(d)(1)](https://www.ecfr.gov/current/title-12/section-1026.36#p-1026.36(d)(1)) prohibits loan-originator compensation based on a transaction's terms or proxies for them.
- [§1026.36(e)](https://www.ecfr.gov/current/title-12/section-1026.36#p-1026.36(e)(1)) prohibits steering and defines the loan-options safe harbor.
- ECOA and the FHA prohibit steering on a prohibited basis.

*Examiner readiness:* this control addresses FFIEC risk factors S1–S8, P1 and U8, and Checklist §A.1a (referral standards) and §A.1e (incentives for nontraditional or higher-risk products).

**SYSTEM BEHAVIOR:**

*Compensation plans.* Each loan-originator compensation plan is submitted with a basis analysis (`lo_comp.basis_analysis`) showing that compensation does not vary with rate, fees, product or any proxy. Compliance decides each plan before implementation and reviews it annually.

*Loan options.* Before product selection, the system presents options for each loan type the consumer expressed interest in:
- lowest interest rate;
- lowest total origination points and fees;
- lowest rate without risky features, or lowest total cost.

*Shortfalls.* Where fewer than three eligible options exist, the shortfall reason is recorded and a Compliance waiver must be decided.

*Finalization gate.* Finalization is blocked until the system holds either evidence of option selection or a decided waiver.

*Referrals.* Referrals between channels or products follow objective, documented criteria.

*Steering review.* Compliance reviews product placement by prohibited basis each quarter.

*Access.* Compensation-plan decisions and option waivers are restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Consumer begins product selection (`application.option_selection.started`) | Eligible loan options for the consumer's loan type (`application.options`) | Options presented to the consumer (`application.options.presented`) | Before product selection; gate enforced |
| Fewer than three eligible options are available (`application.option_shortfall.detected`) | Shortfall reason (`policy_finding.failure_reason` `from loan_application`) | Compliance waiver decision (`application.option_waiver.decided`) | Before finalization; waiver required |
| Compensation plan submitted for review (`lo_comp.plan.submitted`) | Basis analysis (`policy_decision.evaluation_basis` `from lo_comp`), plan terms (`lo_comp.plan_terms`) | Compliance plan decision (`lo_comp.plan.decided`) | Before implementation; annual review |
| Application decisioned (`loan_application.decisioned`) | Option selection evidence (`application.option_selection`), waiver where applicable (`application.option_waiver`) | Final action recorded (`application.final_action.recorded`) | At decisioning; blocked without evidence |
| Quarterly steering review completed (`steering_review.completed`) | Product-placement and channel-referral distributions by prohibited basis | Findings opened for unexplained placement differences (`finding.opened`) | Quarterly; enforced by `steering_review.due` |

**ALERTS/METRICS:**
- **Finalization gate.** Target zero finalizations without option evidence or a waiver.
- **Waivers.** Track the waiver rate by loan officer.
- **Steering review.** Target 100% of quarterly steering reviews on time.

---

## FL-09 — Third-Party Fair-Lending Oversight {#fl-09-third-party-fair-lending-oversight}

**WHY (Reg cite):** Under [Reg B §1002.2(l)](https://www.ecfr.gov/current/title-12/section-1002.2#p-1002.2(l)) and [§1002.4(a)](https://www.ecfr.gov/current/title-12/section-1002.4#p-1002.4(a)), the Credit Union is liable for discrimination by third parties involved in its credit decisions when it knew or had reasonable notice of the conduct. [12 CFR §701.31](https://www.ecfr.gov/current/title-12/section-701.31) applies the same standards to credit unions. *Examiner readiness:* this control addresses the FFIEC Part I broker and third-party review, risk factor M3, and Potential Scoping Information §B.2.j (fair-lending requirements imposed on service providers).

**SYSTEM BEHAVIOR:**

*Scope.* This control covers every third party acting for the Credit Union in the credit lifecycle, including:
- brokers and dealers;
- marketing vendors;
- appraisal management companies;
- servicers and collectors.

Program mechanics are set by the Third-Party Risk Policy.

*Due diligence.* Before a contract is executed, fair-lending due diligence reviews the third party's:
- policies and training;
- complaint history;
- marketing practices and geographic reach;
- compensation practices.

*Monthly MI.* Each third party delivers a monthly Fair-Lending MI pack by the 5th business day. The pack covers applications, approvals, pricing, exceptions and complaints. Compliance reviews each pack.

*Escalation.* Missed packs escalate within 2 business days. Identified issues lead to a corrective action plan (CAP) issued within 10 business days. Each relationship receives a fair-lending review annually.

*Access.* CAP issuance and closure are restricted to Third-Party Risk Management with Compliance concurrence.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Third party misses the monthly MI pack deadline | Vendor, period and missed due date | Escalation raised (`escalation.created`) | Within 2 business days of missed deadline |
| MI review or diligence identifies a fair-lending issue at a third party | Vendor MI trends (`policy_evidence.trend` `from vendor`) | CAP issued to the vendor (`vendor.cap.issued`); remediation deadline set (`vendor.remediation.due`) | CAP issued within 10 business days of identification |
| Annual fair-lending review of a third-party relationship falls due | Prior-year MI, CAP history, complaints and contract terms | Annual review completed (`vendor.review.completed`) | Annually; enforced by `vendor.annual.review.due_at` |
| New third-party engagement proposed (`vendor.engagement.proposed`) | Fair-lending due diligence package (`vendor.fl_dd`) | Fair-lending due diligence completed (`vendor.fl_dd.completed`) | Before contract execution |
| Monthly MI pack falls due (`vendor.mi_due_at`) | Fair-Lending MI pack (`vendor.mi_pack`) | MI reviewed (`vendor.mi.reviewed`); findings opened (`finding.opened`) | By 5th business day of month; enforced by `vendor.mi_due_at` |

**ALERTS/METRICS:**
- **MI delivery.** Target at least 95% of MI packs on time.
- **CAPs.** Alert on any CAP open past its remediation date.
- **Diligence coverage.** Target 100% of in-scope third parties with completed fair-lending diligence.

---

## FL-10 — Monitoring, Disparity and Redlining Reviews {#fl-10-monitoring-disparity-and-redlining-reviews}

**WHY (Reg cite):**
- [Reg B §1002.4(a)](https://www.ecfr.gov/current/title-12/section-1002.4#p-1002.4(a)), [42 U.S.C. §3605](https://www.law.cornell.edu/uscode/text/42/3605) and [24 CFR §100.500](https://www.ecfr.gov/current/title-24/section-100.500) prohibit disparate treatment, discriminatory effect and redlining.
- [Reg B §1002.15](https://www.ecfr.gov/current/title-12/section-1002.15) and [24 CFR §100.140](https://www.ecfr.gov/current/title-24/section-100.140) govern the privilege for self-tests.

*Examiner readiness:* this control addresses FFIEC risk factors U1–U3, P4, P6, S3–S6, R1–R12 and M6, Part III.G (redlining), Checklist §A.2 (self-test and self-evaluation) and §B (corrective measures).

**SYSTEM BEHAVIOR:**

*Quarterly disparity analytics.* Analytics runs on the approved lending dataset within 30 days of quarter close. It measures the following by prohibited basis, using GMI, or a documented proxy method for non-HMDA products:
- approval and denial rates within income bands;
- processing times;
- withdrawn and incomplete rates;
- price (rate, fees, rate spread);
- terms;
- exceptions;
- product placement;
- ROV outcomes.

*CAP triggers.* A disparity beyond the Compliance thresholds (`compliance.disparity_thresholds`) opens a CAP within 30 days. **[THRESHOLD NEEDED: Compliance-approved disparity thresholds — metric, comparison groups, statistical-significance and practical-significance tests — for each measure above. This is a pre-exam priority.]**

*Corrective measures.* Each CAP addresses relief for affected applicants (offer of credit, compensation, notice of rights) and changes to policy, training, discipline, outreach, marketing and oversight, per Checklist §B.

*Quarterly Board report.* The report includes the complaint pattern summary from [FL-13](#fl-13-fair-lending-complaint-monitoring).

*Annual redlining review.* The review is completed by the end of Q1 using the geographic lending dataset, following this methodology:
1. **Scope.** The CRA assessment area (`analytics.assessment_area`), the reasonably expected market area, and minority-concentration tracts just outside both.
2. **Distribution.** Census-tract distribution of applications, originations, denials (including denials for insufficient collateral), withdrawals and incompletes. Tracts are grouped by minority-concentration quartile (0–25%, >25–50%, >50–75%, >75%) and by majority concentration (≤50% / >50%).
3. **Peer comparison.** Comparison against HMDA aggregate data for similarly situated lenders in the same markets.
4. **Footprint.** Branch locations, services and hours, and the geographic distribution of marketing.
5. **FFIEC Part III.G six-step comparative analysis:**
   1. identify minority-character areas;
   2. determine whether any are excluded, under-served or less favorably treated;
   3. identify favored non-minority areas;
   4. identify minority areas just outside the footprint;
   5. document and evaluate the explanation for any difference;
   6. evaluate corroborating or contradicting information (comparative file review, third-party input, marketing patterns, peer performance, institutional record).

*Analyst and approval.* Reviews are performed by an analyst independent of lending who produces written conclusions. The CCO approves the conclusions and reports them to the Board.

*Self-tests.* Reviews that create new data (self-tests) are designated and stored as privileged.

*Access.* Analytics datasets are restricted to Analytics and Compliance, and results are not available to decision roles.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual redlining review cycle runs | Geographic lending dataset (`policy_evidence.dataset` `from analytics/geo`) | Redlining review completed with conclusions (`analytics.redlining_review.completed`) | By end of Q1; enforced by `analytics.redlining_due_at` |
| Calendar quarter closes (`analytics.quarter.closed`) | Lending dataset (`policy_evidence.dataset` `from analytics`) | Disparity report completed (`analytics.disparity_report.completed`); CAP opened where thresholds are breached (`analytics.cap.opened`) | Within 30 days of quarter close; enforced by `analytics.disparity_due_at` |
| Disparity exceeds a Compliance threshold (`analytics.threshold.breached`) | Breached metric, affected groups, product and period | CAP opened (`analytics.cap.opened`) | CAP initiated within 30 days of identification |
| Quarterly Board compliance report falls due (`compliance.board.report.due_at`) | Disparity and redlining results, open CAPs, complaint pattern summary | Board report delivered (`compliance.board_report.delivered`) | Quarterly; enforced by `compliance.board.report.due_at` |

**ALERTS/METRICS:**
- **Timeliness.** Target 100% of disparity reports within 30 days and the redlining review by the end of Q1.
- **CAPs.** Alert on any CAP not opened within 30 days of a breach, and on any CAP open longer than 180 days.

---

## FL-11 — Training {#fl-11-training}

**WHY (Reg cite):** [Reg Z §1026.36(f)(3)(iii)](https://www.ecfr.gov/current/title-12/section-1026.36#p-1026.36(f)(3)(iii)) requires periodic training for loan originators. Training also supports the obligations under [Reg B §1002.4](https://www.ecfr.gov/current/title-12/section-1002.4) and [42 U.S.C. §3605](https://www.law.cornell.edu/uscode/text/42/3605). *Examiner readiness:* this control addresses FFIEC risk factor C7 and Checklist §A.1b–c (prohibited bases, Reg B credit-access rules, communicated prohibitions).

**SYSTEM BEHAVIOR:**

*Curricula.* Role-based curricula cover:
- lending, underwriting and pricing staff;
- marketing staff;
- servicing and collections staff;
- valuation staff;
- the Board;
- contractors and third-party staff acting for the Credit Union.

*Content.* Training covers:
- prohibited bases under ECOA and the FHA;
- Reg B inquiry and signature rules;
- the specific discouragement behaviors listed in Checklist §A.1c;
- steering and appraisal bias;
- complaint and discouragement escalation.

*Deadlines.*
- Onboarding training is completed within 30 days of role start.
- Annual training is completed by December 31.
- Refresher training issues within 60 days of a rule or product change.

*Completion tracking.* Completion is tracked in `training.completion_status` against a target of at least 98%. A shortfall opens a finding by January 15, and HR addresses individual non-completion.

*Access.* Curricula and the role matrix are maintained by Compliance with HR.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual training cycle closes with completion below target | Completion coverage (`policy_resource.coverage` `from training`) | Finding opened for the shortfall (`finding.opened`) | By January 15 of following year |
| Employee or contractor starts a covered role (`employee.hired`) | Role (`employee.role`), start date (`policy_party.hired_on` `from training`), role curriculum (`policy_evidence.curriculum` `from training/role`) | Training assigned (`training.assignment.created`); onboarding completed (`training.onboarding.completed`) | Within 30 days of role start; enforced by `training.newhire_due_at` |
| Annual training cycle opens (`training.annual_cycle.opened`) | Current content version (`policy_evidence.revision` `from training`), role matrix (`training.role_matrix`) | Annual training assigned (`training.annual.assigned`); completion recorded (`training.completion.recorded`) | By December 31; enforced by `training.annual_due_at` |
| Rule or product change affecting fair-lending content detected (`training.content_trigger.detected`) | Description of the change and the affected roles | Refresher issued (`training.refresh.issued`) | Within 60 days of change identification |

**ALERTS/METRICS:**
- **Completion.** Target at least 98% annual completion.
- **Onboarding.** Alert on any onboarding assignment open beyond 30 days.
- **Refresher.** Target 100% of refreshers issued within 60 days.

---

## FL-12 — Fair-Lending Record Retention {#fl-12-fair-lending-record-retention}

**WHY (Reg cite):**
- [Reg B §1002.12(b)](https://www.ecfr.gov/current/title-12/section-1002.12#p-1002.12(b)) sets retention periods:
  - 25 months for consumer applications and existing-account adverse actions;
  - 12 months or 60 days for business credit;
  - 25 months for self-tests and prescreened solicitations;
  - extension while an enforcement proceeding or investigation is pending.
- [Reg C §1003.5(a)(1)](https://www.ecfr.gov/current/title-12/section-1003.5#p-1003.5(a)(1)) requires LAR retention.
- [Reg Z §1026.25(c)(2)](https://www.ecfr.gov/current/title-12/section-1026.25#p-1026.25(c)(2)) requires retention of loan-originator compensation records.
- Self-test privilege is governed by [§1002.15](https://www.ecfr.gov/current/title-12/section-1002.15).

*Examiner readiness:* this control addresses FFIEC risk factor C3 (recordkeeping reliability).

**SYSTEM BEHAVIOR:** When action is taken, the system classifies the record (`retention.record_type`) and sets its retention clock:

| Record class | Retention |
|---|---|
| Consumer applications, decisions and existing-account adverse actions | 25 months from the notice of action taken (`aan.issued`) |
| Business credit, applicant revenue ≤$1MM | 12 months |
| Business credit, applicant revenue >$1MM | 60 days, extended to 12 months if the applicant requests reasons or retention within 60 days |
| HMDA LAR and GMI | Reg C period (3 years) |
| Loan-originator compensation records | 3 years |
| Prescreened solicitations | 25 months |
| Self-tests | 25 months, flagged privileged and stored separately from application files |

Litigation and investigation holds extend every period. Legal-hold mechanics (`record.legal_hold_flag`) and disposal (`record.disposed`) are governed exclusively by [SC-02](#sc-02-record-retention-lifecycle-mechanics).

*Access.* Retention-class mapping is write-restricted to Compliance with the Records Management function.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Action taken on a business credit application | Applicant revenue tier (`applicant.business_revenue_tier`) | Retention expiry set to the tier period (`record.retention.expires_at`) | At time of action |
| Action taken on business credit for an applicant with revenue over $1MM | Notice date and any applicant request for reasons or retention received within 60 days | 60-day expiry set, extended to 12 months on request (`record.retention.expires_at`) | At time of action; extended if request received |
| Self-test completed | Self-test designation and privileged storage location | 25-month retention clock set on the privileged self-test record (`record.retention_clock_set`) | At completion |
| Application decisioned (`loan_application.decisioned`) | Record class (`policy_evidence.record_type` `from retention`) | Retention clock set (`record.retention_clock_set`); expiry recorded (`record.retention.expires_at`) | At time of action |

**ALERTS/METRICS:**
- **Clock setting.** Target 100% of action-taken records with a retention clock set the same day.
- **Classification.** Target zero records with an unmapped retention class.

---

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

---

## FL-13 — Fair-Lending Complaint Monitoring {#fl-13-fair-lending-complaint-monitoring}

**WHY (Reg cite):**
- Discrimination complaints are direct evidence of potential violations of [Reg B §1002.4](https://www.ecfr.gov/current/title-12/section-1002.4) and [42 U.S.C. §3605](https://www.law.cornell.edu/uscode/text/42/3605).
- Pattern-or-practice findings are subject to agency referral under [15 U.S.C. §1691e(g)](https://www.law.cornell.edu/uscode/text/15/1691e).
- Unfair treatment may also implicate [12 U.S.C. §5531](https://www.law.cornell.edu/uscode/text/12/5531).

*Examiner readiness:* this control addresses FFIEC risk factors U9, P5, S7 and M7 (each asks whether management monitors discrimination complaints) and R11. It satisfies the Compliance Management Analysis Checklist requirements for documented complaint intake, analysis and response (Appendix §A.1a) and for corrective measures and victim relief (Appendix §B).

**SYSTEM BEHAVIOR:** Compliance operates a standalone fair-lending complaint program with the elements below.

- *Intake and logging.* Complaints from every channel are logged in the centralized complaint log within 1 business day of receipt and acknowledged. Channels include:
  - member-direct;
  - the CFPB portal;
  - NCUA;
  - state regulators;
  - third-party partners;
  - internal staff referrals.

  Each record includes:
  - date received;
  - channel;
  - member or applicant identifier;
  - product type;
  - complaint description;
  - the receiving staff member.

- *Prohibited-basis triage.* Every complaint is screened within 3 business days for fair-lending relevance.
  - It receives a prohibited-basis flag covering the ECOA classes: race, color, religion, national origin, sex, marital status, age, receipt of public-assistance income, and exercise of Consumer Credit Protection Act rights.
  - For real-estate credit, the flag also covers the FHA classes: familial status and disability.
  - Flagged complaints go to Compliance immediately.

- *Compliance review and escalation.* Compliance completes an initial fair-lending assessment within 10 business days of escalation.
  - A complaint that alleges or suggests disparate treatment, discriminatory pricing, inquiry-stage discouragement, redlining or steering is entered in the Fair-Lending Issue Register (`fair_lending.finding_id`).
  - It is rated Low, Medium, High or Potential Pattern.
  - High and Potential Pattern matters go to the CCO within 2 business days of classification and to the Board at the next quarterly cycle.

- *Pattern analysis.* Compliance reviews the complaint log quarterly, segmented by prohibited basis, product type, loan officer, branch and third-party partner.
  - Any cluster of three or more complaints of the same type within a rolling 12-month window triggers a root-cause investigation and a CAP within 30 days of identification.
  - The quarterly [FL-10](#fl-10-monitoring-disparity-and-redlining-reviews) report includes a complaint pattern summary.

- *Remediation tracking.* For every confirmed violation or pattern, Compliance documents and tracks:
  1. re-underwriting or reconsideration of the affected applications;
  2. credit offers or fee refunds where the member suffered quantifiable harm;
  3. corrective action for the responsible staff member, loan officer or third party;
  4. process or system changes to prevent recurrence.

  Remediation is tracked to closure in the Register. Target timelines are set at intake (`fair_lending.remediation.due_at`) and monitored by Compliance monthly.

- *Regulator self-referral.* If Compliance determines that a pattern may constitute a systemic or willful violation of ECOA, the FHA or related statutes, the CCO and Legal assess self-referral obligations.
  - The assessment covers referral to the NCUA and, where applicable, the CFPB or DOJ.
  - It is completed within 30 days of the CCO's determination.
  - It is documented and retained regardless of outcome.

- *Reporting and evidence.* The program produces:
  - a monthly complaint log summary to Compliance management by the 10th;
  - a fair-lending complaint section in the quarterly Board compliance report;
  - an annual fair-lending complaint trend report by January 31, covering year-over-year volume, prohibited-basis distribution, resolution times, remediation outcomes and self-referral activity.

  The required examination artifacts are the Fair-Lending Issue Register, the monthly summaries, the quarterly Board complaint sections and the annual trend reports.

*Access.* The Register is write-restricted to Compliance. Severity classification, CCO escalation and self-referral decisions are restricted to the CCO, with Legal on self-referral.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Month closes and the monthly complaint log summary falls due | Month's complaint log with triage flags, severities and open remediation | Monthly complaint log summary to Compliance management (`complaint.trend.reported`) | By 10th of following month |
| Year closes and the annual fair-lending complaint trend report falls due | Full-year complaint log, Register, remediation outcomes and self-referral records | Annual complaint trend report (`complaint.trend.reported`) | By January 31 of following year |
| Compliance classifies a complaint as High or Potential Pattern | Register entry, severity rating and assessment summary | Escalation to the CCO (`escalation.created`) | Within 2 business days of classification |
| Flagged complaint escalated to Compliance for initial fair-lending assessment | Complaint record, triage flag, related loan file and staff or third-party involvement | Assessment and Register entry with severity appended to the fair-lending record (`fair_lending.record_appended`) | Within 10 business days of escalation; enforced by `complaint.initial.response.due_at` |
| CCO determines a pattern may be systemic or willful | Register entries, pattern analysis and Legal consultation | Documented self-referral assessment appended to the fair-lending record (`fair_lending.record_appended`) | Assessment completed within 30 days of CCO determination; referral per agency requirements |
| Confirmed violation or pattern enters remediation | Remediation plan covering re-underwriting, credit offers or refunds, staff or third-party corrective action, and process changes, with target dates | Remediation closed in the Register with evidence (`fair_lending.remediation.closed`) | Remediation timelines set at intake; monitored monthly |
| Complaint logged (`complaint.logged`) | Complaint record and ECOA/FHA prohibited-basis screening criteria | Prohibited-basis triage result recorded; flagged complaints escalated to Compliance (`complaint.regulator.received`) | Within 3 business days of logging |
| Complaint received through any channel (`complaint.received`) | Channel (`policy_event.channel` `from complaint`), member or applicant (`policy_party.party_id` `from complaint`), complaint description (`policy_finding.narrative` `from complaint`) | Complaint logged (`complaint.logged`); acknowledgment sent (`complaint.acknowledged`) | Within 1 business day of receipt; enforced by `complaint.ack_due_at` |
| Quarterly pattern analysis reported (`complaint.trend.reported`) | Segmented complaint analysis and 12-month cluster detection results | Root-cause remediation opened (`fair_lending.remediation.opened`); CAP opened (`analytics.cap.opened`) | Within 30 days of quarter close; CAP within 30 days of pattern identification |
| Quarterly Board compliance report falls due (`compliance.board.report.due_at`) | Complaint section covering volume, flags, severities, patterns, remediation status and self-referral activity | Board report delivered (`compliance.board_report.delivered`) | Quarterly; enforced by `compliance.board.report.due_at` |

**ALERTS/METRICS:**
- **Timeliness.** Targets are:
  - 100% of complaints logged within 1 business day;
  - 100% triaged within 3 business days;
  - 100% of High and Potential Pattern matters escalated within 2 business days.
- **Remediation.** Alert on any remediation past its target date.
- **Pattern detection.** Alert on any 12-month cluster of three or more same-type complaints without a CAP within 30 days.

---

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer. The owner is accountable for every control in this policy.
- **Approvers:** Patrick Wilson, Chief Compliance Officer.
- **Required participants:**

| Participant | Controls |
|---|---|
| Lending Operations | FL-02 through FL-05, FL-08 |
| Analytics | FL-06, FL-10 |
| Third-Party Risk Management | FL-09 |
| Legal | FL-13 self-referral, SC-02 |
| HR | FL-11 |
| Marketing | FL-07 |

- **Board oversight:** Fair-lending reporting to the Board at least quarterly ([FL-01](#fl-01-prohibited-bases-and-discouragement), [FL-10](#fl-10-monitoring-disparity-and-redlining-reviews), [FL-13](#fl-13-fair-lending-complaint-monitoring)).
- **Review cadence:** Annual, and whenever rules, products or examination findings change materially.
- **Examination reference:** FFIEC Interagency Fair Lending Examination Procedures (`references/FFIEC Fair Lending Exam Procedures.pdf`), including the Appendix §A–B Compliance Management Analysis Checklist.
- **Cross-references (out of scope here):**
  - Lending Policy: underwriting standards and credit policy.
  - Collections Policy: collections operations.
  - Enterprise Risk Management Policy and Model Risk Management Program: scoring-model development and validation.
  - Third-Party Risk Policy: onboarding and oversight mechanics.
  - Privacy Policy.
  - Record Retention Policy: Schedule A and the permanent-record inventory.

## Assumptions & Gaps {#assumptions}

**Vocabulary and system behavior**
- **Engineering vocabulary is provisional.** The following code used in this policy is not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `employee.role`. No new object prefixes or actions were coined.
- **Complaint intake fields.** FL-13 intake requires date received, product type, receiving staff member, prohibited-basis flag and severity. The locked intake event captures only channel, member identifier and description. Engineering must confirm where the remaining fields are captured and that they are retained with the complaint record.
- **Event meanings to confirm.** Two locked events carry meanings their names do not suggest:
  - In FL-13, the triage outcome is emitted on an event whose name suggests receipt of a regulator complaint.
  - In FL-04, appraisal bias flags are emitted on the discouragement-report event.

  Engineering and Compliance should confirm that these events carry the intended payloads.
- **Demographics data in pricing exceptions.** The locked FL-03 pricing-exception request includes an exception demographics summary as an input. This policy assumes that the summary feeds monitoring only and is never displayed to the approver deciding the exception. This must be confirmed in system design.

**Pre-exam priorities**
- **Disparity thresholds are not defined.** FL-10 carries a `[THRESHOLD NEEDED]` placeholder. Compliance must approve CAP-trigger thresholds before the next examination, and no thresholds have been assumed.
- **Proxy methodology.** FL-10 assumes a documented proxy method (for example, a surname-and-geography method) for non-HMDA products. The method is to be approved by Compliance and validated under the Model Risk Management Program.
- **Redlining procedure.** No separate redlining procedure document was provided, so the methodology is summarized in FL-10.

**Controls needed (FFIEC gaps)** — each requires a new control or EVENTS row in a future revision:
- Underwriting exception and credit-score override capture and review (FFIEC U5–U7).
- Reg B §1002.7 signature and joint-intent checks (Checklist §A.1b).
- Verification of the Equal Housing Lender lobby notice (§701.31(d)).
- Tracking of reasonable-accommodation requests (24 CFR §100.204; 28 CFR Part 36).

**Obligations without EVENTS rows** — these are stated in policy text but have no locked EVENTS row:
- Written reasons for business credit applicants with revenue over $1MM (§1002.9(a)(3)(ii)).
- Retention of prescreened-solicitation records.
- Retention of HMDA and loan-originator compensation records.
- The 60-day incompleteness-deadline logic for notices of incompleteness.
- Special purpose credit program governance (§1002.8), which is also not addressed in Patrick's notes.

**Legal, charter and governance assumptions**
- **Charter and supervision.** Pynthia is assumed to be a federally insured credit union subject to 12 CFR §701.31. CFPB supervision applies only if total assets exceed $10 billion.
- **HMDA reporter status** is assumed. If Pynthia is not a reporter in a given year, LAR rows do not apply, but Reg B §1002.13 collection still does.
- **Loan-options definition.** Patrick's "lowest rate, lowest fees, lowest total cost" options are mapped to the Reg Z §1026.36(e)(3) safe harbor. Compliance should confirm that "lowest total cost" is intended as the rate-without-risky-features option, or as an additional option.
- **Internal deadlines.** The following are internal standards with no regulatory deadline:
  - the 15-day ROV deadline;
  - the 30-day self-referral assessment;
  - the 60-day training refresh.
- **Board approval.** The CCO is the only listed approver. Confirm whether Board approval of the policy is required under Pynthia's governance framework.
- **Effective date and next review date** are TBD pending approval.
- **Dated reference.** The FFIEC reference document predates the CFPB's recodification (it cites 12 CFR Part 202 and the OTS). All citations in this policy use the current 12 CFR Part 1002.
