---
title: Reimbursement, Insurance, and Indemnification of Officials Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Reimbursement, Insurance, Indemnification, D&O, Fidelity Bond, Officials]
---

## General Policy Statement

Pynthia Credit Union reimburses its directors, officers, committee members, and volunteer officials ("officials") for reasonable, documented business expenses, insures them and the institution against liability arising from their service, and indemnifies them only as far as law, the articles, and the bylaws allow. No official decides a matter in which they have a personal interest, and no indemnification payment or advance leaves the institution until it has cleared the federal payment screen. Where the facts, the authority, or the documents are incomplete, the payment waits.

## Timing Matrix {#timing-matrix}

BD means business days.

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Expense pre-approval | Pre-approval request decided → `official.expense_preapproval.decided` | Before expense is incurred (internal: 5 BD from request; enforced by) `expense.preapproval_due_at` | Category, estimate, business purpose | [RII-01](#rii-01-business-expense-reimbursement) |
| Expense report decision | Report submitted → `official.expense_report.submitted` | 30 days from submission (internal: 10 BD; enforced by) `expense.review.due_at` | Receipts, purpose, pre-approval | [RII-01](#rii-01-business-expense-reimbursement) |
| Expense report declined | Report fails the standard | Within 10 BD of submission | Decline reason | [RII-01](#rii-01-business-expense-reimbursement) |
| Expense reimbursement | Report approved for payment | Within 10 BD of approval | Approved report | [RII-01](#rii-01-business-expense-reimbursement) |
| Annual insurance review opens | Review opened → `insurance.review.opened` | Annually; internal: 60 days before earliest policy renewal `insurance.review.due_at` | Coverage schedule, bond minimum | [RII-02](#rii-02-insurance-program-maintenance) |
| Annual insurance review closes | Review completed → `insurance.review.completed` | Within 30 days of review open | Review conclusions | [RII-02](#rii-02-insurance-program-maintenance) |
| Policy bound or renewed | Coverage bound → `insurance.policy.bound` | On or before policy effective date | Policy terms | [RII-02](#rii-02-insurance-program-maintenance) |
| Fidelity bond deficiency | Shortfall reported → `insurance.deficiency.reported` | Immediate on detection; cure initiated within 5 BD | Bond minimum and terms | [RII-02](#rii-02-insurance-program-maintenance) |
| Mandatory indemnification request | Request received → `indemnification.request.received` | Immediately on receipt | Final disposition, expense statement | [RII-03](#rii-03-mandatory-indemnification) |
| Mandatory indemnification authorized | Legal confirms success on the merits → `indemnification.mandatory.authorized` | Within 15 BD of complete submission | Legal review | [RII-03](#rii-03-mandatory-indemnification) |
| Federal screen, mandatory | Screen completed → `indemnification.federal_screen.completed` | Within 5 BD of authorization | Enforcement status, screen result | [RII-03](#rii-03-mandatory-indemnification) |
| Mandatory payment | Payment made → `indemnification.payment.disbursed` | Within 30 days of favorable outcome confirmation `indemnification.payment.due_at` | Liability terms | [RII-03](#rii-03-mandatory-indemnification) |
| Permissive indemnification request | Request received → `indemnification.request.received` | Immediately on receipt | Conduct record, defense budget | [RII-04](#rii-04-permissive-indemnification) |
| Standard-of-conduct determination | Determination made → `indemnification.standard_determination.made` | Within 60 days of complete submission `indemnification.determination_due_at` | Counsel opinion, recusals | [RII-04](#rii-04-permissive-indemnification) |
| Federal screen, permissive | Screen completed → `indemnification.federal_screen.completed` | Within 5 BD of determination | Enforcement status, screen result | [RII-04](#rii-04-permissive-indemnification) |
| Permissive payment | Payment made or blocked → `indemnification.payment.disbursed` | Within 30 days of determination `indemnification.payment.due_at` | Recorded determination | [RII-04](#rii-04-permissive-indemnification) |
| Advance request handled | Request and undertaking assessed → `indemnification.advance.decided` | Within 5 BD of receipt | Written undertaking, defense invoice | [RII-05](#rii-05-advancement-of-expenses) |
| Federal screen, advance | Screen completed → `indemnification.federal_screen.completed` | Within 5 BD of undertaking receipt `indemnification.advance_due_at` | Enforcement status, screen result | [RII-05](#rii-05-advancement-of-expenses) |
| Advance paid | Advance disbursed → `indemnification.advance.disbursed` | Within 10 BD of authorization | Advance balance | [RII-05](#rii-05-advancement-of-expenses) |
| Repayment demand | Official found not entitled → `indemnification.repayment.demanded` | Within 15 BD of final determination | Advance balance, final decision | [RII-05](#rii-05-advancement-of-expenses) |
| Federal screen, every payment | Screen completed → `indemnification.federal_screen.completed` | Before any payment disbursed; within 5 BD of payment authorization | Exclusions list | [RII-06](#rii-06-indemnification-exclusions) |
| Excluded payment blocked | Exclusion found → `indemnification.payment.blocked` | Immediately on determination | Conduct record, legal review | [RII-06](#rii-06-indemnification-exclusions) |
| Decision body selected | Request routed → `indemnification.request.routed` | Within 10 BD of request receipt | Conflict questionnaire | [RII-07](#rii-07-decision-process-and-conflicts) |
| Recusal | Recusal logged → `coi.recusal.logged` | Before any deliberation or vote | Recusal record | [RII-07](#rii-07-decision-process-and-conflicts) |
| Indemnification decision | Decision recorded → `indemnification.decision.recorded` | Within 60 days of complete submission `indemnification.determination_due_at` | Quorum, counsel opinion | [RII-07](#rii-07-decision-process-and-conflicts) |
| Official reports a claim | Claim notified → `indemnification.claim.notified` | Official notifies CCO within 2 BD of awareness | Claim record scope | [RII-08](#rii-08-claims-procedures) |
| Carrier notice | Notice sent → `insurance.carrier_notice.sent` | Within policy-specified notice period (internal: 5 BD from CCO notification; enforced by) `claim.carrier.notice.due_at` | Claim facts, policy notice terms | [RII-08](#rii-08-claims-procedures) |
| Document preservation | Hold placed → `record.hold.placed` | Within 2 BD of claim notification | Hold scope, matter reference | [RII-08](#rii-08-claims-procedures) |
| Matter closed | Matter closed → `claim.matter.closed` | On final resolution | Resolution record | [RII-08](#rii-08-claims-procedures) |
| Decision record filed | Decision recorded → `indemnification.decision.recorded` | At time of decision | Decision file | [RII-09](#rii-09-recordkeeping) |
| Insurance record filed | Coverage bound → `insurance.policy.bound` | At time of binding | Coverage schedule | [RII-09](#rii-09-recordkeeping) |
| Expense record filed | Report decided → `official.expense_report.decided` | At time of decision | Expense report | [RII-09](#rii-09-recordkeeping) |
| Hold applied to records | Hold placed → `record.hold.placed` | Immediately on claim notification (see RII-08) | Hold scope and authorizer | [RII-09](#rii-09-recordkeeping) |
| Hold lifted | Hold released → `record.hold.released` | On final resolution of matter | Release authorization | [RII-09](#rii-09-recordkeeping) |

## RII-01 — Business Expense Reimbursement {#rii-01-business-expense-reimbursement}

- **WHY (Reg cite):** Under [12 CFR §701.33(b)(2)](https://www.ecfr.gov/current/title-12/section-701.33#p-701.33(b)(2)), paying an official's reasonable and proper costs is not prohibited compensation when the board finds the costs necessary or appropriate and they follow written policies with documentation requirements. A payment outside those limits risks being unauthorized compensation.

- **SYSTEM BEHAVIOR:** Reimbursable categories are travel, lodging, meals, education and training, and board materials. Each expense must be reasonable and customary for its purpose and place, serve a stated credit union purpose, and carry an original receipt. Expenses above the Board's threshold for the category need pre-approval before they are incurred; until the Board sets thresholds, every expense needs pre-approval. Personal expenses, guest or family costs, and unsupported expenses are declined, and an expense that needed pre-approval but lacks it is declined. A report may be approved in part. No official decides their own request: the Chief Compliance Officer decides requests from officials, and the Board Chair decides the Chief Compliance Officer's. Only the assigned approver can record a decision, and only Finance can release the reimbursement.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Official's pre-approval request is decided (`official.expense_preapproval.decided`) | Category (`policy_event.category` `from expense`), estimated amount (`policy_event.amount` `from expense/estimate`), business purpose (`policy_decision.purpose` `from expense`), official (`policy_party.party_id` `from official`) | Pre-approval reference (`expense.preapproval_id`) and recorded decision (`official.expense_preapproval.decided`) | Before expense is incurred (internal: 5 BD from request; enforced by) `expense.preapproval_due_at` |
  | Official submits an expense report (`official.expense_report.submitted`) | Amount (`policy_event.amount` `from expense`), category (`policy_event.category` `from expense`), pre-approval reference (`policy_decision.decision_id` `from expense`), business purpose (`policy_decision.purpose` `from expense`), official (`policy_party.party_id` `from official`) | Approval, partial approval, or decline (`official.expense_report.decided`) | 30 days from submission (internal: 10 BD; enforced by) `expense.review.due_at` |
  | Report fails the standard: personal, unsupported, excessive, or missing required pre-approval | The report, its receipts, and the reason it fails | Decline with reason sent to the official (`official.expense_report.decided`) | Within 10 BD of submission |
  | Report is approved for payment | Approved report (`policy_evidence.report_id` `from expense`), official's payment account (`official.payment_account`) | Reimbursement paid (`official.reimbursement.disbursed`) | Within 10 BD of approval |

- **ALERTS/METRICS:** Alert when a report is undecided at 8 BD or an approved report is unpaid at 8 BD. Targets are zero reimbursements without a receipt, zero without required pre-approval, and zero self-approvals.

## RII-02 — Insurance Program Maintenance {#rii-02-insurance-program-maintenance}

- **WHY (Reg cite):** [12 CFR §713.2](https://www.ecfr.gov/current/title-12/section-713.2) makes the board responsible for reviewing fidelity bond and insurance coverage at least annually, and [§713.5](https://www.ecfr.gov/current/title-12/section-713.5) sets the minimum bond; [§741.201](https://www.ecfr.gov/current/title-12/section-741.201) carries the bond requirement to federally insured state-chartered credit unions. [Cal. Corp. Code §317(i)](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=317.&lawCode=CORP) permits insurance for officials, including for liability the corporation could not itself indemnify.

- **SYSTEM BEHAVIOR:** Pynthia maintains five coverages: Directors & Officers (D&O) liability, Errors & Omissions, the required fidelity bond, cyber liability, and Employment Practices Liability. D&O coverage is recorded by part: Side A pays officials when the institution cannot indemnify them, Side B reimburses the institution when it does, and Side C covers the institution's own liability. For every coverage, the coverage schedule states the carrier, limit, deductible, claims-made or occurrence basis, policy period, notice terms, and who is covered. The Board, the insurance broker or risk function, Legal, and the Chief Compliance Officer review the schedule at least annually. A bond below the higher of the federal and applicable state minimum is a deficiency from the moment it is detected, and it stays open until compliant coverage is bound. Before a claims-made policy is replaced or allowed to end, the review confirms that prior acts remain covered. The coverage schedule is write-restricted to the Chief Compliance Officer and the risk function.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Annual insurance review opens (`insurance.review.opened`) | Current coverage schedule (`policy_evidence.coverage_schedule` `from insurance`), required bond minimum (`policy_obligation.minimum` `from insurance`) | Coverage schedule refreshed for the review (`insurance.coverage_schedule.updated`) | Annually; internal: 60 days before earliest policy renewal `insurance.review.due_at` |
  | Annual insurance review is completed (`insurance.review.completed`) | Refreshed schedule with Board, broker or risk function, and Legal input on each coverage | Review conclusions recorded (`insurance.review.completed`) | Within 30 days of review open |
  | New or renewed coverage is bound (`insurance.policy.bound`) | Limits, deductibles, basis, and covered persons (`insurance.policy_terms`) | Bound policy (`insurance.policy.bound`) and revised schedule (`insurance.coverage_schedule.updated`) | On or before policy effective date |
  | Bond is found below the required minimum (`insurance.deficiency.reported`) | Required minimum (`policy_obligation.minimum` `from insurance`), current bond terms (`insurance.fidelity_bond_terms`) | Deficiency reported to the Board (`insurance.deficiency.reported`) and notice to the carrier to cure (`insurance.carrier_notice.sent`) | Immediate on detection; cure initiated within 5 BD |

- **ALERTS/METRICS:** Alert at 90 and 60 days before the earliest renewal, and daily while a bond deficiency is open. Targets are zero days of lapsed coverage and zero days below the bond minimum.

## RII-03 — Mandatory Indemnification {#rii-03-mandatory-indemnification}

- **WHY (Reg cite):** [Cal. Corp. Code §317(d)](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=317.&lawCode=CORP) requires indemnification of expenses actually and reasonably incurred by a person who succeeds on the merits in defending a covered proceeding. [12 CFR §701.33(c)](https://www.ecfr.gov/current/title-12/section-701.33#p-701.33(c)) allows a federal credit union to indemnify officials under the applicable state law or the Model Business Corporation Act.

- **SYSTEM BEHAVIOR:** An official who succeeds on the merits in defending a claim arising from their service is indemnified for actual and reasonable defense expenses, to the extent the bylaws and §317 require. Legal confirms from the final disposition that the outcome was on the merits, that the claim arose from service, and which expenses qualify. No separate standard-of-conduct determination is needed. If the official succeeded on only some claims, only the expenses for those claims qualify here; the rest go through [RII-04](#rii-04-permissive-indemnification). A dismissal or settlement that does not resolve the merits also goes through RII-04. Payment requires both the authorization and a cleared federal screen. Only Legal can record the confirmation, and only Finance can release the payment.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Official requests indemnification after a favorable outcome (`indemnification.request.received`) | Final disposition (`indemnification.disposition_record`), expense statement (`policy_evidence.statement` `from indemnification`), request (`policy_decision.request` `from indemnification`), official (`policy_party.party_id` `from official`) | Request logged (`indemnification.request.received`) and routed to Legal and the Chief Compliance Officer (`indemnification.request.routed`) | Immediately on receipt |
  | Legal confirms success on the merits (`indemnification.mandatory.authorized`) | Legal review of the disposition and expenses (`policy_decision.legal_review` `from indemnification`) | Mandatory indemnification authorized (`indemnification.mandatory.authorized`) | Within 15 BD of complete submission |
  | Federal payment screen is completed (`indemnification.federal_screen.completed`) | Enforcement status (`policy_decision.authority_status` `from indemnification`), screen result (`policy_decision.check_result` `from indemnification`) | Screen result recorded (`indemnification.federal_screen.completed`) | Within 5 BD of authorization |
  | Authorized and cleared payment is made (`indemnification.payment.disbursed`) | Amounts and liability terms (`indemnification.liability_terms`), official's payment account (`official.payment_account`) | Payment to the official (`indemnification.payment.disbursed`) | Within 30 days of favorable outcome confirmation `indemnification.payment.due_at` |

- **ALERTS/METRICS:** Alert when a complete request is unauthorized at 12 BD or an authorized payment is unpaid at 25 days. The target is zero payments without both a legal confirmation and a cleared screen.

## RII-04 — Permissive Indemnification {#rii-04-permissive-indemnification}

- **WHY (Reg cite):** [Cal. Corp. Code §317(b) and (c)](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=317.&lawCode=CORP) permit indemnification only when the person acted in good faith and in a manner reasonably believed to be in the corporation's best interests, with tighter limits on claims brought by or for the corporation. [12 CFR §701.33(c)](https://www.ecfr.gov/current/title-12/section-701.33#p-701.33(c)) further bars a federal credit union from indemnifying certain gross negligence, recklessness, or willful misconduct affecting members' fundamental rights.

- **SYSTEM BEHAVIOR:** For a settlement, an adverse judgment, or an outcome that did not reach the merits, the decision body chosen under [RII-07](#rii-07-decision-process-and-conflicts) determines whether the official met the standard: good faith and a reasonable belief that the action was in the institution's best interest. In a criminal matter, the official must also have had no reasonable cause to believe the conduct was unlawful. A settlement or adverse judgment does not by itself prove the standard was missed. When the claim was brought by or for Pynthia, a judgment against the official and amounts paid to settle are not indemnified, and expenses are payable only where §317(c) allows, including any court approval it requires. The determination states the facts relied on and the amount allowed. If the standard is not met, or the screen does not clear, the payment is blocked. Only the decision body can record the determination.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Official requests indemnification for a settlement, judgment, or other outcome (`indemnification.request.received`) | Conduct record (`indemnification.conduct_record`), defense budget (`indemnification.defense_budget`), expense statement (`policy_evidence.statement` `from indemnification`), request (`policy_decision.request` `from indemnification`), official (`policy_party.party_id` `from official`) | Request logged (`indemnification.request.received`) and routed for decision-body selection (`indemnification.request.routed`) | Immediately on receipt |
  | Decision body determines whether the standard was met (`indemnification.standard_determination.made`) | Counsel opinion (`indemnification.counsel_opinion`), decision body (`policy_party.deciding_authority` `from indemnification`), recusals (`indemnification.recusal_record`) | Written determination (`indemnification.standard_determination.made`) and decision (`indemnification.decision.recorded`) | Within 60 days of complete submission `indemnification.determination_due_at` |
  | Federal payment screen is completed (`indemnification.federal_screen.completed`) | Enforcement status (`policy_decision.authority_status` `from indemnification`), screen result (`policy_decision.check_result` `from indemnification`) | Screen result recorded (`indemnification.federal_screen.completed`) | Within 5 BD of determination |
  | Payment is released after a favorable determination and cleared screen, or stopped (`indemnification.payment.disbursed`) | Official's payment account (`official.payment_account`) | Payment to the official (`indemnification.payment.disbursed`), or a block if either condition fails (`indemnification.payment.blocked`) | Within 30 days of determination `indemnification.payment.due_at` |

- **ALERTS/METRICS:** Alert when a complete request is undetermined at 45 days. Targets are zero payments without a written determination and zero determinations that omit the standard-of-conduct finding.

## RII-05 — Advancement of Expenses {#rii-05-advancement-of-expenses}

- **WHY (Reg cite):** [Cal. Corp. Code §317(f)](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=317.&lawCode=CORP) allows defense expenses to be advanced before final disposition on an undertaking to repay if the person is ultimately not entitled to indemnification. In an administrative proceeding or civil action brought by a federal banking regulator, [12 CFR §750.5](https://www.ecfr.gov/current/title-12/section-750.5) adds board findings and a written repayment agreement.

- **SYSTEM BEHAVIOR:** Pynthia may advance reasonable defense costs before a matter is resolved once the official has signed a written undertaking to repay and the federal screen has cleared. An advance is not a finding that the official met the standard of conduct. When a federal regulator brought the proceeding, the Board, without the official, must also find after due investigation that the official acted in good faith and in a manner they believed was in Pynthia's best interests, and that the payment will not materially harm Pynthia's safety and soundness. Each later invoice is reviewed on its own, and advances stop if an exclusion in [RII-06](#rii-06-indemnification-exclusions) is determined to apply. If the official is finally found not entitled to indemnification, Pynthia demands repayment of the outstanding advance balance. Only the decision body can authorize an advance, and only Finance can release it.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Advance request and undertaking are assessed for decision (`indemnification.advance.decided`) | Defense invoice (`indemnification.defense_invoice`), request (`policy_decision.request` `from indemnification`), signed undertaking (`indemnification.undertaking`), official (`policy_party.party_id` `from official`) | Assessed advance file, held until the federal screen clears | Within 5 BD of receipt |
  | Federal payment screen is completed (`indemnification.federal_screen.completed`) | Enforcement status (`policy_decision.authority_status` `from indemnification`), screen result (`policy_decision.check_result` `from indemnification`) | Advance authorized or declined (`indemnification.advance.decided`) | Within 5 BD of undertaking receipt `indemnification.advance_due_at` |
  | Authorized advance is paid (`indemnification.advance.disbursed`) | Advance balance (`policy_resource.source_balance` `from indemnification`), official's payment account (`official.payment_account`) | Advance paid and balance increased (`indemnification.advance.disbursed`) | Within 10 BD of authorization |
  | Official is finally found not entitled, and repayment is demanded (`indemnification.repayment.demanded`) | Outstanding advance balance (`policy_resource.source_balance` `from indemnification`), final decision (`indemnification.decision.recorded`) | Written repayment demand (`indemnification.repayment.demanded`) | Within 15 BD of final determination |

- **ALERTS/METRICS:** Report outstanding advances by official and age to the Board quarterly. Targets are zero advances without a signed undertaking and zero repayment demands later than 15 BD.

## RII-06 — Indemnification Exclusions {#rii-06-indemnification-exclusions}

- **WHY (Reg cite):** For credit unions, [12 U.S.C. §1786(t)](https://www.law.cornell.edu/uscode/text/12/1786) and [12 CFR §750.3](https://www.ecfr.gov/current/title-12/section-750.3) prohibit certain indemnification payments to institution-affiliated parties, with exceptions in [§750.5](https://www.ecfr.gov/current/title-12/section-750.5). The parallel bank rules, [12 U.S.C. §1828(k)](https://www.law.cornell.edu/uscode/text/12/1828) and [12 CFR §359.3](https://www.ecfr.gov/current/title-12/section-359.3), govern FDIC-insured institutions; Pynthia adopts them as an internal standard, so a payment barred by either set is barred here.

- **SYSTEM BEHAVIOR:** Pynthia does not indemnify bad faith, a knowing violation of law, breach of the duty of loyalty, a transaction that gave the official an improper personal benefit, or any payment barred by the federal rules cited above. The federal bar covers a penalty, judgment, or related legal expense when a regulator's administrative or civil action ends with the official assessed a money penalty, removed or prohibited from the industry, or ordered to cease and desist or take corrective action. The indemnification limits apply whether or not Pynthia is in troubled condition, and insurance may not be bought to pay a barred penalty or judgment. Every payment and advance is screened, including mandatory ones. An unclear result is flagged and treated as not cleared until Legal resolves it. An exclusion overrides any contract, bylaw, or earlier approval. The screen result and any block are write-restricted to the Chief Compliance Officer and Legal, and neither may screen a matter in which they are the official.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Federal payment screen is completed for a proposed payment or advance (`indemnification.federal_screen.completed`) | Enforcement status (`policy_decision.authority_status` `from indemnification`), screen result (`policy_decision.check_result` `from indemnification`) | Screen result (`indemnification.federal_screen.completed`), with a flag to Legal when the result is adverse or unclear (`indemnification.federal_screen.flagged`) | Before any payment disbursed; within 5 BD of payment authorization |
  | An exclusion is determined to apply (`indemnification.payment.blocked`) | Conduct record (`indemnification.conduct_record`), legal review (`policy_decision.legal_review` `from indemnification`) | Payment blocked and the official told why (`indemnification.payment.blocked`) | Immediately on determination |

- **ALERTS/METRICS:** Alert on every flagged screen and on any disbursement attempt without a cleared screen. The target is zero barred payments; report blocked payments to the Board at its next meeting.

## RII-07 — Decision Process and Conflicts {#rii-07-decision-process-and-conflicts}

- **WHY (Reg cite):** [Cal. Corp. Code §317(e)](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=317.&lawCode=CORP) limits who may authorize permissive indemnification: a majority of a quorum of directors who are not parties, independent legal counsel in a written opinion if that quorum is unavailable, the shareholders with the interested person's shares excluded, or the court. [12 CFR §750.5](https://www.ecfr.gov/current/title-12/section-750.5) also keeps the affected official out of the board's deliberation.

- **SYSTEM BEHAVIOR:** The decision body is chosen in this order: a majority vote of a quorum of disinterested directors; if that quorum cannot be formed, independent legal counsel in a written opinion; or, where the law or bylaws call for it, the members, with the interested official not voting. A court may also decide. A director is interested if they are a party to the matter, seek payment from it, or have a conflict under the Director Fiduciary Duties Policy, which defines conflicts and recusal rules. An interested official supplies facts when asked but leaves before deliberation, does not vote, and does not count toward the quorum. Counsel is independent only if they do not represent the official or have a stake in the outcome. If the Chief Compliance Officer is interested, the Board Chair runs the process. No decision is valid until every recusal is logged. Decision-body selection is write-restricted to the Chief Compliance Officer or that substitute.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Indemnification request is routed for decision (`indemnification.request.routed`) | Conflict questionnaire responses (`policy_evidence.questionnaire` `from coi`), request (`policy_decision.request` `from indemnification`), official (`policy_party.party_id` `from official`) | Decision body selected (`indemnification.decision_body.selected`) | Within 10 BD of request receipt |
  | Interested official recuses (`coi.recusal.logged`) | Matter reference (`policy_evidence.matter_ref` `from coi`), recusal details (`indemnification.recusal_record`) | Recusal logged (`coi.recusal.logged`) and added to the matter file (`indemnification.recusal_record`) | Before any deliberation or vote |
  | Decision body decides the request (`indemnification.decision.recorded`) | Disinterested quorum (`board.disinterested_quorum`), conduct record (`indemnification.conduct_record`), counsel opinion (`indemnification.counsel_opinion`) | Written decision with reasons, votes, and amount (`indemnification.decision.recorded`) | Within 60 days of complete submission `indemnification.determination_due_at` |

- **ALERTS/METRICS:** Alert when no decision body is selected at 8 BD. Targets are zero votes by an interested official and zero decisions recorded before their recusals.

## RII-08 — Claims Procedures {#rii-08-claims-procedures}

- **WHY (Reg cite):** Coverage bought under [Cal. Corp. Code §317(i)](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=317.&lawCode=CORP) and the bond required by [12 CFR §713.3](https://www.ecfr.gov/current/title-12/section-713.3) protect officials only if notice and cooperation terms are met. The deadlines below come from the insurance contracts and internal standards, not from a regulation.

- **SYSTEM BEHAVIOR:** An official who learns of a claim, or of facts that could reasonably become one, tells the Chief Compliance Officer. The Chief Compliance Officer notifies every carrier whose coverage could respond, including for potential claims under claims-made policies. If a policy requires notice sooner than the internal deadline, the policy controls. Relevant records are placed on hold and stay on hold until the matter is finally resolved. Officials cooperate with the carrier and defense counsel. They do not admit liability, agree to settle, take on defense costs, or speak publicly about the matter without approval from Legal and any carrier consent the policy requires. All outside communication goes through Legal. Claim files are restricted to Legal, the Chief Compliance Officer, and people they authorize.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Official reports a claim or potential claim (`indemnification.claim.notified`) | Records involved (`policy_resource.data_scope` `from claim`), official (`policy_party.party_id` `from official`) | Claim notice logged (`indemnification.claim.notified`) and carrier-notice clock started (`claim.carrier.notice.due_at`) | Official notifies CCO within 2 BD of awareness |
  | Relevant records are placed on hold (`record.hold.placed`) | Hold scope (`policy_resource.data_scope` `from legal/hold_scope`), matter reference (`policy_evidence.matter_ref` `from legal/matter_id`) | Preservation hold in force (`record.hold.placed`) | Within 2 BD of claim notification |
  | Carrier is notified (`insurance.carrier_notice.sent`) | Claim facts, documents received, affected policies, and each policy's notice terms | Written notice to each carrier (`insurance.carrier_notice.sent`) | Within policy-specified notice period (internal: 5 BD from CCO notification; enforced by) `claim.carrier.notice.due_at` |
  | Matter is finally resolved (`claim.matter.closed`) | Judgment, settlement, or dismissal (`claim.resolution_record`) | Matter closed (`claim.matter.closed`) and hold released (`record.hold.released`) | On final resolution |

- **ALERTS/METRICS:** Alert when carrier notice is unsent at 3 BD. Targets are zero late carrier notices and zero coverage denials for late notice.

## RII-09 — Recordkeeping {#rii-09-recordkeeping}

- **WHY (Reg cite):** [12 CFR Part 749](https://www.ecfr.gov/current/title-12/part-749) requires federally insured credit unions to maintain a records preservation program and provides retention guidelines. [12 CFR §701.33(b)(2)](https://www.ecfr.gov/current/title-12/section-701.33#p-701.33(b)(2)) ties expense reimbursement to written documentation requirements.

- **SYSTEM BEHAVIOR:** Reimbursement decisions, bound insurance policies, and indemnification decisions become records when they are made, with their supporting documents attached. Each record's class and period come from the retention schedule in the Record Retention Policy. D&O policies, claims, and indemnification decisions are classed as permanent unless that schedule says otherwise. A record on hold is not destroyed even if its retention period has ended. A hold is lifted only on written release authorization, after which the normal retention clock resumes. Records cannot be edited after filing; corrections are added as new entries. Read access is limited to the Chief Compliance Officer, Legal, Finance for expense records, auditors, and examiners.

- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Expense report is decided (`official.expense_report.decided`) | Expense report with receipts (`policy_evidence.report_id` `from expense`) | Expense record filed (`record.created`) and retention clock set (`record.retention_clock_set`) | At time of decision |
  | Insurance coverage is bound (`insurance.policy.bound`) | Coverage schedule (`policy_evidence.coverage_schedule` `from insurance`) | Insurance record filed (`record.created`) and retention class and clock set (`record.retention_clock_set`) | At time of binding |
  | Indemnification decision is recorded (`indemnification.decision.recorded`) | Conduct record (`indemnification.conduct_record`), counsel opinion (`indemnification.counsel_opinion`), undertaking (`indemnification.undertaking`) | Decision record filed (`record.created`) and retention class and clock set (`record.retention_clock_set`) | At time of decision |
  | Hold is placed on records of a claim (`record.hold.placed`) | Hold scope (`policy_resource.data_scope` `from legal/hold_scope`), matter reference (`policy_evidence.matter_ref` `from legal/matter_id`), person authorizing the hold (`policy_party.deciding_authority` `from record`) | Destruction suspended for the records in scope (`record.hold.placed`) | Immediately on claim notification (see RII-08) |
  | Hold is lifted (`record.hold.released`) | Release authorization (`policy_decision.release_authority` `from record`) | Hold released (`record.hold.released`) and retention clock reset (`record.retention_clock_set`) | On final resolution of matter |

- **ALERTS/METRICS:** Alert on any decision or bound policy with no filed record by the end of the day. The target is zero records destroyed while on hold.

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer, administers this policy and reports on it to the Board.
- **Approver:** Patrick Wilson, Chief Compliance Officer.
- **Required participants:** The Board sets expense thresholds, reviews insurance, and serves as decision body when disinterested. The insurance broker or risk function advises on coverage. Legal confirms outcomes, reviews exclusions, and controls claim communications.
- **Review cadence:** At least every 12 months, and sooner if the articles, bylaws, insurance program, or governing law change, or if Pynthia enters troubled condition.
- **Exceptions:** None are permitted to the exclusions, the federal screen, the repayment undertaking, or recusal.
- **Related policies:** Director Fiduciary Duties Policy (duties, conflicts, recusal rules); Third-Party Risk Policy (broker and vendor oversight); Record Retention Policy (periods and destruction); Charitable Donation Accounts Policy (charitable contributions). Compensation and expenses of staff who are not officials are out of scope.

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **Charter type is not stated.** 12 CFR §701.33 binds federal credit unions, while the state bond requirement supplied for this policy applies to state-chartered ones. Legal must confirm the charter. If Pynthia is state-chartered, §701.33 applies here only as an internal standard.
- **The federal payment restrictions supplied are bank rules.** The source material names FDIC Part 359 and 12 U.S.C. §1828(k). This policy treats 12 U.S.C. §1786(t) and 12 CFR Part 750 as the binding credit union rules and adopts the bank rules as an internal standard. Legal must confirm.
- **The governing California indemnification statute needs confirmation.** This policy follows Corporations Code §317 as instructed. Legal must confirm that it governs Pynthia rather than the nonprofit mutual benefit corporation provision, §7237, and that reading "members" for "shareholders" is correct.
- **The articles provision needs confirmation.** The source material cites [Corporations Code §204(a)(10)](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=204.&lawCode=CORP) for indemnification authority. That paragraph appears to address limits on director liability, with paragraph (a)(11) addressing indemnification beyond §317. No control relies on it until Legal confirms the citation and whether Pynthia's articles use it.
- **The state bond minimum is not cited.** The source material refers to a DFPI fidelity bond requirement without a section or amount. The higher-of rule in RII-02 depends on that figure.
- **Insurance program details are missing.** Carriers, limits, deductibles, claims-made or occurrence basis, and covered persons must be confirmed against the policies in force before this policy is final.
- **Articles and bylaws were not provided.** Indemnification scope, any member-vote requirement, and any broader or narrower commitment must be checked against their text.
- **Expense thresholds are not set.** The Board must adopt pre-approval amounts by category. Requiring pre-approval for everything until then is an assumption.
- **Expense decision rights are assumed.** The source material does not name approvers. The Chief Compliance Officer as approver, and the Board Chair for the Chief Compliance Officer's own requests, need Board confirmation.
- **Guest travel is excluded by assumption.** Federal rules may allow limited guest travel for officials. The Board must decide if it wants to permit it.
- **Coverage of all officials is assumed.** The source material limits mandatory indemnification to directors and officers. This policy extends it to committee members and volunteers because they are in scope; the bylaws must support that.
- **Hold deadlines conflict.** The published rows require a hold within 2 BD of claim notification in RII-08 and immediately in RII-09. Both are kept as published. Until the policy is revised, follow the immediate deadline.
- **Some published rows have uncoded cells.** Two RII-01 rows have no trigger code, one RII-01 row, one RII-02 row, and one RII-08 row have no input code, and one RII-05 row has no output code. They are kept as published and described in words, so engineering cannot monitor those cells until codes are assigned.
- **Some published triggers and outputs may not be emitted.** Several payment, routing, selection, notification, and binding codes are listed in the vocabulary as data fields but not as events. Engineering must confirm that each is emitted.
- **Some legal conditions have no dedicated evidence.** Court approval under §317(c) and the Board findings and official's exclusion under §750.5 have no specific field. They must be documented in the conduct record, legal review, or counsel opinion.
- **The advance timeline may be too short for regulator-initiated matters.** The Board may not be able to investigate and make the §750.5 findings within the published 5 BD. If the findings are not made, the advance is not authorized.
- **Controlled communications have no event.** The restriction on admissions, settlements, and public statements is a conduct rule monitored by Legal, with no system signal.
- **Permanent retention is an internal choice.** It follows the source material's statement that D&O matters are typically permanent, and must be matched to the Record Retention Policy schedule.
- **Alert thresholds are assumed.** Warning points earlier than the published deadlines, and the quarterly advance report, are operational proposals to confirm.
- **Approval is not independent.** The Chief Compliance Officer is the owner, the only listed approver, and an officer who may benefit from this policy. The Board should approve it, and must do so where the law requires board-adopted policies.
- **Version and dates are placeholders.** No version, effective date, or approval date was provided. Set them when the policy is approved.
- **California statute links use the state's official site.** eCFR does not carry state statutes, so those links go to California Legislative Information.
