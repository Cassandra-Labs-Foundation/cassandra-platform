---
title: Member Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Member, Membership, Onboarding, Change of Address, Disputes, Expulsion, Estate Handling, Member Records]
---

# Member Policy

## General Policy Statement {#general-policy-statement}

Pynthia Credit Union treats every member fairly and consistently from application through the end of membership. This policy covers all members, all their accounts and all service channels. It requires verified identity before membership begins or an address changes, timely answers to complaints and disputes, documented reasons and notice before the credit union limits or ends a relationship, and a chance to be heard before expulsion. Related programs keep their own rules: identity verification (BSA Policy), Red Flags technical controls (Information Security Policy), privacy notices and sharing (Privacy Policy), retention schedules (Record Retention Policy), complaint logging and UDAAP monitoring (Compliance Policy), online and mobile channels (E-Commerce Policy) and account disclosure content (Truth-in-Savings Policy).

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Eligibility decision | Application submitted → `member.application.submitted` | Immediate — before account creation | Field-of-membership rules | [MP-01](#mp-01-membership-eligibility-and-onboarding) |
| Ineligibility notice | Eligibility rule failed → `member.eligibility_rule.failed` | Internal SLA: 3 business days | Internal standard | [MP-01](#mp-01-membership-eligibility-and-onboarding) |
| Membership activation | Identity approved → `verification.completed` | Same business day as CIP pass | [31 CFR §1020.220](https://www.ecfr.gov/current/title-31/section-1020.220) | [MP-01](#mp-01-membership-eligibility-and-onboarding) |
| Notice of address change | Notice to prior address → `member.address_notice.sent` | Same business day as address change | [16 CFR §681.2](https://www.ecfr.gov/current/title-16/section-681.2) | [MP-02](#mp-02-account-maintenance-and-change-of-address) |
| Card request during address hold | Card requested → `card.request_during_address_hold` | Hold expires 7 calendar days after address change | Internal standard | [MP-02](#mp-02-account-maintenance-and-change-of-address) |
| Suspicious address change | Red flag detected → `redflag.detected` | Same business day | [16 CFR §681.1](https://www.ecfr.gov/current/title-16/section-681.1) | [MP-02](#mp-02-account-maintenance-and-change-of-address) |
| Preference or opt-out change | Preferences updated → `member.preferences.updated` | Opt-out effective within 1 business day | [12 CFR §1016.7](https://www.ecfr.gov/current/title-12/section-1016.7) | [MP-03](#mp-03-member-communications-and-preferences) |
| Failed electronic delivery | Delivery failed → `member.delivery.failed` | Same business day as failure | Internal standard | [MP-03](#mp-03-member-communications-and-preferences) |
| Complaint logged | Complaint received → `complaint.received` | Logged same business day | Internal standard | [MP-04](#mp-04-member-disputes-and-dispute-resolution) |
| Complaint acknowledged | Acknowledgment → `complaint.acknowledged` | 5 business days from receipt | Internal standard | [MP-04](#mp-04-member-disputes-and-dispute-resolution) |
| Regulator-routed complaint | DFPI or CFPB complaint received → `complaint.regulator.received` | Same business day as receipt | Internal standard | [MP-04](#mp-04-member-disputes-and-dispute-resolution) |
| Final complaint response | Investigation completed → `complaint.investigation.completed` | 45 calendar days from receipt | Internal standard | [MP-04](#mp-04-member-disputes-and-dispute-resolution) |
| Provisional credit | Credit comes due → `dispute.provisional_credit_due_at` | 10 business days from dispute receipt | [12 CFR §1005.11(c)](https://www.ecfr.gov/current/title-12/section-1005.11#p-1005.11(c)) | [MP-04](#mp-04-member-disputes-and-dispute-resolution) |
| Dispute result | Investigation completed → `dispute.investigation.completed` | 45 calendar days from dispute receipt | [12 CFR §1005.11(c)](https://www.ecfr.gov/current/title-12/section-1005.11#p-1005.11(c)) | [MP-04](#mp-04-member-disputes-and-dispute-resolution) |
| Restriction notice | Restriction applied → `account.lock.applied` | Same business day | Internal standard | [MP-05](#mp-05-account-restrictions-and-closures) |
| Closure notice | Closure approved → `account.closure.approved` | At least 10 calendar days before closure (internal SLA); immediate if required by law | Internal standard | [MP-05](#mp-05-account-restrictions-and-closures) |
| Closure payout | Account closed → `account.closed` | Payout within 5 business days | Internal standard | [MP-05](#mp-05-account-restrictions-and-closures) |
| Expulsion notice | Notice sent → `member.expulsion_notice.sent` | Prompt written notice; hearing-request window = 30 calendar days from notice date | [12 U.S.C. §1764](https://www.law.cornell.edu/uscode/text/12/1764) | [MP-06](#mp-06-member-expulsion) |
| Expulsion hearing | Hearing requested → `member.expulsion_hearing.requested` | Special meeting convened within a reasonable time per bylaws | [12 U.S.C. §1764](https://www.law.cornell.edu/uscode/text/12/1764) | [MP-06](#mp-06-member-expulsion) |
| Expulsion payout | Payout sent → `member.expulsion_payout.sent` | As funds become available; internal SLA: 30 calendar days | Internal standard | [MP-06](#mp-06-member-expulsion) |
| Expulsion report | Report filed → `expulsion.board_report.filed` | Next normally scheduled Board and Supervisory Committee meeting | Internal standard | [MP-06](#mp-06-member-expulsion) |
| Member death | Death reported → `member.death.reported` | Same business day | Internal standard | [MP-07](#mp-07-member-death-and-estate-handling) |
| Benefit payment received after death | Post-death payment identified | Per Reg E and ACH rules (typically within 5 business days) | [31 CFR §210.10](https://www.ecfr.gov/current/title-31/section-210.10) | [MP-07](#mp-07-member-death-and-estate-handling) |
| Estate payout | Claimant verification finished → `verification.completed` | Internal SLA: 30 calendar days from complete documentation | Internal standard | [MP-07](#mp-07-member-death-and-estate-handling) |
| Record access | Member record accessed | Real time — every access | [12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0) | [MP-08](#mp-08-member-records-and-privacy) |
| Legal hold | Hold placed → `record.hold.placed` | Immediate upon hold order | Internal standard | [MP-08](#mp-08-member-records-and-privacy) |
| First service response | Response sent → `service.first_response.sent` | 1 business day from receipt | Internal standard | [MP-09](#mp-09-member-service-standards) |
| Service resolution | Inquiry resolved → `service.resolved` | 5 business days from receipt | Internal standard | [MP-09](#mp-09-member-service-standards) |

## MP-01 — Membership Eligibility and Onboarding {#mp-01-membership-eligibility-and-onboarding}

- **WHY (Reg cite):** A credit union may serve only people within its field of membership, under the [California Credit Union Law, Fin. Code Division 5](https://leginfo.legislature.ca.gov/faces/codes_displayexpandedbranch.xhtml?tocCode=FIN&division=5.&title=&part=&chapter=&article=) or, for a federal charter, [12 U.S.C. §1759](https://www.law.cornell.edu/uscode/text/12/1759). It must also identify each customer who opens an account under [31 CFR §1020.220](https://www.ecfr.gov/current/title-31/section-1020.220).
- **SYSTEM BEHAVIOR:** The system tests each application against the field-of-membership rule and records the basis for the result before any account exists. An eligible applicant then goes through identity verification under the BSA Policy. Membership and the account become active only when the applicant has been found eligible and the verification itself is approved; a provider match while verification is still pending is not enough. A denied verification stops onboarding, and an ineligible applicant receives a written notice. Eligibility rules are write-restricted to Compliance, and verification results are write-restricted to BSA.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Applicant submits a membership application (`member.application.submitted`) | Date of birth (`entity.date_of_birth`), name (`policy_party.name` `from entity`), taxpayer ID (`policy_party.tax_id` `from entity`), eligibility basis (`policy_decision.grounds` `from member`), eligibility rule (`policy_decision.exception_rule` `from member`) | Recorded eligibility decision: denied (`member.eligibility.denied`) or determined (`member.eligibility.determined`) | Immediate — before account creation |
  | Applicant fails the eligibility rule (`member.eligibility_rule.failed`) | Applicant contact (`policy_party.contact` `from entity`), rule that was not met (`policy_decision.exception_rule` `from member`) | Written ineligibility notice (`member.ineligibility_notice.sent`) | Internal SLA: 3 business days |
  | Identity verification is opened (`verification.created`) | Verification provider (`verification.provider`), verification type (`policy_decision.review_type` `from verification`) | Completed verification record (`verification.completed`) | Per BSA Policy SLA |
  | Identity verification is approved (`verification.completed` with status `approved`) | Eligibility determination (`policy_decision.determination` `from member`), provider result (`policy_decision.check_result` `from verification`), verification status (`policy_decision.status_code` `from verification`) | Account created (`account.created`) and membership activated (`member.activated`) | Same business day as CIP pass |
  | Identity verification is denied (`verification.denied`) | Provider result (`policy_decision.check_result` `from verification`), verification status (`policy_decision.status_code` `from verification`) | Onboarding stopped, with the outcome kept in the application record | Same business day as CIP outcome |

<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before member.activated** Keep the opening prerequisite in place. Verify approved identity and eligibility before activation. A provider match with pending verification cannot authorize activation.
<!-- policy-api:end -->

- **ALERTS/METRICS:** Target zero accounts created without both an eligibility determination and an approved verification. Alert on any ineligibility notice older than 3 business days, and track the denial rate by eligibility rule.

## MP-02 — Account Maintenance and Change of Address {#mp-02-account-maintenance-and-change-of-address}

- **WHY (Reg cite):** Identity thieves often redirect mail before ordering a card. The Red Flags Rule requires a program to detect this ([16 CFR §681.1](https://www.ecfr.gov/current/title-16/section-681.1)) and requires card issuers to validate an address change before sending an additional or replacement card ([16 CFR §681.2](https://www.ecfr.gov/current/title-16/section-681.2)). Federal credit unions follow the matching NCUA rules at [12 CFR §717.90](https://www.ecfr.gov/current/title-12/section-717.90) and [12 CFR §717.91](https://www.ecfr.gov/current/title-12/section-717.91).
- **SYSTEM BEHAVIOR:** No address changes until the member's identity is verified and approved. The system then records the new address, notifies the prior address with a way to report a change the member did not make, and holds new cards and paper statements bound for the new address for 7 calendar days. The end of the hold does not by itself clear a card for issue: for at least the first 30 days after an address-change notification, an additional or replacement card also needs the address validation run under the Information Security Policy. A suspicious change opens a Red Flags case, and a change the member disputes stays on hold while it is reviewed. Address fields are write-restricted to Member Services staff and verified member sessions; only BSA or Compliance may close a Red Flags case.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Member asks to change an address | New address (`entity.address_new`), prior address (`entity.address_previous`), identity check method (`member.identity_check_method`), verification status (`policy_decision.status_code` `from verification`) | Completed identity verification (`verification.completed`) | Before change is processed |
  | Identity verification for the change is approved (`verification.completed` with status `approved`) | New address (`entity.address_new`), prior address (`entity.address_previous`) | Address updated (`entity.address.changed`), hold started (`member.address.hold.expires_at`) and notice prepared (`member.address_notice`) | Same business day |
  | Address-change notice goes to the prior address (`member.address_notice.sent`) | New address (`entity.address_new`), prior address (`entity.address_previous`), member ID (`policy_party.party_id` `from member`) | Notice of address change (`member.address_notice.sent`) | Same business day as address change |
  | Card is requested during the address hold (`card.request_during_address_hold`) | Reissue request (`card.reissue_request`), hold expiry (`policy_obligation.expires_at` `from member`) | Card held until the hold expires (`member.address.hold.expires_at`) | Hold expires 7 calendar days after address change |
  | Red flag is detected on the change (`redflag.detected`) | Address and reissue match (`policy_decision.eligibility_match` `from redflag`), rule set applied (`redflag.ruleset`), step-up requirement (`policy_decision.additional_control` `from redflag`) | Red Flags case (`redflags.case.opened`) and new identity verification (`verification.created`) | Same business day |
  | Member reports that they did not make the change | Member contact (`policy_party.contact` `from entity`), dispute indicator (`member.address_change_disputed`) | Disputed change recorded (`member.address_change_disputed`) | Same business day as member contact |

- **ALERTS/METRICS:** Target zero address changes without an approved verification, and zero cards or paper statements sent to a new address during a hold. Alert on any prior-address notice not sent the same business day, and track disputed changes as a share of all changes.

## MP-03 — Member Communications and Preferences {#mp-03-member-communications-and-preferences}

- **WHY (Reg cite):** Required disclosures may be delivered electronically only with the member's E-SIGN consent ([15 U.S.C. §7001](https://www.law.cornell.edu/uscode/text/15/7001)). Members may opt out of certain information sharing ([12 CFR §1016.7](https://www.ecfr.gov/current/title-12/section-1016.7)), and account disclosures must reach them on time ([12 CFR §707.4](https://www.ecfr.gov/current/title-12/section-707.4)).
- **SYSTEM BEHAVIOR:** The system stores each member's delivery channel, consent evidence and opt-outs, and checks them before sending anything. Electronic delivery of required disclosures needs captured E-SIGN consent; without it, delivery is on paper. Withdrawn consent or a failed electronic delivery returns the member to paper. An opt-out from marketing or sharing never stops a legally required disclosure. Preferences are write-restricted to the member and to Member Services acting on the member's instruction.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Member changes delivery preferences or opts out (`member.preferences.updated`) | Delivery channel (`policy_event.channel` `from member`), E-SIGN consent evidence (`member.esign_consent_evidence`), member ID (`policy_party.party_id` `from member`), opt-out scope (`policy_resource.data_scope` `from privacy`) | Updated preferences (`member.preferences.updated`) and opt-out passed to connected systems (`privacy.optout_propagated`) | Opt-out effective within 1 business day `privacy.optout.propagation.due_at` |
  | Member withdraws consent to electronic delivery | Member ID (`policy_party.party_id` `from member`) | Delivery returned to paper (`member.channel_reverted`) | Effective immediately; propagated within 1 business day |
  | Required disclosure is triggered (`disclosure.initiated`) | Disclosure template (`policy_evidence.template_id` `from disclosure`), delivery channel (`policy_event.channel` `from member`), E-SIGN consent (`member.esign_consent.captured`) | Disclosure delivered (`disclosure.account_opening.delivered`) | Per disclosure-specific deadline (see Truth-in-Savings Policy for content) |
  | Electronic delivery fails (`member.delivery.failed`) | Failure reason (`policy_finding.failure_reason` `from member`), member ID (`policy_party.party_id` `from member`) | Delivery returned to paper (`member.channel_reverted`) | Same business day as failure |

- **ALERTS/METRICS:** Target zero required disclosures sent electronically without consent evidence. Alert on any opt-out not passed on within 1 business day, and track the electronic delivery failure rate.

## MP-04 — Member Disputes and Dispute Resolution {#mp-04-member-disputes-and-dispute-resolution}

- **WHY (Reg cite):** Regulation E sets the process and deadlines for electronic fund transfer errors on consumer accounts ([12 CFR §1005.11](https://www.ecfr.gov/current/title-12/section-1005.11)). Complaint handling also guards against unfair, deceptive or abusive practices under [12 U.S.C. §5536](https://www.law.cornell.edu/uscode/text/12/5536) and the [California Consumer Financial Protection Law, Fin. Code Division 24](https://leginfo.legislature.ca.gov/faces/codes_displayexpandedbranch.xhtml?tocCode=FIN&division=24.&title=&part=&chapter=&article=).
- **SYSTEM BEHAVIOR:** Every complaint, from any channel, is logged, acknowledged, investigated and answered in writing. Complaints routed by the DFPI or CFPB go to the Chief Compliance Officer as the designated officer on the day they arrive. A Regulation E dispute starts its clock on receipt, whether notice is oral or written. If the investigation will take more than 10 business days, provisional credit is posted by then and the member is told within 2 business days of the credit; Regulation E does not require the credit if the credit union asked for written confirmation of an oral notice and did not receive it within 10 business days. The 45-day limit is an outer limit: a confirmed error is corrected within 1 business day of that finding, and the member gets the results within 3 business days after the investigation ends. Complaint and dispute records are write-restricted to Member Services and Compliance, and only Compliance may set or clear a UDAAP flag.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Member files a complaint (`complaint.received`) | Category (`policy_event.category` `from complaint`), channel (`policy_event.channel` `from complaint`), member ID (`policy_party.party_id` `from complaint`), narrative (`policy_finding.narrative` `from complaint`) | Acknowledgment clock (`complaint.ack_due_at`) and complaint log entry (`complaint.logged`) | Logged same business day |
  | Complaint is acknowledged (`complaint.acknowledged`) | Member contact (`policy_party.contact` `from entity`) | Written acknowledgment (`complaint.acknowledged`) | 5 business days from receipt `complaint.ack_due_at` |
  | DFPI or CFPB routes a complaint (`complaint.regulator.received`) | Regulator (`policy_party.regulator` `from complaint`), regulator case number (`policy_decision.case_id` `from complaint`) | Complaint forwarded to the designated officer and response clock set (`complaint.initial.response.due_at`) | Same business day as receipt |
  | Complaint investigation is completed (`complaint.investigation.completed`) | Investigation notes (`policy_finding.investigation_notes` `from complaint`), root cause (`policy_finding.root_cause` `from complaint`), UDAAP flag (`complaint.udaap_flag`) | Final written response (`complaint.final_response.sent`) and closed complaint (`complaint.resolved`) | 45 calendar days from receipt `complaint.final.response.due_at` |
  | Member disputes a transaction (`dispute.opened`) | Basis of the dispute (`policy_decision.grounds` `from dispute`) | Provisional credit deadline (`dispute.provisional_credit_due_at`) and Regulation E clock (`dispute.rege_clock.started`) | Clock starts on date of receipt |
  | Provisional credit comes due (`dispute.provisional_credit_due_at`) | Account balance (`policy_resource.balance` `from account`) | Provisional credit (`dispute.provisional_credit.posted`) | 10 business days from dispute receipt |
  | Dispute investigation is completed (`dispute.investigation.completed`) | Correction amount (`policy_event.amount` `from dispute`), findings (`policy_finding.findings` `from dispute`) | Resolved dispute (`dispute.resolved`) and written results (`dispute.response.sent`) | 45 calendar days from dispute receipt `dispute.response.due_at` |

- **ALERTS/METRICS:** Alert 2 business days before any acknowledgment, provisional credit or response deadline. Target zero missed Regulation E deadlines and zero late regulator responses, and track complaint volume by root cause and UDAAP flag.

## MP-05 — Account Restrictions and Closures {#mp-05-account-restrictions-and-closures}

- **WHY (Reg cite):** Limits on a member's accounts and services must fit the [California Credit Union Law, Fin. Code Division 5](https://leginfo.legislature.ca.gov/faces/codes_displayexpandedbranch.xhtml?tocCode=FIN&division=5.&title=&part=&chapter=&article=) and the bylaws. Limits on credit services may not discriminate ([12 CFR §1002.4](https://www.ecfr.gov/current/title-12/section-1002.4)), and no notice may reveal a suspicious activity report ([31 CFR §1020.320(e)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(e))).
- **SYSTEM BEHAVIOR:** The credit union may restrict or close an account for abusive or threatening conduct toward staff or members, fraud or suspected fraud, conduct that causes the credit union a loss, a material breach of the account agreement, or a legal requirement. The grounds and approver are recorded first. The Chief Compliance Officer approves restrictions and closures; for abusive conduct the CEO approves, or an Executive Team member when the CEO is absent. A restricted member keeps a share account and the right to vote. A closure that would take away a member's last share account ends membership, so it follows [MP-06](#mp-06-member-expulsion). Closure payouts are net of amounts owed, and closing an account does not cancel a debt. Restriction and closure flags are write-restricted to Compliance and BSA.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Staff propose an account restriction | Account ID (`policy_resource.resource_id` `from account`), member ID (`policy_party.party_id` `from member`), approver (`policy_party.approved_by` `from restriction`), grounds (`policy_decision.grounds` `from restriction`) | Approved restriction (`account.restriction.approved`) and lock on the account (`account.lock.applied`) | Approval before restriction is applied |
  | Restriction takes effect (`account.lock.applied`) | Lock type (`account.lock_type`), restriction (`policy_obligation.restriction` `from account`), member contact (`policy_party.contact` `from entity`) | Written restriction notice (`member.restriction_notice.sent`) | Same business day |
  | Staff propose an account closure | Account balance (`policy_resource.balance` `from account`), amounts owed (`member.amounts_owed`) | Approved closure (`account.closure.approved`) | Approval before closure notice |
  | Closure is approved (`account.closure.approved`) | Member contact (`policy_party.contact` `from entity`) | Written closure notice, with a copy kept in the member record | At least 10 calendar days before closure (internal SLA); immediate if required by law |
  | Account is closed (`account.closed`) | Account balance (`policy_resource.balance` `from account`), account status (`account.status`), amounts owed (`member.amounts_owed`) | Remaining balance paid to the member (`member.closure_payout.sent`) | Payout within 5 business days `account.closure_payout_due_at` |

- **ALERTS/METRICS:** Target zero restrictions or closures without recorded grounds and an approver. Alert on any restriction notice not sent the same business day and any payout older than 5 business days, and review restrictions quarterly for uneven treatment.

## MP-06 — Member Expulsion {#mp-06-member-expulsion}

- **WHY (Reg cite):** Expulsion requires permitted grounds, notice and a chance to be heard. For a state charter, the [California Credit Union Law, Fin. Code Division 5](https://leginfo.legislature.ca.gov/faces/codes_displayexpandedbranch.xhtml?tocCode=FIN&division=5.&title=&part=&chapter=&article=) and the bylaws govern; for a federal charter, section 118 of the Federal Credit Union Act does ([12 U.S.C. §1764](https://www.law.cornell.edu/uscode/text/12/1764)).
- **SYSTEM BEHAVIOR:** Grounds are conduct that causes the credit union a loss, a violation of law, conduct that threatens, harasses or abuses staff or another member, or other serious harm to the credit union. A loan charge-off or bankruptcy is not a ground under this policy. The Board or the members decide, by the vote that charter law and the bylaws require; no officer may expel a member alone. The decision and its grounds are recorded, and the member gets written notice of the reasons and of the right to be heard. The expulsion does not take effect until the member has had that chance: at a special meeting if one is requested within the window, or otherwise at or before the next annual meeting. Shares are then paid out net of amounts owed, and the member remains liable for every loan and other debt. Expulsion records are write-restricted to Compliance and the Board Secretary.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Expulsion decision is recorded (`member.expulsion.decided`) | Deciding body (`policy_party.deciding_authority` `from expulsion`), grounds (`policy_decision.grounds` `from expulsion`), member ID (`policy_party.party_id` `from member`) | Expulsion notice prepared (`member.expulsion_notice`) | Decision recorded before notice is sent |
  | Expulsion notice goes to the member (`member.expulsion_notice.sent`) | Member contact (`policy_party.contact` `from entity`) | Written notice of reasons and hearing right (`member.expulsion_notice.sent`) | Prompt written notice; hearing-request window = 30 calendar days from notice date |
  | Member asks to be heard (`member.expulsion_hearing.requested`) | Date of the request (`policy_event.activity_date` `from expulsion`) | Special meeting scheduled (`expulsion.meeting_date`) | Special meeting convened within a reasonable time per bylaws |
  | Member is heard (`member.expulsion_hearing.held`) | Notice, stated grounds and anything the member submits | Hearing outcome recorded in the meeting minutes | At or before next annual meeting if no special meeting requested |
  | Expelled member's shares are paid out (`member.expulsion_payout.sent`) | Account balance (`policy_resource.balance` `from account`), amounts owed (`member.amounts_owed`) | Net share payout (`member.expulsion_payout.sent`) | As funds become available; internal SLA: 30 calendar days `member.expulsion_payout` |
  | Expulsion is reported (`expulsion.board_report.filed`) | Summary of the grounds, notice, hearing and payout | Report to the Board and Supervisory Committee (`expulsion.board_report.filed`) | Next normally scheduled Board and Supervisory Committee meeting |

- **ALERTS/METRICS:** Target zero expulsions that take effect before the member has had a chance to be heard, and zero without a Board and Supervisory Committee report. Alert on any hearing request without a meeting date and any payout older than 30 calendar days.

## MP-07 — Member Death and Estate Handling {#mp-07-member-death-and-estate-handling}

- **WHY (Reg cite):** California law decides who receives funds on death: payable-on-death payees under [Probate Code §5302](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=PROB&sectionNum=5302) and small-estate claimants under [Probate Code §13100](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=PROB&sectionNum=13100). Federal benefit payments received after death are subject to reclamation under [31 CFR §210.10](https://www.ecfr.gov/current/title-31/section-210.10).
- **SYSTEM BEHAVIOR:** A report of death flags every account the member owned, and the flag stays while the claim is open. Payable-on-death funds go to the named payee; other funds go to a surviving joint owner or to the person with legal authority over the estate. A claim is complete only with a death certificate, proof of the claimant's authority and the claimant's identity verification. Funds are paid only after that verification is approved, net of amounts owed. Federal benefit payments received after the date of death are returned and are not paid to claimants. Death flags and estate payouts are write-restricted to Member Services estate staff and Compliance.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Member's death is reported (`member.death.reported`) | Date of death (`estate.date_of_death`), member ID (`policy_party.party_id` `from member`) | Death flag on the member's accounts (`account.death_flag.applied`) | Same business day |
  | Benefit payment arrives after the date of death | Death flag (`account.death_flag`), post-death benefit received (`estate.benefit_received_postmortem`) | Payment returned to the paying agency, with the return recorded in the estate file | Per Reg E and ACH rules (typically within 5 business days) |
  | Beneficiary or estate representative files a claim (`estate.claim.submitted`) | Authority document (`estate.authority_document_ref`), claimant verification ID (`policy_decision.verification_id` `from estate`), death certificate (`estate.death_certificate_ref`) | Documented claim (`estate.claim.documented`) and claimant verification opened (`verification.created`) | Claim accepted for processing upon receipt of complete documentation |
  | Claimant's identity verification finishes (`verification.completed`) | Account balance (`policy_resource.balance` `from account`), claimant verification ID (`policy_decision.verification_id` `from estate`), amounts owed (`member.amounts_owed`), verification status (`policy_decision.status_code` `from verification`) | Payout to the verified claimant (`estate.payout.sent`) | Internal SLA: 30 calendar days from complete documentation `estate.payout_due_at` |

- **ALERTS/METRICS:** Target zero payouts without an approved claimant verification. Alert on any reported death not flagged the same business day, any post-death benefit still held after 5 business days, and any complete claim unpaid after 30 calendar days.

## MP-08 — Member Records and Privacy {#mp-08-member-records-and-privacy}

- **WHY (Reg cite):** Federally insured credit unions must protect the security and confidentiality of member records ([12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0)). Nonpublic personal information may be shared only within the limits of [12 CFR §1016.10](https://www.ecfr.gov/current/title-12/section-1016.10).
- **SYSTEM BEHAVIOR:** Staff see a member record only when their role and a stated purpose require it, and every access is logged with the person, role and purpose. A bulk export runs only after the Chief Compliance Officer approves it. A legal hold stops disposal of the records in its scope at once and stays in place until its release is authorized; disposal then follows the Record Retention Policy. Access logs are append-only, and access rights are write-restricted to Information Security on Compliance instruction.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Someone opens, changes or shares a member record | Purpose (`policy_decision.purpose` `from record`), user ID (`policy_party.actor_id` `from record`), user role (`policy_party.role` `from record`), record ID (`policy_evidence.record_id` `from record`) | Access log entry (`record.access.logged`) | Real time — every access |
  | Bulk export is requested (`record.bulk_export.requested`) | Approver (`policy_party.approved_by` `from record`), justification (`policy_decision.justification` `from record`) | Completed export (`record.bulk_export.completed`) | CCO approval required before export executes |
  | Legal hold is placed (`record.hold.placed`) | Person authorizing the hold (`policy_party.deciding_authority` `from record`), matter reference (`policy_evidence.matter_ref` `from record/hold_matter_id`), hold scope (`policy_resource.data_scope` `from record/hold_scope`) | Hold flag on the records (`record.legal_hold_flag`) | Immediate upon hold order |
  | Legal hold is released (`record.hold.released`) | Release authorization (`policy_decision.release_authority` `from record`) | Hold flag removed and the normal retention schedule resumed | Upon confirmed matter closure |

- **ALERTS/METRICS:** Target zero bulk exports without Chief Compliance Officer approval and zero disposals of held records. Alert on access with no stated purpose and on unusual access volume by one user.

## MP-09 — Member Service Standards {#mp-09-member-service-standards}

- **WHY (Reg cite):** The response times here are internal standards. They support fair treatment under [12 U.S.C. §5536](https://www.law.cornell.edu/uscode/text/12/5536) and make sure an error reported as an ordinary question is still treated as a notice of error under [12 CFR §1005.11(b)](https://www.ecfr.gov/current/title-12/section-1005.11#p-1005.11(b)).
- **SYSTEM BEHAVIOR:** Each inquiry, from any channel, is logged and assigned to a named owner. The same response times apply to every channel. Until the member's identity is verified, staff may acknowledge the inquiry but may not disclose account information or send a personalized answer. An inquiry still open at 5 business days gets a status update. An inquiry that turns out to be a complaint or a transaction dispute moves to [MP-04](#mp-04-member-disputes-and-dispute-resolution) at once and keeps its original receipt date. Inquiry records are write-restricted to Member Services.
- **EVENTS:**

  | When | What's needed | Produced (and logged) | Within |
  |---|---|---|---|
  | Member contacts the credit union with an inquiry (`service.inquiry.received`) | Member ID (`policy_party.party_id` `from member`), assigned owner (`policy_party.owner` `from service`), category (`policy_event.category` `from service`) | Logged inquiry with first-response clock (`service.first.response.due_at`) | Logged same business day |
  | First response goes to the member (`service.first_response.sent`) | Inquiry ID (`service.inquiry_id`) | First response (`service.first_response.sent`) | 1 business day from receipt `service.first.response.due_at` |
  | Inquiry is still open after 5 business days | Current progress and the expected next step | Status update to the member (`service.status_update.sent`) | At 5-business-day mark |
  | Inquiry is found to be a dispute (`service.reclassified_as_dispute`) | Original inquiry, with its receipt date | Matter moved to dispute handling with its original receipt date | Immediately upon reclassification |
  | Inquiry is resolved (`service.resolved`) | Answer given and any correction made | Closed inquiry (`service.resolved`) | 5 business days from receipt `service.resolution.due_at` |

<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before service.first_response.sent** Log and assign inquiry. Acknowledge without disclosure. Verify member before personalized response.
<!-- policy-api:end -->

- **ALERTS/METRICS:** Track the share of inquiries answered within 1 business day and resolved within 5, by channel. Alert on any inquiry with no owner and on any reclassified dispute that lost its original receipt date.

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer, maintains this policy and oversees every control in it.
- **Approver:** Patrick Wilson, Chief Compliance Officer.
- **Required participants:** Member Services runs day-to-day member handling. BSA handles identity verification and suspicious activity. The Board takes part in expulsions and special meetings.
- **Review:** At least every 12 months, and sooner if the law, the bylaws or the charter changes.
- **Related policies:** BSA, Information Security, Privacy, Record Retention, Compliance, E-Commerce and Truth-in-Savings.

| Name | Title | Signature | Date |
|---|---|---|---|
| Patrick Wilson | Chief Compliance Officer | ____________________ | ____________ |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **Charter type is not stated.** The source notes name both California law and federal equivalents. The charter decides which membership, expulsion and Red Flags rules bind the credit union, so legal counsel should confirm it first.
- **The 30-day hearing window may be too short.** The existing deadline gives a member 30 calendar days to request a hearing. If the credit union has a federal charter and uses the for-cause expulsion process in 12 U.S.C. §1764, the statute gives 60 days. Changing the deadline needs its own policy revision.
- **The expulsion decision is recorded before the hearing.** The existing steps record a decision, send notice and then hold the hearing. This policy treats the decision as having no effect until the member has had a chance to be heard. Counsel should confirm that this order meets charter law, including any rule that the hearing come before the vote.
- **CEO expulsion authority was not carried over.** The source policies let the CEO remove a member immediately or decide expulsion and reconsideration alone. That conflicts with the notes, which require the Board's participation and a right to be heard. Counsel should confirm the deciding body, the required vote and whether to offer reconsideration or reinstatement.
- **California section numbers need confirmation.** The California Credit Union Law is cited at the division level because the source gives no section for membership or expulsion. California statutes link to the state's official site because eCFR does not carry them.
- **California Consumer Financial Protection Law coverage is unconfirmed.** The law exempts some institutions that the DFPI already licenses, which may include credit unions. Until counsel confirms, its complaint standards are followed as an internal standard.
- **Truth-in-Savings authority was corrected.** The source hints cite Regulation DD, with NCUA Part 707 only for federal charters. Regulation DD excludes credit unions, so this policy cites Part 707 whatever the charter.
- **The 7-day address hold is shorter than the card rule's window.** Federal rules require address validation for card requests received during at least the first 30 days after an address change. This policy keeps the 7-day hold and relies on the Information Security Policy for validation through day 30. Confirm that policy covers it.
- **Holding statements is a new event row.** The notes require a wait before a card or a statement goes out, but the existing rows cover only cards. Confirm that operations can hold paper statements.
- **Restriction and closure rules are assumed.** The notes ask for conditions and approvals but do not give them. The grounds, the Chief Compliance Officer as approver and the rule on a member's last share account are assumptions. The CEO's role in abusive-conduct cases comes from the source policy.
- **The designated officer for regulator complaints is assumed to be the Chief Compliance Officer.** The regulator's response date is taken from its portal because the notes give no number of days.
- **Longer Regulation E periods are not used.** The rule allows more time for new accounts and for some point-of-sale and foreign transactions. This policy applies the standard periods to every dispute unless management decides otherwise.
- **The return deadline for post-death benefits needs checking.** The existing deadline cites Regulation E and ACH rules, but 31 CFR Part 210 governs federal benefit payments. Confirm that the usual 5 business days meets it.
- **Some steps have no system event yet.** These are the stopped onboarding after a denied verification, the closure notice, the hearing outcome, the returned benefit payment, the release of a hold flag and the handoff of a reclassified dispute. Their records must be kept another way until engineering adds events.
- **Internal deadlines and alert levels have no regulatory source.** Management should confirm that staffing supports them.
- **The owner is also the only approver.** Consider adding the Board or another executive as an independent approver.
- **Version and dates are drafting values.** No version, effective date or approval date was provided. Set them at approval.
