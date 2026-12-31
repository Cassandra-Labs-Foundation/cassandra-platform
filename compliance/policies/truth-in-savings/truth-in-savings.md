---
title: Truth in Savings Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: draft
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Truth in Savings, Regulation DD, Deposit Disclosures, Advertising, Overdraft]
---

# Truth in Savings Policy

## General Policy Statement {#general-policy-statement}

Pynthia Credit Union gives consumers accurate, clear and conspicuous deposit-account terms in a form they can keep, before they rely on them. This policy covers every deposit account offered to consumers, every delivery channel (paper, electronic and in-person), all deposit advertising, and overdraft-related disclosures. It binds every employee who opens accounts, calculates interest, prepares disclosures or creates advertising. The credit union follows the Truth in Savings Act ([12 USC §4301 et seq.](https://www.law.cornell.edu/uscode/text/12/chapter-44)) and holds itself to [Regulation DD, 12 CFR Part 1030](https://www.ecfr.gov/current/title-12/part-1030). Because Regulation DD excludes credit unions from its own coverage ([§1030.1(c)](https://www.ecfr.gov/current/title-12/section-1030.1#p-1030.1(c))), it is adopted here as an internal standard, and each control also cites its counterpart in the NCUA rule, [12 CFR Part 707](https://www.ecfr.gov/current/title-12/part-707). "Interest" includes dividends paid on share accounts.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| New disclosure template | Template approved and published → `disclosure.template.published` | Before any account opening or service delivery using it | [§1030.3](https://www.ecfr.gov/current/title-12/section-1030.3) | [TIS-01](#tis-01-disclosure-standards) |
| Account opening, disclosure given before opening | Account record created → `account.created` | Before account opens | [§1030.4(b)](https://www.ecfr.gov/current/title-12/section-1030.4#p-1030.4(b)) | [TIS-02](#tis-02-pre-opening-account-disclosures) |
| Account opening, consumer not present | Account record created → `account.created` | 10 business days after account creation | [§1030.4(a)(1)](https://www.ecfr.gov/current/title-12/section-1030.4#p-1030.4(a)(1)) | [TIS-02](#tis-02-pre-opening-account-disclosures) |
| Disclosure could not be delivered | Delivery fails → `member.delivery.failed` | Same business day | [§1030.4(a)(1)](https://www.ecfr.gov/current/title-12/section-1030.4#p-1030.4(a)(1)) | [TIS-02](#tis-02-pre-opening-account-disclosures) |
| Adverse change in terms | Change approved → `disclosure.change_in_terms.approved` | ≥ 30 calendar days before effective date | [§1030.5(a)](https://www.ecfr.gov/current/title-12/section-1030.5#p-1030.5(a)) | [TIS-03](#tis-03-change-in-terms-disclosures) |
| Time-account maturity | Maturity window opens → `account.maturity_window.opened` | ≥ 30 calendar days before maturity | [§1030.5(b)](https://www.ecfr.gov/current/title-12/section-1030.5#p-1030.5(b)), [§1030.5(d)](https://www.ecfr.gov/current/title-12/section-1030.5#p-1030.5(d)) | [TIS-04](#tis-04-maturity-notices) |
| Periodic statement | Statement cycle closes → `statement.cycle.closed` | With each periodic statement | [§1030.6](https://www.ecfr.gov/current/title-12/section-1030.6), [§1030.11(a)](https://www.ecfr.gov/current/title-12/section-1030.11#p-1030.11(a)) | [TIS-05](#tis-05-periodic-statement-disclosures), [TIS-08](#tis-08-overdraft-service-disclosures) |
| Interest accrual | Accrual run completes → `interest.accrual_run.completed` | Daily | [§1030.7](https://www.ecfr.gov/current/title-12/section-1030.7) | [TIS-06](#tis-06-interest-calculation) |
| Deposit advertisement | Review requested → `advertising.review.requested` | Before publication (internal: 3 business days from submission) | [§1030.8](https://www.ecfr.gov/current/title-12/section-1030.8) | [TIS-07](#tis-07-advertising-review) |
| Automated balance inquiry | Consumer asks for balance → `balance.inquiry.received` | At time of inquiry | [§1030.11(c)](https://www.ecfr.gov/current/title-12/section-1030.11#p-1030.11(c)) | [TIS-08](#tis-08-overdraft-service-disclosures) |
| Compliance evidence | Disclosure delivered or required action taken (uncoded) | Retain at least 2 years | [§1030.9(c)](https://www.ecfr.gov/current/title-12/section-1030.9#p-1030.9(c)) | [TIS-09](#tis-09-recordkeeping) |
| Disclosure error | Error detected → `disclosure.error.detected` | Escalate to CCO within 2 business days | Internal standard | [TIS-10](#tis-10-training-monitoring-and-error-escalation) |
| Compliance monitoring | Review completed → `monitoring.review.completed` | Quarterly (internal: 15 business days after quarter close) | Internal standard | [TIS-10](#tis-10-training-monitoring-and-error-escalation) |
| Annual training | Training cycle opens → `training.annual_cycle.opened` | Within 30 days of cycle open | Internal standard | [TIS-10](#tis-10-training-monitoring-and-error-escalation) |

## TIS-01 — Disclosure Standards {#tis-01-disclosure-standards}

- **WHY (Reg cite):** Disclosures must be clear and conspicuous, in writing, in a form the consumer may keep, and must reflect the account's legal obligation: [§1030.3(a)](https://www.ecfr.gov/current/title-12/section-1030.3#p-1030.3(a)) and [§1030.3(b)](https://www.ecfr.gov/current/title-12/section-1030.3#p-1030.3(b)); NCUA counterpart [§707.3](https://www.ecfr.gov/current/title-12/section-707.3). Electronic delivery in place of paper relies on consumer consent under [15 USC §7001(c)](https://www.law.cornell.edu/uscode/text/15/7001).
- **SYSTEM BEHAVIOR:** Each disclosure is generated from an approved template and the current product contract, so the stated rate, APY and terms match what the credit union is bound to pay. A template cannot be used until the CCO's approval is on file. Disclosures are in plain English, and any disclosure in another language must also be available in English on request. Paper and in-person copies are always available; electronic delivery is used only when E-SIGN consent is recorded, and otherwise the disclosure goes on paper. APY and APY earned are rounded to the nearest one-hundredth of a percentage point. An employee who quotes a rate orally states the APY; the interest rate may be added, but no other rate. Template publication is write-restricted to Compliance.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | A disclosure document is generated (uncoded) | APY (`product.apy`), contract version in force (`policy_evidence.revision` `from product`), interest rate (`product.interest_rate`) | Disclosure matched to the contract (`disclosure.recorded`) | Synchronously at generation |
  | A disclosure template is approved and published (`disclosure.template.published`) | Approval on file (`policy_decision.decision_id` `from advertising`), medium (`policy_evidence.medium` `from advertising`), template (`policy_evidence.template_id` `from disclosure`), products covered (`policy_evidence.operating_scope` `from template`) | Approved template available for use (`disclosure.template.published`) | Before any account opening or service delivery using the new template |
  | E-SIGN consent is recorded (`privacy.esign_consent.recorded`) | Consent (`policy_decision.consent` `from entity`), delivery channel (`policy_event.channel` `from member`), member (`policy_party.party_id` `from member`) | Disclosure delivered in the consented channel (`disclosure.account_opening.delivered`) | At point of disclosure generation |

- **ALERTS/METRICS:** Target zero disclosures whose rate, APY or terms differ from the product contract, and zero electronic deliveries without recorded consent. Alert on any use of an unapproved template.

## TIS-02 — Pre-Opening Account Disclosures {#tis-02-pre-opening-account-disclosures}

- **WHY (Reg cite):** Account disclosures must be delivered before an account is opened or a service is provided, whichever is earlier, with a limited mail-or-deliver window when the consumer is not present: [§1030.4(a)(1)](https://www.ecfr.gov/current/title-12/section-1030.4#p-1030.4(a)(1)). Required content is in [§1030.4(b)](https://www.ecfr.gov/current/title-12/section-1030.4#p-1030.4(b)); NCUA counterpart [§707.4](https://www.ecfr.gov/current/title-12/section-707.4).
- **SYSTEM BEHAVIOR:** Creating the account record starts disclosure; the account stays unopened until the disclosure is delivered. The disclosure states the APY and interest rate, compounding and crediting, minimum-balance requirements, balance computation method, when interest begins to accrue, fees, transaction limitations, and, where they apply, time-account features and bonuses. The 10-business-day path applies only when a consumer who is not present opens by a non-electronic means such as mail or telephone. A consumer who opens online or in the app gets the disclosure before opening, even though not physically present. A failed delivery is treated as a disclosure error and follows [TIS-10](#tis-10-training-monitoring-and-error-escalation). Front-line staff may deliver disclosures but cannot edit their terms or release the opening gate.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | An account record is created and the disclosure is due before opening (`account.created`) | Account type (`account.account_type`), opening channel (`policy_event.channel` `from account`), transaction limitations (`policy_obligation.restriction` `from account`), template (`policy_evidence.template_id` `from disclosure`), E-SIGN consent (`policy_decision.consent` `from entity`), member (`policy_party.party_id` `from member`), APY (`product.apy`), compounding and crediting terms (`product.interest_config`), interest rate (`product.interest_rate`) | Account disclosure delivered (`disclosure.account_opening.delivered`) | Before account opens (synchronous gate) |
  | An account record is created for a consumer who is not present (`account.created`) | Mailing address: city (`address.city`), street (`address.line1`), postal code (`address.postal_code`), state (`policy_party.geographic_area` `from address`) | Account disclosure mailed or delivered (`disclosure.account_opening.delivered`) and delivery deadline set (`disclosure.account_opening_due_at`) | Within 10 business days of account creation `disclosure.account_opening_due_at` |
  | Delivery of a disclosure fails (`member.delivery.failed`) | Account (`policy_resource.resource_id` `from account`), failure reason (`policy_finding.failure_reason` `from member`), member (`policy_party.party_id` `from member`) | Disclosure error record (`disclosure.error.detected`) | Same business day as failure detected |

- **ALERTS/METRICS:** Target zero accounts opened without a delivered disclosure on the pre-opening path. Alert at business day 7 on any undelivered not-present disclosure, and track failed deliveries by channel.

## TIS-03 — Change-in-Terms Disclosures {#tis-03-change-in-terms-disclosures}

- **WHY (Reg cite):** Advance notice, including the effective date, must be mailed or delivered at least 30 calendar days before a change that may reduce the APY or adversely affect the consumer: [§1030.5(a)(1)](https://www.ecfr.gov/current/title-12/section-1030.5#p-1030.5(a)(1)). Exceptions are in [§1030.5(a)(2)](https://www.ecfr.gov/current/title-12/section-1030.5#p-1030.5(a)(2)); NCUA counterpart [§707.5](https://www.ecfr.gov/current/title-12/section-707.5).
- **SYSTEM BEHAVIOR:** Every proposed change to a disclosed term is classified as adverse, not adverse, or exempt, with the basis recorded. An adverse change sets a notice deadline counted back from the effective date and cannot take effect for an account until its notice has been out for 30 calendar days; if the notice goes late, the effective date moves. No notice is required for variable-rate changes already disclosed as such, check-printing fee changes, or changes to time accounts with a term of one month or less. A change with an uncertain classification is treated as adverse. Classification and approval are write-restricted to Compliance.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | An adverse change in terms is approved (`disclosure.change_in_terms.approved`) | Description of the change (`policy_event.change_description` `from disclosure`), effective date (`policy_resource.effective_on` `from disclosure`), classification basis (`policy_decision.grounds` `from disclosure`), template (`policy_evidence.template_id` `from disclosure`) | Notice deadline set (`disclosure.change_in_terms_due_at`) | Notice must be sent ≥ 30 calendar days before effective date `disclosure.change_in_terms_due_at` |
  | The change-in-terms notice is mailed or delivered (`disclosure.change_in_terms.sent`) | Effective date (`policy_resource.effective_on` `from disclosure`), delivery channel (`policy_event.channel` `from member`) | Notice stating the change and its effective date (`disclosure.change_in_terms.sent`) | ≥ 30 calendar days before effective date |
  | A proposed change is classified (`disclosure.classification.logged`) | Description of the change (`policy_event.change_description` `from disclosure`), classification basis (`policy_decision.grounds` `from disclosure`) | Classification record (`disclosure.classification.logged`) | At time of classification |

- **ALERTS/METRICS:** Target zero adverse changes taking effect with less than 30 calendar days' notice. Alert 5 business days before any notice deadline with unsent notices, and review a sample of not-adverse and exempt classifications each quarter.

## TIS-04 — Maturity Notices {#tis-04-maturity-notices}

- **WHY (Reg cite):** Notices are required before maturity of automatically renewing time accounts longer than one month ([§1030.5(b)](https://www.ecfr.gov/current/title-12/section-1030.5#p-1030.5(b))) and of non-renewing time accounts longer than one year ([§1030.5(d)](https://www.ecfr.gov/current/title-12/section-1030.5#p-1030.5(d))). NCUA counterpart: [§707.5](https://www.ecfr.gov/current/title-12/section-707.5).
- **SYSTEM BEHAVIOR:** The credit union uses one standard for both account groups: the notice is delivered at least 30 calendar days before maturity. Content depends on term and renewal status. Renewing accounts longer than one year receive the full account disclosures for the new term and the maturity date. Renewing accounts longer than one month up to one year may receive a shorter notice covering the maturity dates, the new rate and APY or how to learn them, and any changed terms. Non-renewing accounts longer than one year are told the maturity date and whether interest is paid after maturity. If the new rate is not yet set, the notice says so, gives the date it will be known and a telephone number to call. Renewing accounts of one month or less need no advance notice. Maturity dates and renewal instructions are write-restricted to Deposit Operations.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | A time account reaches its maturity window (uncoded) | Account (`policy_resource.resource_id` `from account`), renewal or payout instruction (`policy_decision.disposition` `from account`) | Maturity window opened (`account.maturity_window.opened`) | At maturity date per account terms |
  | The maturity window opens (`account.maturity_window.opened`) | Account type (`account.account_type`), account (`policy_resource.resource_id` `from account`), maturity date (`account.maturity_date`), renewal or payout instruction (`policy_decision.disposition` `from account`), window length (`policy_obligation.validity_period` `from account`), template (`policy_evidence.template_id` `from disclosure`), delivery channel (`policy_event.channel` `from member`) | Maturity-notice task with its deadline (`account.maturity.notice.due_at`) | Task created at window open; notice must be delivered ≥ 30 calendar days before maturity `account.maturity.notice.due_at` |
  | The maturity notice is sent (`disclosure.maturity_notice.sent`) | Account (`policy_resource.resource_id` `from account`), maturity date (`account.maturity_date`), member (`policy_party.party_id` `from member`) | Maturity notice for the account's term and renewal type (`disclosure.maturity_notice.sent`) | ≥ 30 calendar days before maturity date |

- **ALERTS/METRICS:** Target 100% of covered notices sent at least 30 calendar days before maturity. Alert on any covered account within 35 calendar days of maturity that has no notice sent.

## TIS-05 — Periodic Statement Disclosures {#tis-05-periodic-statement-disclosures}

- **WHY (Reg cite):** When a periodic statement is provided, it must show the APY earned, the amount of interest, fees imposed, and the length of the period: [§1030.6(a)](https://www.ecfr.gov/current/title-12/section-1030.6#p-1030.6(a)); NCUA counterpart [§707.6](https://www.ecfr.gov/current/title-12/section-707.6).
- **SYSTEM BEHAVIOR:** At cycle close, each statement is assembled from posted interest, posted fees and the days in the period. Fees are itemized by type and dollar amount. The statement shows the annual percentage yield earned under that name, calculated as described in [TIS-06](#tis-06-interest-calculation). If any required item is missing, the statement is held and a disclosure error is raised rather than an incomplete statement going out. This policy does not require statements where none are otherwise provided. Statement content rules are write-restricted to Deposit Operations with Compliance approval.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Statement generation is attempted with required content missing (uncoded) | Account (`policy_resource.resource_id` `from account`), statement cycle (`policy_obligation.cycle` `from statement`) | Held statement and error record (`disclosure.error.detected`) | Immediately at generation attempt |
  | A statement cycle closes (`statement.cycle.closed`) | Account (`policy_resource.resource_id` `from account`), fee total (`policy_resource.total` `from fee`), interest accrued (`policy_resource.accrued_interest` `from interest`), interest credited (`interest.credited`), statement cycle (`policy_obligation.cycle` `from statement`), days in period (`policy_resource.measure_period` `from statement`) | Periodic statement with the required content (`statement.issued`) | With each periodic statement; no regulatory deadline on frequency, but must include required content whenever a statement is provided |

- **ALERTS/METRICS:** Target zero statements issued with a required item missing. Track held statements per cycle and alert on any still held one business day after cycle close.

## TIS-06 — Interest Calculation {#tis-06-interest-calculation}

- **WHY (Reg cite):** Interest must be paid on the full principal balance each day using the daily balance or average daily balance method: [§1030.7(a)](https://www.ecfr.gov/current/title-12/section-1030.7#p-1030.7(a)). Accrual must start no later than the business day set by [§1030.7(c)](https://www.ecfr.gov/current/title-12/section-1030.7#p-1030.7(c)) and [Regulation CC §229.14](https://www.ecfr.gov/current/title-12/section-229.14); NCUA counterpart [§707.7](https://www.ecfr.gov/current/title-12/section-707.7).
- **SYSTEM BEHAVIOR:** Every interest-bearing product is configured with one of the two permitted methods; any other method, including ending-balance or low-balance, is rejected. The same method is used to decide whether a minimum balance was met. Interest accrues from the business day the credit union receives credit for the funds. Yields follow [Appendix A to Part 1030](https://www.ecfr.gov/current/title-12/chapter-X/part-1030/appendix-Appendix%20A%20to%20Part%201030): APY = 100 × [(1 + interest ÷ principal)^(365 ÷ days in term) − 1], and APY earned = 100 × [(1 + interest earned ÷ average daily balance)^(365 ÷ days in period) − 1]. Special formulas in the Appendix apply where compounding is less frequent than the statement period or where rates are tiered or stepped. Configuration changes are write-restricted to Deposit Operations and take effect only after the update is recorded.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | The daily accrual run completes (`interest.accrual_run.completed`) | Principal balance (`policy_resource.balance` `from account`), account (`policy_resource.resource_id` `from account`), balance method (`product.balance_method`), compounding and crediting terms (`product.interest_config`), interest rate (`product.interest_rate`) | Completed run (`interest.accrual_run.completed`) and updated accrued balance (`interest.accrued_balance`) | Daily; must accrue from business day institution receives credit for funds |
  | Accrued interest is credited to an account (`interest.credited`) | Account (`policy_resource.resource_id` `from account`), accrued balance (`policy_resource.source_balance` `from interest`), crediting date (`policy_obligation.deadline_at` `from interest`), crediting terms (`product.interest_config`) | Crediting reflected in the interest run record (`interest.accrual_run.completed`) | Per crediting schedule in `product.interest_config` |
  | A product's interest configuration is updated (`product.interest_config.updated`) | Permitted balance method (`product.balance_method`) | Validated configuration (`product.interest_config.updated`) | Before any accrual run using the new configuration |

- **ALERTS/METRICS:** Target zero missed daily runs and zero products on a non-permitted method. Alert when an independent recalculation of APY or APY earned differs from the system value by more than 0.05 percentage point.

## TIS-07 — Advertising Review {#tis-07-advertising-review}

- **WHY (Reg cite):** Deposit advertising may not be misleading, inaccurate or misrepresent the contract, and may not call an account "free" or "no cost" if a maintenance or activity fee may be imposed: [§1030.8(a)](https://www.ecfr.gov/current/title-12/section-1030.8#p-1030.8(a)). Stating a rate or bonus triggers added terms under [§1030.8(b)–(d)](https://www.ecfr.gov/current/title-12/section-1030.8); NCUA counterpart [§707.8](https://www.ecfr.gov/current/title-12/section-707.8). Deceptive claims are also barred by [12 USC §5531](https://www.law.cornell.edu/uscode/text/12/5531) and [§5536](https://www.law.cornell.edu/uscode/text/12/5536).
- **SYSTEM BEHAVIOR:** Every deposit advertisement in any medium, including web, email, social media, print, broadcast and in-branch, is reviewed by Compliance before publication; none runs without an approval on file. The reviewer checks three things. First, accuracy: rates are stated as "annual percentage yield" and match the current product. Second, "free" and "no cost" claims: these are refused if any maintenance or activity fee can apply, including one tied to a minimum balance. Third, triggered terms: an advertised APY carries the variable-rate notice, the period the rate is offered, minimum balances, minimum opening deposit, effect of fees and time-account features; an advertised bonus carries its APY, time requirement, minimum balances and when it is paid. The abbreviated rules for broadcast, outdoor, telephone-response and in-branch signs in [§1030.8(e)](https://www.ecfr.gov/current/title-12/section-1030.8#p-1030.8(e)) may be used only for those media. When a product's rate changes, advertisements quoting it go back to review. The CCO is the approver; Marketing cannot approve its own material.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | A rate change affects a live advertisement (uncoded) | Advertisement (`policy_resource.resource_id` `from advertising`), current APY (`product.apy`) | Advertisement returned to review (`advertising.review.requested`) | Immediately upon rate change detection |
  | An advertisement is published (`advertising.published`) | Approval on file (`policy_decision.decision_id` `from advertising`), advertisement (`policy_resource.resource_id` `from advertising`), medium (`policy_evidence.medium` `from advertising`) | Publication log entry (`advertising.publication.logged`) | At publication |
  | Compliance completes the review (`advertising.review.completed`) | Approval reference (`policy_decision.decision_id` `from advertising`) | Recorded review outcome (`advertising.review.completed`) | Before publication; internal SLA: within 3 business days of submission |
  | An advertisement is submitted for review (`advertising.review.requested`) | Advertisement (`policy_resource.resource_id` `from advertising`), medium (`policy_evidence.medium` `from advertising`), APY (`product.apy`), interest rate (`product.interest_rate`) | Review opened (`advertising.review.requested`) | Before publication |

- **ALERTS/METRICS:** Target zero publications without an approval reference and zero live advertisements quoting an outdated APY. Alert on reviews open longer than 3 business days.

## TIS-08 — Overdraft Service Disclosures {#tis-08-overdraft-service-disclosures}

- **WHY (Reg cite):** Statements must show overdraft and returned-item fee totals ([§1030.11(a)](https://www.ecfr.gov/current/title-12/section-1030.11#p-1030.11(a))), overdraft-service advertising carries set disclosures ([§1030.11(b)](https://www.ecfr.gov/current/title-12/section-1030.11#p-1030.11(b))), and automated balances may not be inflated by overdraft funds ([§1030.11(c)](https://www.ecfr.gov/current/title-12/section-1030.11#p-1030.11(c))); NCUA counterpart [§707.11](https://www.ecfr.gov/current/title-12/section-707.11). Fees on ATM and one-time debit overdrafts require affirmative opt-in under [Regulation E §1005.17(b)](https://www.ecfr.gov/current/title-12/section-1005.17#p-1005.17(b)).
- **SYSTEM BEHAVIOR:** Statements show two separate totals, one for paying overdrafts and one for returning items unpaid, each for the statement period and the calendar year to date. The balance given by an ATM, website, app or telephone system excludes any overdraft funds. A second balance that includes them may be shown only to a consumer whose opt-in is confirmed, and only if it is prominently labeled as including overdraft amounts. No overdraft fee posts on an ATM or one-time debit transaction unless opt-in is confirmed; where the opt-in record is missing or unclear, no fee is charged. Advertising that promotes overdraft service states the fee for each overdraft, the types of transactions covered, the time to repay and when an overdraft will not be paid, and is reviewed under [TIS-07](#tis-07-advertising-review). This control reads the opt-in record and does not collect or change it.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | A consumer asks an automated system for a balance (`balance.inquiry.received`) | Account balance (`policy_resource.balance` `from account`), account (`policy_resource.resource_id` `from account`), opt-in status (`entity.reg_e_opt_in`) | Balance given to the consumer (`balance.disclosed`) and inquiry log (`balance.inquiry.received`) | At time of inquiry; overdraft funds excluded from disclosed balance unless opt-in confirmed |
  | An overdraft fee is posted (`fee.overdraft.posted`) | Account (`policy_resource.resource_id` `from account`), opt-in status (`entity.reg_e_opt_in`), fee charged (`policy_resource.charges` `from fee`) | Updated year-to-date total (`fee.ytd_total`) and fee log entry (`overdraft.fee.logged`) | At time of fee assessment; ATM/one-time debit fee requires confirmed = true `entity.reg_e_opt_in` |
  | A statement cycle closes (`statement.cycle.closed`) | Account (`policy_resource.resource_id` `from account`), fee total (`policy_resource.total` `from fee`), statement cycle (`policy_obligation.cycle` `from statement`) | Statement with aggregate fee totals (`statement.issued`) | With each periodic statement |

- **ALERTS/METRICS:** Target zero ATM or one-time debit overdraft fees without confirmed opt-in. Reconcile statement fee totals to posted fees every cycle and alert on any variance.

## TIS-09 — Recordkeeping {#tis-09-recordkeeping}

- **WHY (Reg cite):** Evidence of compliance must be kept for at least two years after disclosures are required to be made or action is required to be taken: [§1030.9(c)](https://www.ecfr.gov/current/title-12/section-1030.9#p-1030.9(c)); NCUA counterpart [§707.9](https://www.ecfr.gov/current/title-12/section-707.9).
- **SYSTEM BEHAVIOR:** Each delivered disclosure, notice, statement, advertisement, approval, rate record and calculation record starts a retention clock of at least two years, running from the date the disclosure or action was required. Records must show what was provided, to whom, when and in which channel. A legal hold stops disposal at once and keeps it stopped until the hold is released, even if the two years have run. If a longer period applies under the Record Retention Policy, the longer period controls. Retention settings and holds are write-restricted to authorized records staff, and no record may be disposed of by the person who created it.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | A disclosure is delivered or a required action is taken (uncoded) | Account (`policy_resource.resource_id` `from account`) | Retention clock started (`record.retention_clock_set`) and expiry date set (`record.retention.expires_at`) | At time of disclosure delivery or required action |
  | A legal hold is ordered (`record.hold.placed`) | Person authorizing the hold (`policy_party.deciding_authority` `from record`), legal matter (`policy_evidence.matter_ref` `from record/matter_id`) | Hold applied to the records (`record.hold.applied`) | Immediately upon hold order |
  | A record's retention period ends (`record.retention.expired`) | Record (`policy_evidence.record_id` `from record`), legal hold flag (`record.legal_hold_flag`), expiry date (`policy_obligation.expires_at` `from record`), record class (`policy_evidence.record_type` `from record/retention_class`) | Record disposed of (`record.disposed`) | At expiry date; disposal blocked if is set `record.legal_hold_flag` |

- **ALERTS/METRICS:** Target zero records disposed of before two years or while on hold, and zero deliveries without a retention clock. Test retrieval of a sample each quarter and record the success rate.

## TIS-10 — Training, Monitoring, and Error Escalation {#tis-10-training-monitoring-and-error-escalation}

- **WHY (Reg cite):** Training, monitoring and escalation are internal standards that support compliance with [12 CFR Part 1030](https://www.ecfr.gov/current/title-12/part-1030) and [Part 707](https://www.ecfr.gov/current/title-12/part-707); neither sets a training or monitoring frequency. An uncorrected disclosure error can also be a deceptive practice under [12 USC §5531](https://www.law.cornell.edu/uscode/text/12/5531) and, where it applies, the California Consumer Financial Protection Law ([Cal. Fin. Code §90003](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=FIN&sectionNum=90003)).
- **SYSTEM BEHAVIOR:** Front-line, deposit operations and marketing staff complete truth-in-savings training every year. Compliance samples opening disclosures, notices, statements, interest calculations and advertisements each quarter, and periodic audit tests the same areas independently. Anyone who finds a disclosure error reports it; the error is recorded with its description and root cause and reaches the CCO within 2 business days. The CCO decides the correction, the affected consumers, any reimbursement and the completion date, and refers possible deceptive practices for review under the Compliance Policy. An error stays open until the correction is confirmed. Closing an error is restricted to the CCO.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | A disclosure error is found (`disclosure.error.detected`) | Description (`policy_finding.description` `from disclosure`), root cause (`policy_finding.root_cause` `from disclosure`) | Error record escalated to the CCO (`disclosure.error.detected`) | Escalate to CCO within 2 business days of detection `disclosure.error.escalation.due_at` |
  | A disclosure error is corrected (`disclosure.error.remediated`) | CCO's correction decision and proof it was carried out (uncoded) | Remediation record (`disclosure.error.remediated`) | Per CCO-directed remediation timeline |
  | A quarterly monitoring review is completed (`monitoring.review.completed`) | Sample specification (`monitoring.sample_spec`), review scope (`policy_obligation.scope` `from monitoring`) | Issues opened (`finding.opened`) and results reported (`monitoring.findings.reported`) | Quarterly; internal SLA: within 15 business days of quarter close |
  | The annual training cycle opens (`training.annual_cycle.opened`) | Completion deadline (`policy_obligation.deadline_at` `from training/completion`), curriculum (`training.curriculum_id`) | Training assigned (`training.assignment.created`) | Within 30 days of cycle open |
  | An employee completes training (`training.completed`) | Score (`policy_decision.score` `from training`), employee (`policy_party.owner_id` `from training`), module (`training.module_id`) | Completion record (`training.completion.recorded`) | Within 30 days of cycle open `training.completion.due_at` |

- **ALERTS/METRICS:** Target 100% on-time training completion and zero errors reaching the CCO after 2 business days. Track open errors by age, root cause and number of consumers affected, and alert on any repeat root cause within 12 months.

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer. The CCO owns this policy, approves disclosure templates, changes in terms and deposit advertising, and directs correction of disclosure errors.
- **Required participants:** Deposit Operations (rates, interest configuration, statements, notices), Marketing (advertising submissions), and front-line staff (delivery and error reporting).
- **Review cadence:** At least every 12 months, and sooner after a relevant rule change, a new deposit product or a significant disclosure error.
- **Related policies:** Compliance Policy (UDAAP framework, wider advertising review, Regulation E opt-in), Electronic Payment Systems Policy (Regulation E opt-in), E-Commerce Policy and Privacy Policy (electronic delivery and E-SIGN consent), BSA Policy (identity verification), Record Retention Policy (retention schedule), Member Policy (general account servicing).

| Approver | Title | Signature | Date |
|---|---|---|---|
| Patrick Wilson | Chief Compliance Officer | ____________________ | ____________________ |

## Assumptions & Gaps {#assumptions}

- **Governing regulation needs a decision.** The source material says Regulation DD applies regardless of charter, but Regulation DD excludes credit unions and the NCUA rule at Part 707 covers them. This draft adopts Regulation DD as an internal standard and cites both. Counsel must confirm that every deadline and content rule here, including the 10-business-day window, also satisfies Part 707, and whether disclosures should use Part 707 terms such as "dividend."
- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **Maturity-notice timing cannot work as recorded.** The existing rows open the maturity window at the maturity date and create the notice task at that point, yet require the notice at least 30 calendar days before maturity. The rows are kept unchanged. The window must open earlier, which needs a policy revision.
- **Automated balances and opt-in.** The existing deadline text suggests overdraft funds may be included in a disclosed balance once opt-in is confirmed. §1030.11(c) excludes them from the balance regardless of opt-in and allows only a separate, labeled second balance. The control is written to the regulation; the row wording should be corrected.
- **APY earned has no recorded input.** The existing statement row does not list APY earned, although it must appear on the statement. Engineering must confirm where it is calculated and stored.
- **Overdraft fee totals are incomplete.** The existing rows cover overdraft fees and a year-to-date total only. They do not separately identify returned-item fees or statement-period totals, both of which are required.
- **Uncoded triggers and inputs.** The existing rows leave five triggers and one set of inputs without a code: disclosure generation, maturity-window arrival, incomplete statement generation, rate-change detection, the start of retention, and the evidence that an error was corrected. They are marked "(uncoded)" and cannot be monitored automatically until engineering supplies codes.
- **Some log entries are ambiguous.** Interest crediting is logged with the same entry as an accrual run, and its trigger is recorded as a data point rather than an event. Escalation to the CCO is logged with the same entry as detection, so the log does not show that the CCO received it.
- **Retention start is thinly evidenced.** The existing row identifies only the account. It does not capture the specific record, its class or the date the two years run from.
- **Requests for disclosures and oral rate quotes have no events.** Account disclosures must also be provided on request ([§1030.4(a)(2)](https://www.ecfr.gov/current/title-12/section-1030.4#p-1030.4(a)(2))), and oral rate quotes are regulated ([§1030.3(e)](https://www.ecfr.gov/current/title-12/section-1030.3#p-1030.3(e))). The notes for this policy set no control for requests, and neither has a recorded event here. The CCO must decide whether to add one.
- **Single maturity standard.** The 30-day standard is applied to non-renewing accounts longer than one year, which is stricter than Regulation DD's 10 days. The alternative timing based on a grace period is not used.
- **State law is unconfirmed.** The charter type is not stated. Counsel must confirm whether [California Financial Code §851 et seq.](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=FIN&sectionNum=851) and the California Consumer Financial Protection Law apply to the credit union. No control rests on §851.
- **Approval independence.** The policy owner is also the only approver, and the reference policy calls for adoption by the Board. Confirm whether Board approval is required and who approves material the CCO prepared.
- **Dates and version.** No version, effective date or review date was provided. They must be set at approval.
- **Internal thresholds and access limits.** The alert thresholds, sampling checks and write restrictions in this policy are proposed operating standards and need confirmation by the CCO and Deposit Operations.
- **Audit frequency.** The notes call for periodic audit without a frequency. This draft follows the approved audit plan; the CCO should confirm the interval.
