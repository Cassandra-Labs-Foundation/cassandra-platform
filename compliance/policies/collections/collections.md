---
title: Collections Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Collections, Delinquency, Charge-Offs, Forbearance, Complaints, Credit Reporting, Overdrafts, UDAAP]
---

## General Policy Statement {#general-policy-statement}

Pynthia Credit Union recognizes, monitors and controls loan delinquencies and overdrafts, classifies and charges off probable losses on time and consistently, and treats members fairly and lawfully in every collection, forbearance, problem-loan, foreclosure and complaint-handling activity. This policy covers all consumer and small-business credit the credit union originates or services (residential mortgages, home equity and home improvement loans, unsecured installment loans, credit cards, and co-branded or white-label partner programs) and overdraft programs that function as extensions of credit. The timings below are minimum standards: where a product or state rule is stricter, the stricter timing is configured and applies.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Board/ELC delinquency report | Monthly reporting cycle → `collections.board_report.issued` | Monthly | Loans >30 DPD, problem loans, nonaccruals, OREO | [CO-01](#co-01-collections-governance-scope) |
| Material policy breach | Breach identified → `collections.policy_breach.logged` | 5 business days | Breach record | [CO-01](#co-01-collections-governance-scope) |
| Policy review | Annual cycle → `collections.policy_review.completed` | Annually | Policy review record | [CO-01](#co-01-collections-governance-scope) |
| Delinquency engine | Nightly run → `loan.dpd.updated` | Nightly | Updated days past due | [CO-02](#co-02-delinquency-monitoring-early-stage-collections) |
| Courtesy notice | Grace period ends → `loan.delinquency_day_10` | Day 10 standard / Day 15 first-mortgage | Past Due Note | [CO-02](#co-02-delinquency-monitoring-early-stage-collections) |
| Second reminder | Courtesy notice sent, still unpaid → `collections.courtesy_notice.sent` | Day 20 DPD | Reminder notice | [CO-02](#co-02-delinquency-monitoring-early-stage-collections) |
| Right to cure | Loan reaches 30 DPD → `loan.delinquency_day_30` | Within 5 days of 30 DPD | Formal right-to-cure notice | [CO-02](#co-02-delinquency-monitoring-early-stage-collections) |
| Status memo | Loan reaches 60 DPD → `loan.delinquency_day_60` | Within 10 days of 60 DPD | 60-day status memo | [CO-02](#co-02-delinquency-monitoring-early-stage-collections) |
| Substandard classification | Retail loan reaches 90 DPD → `loan.delinquency_day_90` | Month-end at 90 DPD | Risk rating | [CO-03](#co-03-retail-credit-classification-charge-offs) |
| Closed-end charge-off | Loan reaches 120 DPD → `loan.chargeoff_due_closed_end` | Month-end at 120 DPD | Charge-off entry | [CO-03](#co-03-retail-credit-classification-charge-offs) |
| Open-end charge-off | Account reaches 180 DPD → `loan.chargeoff_due_open_end` | Month-end at 180 DPD | Charge-off entry | [CO-03](#co-03-retail-credit-classification-charge-offs) |
| Bankruptcy charge-off | Bankruptcy notice received → `loan.bankruptcy_notice.received` | 60 days of notice | Charge-off entry | [CO-03](#co-03-retail-credit-classification-charge-offs) |
| Fraud charge-off | Fraud confirmed → `loan.fraud.confirmed` | 90 days of confirmation | Charge-off entry | [CO-03](#co-03-retail-credit-classification-charge-offs) |
| Deceased-member charge-off | Loss reasonably estimable → `loan.death_loss_estimable` | Once estimable | Charge-off entry | [CO-03](#co-03-retail-credit-classification-charge-offs) |
| Real estate write-down | Balance exceeds net fair value → `loan.re_writedown` | At 120 DPD closed-end / 180 DPD open-end | Write-down entry | [CO-03](#co-03-retail-credit-classification-charge-offs) |
| Workout decision | Member asks for relief → `loan.workout.requested` | Upon request, within lending authority timelines | Modification decision | [CO-04](#co-04-forbearance-extensions-workouts-tdrs) |
| Interest capitalization or interest-only | Arrangement proposed → `loan.io_capitalization.proposed` | Before implementation | ELC approval | [CO-04](#co-04-forbearance-extensions-workouts-tdrs) |
| DPD reset | Third modified payment received → `loan.modified_payment_3.received` | Upon receipt | Eligibility check | [CO-04](#co-04-forbearance-extensions-workouts-tdrs) |
| TDR review | Quarterly cycle → `tdr.quarterly_review.completed` | Quarterly | TDR review record | [CO-04](#co-04-forbearance-extensions-workouts-tdrs) |
| Contact attempt | Collector attempts contact → `collections.contact.logged` | Real time | Contact gate result | [CO-05](#co-05-consumer-protection-in-collections-communications) |
| Cease-communication request | Request received → `collections.cease_request.received` | 1 business day | Cease flag | [CO-05](#co-05-consumer-protection-in-collections-communications) |
| Attorney representation | Attorney flag set → `member.attorney_flag_set` | 1 business day | Attorney record | [CO-05](#co-05-consumer-protection-in-collections-communications) |
| Template or script review | Template submitted → `collections.template.submitted` | Before use | Compliance approval | [CO-05](#co-05-consumer-protection-in-collections-communications) |
| Regulator complaint, initial | Complaint received → `complaint.regulator.received` | 15 days | Initial response | [CO-06](#co-06-consumer-complaint-intake-resolution) |
| Regulator complaint, final | Investigation completed → `complaint.investigation.completed` | 60 days | Final response | [CO-06](#co-06-consumer-complaint-intake-resolution) |
| Direct complaint, acknowledgment | Complaint received → `complaint.direct.received` | 5 business days | Acknowledgment | [CO-06](#co-06-consumer-complaint-intake-resolution) |
| Direct complaint, resolution | Investigation completed → `complaint.investigation.completed` | 30 days of receipt | Resolution | [CO-06](#co-06-consumer-complaint-intake-resolution) |
| Complaint trends | Reporting cycle → `complaint.trend.reported` | At least quarterly | Trend report | [CO-06](#co-06-consumer-complaint-intake-resolution) |
| Furnishing file | Cycle due → `furnishing.cycle_due_at` | Monthly | Metro 2 file | [CO-07](#co-07-credit-reporting-dispute-handling) |
| Credit-reporting dispute | Dispute received → `furnishing.dispute.received` | 30 days of receipt | Findings and resolution | [CO-07](#co-07-credit-reporting-dispute-handling) |
| Furnishing correction | Correction made → `furnishing.correction.applied` | Next monthly cycle | Corrected tradeline | [CO-07](#co-07-credit-reporting-dispute-handling) |
| Identity-theft dispute | Dispute received → `furnishing.idtheft_dispute.received` | 1 business day | Fraud case | [CO-07](#co-07-credit-reporting-dispute-handling) |
| Nonaccrual | 90 DPD or collection doubtful → `loan.nonaccrual.triggered` | Immediately | Nonaccrual entry | [CO-09](#co-09-problem-loans-nonaccrual-foreclosure-governance) |
| Return to accrual | Sustained performance shown → `loan.accrual.restored` | Upon determination | Accrual restoration record | [CO-09](#co-09-problem-loans-nonaccrual-foreclosure-governance) |
| Problem-loan rating review | Quarterly cycle → `loan.rating_review.completed` | Quarterly | Rating review | [CO-09](#co-09-problem-loans-nonaccrual-foreclosure-governance) |
| Foreclosure decision | Foreclosure proposed → `loan.foreclosure.proposed` | Before initiation | Financial-impact evaluation | [CO-09](#co-09-problem-loans-nonaccrual-foreclosure-governance) |
| Daily overdraft report | Report reviewed → `overdraft.report.reviewed` | Same business day | Reviewed report | [CO-10](#co-10-overdraft-collections-and-fee-waiver-practices) |
| Overdraft fee | Overdraft occurs → `overdraft.fee.logged` | At the overdraft | Fee record | [CO-10](#co-10-overdraft-collections-and-fee-waiver-practices) |
| Recurring overdraft | Pattern detected → `overdraft.recurring_pattern.detected` | Immediately | Referral | [CO-10](#co-10-overdraft-collections-and-fee-waiver-practices) |
| Fee waiver | Waiver requested → `overdraft.waiver.requested` | At request | Documented exception | [CO-10](#co-10-overdraft-collections-and-fee-waiver-practices) |
| Collections-data incident logged | Incident detected → `incident.collections.logged` | Immediately | Incident record | [CO-11](#co-11-collections-data-incident-logging-triage) |
| Incident triage | Incident classified → `incident.classified` | 24 hours of creation | Severity and reportability | [CO-11](#co-11-collections-data-incident-logging-triage) |
| NCUA notification | Reportability determined → `incident.reportability_determination` | 72 hours of determination | NCUA notice | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |
| Member breach notice | Member impact confirmed → `incident.member_impact.confirmed` | Without unreasonable delay | Member notice | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |

## CO-01 — Collections Governance & Scope {#co-01-collections-governance-scope}

**WHY (Reg cite):** [12 CFR §741.3(b)](https://www.ecfr.gov/current/title-12/section-741.3#p-741.3(b)) makes sound written lending policies a condition of share insurance, and [12 CFR Part 741, Appendix B](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20B%20to%20Part%20741) calls for written workout and nonaccrual policies with management and Board oversight.

**SYSTEM BEHAVIOR:** One policy configuration object defines covered products, channels and three-lines ownership, and every collections workflow is bound to the active policy version. A workflow with no active version does not run. The Board or Executive Loan Committee (ELC) receives a report at least monthly on loans more than 30 DPD, problem loans, nonaccruals and OREO. The policy is reviewed at least annually, and a material breach is logged with its control, description and owner. The policy configuration is write-restricted to the Chief Compliance Officer (CCO); other participants have read access.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Policy version approved for use (`collections.policy_version.activated`) | Policy version (`policy_evidence.revision` `from collections`), approver (`policy_party.approver_id` `from policy`), effective date (`policy_resource.effective_on` `from policy`), ownership registry (`policy_evidence.register` `from policy`) | Active policy version bound to workflows (`collections.policy_version.activated`) | At go-live and upon each revision; enforced by `collections.annual.review.due_at` |
| Monthly Board/ELC report issued (`collections.board_report.issued`) | Days past due (`policy_resource.measure_period` `from loan`), nonaccrual loans (`loan.nonaccrual.placed`), real estate write-downs (`loan.re_writedown`), risk ratings (`policy_finding.risk_rating` `from loan`) | Board/ELC collections report (`collections.board_report.issued`) | Monthly; enforced by `collections.board.report.due_at` |
| Material breach identified and logged (`collections.policy_breach.logged`) | Control breached (`breach.control_id`), breach description (`policy_finding.description` `from breach`), breach owner (`policy_party.owner` `from breach`) | Breach log entry (`collections.policy_breach.logged`) | Within 5 business days of identification; enforced by `collections.breach_log_due_at` |
| Annual policy review completed (`collections.policy_review.completed`) | Review record (`collections.policy_review`), policy version (`policy_evidence.revision` `from collections`) | Completed policy review (`collections.policy_review.completed`) | Annually; enforced by `collections.annual.review.due_at` |

**ALERTS/METRICS:** Alert when `collections.board.report.due_at`, `collections.breach_log_due_at` or `collections.annual.review.due_at` passes without its completing event. Target: zero workflows running without an active policy version and zero late breach entries.

## CO-02 — Delinquency Monitoring & Early-Stage Collections {#co-02-delinquency-monitoring-early-stage-collections}

**WHY (Reg cite):** Accurate past-due status and prompt follow-up support the workout and reporting standards in [12 CFR Part 741, Appendix B](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20B%20to%20Part%20741). For covered mortgage loans, [12 CFR §1024.39](https://www.ecfr.gov/current/title-12/section-1024.39) separately requires early-intervention contact with delinquent borrowers. State right-to-cure law sets notice content and longer cure periods where it applies.

**SYSTEM BEHAVIOR:** A nightly engine computes days past due from the contractual due date and applies the grace period: 10 days standard, 15 days for first-mortgage consumer loans. A loan that stays unpaid moves through a courtesy notice, a second reminder, a formal right-to-cure notice and a 60-day status memo covering collectibility and workout options. Right-to-cure content and timing use the product and state parameters set by Legal; a stricter parameter replaces the default. A payment that brings the loan current stops the remaining notices. Every notice is subject to the contact restrictions in [CO-05](#co-05-consumer-protection-in-collections-communications). Past Due Notes are retained for at least one year. Cure parameters are write-restricted to Legal, and days past due cannot be edited by collectors.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Nightly delinquency run updates days past due (`loan.dpd.updated`) | Grace period (`policy_obligation.validity_period` `from loan`), loan (`policy_resource.resource_id` `from loan`), last payment date (`loan.last_payment_date`), product type (`policy_resource.product_type` `from loan`) | Engine run record (`loan.delinquency_engine_run`) and updated days past due (`loan.dpd.updated`) | Nightly; enforced by `loan.days_past_due` |
| Grace period ends unpaid (`loan.delinquency_day_10`) | Approved notice template (`policy_evidence.notice_template` `from collections`), contact details (`policy_party.contact` `from entity`), loan balance (`policy_resource.balance` `from loan`), past-due amount (`loan.past_due_amount`), member (`policy_party.party_id` `from member`) | Courtesy notice (`collections.courtesy_notice.sent`) and retained Past Due Note (`collections.past_due_note.retained`) | Day 10 (standard) / Day 15 (first-mortgage); enforced by `loan.courtesy.notice.due_at` |
| Courtesy notice sent and loan still unpaid (`collections.courtesy_notice.sent`) | Member contact preferences (`member.contact_preferences`) | Second reminder (`collections.second_reminder.sent`) | By day 20 DPD; enforced by `loan.second_reminder_due_at` |
| Loan reaches 30 DPD (`loan.delinquency_day_30`) | Contact details (`policy_party.contact` `from entity`), state and product cure parameters (`legal.cure_parameters`), loan balance (`policy_resource.balance` `from loan`), member (`policy_party.party_id` `from member`) | Formal right-to-cure notice (`collections.right_to_cure.sent`) | Within 5 days of 30 DPD; enforced by `loan.right_to_cure_due_at` |
| Loan reaches 60 DPD (`loan.delinquency_day_60`) | Collectibility assessment (`policy_decision.assessment` `from loan`), workout alternatives (`loan.workout_alternatives`) | 60-day status memo (`collections.status_memo.filed`) | Within 10 days of 60 DPD; enforced by `loan.status_memo_due_at` |

**ALERTS/METRICS:** Alert the same morning if the nightly run is missing or incomplete, and when any notice or memo timer passes unmet. Track roll rates between the 30, 60 and 90 DPD bands. Target: zero missed nightly runs and zero late right-to-cure notices.

## CO-03 — Retail Credit Classification & Charge-Offs {#co-03-retail-credit-classification-charge-offs}

**WHY (Reg cite):** The [Uniform Retail Credit Classification and Account Management Policy, 65 FR 36903](https://www.govinfo.gov/link/fr/65/36903) sets the 90, 120 and 180 DPD standards and the bankruptcy, fraud, death and real estate rules that this control adopts as its internal standard. Timely loss recognition supports the financial-condition and lending-policy requirements of [12 CFR §741.3](https://www.ecfr.gov/current/title-12/section-741.3).

**SYSTEM BEHAVIOR:** Retail loans are classified Substandard at 90 DPD. Closed-end loans are charged off at 120 DPD and open-end accounts at 180 DPD, in each case by the end of the month in which the period ends. Bankruptcy, fraud and death have their own charge-off clocks, and the 120 or 180 DPD charge-off still applies if it falls first. Residential real estate balances above fair value less cost to sell are written down at the 120 or 180 DPD assessment. A loan need not be classified or charged off on delinquency alone when the file documents that it is well secured and in the process of collection, meaning recovery or return to current status is reasonably expected, generally within 90 days. A bankruptcy account may be held open only where the file clearly documents that repayment is likely. First-lien residential loans with loan-to-value of 60% or less are not classified on delinquency alone; junior-lien home equity loans at 90 DPD are classified Substandard at any loan-to-value when the credit union does not hold the senior mortgage. Lawful recovery efforts continue after charge-off. Suspected fraud is also handled under the BSA Policy. Charge-off postings are write-restricted to Finance, and exceptions to Credit Risk.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Retail loan reaches 90 DPD (`loan.delinquency_day_90`) | Collateral value (`policy_resource.collateral_value` `from loan`), loan-to-value (`loan.ltv`), product type (`policy_resource.product_type` `from loan`), well-secured documentation (`loan.well_secured.documented`) | Completed rating review (`loan.rating_review.completed`) and recorded risk rating (`loan.risk_rating`) | Month-end at 90 DPD; enforced by `loan.classification.due_at` |
| Closed-end loan reaches 120 DPD (`loan.chargeoff_due_closed_end`) | Loan balance (`policy_resource.balance` `from loan`), product type (`policy_resource.product_type` `from loan`), well-secured documentation (`loan.well_secured.documented`) | Charge-off posted (`loan.charged_off`) | Month-end at 120 DPD; enforced by `loan.chargeoff_month_end_at` |
| Open-end account reaches 180 DPD (`loan.chargeoff_due_open_end`) | Loan balance (`policy_resource.balance` `from loan`), product type (`policy_resource.product_type` `from loan`), well-secured documentation (`loan.well_secured.documented`) | Charge-off posted (`loan.charged_off`) | Month-end at 180 DPD; enforced by `loan.chargeoff_month_end_at` |
| Bankruptcy notice received (`loan.bankruptcy_notice.received`) | Loan balance (`policy_resource.balance` `from loan`), bankruptcy case number (`policy_decision.case_id` `from loan`) | Charge-off posted (`loan.charged_off`) | Within 60 days of notice; enforced by `loan.bankruptcy.chargeoff.due_at` |
| Fraud confirmed (`loan.fraud.confirmed`) | Loan balance (`policy_resource.balance` `from loan`), loan (`policy_resource.resource_id` `from loan`) | Charge-off posted (`loan.charged_off`) | Within 90 days of confirmation; enforced by `loan.fraud.chargeoff.due_at` |
| Loss on a deceased member's loan becomes reasonably estimable (`loan.death_loss_estimable`) | Death flag (`account.death_flag`), estate claim status (`policy_decision.authority_status` `from loan`), estimated recovery (`loan.estimated_recovery`) | Charge-off posted (`loan.charged_off`) | Once loss is reasonably estimable; no fixed calendar deadline |
| Real estate loan balance exceeds net fair value at assessment (`loan.re_writedown`) | Cost to sell (`collateral.cost_to_sell`), collateral fair value (`policy_resource.fair_value` `from collateral`), loan balance (`policy_resource.balance` `from loan`), loan-to-value (`loan.ltv`) | Write-down booked (`loan.re_writedown.booked`) | At 120 DPD (closed-end) or 180 DPD (open-end) assessment; enforced by `loan.re.valuation.due` |

**ALERTS/METRICS:** Before each month-end close, list every loan past its classification, charge-off or valuation date with no matching posting. Target: zero overdue charge-offs carried past month-end and zero exceptions without well-secured documentation.

## CO-04 — Forbearance, Extensions, Workouts & TDRs {#co-04-forbearance-extensions-workouts-tdrs}

**WHY (Reg cite):** [12 CFR Part 741, Appendix B](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20B%20to%20Part%20741) requires workout policies tied to the borrower's renewed willingness and ability to repay. For covered mortgage loans, [12 CFR §1024.41](https://www.ecfr.gov/current/title-12/section-1024.41) governs loss-mitigation applications, and [12 U.S.C. §5536](https://www.law.cornell.edu/uscode/text/12/5536) prohibits unfair, deceptive or abusive treatment of consumers seeking relief.

**SYSTEM BEHAVIOR:** Hardship forbearance, extensions and modifications are granted only where hardship evidence and repayment capacity support a sustainable schedule. Days past due reset only after defined performance, by default three consecutive modified payments; signing a modification does not reset them. Extensions are capped at three months. Interest capitalization and interest-only arrangements of 3 to 12 months are not implemented until the ELC approves. Active troubled debt restructurings (TDRs) are reviewed quarterly. Modification terms are write-restricted to staff acting within their lending authority, and no one may approve their own proposal.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Member requests a workout, extension or forbearance (`loan.workout.requested`) | Proposed modification (`policy_event.change` `from loan`), hardship evidence (`member.hardship_evidence`), repayment capacity (`member.repayment_capacity`) | Modification decision (`loan.modification.decided`) and modified schedule (`loan.modified_schedule`) | Upon request; decision within lending authority timelines |
| Interest capitalization or interest-only arrangement proposed (`loan.io_capitalization.proposed`) | ELC approval packet (`policy_evidence.review_packet` `from elc`), interest-only term (`loan.io_term_months`), repayment capacity (`member.repayment_capacity`) | ELC approval (`elc.modification.approved`) | Prior to implementation; ELC approval required |
| Third consecutive modified payment received (`loan.modified_payment_3.received`) | Loan (`policy_resource.resource_id` `from loan`), modified schedule (`policy_evidence.schedule` `from loan`) | Reset eligibility check (`loan.dpd_reset_eligibility_check`) and, if met, days-past-due reset (`loan.dpd_reset`) | Upon receipt of third payment |
| Quarterly TDR review completed (`tdr.quarterly_review.completed`) | Days past due (`policy_resource.measure_period` `from loan`), modified schedule (`policy_evidence.schedule` `from loan`), repayment capacity (`member.repayment_capacity`) | TDR review record (`tdr.quarterly_review.completed`) | Quarterly; enforced by `tdr.quarterly.review.due` |

**ALERTS/METRICS:** Alert on any days-past-due reset without a passed eligibility check, any extension over three months, and any capitalization or interest-only arrangement without `elc.modification.approved`. Track re-default within 12 months of modification. Target: zero for each alert.

## CO-05 — Consumer Protection in Collections Communications {#co-05-consumer-protection-in-collections-communications}

**WHY (Reg cite):** Regulation F limits contact times and places, contact with represented consumers and contact after a cease request ([12 CFR §1006.6](https://www.ecfr.gov/current/title-12/section-1006.6)), call frequency and harassment ([§1006.14](https://www.ecfr.gov/current/title-12/section-1006.14)), false statements ([§1006.18](https://www.ecfr.gov/current/title-12/section-1006.18)) and suits on time-barred debt ([§1006.26](https://www.ecfr.gov/current/title-12/section-1006.26)). It binds third-party debt collectors, and the credit union adopts it as the internal standard for its own collections. [12 U.S.C. §5531](https://www.law.cornell.edu/uscode/text/12/5531) and [§5536](https://www.law.cornell.edu/uscode/text/12/5536) apply to the credit union's conduct directly.

**SYSTEM BEHAVIOR:** Every contact attempt passes a real-time gate that checks the member's local time, contact frequency, and do-not-call, attorney and cease-communication restrictions; a failed or unavailable check blocks the contact. Calls are allowed only from 8 a.m. to 9 p.m. in the member's local time, with no more than seven attempts per debt in seven days and none within seven days after a phone conversation about that debt. When a cease request arrives, contact that may be affected is suppressed at once. The member-level cease flag is set within one business day and only after the debtor it applies to is confirmed; until then the suppression stays in place. Direct contact is likewise suppressed as soon as attorney representation is indicated, representation is confirmed before counsel is recorded, and contact then goes only to the attorney. Notices the law requires may still be sent after a cease request where Legal confirms the exception. Harassment, threats, obscene language, false credit-information disclosures, and suits or threats of suit on time-barred debt are prohibited. No template or script is used before Compliance approves it. Templates and restriction flags are write-restricted to Compliance, and collectors cannot override the gate.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Collector attempts contact (`collections.contact.logged`) | Contact channel (`policy_event.channel` `from collections`), attempts in the last seven days (`collections.contact_frequency_7d`), gate result (`policy_decision.check_result` `from collections`), attorney contact (`policy_party.contact` `from member`), cease flag (`member.cease_flag_set`), member time zone (`member.timezone`) | Contact log entry (`collections.contact.logged`) and gate outcome, including any block (`collections.contact_gated`) | Real-time at each contact attempt |
| Cease-communication request received (`collections.cease_request.received`) | Cease request (`policy_decision.request` `from collections`), contact channel (`policy_event.channel` `from collections`), member (`policy_party.party_id` `from member`) | Contact suppressed (`collections.contact_gated`) and confirmed cease flag (`member.cease_flag_set`) | Within 1 business day; enforced by `collections.cease.flag.due_at` |
| Attorney representation flagged (`member.attorney_flag_set`) | Attorney contact (`policy_party.contact` `from member`), member (`policy_party.party_id` `from member`) | Attorney of record identified (`collections.attorney.identified`) | Within 1 business day; enforced by `collections.attorney.flag.due_at` |
| Template or script submitted for review (`collections.template.submitted`) | Submitting collector (`policy_party.actor_id` `from collections`), template text (`policy_evidence.notice_template` `from collections`) | Compliance-approved template (`collections.template.approved`) | Prior to use; no fixed calendar deadline |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before member.cease_flag_set** Suppress potentially affected contact. Maintain immediate protection. Confirm debtor before setting cease flag.
- **Before collections.attorney.identified** Suppress affected direct contact. Maintain immediate protection. Confirm representation before flagging counsel.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert immediately on any completed contact with a failed or missing gate result, and when a cease or attorney flag timer is within four business hours of expiry. Track the gate block rate by reason. Target: zero contacts after a cease or attorney restriction and zero uses of unapproved templates.

## CO-06 — Consumer Complaint Intake & Resolution {#co-06-consumer-complaint-intake-resolution}

**WHY (Reg cite):** [12 U.S.C. §5534](https://www.law.cornell.edu/uscode/text/12/5534) sets the federal framework for timely responses to complaints routed through regulators, and the CFPB complaint program expects an initial response in 15 days and a final response within 60. Complaint data is also a primary signal of conduct prohibited by [12 U.S.C. §5536](https://www.law.cornell.edu/uscode/text/12/5536).

**SYSTEM BEHAVIOR:** One platform captures collections complaints from every channel, including those received by partners or third-party collectors. Regulator complaints follow the 15-day initial and 60-day final clocks; direct complaints follow the 5-business-day acknowledgment and 30-day resolution clocks. An earlier regulator portal due date controls. Root cause is tagged provisionally at intake and confirmed by the investigation, and each complaint carries a UDAAP flag that brings it to Compliance. A complaint disputing furnished credit information also follows [CO-07](#co-07-credit-reporting-dispute-handling). Regulator responses and changes to a UDAAP flag are write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Direct complaint received (`complaint.direct.received`) | Intake channel (`policy_event.channel` `from complaint`), member (`policy_party.party_id` `from complaint`), complaint narrative (`policy_finding.narrative` `from complaint`), provisional root cause (`policy_finding.root_cause` `from complaint`), UDAAP flag (`complaint.udaap_flag`) | Complaint record (`complaint.logged`) and acknowledgment (`complaint.acknowledged`) | Acknowledgment within 5 business days; enforced by `complaint.ack_due_at` |
| Regulator complaint received (`complaint.regulator.received`) | Complaint narrative (`policy_finding.narrative` `from complaint`), portal due date (`policy_obligation.followup_date` `from complaint`), regulator (`policy_party.regulator` `from complaint`), UDAAP flag (`complaint.udaap_flag`) | Initial response (`complaint.initial_response.sent`) | Within 15 days; enforced by `complaint.initial.response.due_at` |
| Investigation of a regulator complaint completed (`complaint.investigation.completed`) | Investigation notes (`policy_finding.investigation_notes` `from complaint`), confirmed root cause (`policy_finding.root_cause` `from complaint`), UDAAP flag (`complaint.udaap_flag`) | Final response (`complaint.final_response.sent`) | Within 60 days; enforced by `complaint.final.response.due_at` |
| Investigation of a direct complaint completed (`complaint.investigation.completed`) | Investigation notes (`policy_finding.investigation_notes` `from complaint`), confirmed root cause (`policy_finding.root_cause` `from complaint`), UDAAP flag (`complaint.udaap_flag`) | Complaint resolved (`complaint.resolved`) | Within 30 days of receipt; enforced by `complaint.resolution.due_at` |
| Complaint trend report issued (`complaint.trend.reported`) | Trend summary (`complaint.trend_summary`) | Complaint trend report (`complaint.trend.reported`) | Periodic (at minimum quarterly); enforced by `complaint.trend.review.due` |

**ALERTS/METRICS:** Alert at 80% of each response clock and on any missed clock. Report volume, on-time rate, root cause and UDAAP-flag rate by product and partner. Target: 100% on-time regulator responses.

## CO-07 — Credit Reporting & Dispute Handling {#co-07-credit-reporting-dispute-handling}

**WHY (Reg cite):** [15 U.S.C. §1681s-2](https://www.law.cornell.edu/uscode/text/15/1681s-2) requires furnishers to report accurately, correct errors promptly and investigate disputes. [12 CFR §1022.42](https://www.ecfr.gov/current/title-12/section-1022.42) requires written accuracy and integrity policies, and [12 CFR §1022.43](https://www.ecfr.gov/current/title-12/section-1022.43) governs disputes a consumer sends directly to the furnisher.

**SYSTEM BEHAVIOR:** A Metro 2 file is furnished monthly and its history is kept, so each reported value can be traced. A dispute, whether direct or received through a consumer reporting agency, is investigated and resolved within 30 days of receipt, and the account is reported as disputed while the investigation is open. Any correction goes into the next furnishing batch. An identity-theft dispute is escalated to Fraud within one business day, and information covered by an identity-theft report is not re-furnished unless it is confirmed to be correct. Furnishing data and dispute outcomes are write-restricted to credit-reporting staff; collectors have read access.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Monthly furnishing cycle due (`furnishing.cycle_due_at`) | Corrections identified (`policy_finding.identified` `from furnishing`), transmission record (`policy_event.transmission` `from furnishing`) | Metro 2 file transmitted (`furnishing.file_transmitted`) | Monthly; enforced by `furnishing.cycle_due_at` |
| Credit-reporting dispute received (`furnishing.dispute.received`) | Dispute basis (`policy_decision.grounds` `from dispute`), dispute category (`policy_event.category` `from dispute`), disputed account (`furnishing.disputed_account`), member (`policy_party.party_id` `from member`) | Investigation findings (`dispute.findings`), any correction (`furnishing.correction.applied`) and dispute resolution (`furnishing.dispute.resolved`) | Within 30 days of receipt; enforced by `furnishing.dispute_due_at` |
| Correction applied to furnished data (`furnishing.correction.applied`) | Disputed account (`furnishing.disputed_account`) | Correction included in the furnishing batch (`furnishing.correction.applied`) | Next monthly furnishing cycle; enforced by `furnishing.cycle_due_at` |
| Identity-theft dispute received (`furnishing.idtheft_dispute.received`) | Identity-theft report (`policy_evidence.report` `from dispute`), disputed account (`furnishing.disputed_account`), member (`policy_party.party_id` `from member`) | Fraud case opened (`fraud.idtheft_case.opened`) | Within 1 business day of receipt; no registered timer — internal SLA |

**ALERTS/METRICS:** Alert at day 20 and day 25 of an open dispute, when the monthly file is late or rejected, and when a correction misses its next batch. Track the dispute rate and the share of disputes that end in a correction. Target: zero disputes open past 30 days.

## CO-09 — Problem Loans, Nonaccrual & Foreclosure Governance {#co-09-problem-loans-nonaccrual-foreclosure-governance}

**WHY (Reg cite):** [12 CFR Part 741, Appendix B](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-741/appendix-Appendix%20B%20to%20Part%20741) sets nonaccrual and return-to-accrual standards. For covered mortgage loans, [12 CFR §1024.41(f)](https://www.ecfr.gov/current/title-12/section-1024.41#p-1024.41(f)) generally bars the first foreclosure notice or filing until the loan is more than 120 days delinquent and restricts filing while a complete loss-mitigation application is pending.

**SYSTEM BEHAVIOR:** Loans carry a risk rating of Pass, Watch, Substandard, Doubtful or Loss, and Watch, Substandard and Doubtful ratings are reviewed quarterly. A loan goes on nonaccrual at 90 DPD or more, or earlier when full collection is doubtful, and accrued but uncollected interest is reversed. Accrual resumes only on documented repayment evidence and a determination of sustained performance; a days-past-due reset under [CO-04](#co-04-forbearance-extensions-workouts-tdrs) does not restore accrual by itself. Foreclosure is not initiated until a financial-impact evaluation is complete and both the CCO and the President approve, and approval does not shorten any federal or state waiting period. Detailed OREO valuation and disposition follow the separate OREO guidelines. Risk ratings and accrual status are write-restricted to Credit Risk and Finance; foreclosure approval is restricted to the CCO and the President.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Loan reaches 90 DPD or full collection becomes doubtful (`loan.nonaccrual.triggered`) | Accrued interest (`policy_resource.accrued_interest` `from loan`), collectibility assessment (`policy_decision.assessment` `from loan`), days past due (`policy_resource.measure_period` `from loan`), loan (`policy_resource.resource_id` `from loan`) | Nonaccrual trigger record (`loan.nonaccrual.triggered`) and nonaccrual status with interest reversed (`loan.nonaccrual.placed`) | Immediately upon 90 DPD or doubtful determination; enforced by `loan.nonaccrual_due_at` |
| Sustained performance determined and accrual restored (`loan.accrual.restored`) | Collectibility assessment (`policy_decision.assessment` `from loan`), repayment evidence (`loan.repayment_evidence`) | Accrual restoration record (`loan.accrual.restored`) | Upon determination of sustained performance |
| Quarterly rating review completed (`loan.rating_review.completed`) | Collectibility assessment (`policy_decision.assessment` `from loan`), days past due (`policy_resource.measure_period` `from loan`), modified schedule (`policy_evidence.schedule` `from loan`), current risk rating (`policy_finding.risk_rating` `from loan`) | Rating review record (`loan.rating_review.completed`) | Quarterly; enforced by `loan.rating.review.due_at` |
| Foreclosure proposed (`loan.foreclosure.proposed`) | Legal foreclosure checklist (`policy_evidence.checklist` `from legal`), financial-impact evaluation (`policy_decision.assessment` `from loan/foreclosure`) | CCO and President approval (`loan.foreclosure.approved`) | Prior to foreclosure initiation; no fixed calendar deadline |

**ALERTS/METRICS:** Alert daily on any loan at 90 DPD or more still accruing, on any rating review past `loan.rating.review.due_at`, and on any foreclosure activity without `loan.foreclosure.approved`. Target: zero for each.

## CO-10 — Overdraft Collections and Fee Waiver Practices {#co-10-overdraft-collections-and-fee-waiver-practices}

**WHY (Reg cite):** For federal credit unions, [12 CFR §701.21(c)(3)](https://www.ecfr.gov/current/title-12/section-701.21#p-701.21(c)(3)) requires a written overdraft policy before overdrafts are advanced. [12 CFR §1005.17](https://www.ecfr.gov/current/title-12/section-1005.17) bars fees on ATM and one-time debit card overdrafts without the member's opt-in, and [12 U.S.C. §5536](https://www.law.cornell.edu/uscode/text/12/5536) reaches inconsistent or misleading fee practices.

**SYSTEM BEHAVIOR:** An overdraft is treated as short-term unsecured credit. The daily overdraft report is reviewed the same business day, and paying an overdraft requires approval within the reviewer's lending authority. Fees follow the published schedule consistently and are suppressed, with the suppression recorded, where the schedule or the law does not permit one. A fee waiver is a documented exception with a stated reason; where the member shows a recurring pattern, the CCO approves before the waiver is applied. Recurring overdrafts and use of overdraft to cover payroll are referred, and ongoing payroll coverage is prohibited unless a formal credit facility is in place. The fee schedule is write-restricted to Finance and Compliance, and staff may not waive fees on their own accounts.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Daily overdraft report reviewed (`overdraft.report.reviewed`) | Overdraft amount (`policy_event.amount` `from overdraft`), days outstanding (`policy_resource.measure_period` `from overdraft`), fee schedule (`overdraft.fee_schedule`), occurrence count (`policy_event.count` `from overdraft`), payroll-coverage flag (`overdraft.payroll_coverage_flag`) | Reviewed report (`overdraft.report.reviewed`) and any referral (`overdraft.referral.issued`) | Same business day; enforced by `overdraft.review.due_at` |
| Overdraft fee assessed or suppressed (`overdraft.fee.logged`) | Suppression status (`fee.overdraft.suppressed`), fee schedule (`overdraft.fee_schedule`) | Fee record (`overdraft.fee.logged`) and any suppression (`fee.overdraft.suppressed`) | At time of overdraft event |
| Recurring overdraft or payroll pattern detected (`overdraft.recurring_pattern.detected`) | Occurrence count (`policy_event.count` `from overdraft`), payroll-coverage flag (`overdraft.payroll_coverage_flag`), recurring pattern (`policy_finding.pattern` `from overdraft`) | Referral (`overdraft.referral.issued`) | Immediately upon pattern detection |
| Fee waiver requested (`overdraft.waiver.requested`) | Member (`policy_party.party_id` `from member`), occurrence count (`policy_event.count` `from overdraft`), recurring pattern (`policy_finding.pattern` `from overdraft`), waiver reason (`policy_decision.exception_reason` `from overdraft`) | Approved waiver exception (`overdraft.waiver.approved`) | At time of request; CCO approval for recurring patterns before waiver is applied |

**ALERTS/METRICS:** Alert at close of business if the daily report is unreviewed, and on any recurring-pattern waiver applied without CCO approval. Track waiver rates by branch, employee and member segment to detect inconsistent treatment. Target: zero unreviewed reports and zero undocumented waivers.

## CO-11 — Collections-Data Incident Logging & Triage {#co-11-collections-data-incident-logging-triage}

**WHY (Reg cite):** [12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0) requires a written security program that protects member records and responds to unauthorized access. [12 CFR Part 748, Appendix B](https://www.ecfr.gov/current/title-12/chapter-VII/subchapter-A/part-748/appendix-Appendix%20B%20to%20Part%20748) calls for assessing the nature and scope of an incident and the member information involved.

**SYSTEM BEHAVIOR:** Any incident affecting collections data, including one at a collector, partner or vendor, is logged as soon as it is detected, with its source, description and data scope. It is triaged within 24 hours of creation to set severity, initial scope, member impact and reportability. The result feeds the reportability determination in [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification), which governs NCUA and member notification. Triage does not wait for a complete investigation; new facts lead to reclassification. Containment and response follow the Information Security Policy. Incident records are write-restricted to IT/Security and Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Collections-data incident detected and logged (`incident.collections.logged`) | Collections-data indicator (`incident.collections`), data scope (`incident.data_scope`), incident description (`policy_finding.description` `from incident`), detection source (`policy_finding.source` `from incident`) | Incident record (`incident.created`) | Immediately upon detection |
| Incident triaged and classified (`incident.classified`) | Member impact (`policy_finding.description_of_impact` `from incident`), reportability assessment (`policy_decision.assessment` `from incident`), initial scope (`incident.scope_initial`), severity (`policy_finding.severity` `from incident`) | Incident classification (`incident.classified`) and reportability determination (`incident.reportability_determination`) | Within 24 hours of incident creation; enforced by `incident.triage.due_at` |

**ALERTS/METRICS:** Alert at 12 and 20 hours when an incident has no classification. Track the time from detection to logging and from logging to classification. Target: 100% of collections-data incidents classified within 24 hours.

## SC-01 — NCUA Reportable Cyber-Incident & Member Notification {#sc-01-ncua-reportable-cyber-incident-member-notification}

**WHY (Reg cite):** [NCUA 12 CFR Part 748 §748.1(c)](https://www.ecfr.gov/current/title-12/part-748) requires credit unions to notify NCUA within 72 hours of determining a reportable cyber incident. [NCUA 12 CFR Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748) requires a member notification program for unauthorized access to sensitive member information.

**SYSTEM BEHAVIOR:** Once a reportable cyber incident is determined, NCUA notification must be sent within 72 hours of that determination. Member notice is sent without unreasonable delay per Appendix B criteria once misuse of member information is determined likely. The reportability determination and the NCUA-notification field are write-restricted to the CCO/Compliance-Legal. An incident determined non-reportable is documented with rationale and triggers no NCUA notice.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Reportable cyber incident determined (`incident.reportability_determination`) | Reportability rationale (`policy_decision.risk_reason` `from incident`), NCUA notice due (`policy_obligation.deadline_at` `from incident`) | NCUA notification sent (`incident.ncua.notified`) | 72 hours of determination (enforced by `incident.ncua.notice.due_at`) |
| Member impact confirmed (`incident.member_impact.confirmed`) | Member impact summary (`policy_finding.description_of_impact` `from incident`), notice template (`policy_evidence.notice_template` `from incident`) | Member notices sent (`incident.member_notices.sent`) | Without unreasonable delay per Appendix B (enforced by `incident.notification_due_at`) |

**ALERTS/METRICS:** Alert fires when `incident.ncua.notice.due_at` is within 12 hours without an `incident.ncua.notified` event; alert fires when member notice is overdue per `incident.notification_due_at`. Target: 100% of reportable incidents notified to NCUA within 72 hours; zero member-notice SLA breaches.

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer, who centrally governs every control in this policy.
- **Approver:** Patrick Wilson, Chief Compliance Officer.
- **Required participants:** Collections Operations, Credit Risk, Legal, IT/Security, Finance and the Executive Loan Committee.
- **Review cadence:** set in [CO-01](#co-01-collections-governance-scope), and sooner on a material change in law, product or examination findings.
- **Related policies:** Lending; Fair Lending; BSA; Information Security; Privacy; Third-Party Risk; Record Retention; and the separate OREO guidelines. Each governs its own subject, which is outside this policy's scope.

| Role | Name | Signature | Date |
|---|---|---|---|
| Owner and Approver, Chief Compliance Officer | Patrick Wilson | ____________________ | ____________________ |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **NCUA clock start.** The policy inputs start the 72 hours at reasonable belief that a reportable cyber incident occurred, as does [12 CFR §748.1(c)](https://www.ecfr.gov/current/title-12/section-748.1#p-748.1(c)). The shared SC-01 text starts it at determination, which could be later. Until the shared control is corrected across all policies that use it, Compliance should count from reasonable belief.
- **Version and dates.** No version or effective date was supplied. Version 1.0 and the dates shown are drafting placeholders to confirm at sign-off.
- **Single approver.** The policy owner is also its only named approver. Confirm whether the Board or the ELC must approve this policy.
- **Charter type.** The inputs do not say whether the charter is federal or state. Part 741 and Part 748 are assumed to apply as conditions of federal insurance; §701.21(c)(3) needs confirmation.
- **Control numbering.** CO-08 is not in the published control inventory. The number is left unused; its likely subject, incident reporting, is covered by CO-11 and SC-01.
- **Regulation F.** The calling hours and the seven-in-seven frequency limits come from Regulation F because the inputs gave no numbers. Confirm their use for first-party collections and whether stricter state limits apply.
- **Small-business credit.** Regulation F, UDAAP and FCRA protections are written mainly for consumers. Confirm which apply to small-business borrowers as an internal standard.
- **Retail classification standard.** Confirm that management formally adopts the uniform retail policy, which was issued by the federal banking agencies, and whether NCUA guidance calls for anything different.
- **Fraud charge-off start.** The uniform retail policy counts 90 days from discovery of fraud; this policy counts from confirmation. Confirm the later start is acceptable.
- **Loan-to-value threshold.** The 60% residential threshold was a bracketed default in the reference policy. Credit Risk must confirm it.
- **Charge-off approval.** The reference policy calls for Board consultation on each charge-off. This policy assumes charge-offs post automatically and reach the Board through the monthly report.
- **Right-to-cure timing.** The notice is due within 5 days of 30 DPD, earlier than the reference policy's 60 days. Legal must confirm the timing satisfies each state and still needs to supply the product and state parameters.
- **Mortgage servicing rules.** The inputs did not name Regulation X. Confirm small-servicer status and whether early-intervention, loss-mitigation and error-resolution duties under [12 CFR §1024.35](https://www.ecfr.gov/current/title-12/section-1024.35) need their own controls. The published rows do not track them.
- **Bankruptcy stay.** The published contact row does not list bankruptcy status as an input, although [11 U.S.C. §362](https://www.law.cornell.edu/uscode/text/11/362) generally halts collection once a petition is filed. Confirm that the contact gate result covers it.
- **Do-not-call status.** No separate do-not-call field is listed for the contact row. It is assumed to be part of the contact gate result.
- **Attorney flag order.** The published row starts when the attorney flag is already set, while the related check requires representation to be confirmed before counsel is flagged. This policy treats the first flag as protective and the attorney record as confirmed. Engineering should confirm.
- **Servicemember protections.** The inputs are silent on the Servicemembers Civil Relief Act. Confirm how military status is checked before default judgment, repossession or foreclosure ([50 U.S.C. §3931](https://www.law.cornell.edu/uscode/text/50/3931), [§3952](https://www.law.cornell.edu/uscode/text/50/3952), [§3953](https://www.law.cornell.edu/uscode/text/50/3953)).
- **Performance periods.** Three modified payments reset days past due, but Part 741, Appendix B looks to a longer period, generally six consecutive payments, before a restructured loan returns to accrual. Finance should define "sustained performance" on that basis.
- **Nonaccrual exception.** Appendix B allows continued accrual on certain well-secured loans in the process of collection. The inputs did not adopt that exception, so none is given here.
- **TDR terminology.** Current accounting standards have largely replaced TDR accounting. "TDR" is kept as an internal label; Finance should confirm the reporting treatment.
- **Extension and re-aging limits.** The inputs cap the length of an extension but not how often a loan may be extended or re-aged. Credit Risk should set limits.
- **Regulator complaint clocks.** The 15-day and 60-day periods are assumed to run from receipt of the complaint.
- **Negative-information notice.** FCRA requires financial institutions to notify customers about furnishing negative information. The inputs and published rows do not cover this; confirm where it is handled.
- **Overdraft program terms.** The inputs do not set a total overdraft cap, a repayment time limit or an overdraft charge-off date. Interagency guidance ([70 FR 9127](https://www.govinfo.gov/link/fr/70/9127)) generally expects charge-off within 60 days. Confirm these terms and how opt-in status reaches the fee decision.
- **Recurring pattern.** No count or time window defines a recurring overdraft. The CCO should set one.
- **Past Due Note retention.** One year is a floor. The Record Retention Policy, or Regulation F where a third-party collector is involved, may require longer.
- **Access restrictions and alert thresholds.** Write-access owners and alert thresholds not stated in the inputs are proposed minimums for the control owners to confirm.
