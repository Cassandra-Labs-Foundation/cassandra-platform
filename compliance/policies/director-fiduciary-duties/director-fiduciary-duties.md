---
title: Director Fiduciary Duties Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Fiduciary Duties, Directors, Conflicts of Interest, Insider Transactions, Affiliate Transactions, Gifts, Corporate Opportunity]
---

## General Policy Statement

Pynthia Credit Union requires every director, executive officer, principal shareholder, and employee or contractor with decision-making authority ("covered persons") to put the credit union's interests ahead of their own. Covered persons owe duties of loyalty, care, good faith, confidentiality, impartiality, and continuing disclosure. The main risk is self-dealing and undisclosed conflicts, so conflict-of-interest disclosure is the main way this policy puts the duty of loyalty into practice. Insider credit, affiliate transactions, gifts, and corporate opportunities are held to defined limits, decided by disinterested people, and recorded.

## Timing Matrix  {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| New covered person | Roster updated → `covered_person.roster.updated` | Literacy attainment required within 6 months | Questionnaire and literacy clock | [DF-01](#df-01-fiduciary-duties-and-financial-literacy) |
| Director literacy overdue | Literacy deadline reached → `training.completion.due_at` | 6 months from appointment (internal: flag at 5 months) | Lapsed-literacy flag | [DF-01](#df-01-fiduciary-duties-and-financial-literacy) |
| Conflict arises | Conflict identified → `coi.conflict.identified` | Immediately upon identification; before any Board action on the matter | Ad-hoc disclosure (Exhibit B) | [DF-02](#df-02-conflict-identification-and-general-duties) |
| Conflicted person votes | Vote detected → `coi.conflicted_matter_voted` | Immediately upon detection | Escalation | [DF-02](#df-02-conflict-identification-and-general-duties) |
| Annual questionnaire issued | Cycle opens → `coi.annual_cycle.opened` | Annually; within 10 BD of cycle open | Questionnaire (Exhibit A) | [DF-03](#df-03-annual-and-continuing-disclosure) |
| Annual questionnaire returned | Questionnaire submitted → `coi.questionnaire.submitted` | Within 30 days of questionnaire issuance | Signed certification | [DF-03](#df-03-annual-and-continuing-disclosure) |
| Insider record compiled | Insider record updated → `insider.record.updated` | Annually; compiled within 30 days of cycle open | Insider and related-interest record | [DF-03](#df-03-annual-and-continuing-disclosure) |
| Insider record checked | Insider record updated → `insider.record.updated` | Within 15 BD of circulation | Completeness review | [DF-03](#df-03-annual-and-continuing-disclosure) |
| Conflicted agenda item | Item flagged → `board.agenda_item_flagged_conflicted` | Before Board deliberation on the item | Recusal and disinterested quorum | [DF-04](#df-04-management-of-conflicts) |
| Conflict decision minuted | Minutes recorded → `board.minutes.recorded` | At the Board meeting; minutes finalized within 10 BD | Minutes and recusal record | [DF-04](#df-04-management-of-conflicts) |
| Insider applies for credit | Applicant flagged → `loan_application.insider.flagged` | At application intake | Insider screen and terms comparison | [DF-05](#df-05-insider-transactions) |
| Insider credit over threshold | Threshold exceeded → `insider.credit_threshold_exceeded` | Before credit is extended | Prior Board approval | [DF-05](#df-05-insider-transactions) |
| Insider credit extended | Credit extended → `insider.credit.extended` | Next Board meeting (internal: within 5 BD of extension) | Board report | [DF-05](#df-05-insider-transactions) |
| Affiliate transaction proposed | Transaction proposed → `affiliate.covered_transaction.proposed` | Before execution | 10% and 20% limit check | [DF-06](#df-06-transactions-with-affiliates) |
| Affiliate asset purchase | Purchase proposed → `affiliate.asset_purchase.proposed` | Before purchase | Low-quality asset screen | [DF-06](#df-06-transactions-with-affiliates) |
| Affiliate list review | Review opens → `affiliate.list_review.opened` | Annually (internal: within 30 days of fiscal year-end) | Updated affiliate list | [DF-06](#df-06-transactions-with-affiliates) |
| Gift offered or received | Disclosure submitted → `gift.disclosure.submitted` | Promptly upon receipt or offer | Gift record | [DF-07](#df-07-bank-bribery-gifts-and-kickbacks) |
| Gift ruling | Ruling issued → `gift.ruling.issued` | Within 10 BD of disclosure | Written ruling | [DF-07](#df-07-bank-bribery-gifts-and-kickbacks) |
| Gift report to Board | Report issued → `gift.board_report.issued` | At least annually; at each regular Board meeting if disclosures exist | Gift report | [DF-07](#df-07-bank-bribery-gifts-and-kickbacks) |
| Corporate opportunity found | Opportunity identified → `corp_opportunity.identified` | Before personal pursuit of the opportunity | Presentation to Board | [DF-08](#df-08-corporate-opportunity-and-tie-ins) |
| Possible tie-in | Tie-in flagged → `tiein.flagged` | Immediately upon detection | Tie-in review | [DF-08](#df-08-corporate-opportunity-and-tie-ins) |
| Public asks about insider credit | Written request → `insider.public_request` | Promptly on receipt; retention for 2 years from request date | Public disclosure | [DF-09](#df-09-recordkeeping-and-reporting) |
| Policy acknowledgment | Acknowledgment signed → `policy.acknowledgment.signed` | Within 30 days of distribution | Signed acknowledgment | [DF-10](#df-10-training-acknowledgment-and-enforcement) |
| Annual policy distribution | Policy cycle opens → `policy.training_cycle.opened` | Annually; distribution within 5 BD of cycle open | Current policy version | [DF-10](#df-10-training-acknowledgment-and-enforcement) |
| Annual training | Training cycle opens → `training.annual_cycle.opened` | Annually; assignments issued within 10 BD of cycle open | Annual curriculum | [DF-10](#df-10-training-acknowledgment-and-enforcement) |

## DF-01 — Fiduciary Duties and Financial Literacy  {#df-01-fiduciary-duties-and-financial-literacy}

- **WHY (Reg cite):** Federal credit union directors must act in good faith, in the best interests of the membership as a whole, and with the care of an ordinarily prudent person ([12 CFR §701.4(b)(1)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(b)(1))). They must also act impartially toward members ([§701.4(b)(2)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(b)(2))) and gain a working familiarity with finance and accounting within six months ([§701.4(b)(3)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(b)(3))). [California Corporations Code §309](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CORP&sectionNum=309) states a comparable duty of care.

- **SYSTEM BEHAVIOR:** Covered persons act for the credit union and not for themselves (loyalty). Directors attend meetings, review materials before voting, and make reasonable inquiry (care). Fraud, intentional misconduct, and knowing violations of law are prohibited (good faith), non-public information is protected (confidentiality), and conflicts are disclosed as they arise (disclosure). Decisions may not favor or disfavor any particular member (impartiality). Adding a person to the covered-person roster issues a questionnaire and starts the literacy clock. Within six months of election or appointment, each director must be able to read the balance sheet and income statement and ask substantive questions of management and the auditors; a director who has not done so is flagged as overdue. Roster and literacy records are write-restricted to Compliance.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Person is elected, appointed, or added to the roster (`covered_person.roster.updated`) | Effective date (`policy_resource.effective_on` `from covered_person`), person (`policy_party.party_id` `from covered_person`), role (`policy_party.role` `from covered_person`) | Questionnaire to the new covered person (`coi.questionnaire.issued`) | Literacy attainment required within 6 months `training.newhire_due_at` |
  | Annual training cycle opens (`training.annual_cycle.opened`) | Covered-person roster (`policy_evidence.roster` `from covered_person`), curriculum version (`policy_evidence.revision` `from training/curriculum_version`) | Annual duty and literacy training assignments (`training.annual.assigned`) | Annually (internal: assignments issued within 10 BD of cycle open; enforced by) `training.annual_due_at` |
  | Director completes literacy training (`training.completed`) | Person (`policy_party.party_id` `from covered_person`), assessment score (`policy_decision.score` `from training`), module (`training.module_id`) | Literacy completion record (`training.completion.recorded`) | At or before 6-month deadline |
  | Literacy deadline arrives (`training.completion.due_at`) | Person (`policy_party.party_id` `from covered_person`), completion status (`training.completion_status`), start date (`policy_party.hired_on` `from training`) | Overdue-director flag (`training.lapsed`) | 6 months from appointment (internal: flag at 5 months; enforced by) `training.newhire_due_at` |

- **ALERTS/METRICS:** Alert the Chief Compliance Officer when a director reaches five months without a completion record. Target zero directors past six months and zero roster additions without a questionnaire.

## DF-02 — Conflict Identification and General Duties  {#df-02-conflict-identification-and-general-duties}

- **WHY (Reg cite):** The duty to act in the best interests of the membership rules out self-dealing ([12 CFR §701.4(b)(1)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(b)(1))). Pynthia also adopts [12 CFR §163.200](https://www.ecfr.gov/current/title-12/section-163.200), an OCC rule for federal savings associations that does not bind a credit union, as its internal standard for disclosing interests and staying out of related decisions.

- **SYSTEM BEHAVIOR:** A covered person may not advance their own interests, or those of anyone with whom they have a personal or business relationship, at the credit union's expense, and must avoid even the appearance of a conflict. Anyone with an interest in a matter discloses to the Board all material non-privileged information about it, including the nature and extent of the interest, and takes no part in the Board's discussion or vote. Each disclosure becomes a conflict-register entry tied to the matter. A vote by a conflicted person is escalated even if it did not change the outcome. The conflict register is write-restricted to Compliance.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Agenda item is flagged as conflicted (`board.agenda_item_flagged_conflicted`) | Agenda (`policy_evidence.document_id` `from board`), register entry (`policy_evidence.entry_id` `from coi`), conflicted person (`policy_party.party_id` `from covered_person`) | Minutes showing the recusal (`board.minutes.recorded`) and the recusal itself (`coi.recusal.executed`) | Before the Board meeting at which the item is considered |
  | Conflict or potential conflict is identified (`coi.conflict.identified`) | Description of the interest (`policy_finding.observed_condition` `from coi`), matter (`policy_evidence.matter_ref` `from coi`), related party (`policy_party.other_party` `from coi`), covered person (`policy_party.party_id` `from covered_person`) | Ad-hoc disclosure (`coi.adhoc_disclosure.filed`) and register entry (`coi.register_entry.created`) | Immediately upon identification; before any Board action on the matter |
  | A conflicted person is found to have voted (`coi.conflicted_matter_voted`) | Board minutes (`policy_evidence.minutes` `from board`), register entry (`policy_evidence.entry_id` `from coi`) | Escalation of the vote (`escalation.created`) | Immediately upon detection |

- **ALERTS/METRICS:** Target zero votes by conflicted persons; page the Chief Compliance Officer and General Counsel on any occurrence. Track the share of conflicts disclosed before, rather than after, the matter reached the Board.

## DF-03 — Annual and Continuing Disclosure  {#df-03-annual-and-continuing-disclosure}

- **WHY (Reg cite):** Pynthia adopts the insider and related-interest recordkeeping standard in Regulation O ([12 CFR §215.8](https://www.ecfr.gov/current/title-12/section-215.8)) and the disclosure standard in [12 CFR §163.200](https://www.ecfr.gov/current/title-12/section-163.200). Both are internal standards that support the duty of loyalty in [12 CFR §701.4(b)(1)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(b)(1)).

- **SYSTEM BEHAVIOR:** Each director and officer completes the annual questionnaire (Exhibit A) and signs it. A conflict that arises mid-year is reported at once on the ad-hoc form (Exhibit B); waiting for the next annual cycle is not permitted. Compliance also compiles an annual record of insiders and their related interests, compares it with the prior year's record, and circulates it so each insider can check it for completeness. Questionnaire responses are confidential: access is limited to Compliance, General Counsel, and the Board on a need-to-know basis.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Annual disclosure cycle opens (`coi.annual_cycle.opened`) | Questionnaire version (`policy_evidence.revision` `from coi`), covered-person roster (`policy_evidence.roster` `from covered_person`) | Annual questionnaires (`coi.questionnaire.issued`) | Annually; questionnaires issued within 10 BD of cycle open `coi.questionnaire_due_at` |
  | Conflict arises mid-year (`coi.conflict.identified`) | Description of the interest (`policy_finding.observed_condition` `from coi`), matter (`policy_evidence.matter_ref` `from coi`), covered person (`policy_party.party_id` `from covered_person`) | Ad-hoc disclosure (`coi.adhoc_disclosure.filed`) and register entry (`coi.register_entry.created`) | Immediately upon identification (continuing obligation) |
  | Covered person returns the questionnaire (`coi.questionnaire.submitted`) | Attestation date (`policy_event.activity_date` `from coi`), signature (`coi.attestation_signature`), responses (`policy_evidence.questionnaire` `from coi`), covered person (`policy_party.party_id` `from covered_person`) | Annual certification (`coi.certified`) | Within 30 days of questionnaire issuance `coi.questionnaire_due_at` |
  | Insider checks their circulated record (`insider.record.updated`) | Insider (`policy_party.party_id` `from covered_person`), record entry (`policy_evidence.entry` `from insider`) | Insider's completeness review, kept with the insider record | Within 15 BD of circulation |
  | Annual insider record is compiled (`insider.record.updated`) | Current record entry (`policy_evidence.entry` `from insider`), prior record (`insider.record_prior`) | Circulated record (`insider.record_circulated`) and compiled record (`insider.record_compiled`) | Annually; compiled within 30 days of cycle open `insider_report.due` |

- **ALERTS/METRICS:** Alert at 20 days on any unreturned questionnaire and escalate at 30. Target 100% certification each cycle and zero insider records unreviewed after 15 business days.

## DF-04 — Management of Conflicts  {#df-04-management-of-conflicts}

- **WHY (Reg cite):** [California Corporations Code §310](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CORP&sectionNum=310) sets the standard for approving a transaction in which a director is interested: full disclosure and approval without counting the interested director's vote. Pynthia applies the abstention standard in [12 CFR §163.200](https://www.ecfr.gov/current/title-12/section-163.200) as an internal rule.

- **SYSTEM BEHAVIOR:** Before the Board takes up a conflicted item, the interested person is recused and the remaining directors confirm a disinterested quorum. The interested person supplies the facts through their disclosure, then leaves; they may not deliberate, vote, or try to influence others. The disinterested directors decide whether a conflict exists and whether the matter is fair and in the credit union's interest. They may direct an independent review, which must be finished before the final vote. If there is no disinterested quorum, the item does not proceed. Recusal records and determinations are write-restricted to the Board's recording officer and Compliance.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Conflicted item reaches the Board (`board.agenda_item_flagged_conflicted`) | Agenda (`policy_evidence.document_id` `from board`), register entry (`policy_evidence.entry_id` `from coi`), conflicted person (`policy_party.party_id` `from covered_person`) | Disinterested quorum confirmed (`board.disinterested_quorum`), recusal carried out (`coi.recusal.executed`) and logged (`coi.recusal.logged`) | Before Board deliberation on the item |
  | Board records its decision on the conflict (`board.minutes.recorded`) | Disinterested quorum (`board.disinterested_quorum`), conflict determination (`policy_decision.determination` `from coi`) | Minutes (`board.minutes.recorded`) and recusal record (`coi.recusal_record`) | At the Board meeting; minutes finalized within 10 BD |
  | Board directs an independent review (`coi.independent_review`) | Matter under review (`policy_evidence.matter_ref` `from coi`) | Independent review result (`coi.independent_review`) | As directed by Board; before final vote |

- **ALERTS/METRICS:** Target zero conflicted items decided without a logged recusal and a confirmed disinterested quorum. Alert when minutes for a conflicted item are not final after 10 business days.

## DF-05 — Insider Transactions  {#df-05-insider-transactions}

- **WHY (Reg cite):** For a federal charter, [12 CFR §701.21(d)](https://www.ecfr.gov/current/title-12/section-701.21#p-701.21(d)) governs loans to officials, including Board approval and the ban on preferential terms. Pynthia also adopts Regulation O as an internal standard: terms ([12 CFR §215.4(a)](https://www.ecfr.gov/current/title-12/section-215.4#p-215.4(a))), prior approval ([§215.4(b)](https://www.ecfr.gov/current/title-12/section-215.4#p-215.4(b))), and individual and aggregate limits ([§215.4(c)](https://www.ecfr.gov/current/title-12/section-215.4#p-215.4(c)), [§215.4(d)](https://www.ecfr.gov/current/title-12/section-215.4#p-215.4(d))), which implement [12 U.S.C. §375a](https://www.law.cornell.edu/uscode/text/12/375a) and [§375b](https://www.law.cornell.edu/uscode/text/12/375b).

- **SYSTEM BEHAVIOR:** Insider screening starts at application intake. It is complete only when the application is matched to the specific insider record entry; a review status alone does not complete it. Insider credit must carry substantially the same terms and underwriting as comparable credit to non-insiders. Prior Board approval, excluding the interested director, is required when aggregate credit to the insider and their related interests exceeds the greater of $25,000 or 5% of unimpaired capital and surplus, or exceeds $500,000. If Pynthia is a federal charter, the trigger in §701.21(d) of $20,000 plus pledged shares also applies, and the lower trigger controls. Credit to one insider is limited to 15% of unimpaired capital and surplus, plus 10% if fully secured by readily marketable collateral. Credit to all insiders together may not exceed 100% of unimpaired capital and surplus. Board approval of a line of credit lasts 14 months. No commitment is made until the required approval is recorded. Approval records are write-restricted to the Board's recording officer, and limit calculations to Compliance.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Board approves insider credit (`insider.board_approval.recorded`) | Disinterested quorum (`board.disinterested_quorum`), Board approval (`policy_decision.approval` `from insider`), final terms (`insider.funded_terms`), terms comparison (`insider.terms_parity`) | Recorded Board approval (`insider.board_approval.recorded`) | Before credit is extended |
  | Insider credit is extended (`insider.credit.extended`) | Insider (`policy_party.party_id` `from covered_person`), Board approval (`policy_decision.approval` `from insider`), funded terms (`insider.funded_terms`) | Report to the Board (`insider.board_report.issued`) and updated limits (`insider.limits_recomputed`) | Promptly; reported at next Board meeting (internal: within 5 BD of extension) |
  | Aggregate insider credit crosses the approval threshold (`insider.credit_threshold_exceeded`) | Insider (`policy_party.party_id` `from covered_person`), unimpaired capital and surplus (`cu.unimpaired_capital_surplus`), aggregate credit (`policy_resource.total` `from insider`), comparable terms (`insider.comparable_terms`), proposed terms (`insider.proposed_terms`) | Board approval decision (`insider.board_approval`) | Before credit is extended; Board approval required prior to commitment `insider.loc.approval.expires_at` |
  | Insider limits are recalculated (`insider.limits_recomputed`) | Unimpaired capital and surplus (`cu.unimpaired_capital_surplus`), aggregate credit (`policy_resource.total` `from insider`) | Comparison of the new totals with the individual and aggregate limits | Immediately upon computation |
  | Loan applicant is flagged as an insider (`loan_application.insider.flagged`) | Aggregate credit (`policy_resource.total` `from insider`), insider record entry (`policy_evidence.entry` `from insider`), applicant (`loan_application.applicant`), insider indicator (`loan_application.insider`) | Terms comparison (`insider.terms_parity`) and completed insider screen (`loan_application.insider.screened`) | At application intake |

<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before loan_application.insider.screened** Begin intake and insider screening. Bind insider entry during intake screening.
<!-- policy-api:end -->

- **ALERTS/METRICS:** Target zero insider extensions without a completed screen, a terms comparison, and any required approval. Alert at 80% of the individual or aggregate limit and on any extension not reported within 5 business days.

## DF-06 — Transactions With Affiliates  {#df-06-transactions-with-affiliates}

- **WHY (Reg cite):** Pynthia adopts Regulation W as an internal standard: the 10% and 20% limits ([12 CFR §223.11](https://www.ecfr.gov/current/title-12/section-223.11), [§223.12](https://www.ecfr.gov/current/title-12/section-223.12)), collateral ([§223.14](https://www.ecfr.gov/current/title-12/section-223.14)), the low-quality asset ban ([§223.15](https://www.ecfr.gov/current/title-12/section-223.15)), and market terms ([§223.51](https://www.ecfr.gov/current/title-12/section-223.51)). These rules implement [12 U.S.C. §371c](https://www.law.cornell.edu/uscode/text/12/371c) and [§371c-1](https://www.law.cornell.edu/uscode/text/12/371c-1).

- **SYSTEM BEHAVIOR:** Every covered transaction is checked before execution against 10% of unimpaired capital and surplus for the one affiliate and 20% for all affiliates combined; a transaction that would exceed either limit does not proceed. Terms must be at least as favorable to the credit union as those available from a non-affiliate. Credit transactions must be secured when funded, at 100% of the credit for U.S. government obligations or a segregated deposit, 110% for state or local obligations, 120% for other debt instruments, and 130% for stock, leases, or other property. Low-quality assets may not be bought from an affiliate unless the credit union committed to the purchase, after an independent credit evaluation, before the affiliate acquired the asset. A deal with a non-affiliate counts as an affiliate transaction to the extent its proceeds benefit an affiliate. The transaction file shows the affiliate, amount, limit position, collateral, asset quality, and basis for market terms. The affiliate list and limit calculations are write-restricted to Compliance.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Asset purchase from an affiliate is proposed (`affiliate.asset_purchase.proposed`) | Asset quality class (`policy_resource.category` `from affiliate`), independent evaluation (`policy_decision.assessment` `from affiliate`), affiliate list entry (`policy_evidence.entry` `from affiliate`), market-terms basis (`policy_decision.grounds` `from affiliate`) | Low-quality asset screen (`affiliate.lqa_screen.logged`) | Before purchase |
  | Covered transaction is proposed (`affiliate.covered_transaction.proposed`) | Limit use to date (`affiliate.limit_utilization`), affiliate list entry (`policy_evidence.entry` `from affiliate`), amount (`policy_event.amount` `from affiliate`), type (`policy_event.transaction_type` `from affiliate`), unimpaired capital and surplus (`cu.unimpaired_capital_surplus`) | Limit check (`affiliate.limits.checked`) | Before execution |
  | Affiliate credit transaction is ready to fund (`affiliate.credit_transaction.funded`) | Collateral type (`affiliate.collateral_type`), collateral value (`policy_resource.collateral_value` `from affiliate`), affiliate list entry (`policy_evidence.entry` `from affiliate`), market-terms basis (`policy_decision.grounds` `from affiliate`), required coverage (`policy_resource.ratio` `from affiliate`) | Transaction record (`affiliate.transaction.recorded`) | Before funding |
  | Annual affiliate list review opens (`affiliate.list_review.opened`) | Current affiliate list (`policy_evidence.approved_list` `from affiliate`) | Updated affiliate list (`affiliate.list.updated`) | Annually (internal: within 30 days of fiscal year-end) |
  | Affiliate transaction is recorded (`affiliate.transaction.recorded`) | Complete transaction file | Archived transaction file (`affiliate.transaction_file.archived`) | At execution; retained per Record Retention Policy |

- **ALERTS/METRICS:** Warn at 8% for one affiliate and 16% for all affiliates. Target zero transactions executed without a limit check and zero low-quality assets purchased outside the exception.

## DF-07 — Bank Bribery, Gifts, and Kickbacks  {#df-07-bank-bribery-gifts-and-kickbacks}

- **WHY (Reg cite):** [18 U.S.C. §215](https://www.law.cornell.edu/uscode/text/18/215) makes it a crime to corruptly solicit or accept anything of value in connection with a financial institution's business. The statute excludes bona fide salary, wages, fees, and expenses paid in the usual course of business.

- **SYSTEM BEHAVIOR:** No covered person may solicit or receive anything of value, for themselves or a third party, in connection with credit union business, before or after a transaction. De minimis gifts and entertainment within the Exhibit C thresholds are allowed, as are gifts plainly based on family or personal relationships, reasonable business meals, promotional items, and discounts open to all customers. Any offer or gift beyond those limits is disclosed, whether or not it was accepted. The disclosure is compared with Exhibit C, entered in the gift record, and ruled on. A person may not rule on their own disclosure. Gift records and rulings are write-restricted to Compliance.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Gift report goes to the Board (`gift.board_report.issued`) | Dispositions (`policy_decision.disposition` `from gift`), gift record entries (`policy_evidence.entry_id` `from gift`) | Board gift report (`gift.board_report.issued`) | At least annually; at each regular Board meeting if disclosures exist |
  | Covered person discloses a gift or offer (`gift.disclosure.submitted`) | Covered person (`policy_party.party_id` `from covered_person`), disclosure (`policy_evidence.disclosure` `from gift`), estimated value (`gift.estimated_value`), giver (`policy_party.other_party` `from gift`), comparison with Exhibit C (`gift.threshold_comparison`) | Gift record entry (`gift.record_entry.created`) | Promptly upon receipt or offer |
  | Compliance rules on the gift (`gift.ruling.issued`) | Disposition (`policy_decision.disposition` `from gift`), gift record entry (`policy_evidence.entry_id` `from gift`) | Written ruling (`gift.ruling.issued`) | Within 10 BD of disclosure |

- **ALERTS/METRICS:** Alert on any disclosure without a ruling after 8 business days. Report the number and value of gifts by giver to show patterns, and target zero unreported disclosures at each regular Board meeting.

## DF-08 — Corporate Opportunity and Tie-Ins  {#df-08-corporate-opportunity-and-tie-ins}

- **WHY (Reg cite):** Pynthia adopts [12 CFR §163.201](https://www.ecfr.gov/current/title-12/section-163.201), an OCC rule for federal savings associations that does not bind a credit union, as its internal standard on corporate opportunities. It likewise adopts the tying limits in [12 U.S.C. §1464(q)](https://www.law.cornell.edu/uscode/text/12/1464). [12 U.S.C. §2608](https://www.law.cornell.edu/uscode/text/12/2608) bars a seller from requiring a buyer to use a particular title company where a federally related mortgage loan is involved.

- **SYSTEM BEHAVIOR:** An opportunity belongs to the credit union if it is within its corporate authority and of present or potential practical advantage to it. A covered person presents such an opportunity to the Board before pursuing it personally. They may go ahead only if a disinterested and independent majority rejects it, after a full and fair presentation, as a matter of sound business judgment, and the reasons are in the minutes. Separately, the credit union may not condition credit, price, or service on a customer buying or providing another product, or on avoiding a competitor. Traditional loan, discount, deposit, or trust services, and reasonable conditions that protect the soundness of credit, are excepted. The credit union does not finance a sale when it knows the seller required a particular title company. Dispositions are write-restricted to the Board's recording officer, and tie-in reviews to Compliance.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Board votes on the opportunity (`corp_opportunity.board_voted`) | Disinterested quorum (`board.disinterested_quorum`), disposition (`policy_decision.disposition` `from corp_opportunity`) | Minutes with the business reasons (`board.minutes.recorded`) and logged disposition (`corp_opportunity.disposition.logged`) | At the Board meeting; minutes finalized within 10 BD |
  | Covered person identifies an opportunity (`corp_opportunity.identified`) | Corporate authority assessment (`policy_decision.assessment` `from corp_opportunity`), description (`policy_resource.description` `from corp_opportunity`), covered person (`policy_party.party_id` `from covered_person`) | Presentation to the Board (`corp_opportunity.presented`) | Before personal pursuit of the opportunity |
  | Possible tie-in is flagged (`tiein.flagged`) | Condition imposed (`policy_finding.observed_condition` `from tiein`), transaction terms (`tiein.transaction_terms`) | Tie-in review (`tiein.review.logged`) | Immediately upon detection |

- **ALERTS/METRICS:** Target zero opportunities pursued before a Board disposition and zero confirmed tie-ins. Alert on any flagged tie-in without a logged review by the next business day.

## DF-09 — Recordkeeping and Reporting  {#df-09-recordkeeping-and-reporting}

- **WHY (Reg cite):** Pynthia adopts, as internal standards, Regulation O's insider recordkeeping rule ([12 CFR §215.8](https://www.ecfr.gov/current/title-12/section-215.8)) and its rule on public disclosure of insider credit and two-year retention of requests ([12 CFR §215.9](https://www.ecfr.gov/current/title-12/section-215.9)).

- **SYSTEM BEHAVIOR:** Conflict disclosures, insider and related-interest records, affiliate transaction files, and gift disclosures are filed when created and kept under the Record Retention Policy, which sets the schedules. On written request, the credit union names each executive officer and principal shareholder whose credit, combined with that of their related interests, equaled or exceeded the lesser of 5% of unimpaired capital and surplus or $500,000. It does not disclose individual amounts, and nothing is disclosed for a person whose aggregate credit is $25,000 or less. The request and its outcome are kept for two years. Retained records are read-only; Compliance controls access and releases public disclosures.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Affiliate transaction file is ready to retain | Archived transaction file (`policy_event.archive_record` `from affiliate`) | Retained affiliate transaction record | At execution; retained per Record Retention Policy |
  | Conflict disclosure is filed | Conflict-register entry (`policy_evidence.entry_id` `from coi`) | Retained conflict disclosure | At filing; retained per Record Retention Policy |
  | Annual insider and gift records are closed for the year | Final insider, related-interest, and gift records for the year | Retained annual records (`record.retained`) | Annually; permanent retention per Record Retention Policy |
  | Member of the public asks in writing about insider credit (`insider.public_request`) | Unimpaired capital and surplus (`cu.unimpaired_capital_surplus`), correspondent credit data (`insider.correspondent_credit_data`), written request (`policy_decision.request` `from insider`) | Public disclosure (`insider.public_disclosure.issued`) and retention clock for the request (`insider.public_request.retention.expires_at`) | Promptly on receipt; retention for 2 years from request date `insider.public_request.retention.expires_at` |

- **ALERTS/METRICS:** Alert on any public request still open after 10 business days. Target zero transactions or disclosures without a retained record in the annual reconciliation.

## DF-10 — Training, Acknowledgment, and Enforcement  {#df-10-training-acknowledgment-and-enforcement}

- **WHY (Reg cite):** Directors must direct the credit union's operations in conformity with law, regulation, and its bylaws ([12 CFR §701.4(b)(4)](https://www.ecfr.gov/current/title-12/section-701.4#p-701.4(b)(4))). NCUA may remove or penalize persons who breach their fiduciary duty to an insured credit union ([12 U.S.C. §1786](https://www.law.cornell.edu/uscode/text/12/1786)).

- **SYSTEM BEHAVIOR:** Every director and officer receives this policy on election, appointment, or promotion and again each year, signs an acknowledgment of the current version, and completes annual training. Suspected violations, including misuse of confidential information, are escalated to the Chief Compliance Officer and General Counsel; a matter involving either of them goes to the Supervisory Committee. The Board, without the person concerned, decides whether a violation was willful. A director who willfully violated this policy or the related laws may be required to return any benefit and resign. An officer may be required to return any benefit and is subject to dismissal. Sanction records are write-restricted to the Board's recording officer and General Counsel.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Person is elected, appointed, or promoted (`covered_person.roster.updated`) | Effective date (`policy_resource.effective_on` `from covered_person`), person (`policy_party.party_id` `from covered_person`), role (`policy_party.role` `from covered_person`) | First acknowledgment on file (`policy.onboarding_acknowledgment.filed`) | Upon election, appointment, or promotion |
  | Covered person signs the acknowledgment (`policy.acknowledgment.signed`) | Person (`policy_party.party_id` `from covered_person`), policy version (`policy_evidence.revision` `from policy`) | Signed acknowledgment (`policy.acknowledgment.signed`) and compliance record (`policy.compliance_record.filed`) | Within 30 days of distribution `policy.acknowledgment_due_at` |
  | Board determines a sanction (`policy.sanction.recorded`) | Person (`policy_party.party_id` `from covered_person`), violation (`policy_finding.description` `from policy`) | Routed escalation (`escalation.routed`) and sanction record (`policy.sanction.recorded`) | At the Board meeting at which the determination is made |
  | Annual policy cycle opens (`policy.training_cycle.opened`) | Covered-person roster (`policy_evidence.roster` `from covered_person`), policy version (`policy_evidence.revision` `from policy`) | Policy distribution log (`policy.distribution.logged`) | Annually; distribution within 5 BD of cycle open |
  | Annual training cycle opens (`training.annual_cycle.opened`) | Curriculum version (`policy_evidence.revision` `from training/curriculum_version`) | Annual training assignments (`training.annual.assigned`) | Annually; assignments issued within 10 BD of cycle open `training.annual_due_at` |
  | Covered person completes annual training (`training.completed`) | Person (`policy_party.party_id` `from covered_person`), assessment score (`policy_decision.score` `from training`), module (`training.module_id`) | Training completion record (`training.completion.recorded`) | Within annual cycle window `training.annual_due_at` |

- **ALERTS/METRICS:** Alert at 20 days on any unsigned acknowledgment and escalate at 30. Target 100% acknowledgment and training completion each cycle, and report open violation matters to the Board at each regular meeting.

## Governance & Sign-Off  {#governance}

- **Owner and approver:** Patrick Wilson, Chief Compliance Officer, who centralizes governance of these controls.
- **Required participants:** Board of Directors, Legal/General Counsel, and the Supervisory Committee.
- **Review cadence:** At least annually, and sooner if the law, the charter type, or the affiliate structure changes.
- **Exhibits:** Exhibit A (annual questionnaire), Exhibit B (ad-hoc disclosure form), and Exhibit C (gift and entertainment thresholds) are maintained by Compliance.
- **Cross-references:**
  - Lending Policy: loan underwriting and the insider-lending process.
  - Compliance Policy: general compliance governance, whistleblower reports, and complaint intake.
  - Record Retention Policy: retention schedules.
  - Reimbursement, Insurance and Indemnification Policy: officer and director protection.
  - Resolution Policy: Board resolutions, bylaws, and meeting mechanics.
  - Third-Party Risk Policy: vendor and affiliate risk beyond the transaction limits here.

| Role | Name | Signature | Date |
|---|---|---|---|
| Chief Compliance Officer | Patrick Wilson | ____________________ | ____________________ |

## Assumptions & Gaps  {#assumptions}

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **Charter type is unconfirmed.** Legal must confirm whether Pynthia is a federal or state charter. [12 CFR §701.4](https://www.ecfr.gov/current/title-12/section-701.4) and [§701.21(d)](https://www.ecfr.gov/current/title-12/section-701.21#p-701.21(d)) are written for federal credit unions. A state charter would need the matching [California Financial Code](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=FIN&sectionNum=14000) duties, and Legal should also confirm that Corporations Code §§309 and 310 are the right sections for a credit union.
- **The insider approval trigger may be too high.** The adopted Regulation O threshold can sit well above the federal credit union trigger of $20,000 plus pledged shares. This policy assumes the lower trigger controls if the charter is federal. Legal must confirm before insider credit is approved under this policy.
- **How the Regulation O threshold is read.** The notes combine "the greater of $25,000 or 5%" with "or $500,000." This policy reads them as two separate triggers, so approval is required when either is exceeded.
- **The single-borrower limit may be too high.** The 15% plus 10% limit comes from bank rules. Legal should check it against the loan limit to one member for federal credit unions in [12 CFR §701.21(c)(5)](https://www.ecfr.gov/current/title-12/section-701.21#p-701.21(c)(5)) and apply the stricter figure.
- **The aggregate insider limit was not stated.** The 100% of unimpaired capital and surplus figure comes from the reference policy and Regulation O.
- **Principal shareholders and affiliates may not exist here.** A member-owned credit union normally has no shareholders in the bank sense. Legal should define which people and which entities, such as credit union service organizations, these terms cover.
- **Bank rules are adopted, not binding.** Regulations O and W, 12 CFR §§163.200 and 163.201, and 12 U.S.C. §1464(q) are treated as internal standards. Legal should confirm that none applies directly.
- **Public disclosure scope needs Legal review.** The reference policy describes credit from correspondent banks and cites sections that appear to be superseded. The current rule cited in DF-09 appears to cover credit from the institution itself. The required input still calls for correspondent credit data, so the two must be reconciled.
- **Gift thresholds are not set.** Exhibit C has no dollar amounts in the source material. The $50 figure in the sample nonprofit forms was not adopted. Rulings cannot be consistent until amounts are approved.
- **Bank bribery guidance.** Permitted-gift categories follow the reference policy, which draws on the 1987 interagency guidelines ([52 Fed. Reg. 43941](https://www.govinfo.gov/link/fr/52/43941)). They are not published on eCFR or LII, so they are not cited as an anchor in DF-07.
- **Some required rows have no code.** The insider's completeness review (DF-03), the limit comparison (DF-05), the affiliate file contents (DF-06), and several retention steps (DF-09) are described in plain words because the required rows assign no code. Until they have one, the system cannot prove those steps happened. The scope of the annual retention row was inferred from the notes.
- **Confidentiality and impartiality have no dedicated monitoring.** Breaches are caught only when someone flags them, through the escalation row in DF-10. That row was added because the notes ask for an escalation path; its "promptly upon detection" timing is an assumption.
- **Alert thresholds are proposed.** Early-warning levels in ALERTS/METRICS (for example 80% of a limit, 8% and 16% for affiliates, and 20-day reminders) are working values for the owner to confirm. They are not regulatory limits.
- **Access and routing roles are assumed.** The notes do not name who records Board decisions, who may edit each record, or who handles a matter involving the Chief Compliance Officer or General Counsel. The Supervisory Committee was assumed for the last.
- **Owner and approver are the same person.** The Chief Compliance Officer is the only named approver. The Board should decide whether it must also approve a policy that governs its own members.
- **Version and dates are placeholders for approval.** No version or effective date was supplied. Confirm both at sign-off and reset the next review to 12 months later.
