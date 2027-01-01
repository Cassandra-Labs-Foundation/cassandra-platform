---
title: BSA Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, BSA, AML, CFT, OFAC, CIP, CDD, EDD, SAR, CTR, PEP, Sanctions]
---

# BSA Policy

## General Policy Statement

Pynthia Credit Union, a federally insured credit union, maintains one risk-based, Board-approved BSA/AML/CFT/OFAC/CIP program. The program meets [12 CFR §748.2](https://www.ecfr.gov/current/title-12/section-748.2) and the Treasury regulations in 31 CFR Chapter X. It replaces the separate AML/CFT, OFAC and Customer Due Diligence programs. The program does the following:

* verifies member identities;
* understands the nature and purpose of each relationship and applies enhanced due diligence where risk warrants it;
* monitors activity and reports suspicious and reportable activity on time;
* files required reports (CTR, SAR, CMIR, FBAR);
* keeps required records;
* screens against OFAC sanctions lists;
* identifies politically exposed persons;
* escalates breaches.

It applies to all members, accounts, transactions, channels and third parties. The credit union relies on vendors for some screening. That reliance never transfers accountability, so vendor governance and independent testing of vendor performance are part of the program.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Annual program approval | Board cycle opens → `governance.board_cycle.opened` | Annual | Approved policy; BSA Officer designation | [BSA-01](#bsa-01-governance-delegation) |
| Interim approval | Material change flagged → `policy.material_change.flagged` | 30 days | Interim Board approval; targeted risk reassessment | [BSA-01](#bsa-01-governance-delegation), [BSA-02](#bsa-02-enterprise-risk-assessment) |
| Board BSA pack | Pack falls due → `reporting.board_pack_due` | Monthly | BSA, OFAC, SAR-count and training metrics | [BSA-01](#bsa-01-governance-delegation) |
| Enterprise risk assessment | Reassessment due → `risk.assessment.due_at` | 12–18 months | Scored risk catalog; Board report | [BSA-02](#bsa-02-enterprise-risk-assessment) |
| CIP verification | Application submitted → `application.submitted` | Before activation | Identity verification and OFAC result | [BSA-03](#bsa-03-customer-identification-program) |
| Beneficial ownership | Business application submitted → `application.submitted` | Before activation | BO certification; BO OFAC screening | [BSA-04](#bsa-04-cdd-edd-beneficial-ownership) |
| EDD on risk trigger | Residual-risk trigger → `risk.trigger_edd` | Same BD open; 5 BD complete | EDD file and approval | [BSA-04](#bsa-04-cdd-edd-beneficial-ownership) |
| OFAC block/reject report | True match confirmed | 10 BD | Blocked or rejected transaction report | [BSA-05](#bsa-05-ofac-screening-holds) |
| OFAC annual report | Annual report due → `ofac.annual.report.due` | Sep 30 | Blocked property held as of June 30 | [BSA-05](#bsa-05-ofac-screening-holds) |
| Outgoing wire screening | Wire submitted → `wire_transfer.submitted` | Pre-execution | Payee/originator screening result | [BSA-05](#bsa-05-ofac-screening-holds) |
| Alert triage | Alert created → `bsa_alert.created` | 2 BD | Triage disposition | [BSA-06](#bsa-06-transaction-monitoring-case-management) |
| SAR filing | Investigation complete → `case.investigation_complete` | 30 days (60 no suspect) | SAR or documented no-file decision | [BSA-07](#bsa-07-sar-filing-confidentiality) |
| Continuing SAR | 90-day review → `sar.continuing_timer` | 30 days after review | Continuing SAR | [BSA-07](#bsa-07-sar-filing-confidentiality) |
| SAR disclosure request | Subpoena or request → `sar.disclosure_request.received` | Immediately | Declination; FinCEN/NCUA notice | [BSA-07](#bsa-07-sar-filing-confidentiality) |
| CTR filing | Cash over $10,000 aggregated → `ctr.threshold.reached` | 15 calendar days | FinCEN CTR | [BSA-08](#bsa-08-ctr-filing-exemptions) |
| Exemption designation | First exempt transaction | 30 days | DOEP (FinCEN Form 110) | [BSA-08](#bsa-08-ctr-filing-exemptions) |
| MI log consolidation | Monthly timer → `mi.consolidation.timer` | 15th of following month | Central monetary-instrument log | [BSA-09](#bsa-09-monetary-instruments-log) |
| Travel Rule | Wire ≥ $3,000 submitted → `wire_transfer.submitted` | Pre-release | Validated originator/beneficiary record | [BSA-10](#bsa-10-travel-rule-funds-transfer-records) |
| 314(a) request | FinCEN request → `regulator.request.received` | 14 days | Search record; match report | [BSA-11](#bsa-11-information-sharing) |
| CMIR | Reportable shipment identified → `cmir.reportable.identified` | 15 days / ship date | FinCEN Form 105 | [BSA-12](#bsa-12-cmir) |
| FBAR | Filing timer → `fbar.filing.timer` | Apr 15 (Oct 15 ext.) | FinCEN Form 114 or nil determination | [BSA-13](#bsa-13-fbar) |
| Breach escalation | Escalation raised → `escalation.created` | Ack 1 BD; plan 5 BD | Acknowledgment; action plan | [BSA-14](#bsa-14-escalation-pathway) |
| New-hire training | Hire → `employee.hired` | 30 days | Completed role curriculum | [BSA-15](#bsa-15-training) |
| Independent test | Cycle timer → `audit.cycle_timer` | 12–18 months | Test report; tracked findings | [BSA-16](#bsa-16-independent-testing) |
| High-risk category onboarding | Application submitted → `application.submitted` | Before activation | Category EDD file | [BSA-17](#bsa-17-high-risk-categories) |
| PEP hit | PEP match → `pep.hit` | Same BD open | PEP EDD; elevated approval | [BSA-18](#bsa-18-pep-screening-edd) |
| Special measure / GTO | FinCEN correspondence → `regulatory.correspondence.received` | 1 BD; order deadline | Impact analysis; implementation record | [BSA-19](#bsa-19-special-measures-gtos) |
| Vendor critical alert | Vendor alert → `vendor.critical.alert` | Real-time; 1 BD triage | Logged vendor incident | [BSA-20](#bsa-20-prepaid-access-third-parties) |
| Legal hold | Litigation or subpoena → `legal_hold.created` | Immediately | Hold placed; disposal suspended | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |

## BSA-01 — Governance & Delegation {#bsa-01-governance-delegation}

**WHY (Reg cite):** [12 CFR §748.2](https://www.ecfr.gov/current/title-12/section-748.2) requires a written BSA compliance program that the board approves and records in its minutes. [§748.2(c)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)) requires a designated individual responsible for day-to-day compliance. [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) sets the AML program elements the program must contain.

**SYSTEM BEHAVIOR:**
* The Board administers the program on the governance calendar (`governance.board_cycle`).
* In each cycle the Board:
  * designates the BSA Officer, recorded in `policy_doc.bsa_officer_id`;
  * approves the current policy edition (`policy_doc.version`);
  * confirms roles and segregation of duties in the RACI registry (`policy_doc.raci_registry`).
* A material change reopens approval on the interim clock. Material changes include a new product, partner, channel or geography, or a regulatory change.
* The BSA Officer delivers a monthly Board pack with BSA, OFAC, SAR-count and training metrics.
  * SAR information in the pack is limited to counts and non-identifying summaries.
  * If a director is a SAR subject, only directors who are not subjects receive SAR detail.
* Write access to the RACI registry and the policy edition is restricted to the BSA Officer. Board minutes are the system of record for approvals.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Board governance cycle opens (`governance.board_cycle.opened`) | Designated BSA Officer (`policy_party.authority_id` `from governance`), RACI registry (`policy_evidence.register` `from governance`), draft policy edition (`policy_evidence.document_id` `from policy/draft`) | BSA Officer designation and Board-approved policy (`governance.bsa_officer.designated`, `governance.policy.approved`) | Annual; enforced by `governance.policy.review.due` |
| Material change to products, partners, channels, geography or regulation flagged (`policy.material_change.flagged`) | Change description (`policy_event.change_description` `from policy`), rationale (`policy_decision.change_reason` `from policy`) | Interim Board approval of revised policy (`governance.policy.approved`) | 30 days of material change |
| Monthly Board pack falls due (`reporting.board_pack_due`) | BSA metrics (`policy_evidence.measurement` `from reporting/bsa`), OFAC metrics (`policy_evidence.measurement` `from reporting/ofac`), SAR count (`policy_event.count` `from reporting`), training metrics (`policy_evidence.measurement` `from reporting/training`) | Board BSA pack delivered (`reporting.board_pack.submitted`) | Monthly; enforced by `reporting.board_pack_due` |

**ALERTS/METRICS:**
* Alert 30 days before the annual approval lapses. Target: zero lapsed approvals.
* Alert when an interim approval has been open for more than 20 days.
* Target: 100% of monthly Board packs delivered on schedule.

## BSA-02 — Enterprise BSA/AML Risk Assessment {#bsa-02-enterprise-risk-assessment}

**WHY (Reg cite):** [12 CFR §748.2](https://www.ecfr.gov/current/title-12/section-748.2) and [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) require internal controls and a program that is risk-based. The [FFIEC BSA/AML Examination Manual](https://bsaaml.ffiec.gov/manual) expects a documented, periodically refreshed risk assessment covering products, services, customers and geographies.

**SYSTEM BEHAVIOR:**
* The risk catalog has one entry per product, partner, channel and geography.
* Each catalog entry carries an inherent score (`risk_catalog_entry.inherent_score`) built from geography factors (`risk_catalog_entry.geography_factors`) and partner dependency.
* Entries roll into the enterprise register:
  * inherent score: `risk.inherent_score`;
  * residual rating after controls: `risk.residual_rating`.
* Residual ratings set the EDD triggers that [BSA-04](#bsa-04-cdd-edd-beneficial-ownership) consumes.
* OFAC sanctions risk is assessed in the same cycle.
* Results go to the Board at its next meeting.
* Catalog entries are write-restricted to Compliance. Residual ratings are final only when the BSA Officer signs them.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Risk assessment completed and ready for Board presentation | Assessment results, residual ratings and recommended EDD-trigger changes | Board risk-assessment report (`governance.board_report.delivered`) | At next scheduled Board meeting after assessment completion |
| Material change flagged (`policy.material_change.flagged`) | Change description (`policy_event.change_description` `from policy`) | Targeted reassessment of affected catalog entries (`risk.assessment.completed`) | Within 30 days of material change |
| Scheduled reassessment falls due (`risk.assessment.due_at`) | Member risk-tier distribution (`policy_party.risk_tier` `from cdd/risk_tier`), geography factors (`risk.geography_factors`), partner dependency (`risk_catalog_entry.partner_dependency`) | Scored assessment and catalog entries (`risk.assessment.completed`, `risk.catalog_entry.created`) | Every 12–18 months; enforced by `risk.assessment.due_at` |

**ALERTS/METRICS:**
* Alert 60 days before the 18-month outer limit.
* Target: 100% of products, partners and channels carry a current residual rating.
* Track the number of residual ratings that changed per cycle.

## BSA-03 — Customer Identification Program (CIP) {#bsa-03-customer-identification-program}

**WHY (Reg cite):** [12 CFR §748.2(b)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(b)) requires a CIP that meets [31 CFR §1020.220](https://www.ecfr.gov/current/title-31/section-1020.220). That rule covers identifying information, risk-based documentary and non-documentary verification, government-list comparison, member notice and recordkeeping ([§1020.220(a)(3)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(3))).

**SYSTEM BEHAVIOR:**
* **Data collected:** legal name, date of birth, address and TIN for every applicant, signer and beneficial owner.
* **Checks:** documentary or non-documentary verification through the identity provider, with OFAC screening run alongside.
* **Notice:** the CIP notice is shown before the account is opened.
* **Activation:** a record may exist once `account.created` fires, but the account stays inactive until all three of these are in place:
  * an authenticated provider response;
  * a match of that response to the applicant's data;
  * an OFAC clear.
* `verification.status` alone never activates an account. A provider match with verification still pending does not authorize activation.
* **Failures:** a substantive discrepancy, or identity that cannot be verified, opens a case. If the case does not resolve within a reasonable time, the account is not activated, or is closed if already opened.
* **Retention:** identifying information is kept under [BSA-21](#bsa-21-bsa-record-retention). Its clock starts at account closure.
* **Access:** only trained CIP reviewers may disposition discrepancy cases.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Identity cannot be verified or a substantive discrepancy is found | Verification attempt history and discrepancy detail | CIP discrepancy case (`case.opened`) | Within reasonable time; account not activated until resolved |
| Member account closed (`account.closed`) | Member identity (`policy_party.party_id` `from member`) | CIP retention clock started (`record.retention_clock_set`) | At account closure; enforced by `record.retention.expires_at` |
| Application submitted (`application.submitted`) | Address (`entity.address`), date of birth (`entity.date_of_birth`), legal name (`policy_party.name` `from entity`), TIN (`policy_party.tax_id` `from entity`), provider result (`policy_decision.check_result` `from verification`), verification method (`policy_decision.review_type` `from verification`) | Verification started; OFAC clear or hold (`verification.created`, `ofac.cleared`, `ofac.hold.placed`) | Before account activation |
| Provider response received (`verification.completed`) | Match status (`verification.match_status`), provider result (`policy_decision.check_result` `from verification`), trust level (`verification.trust_level`) | Verification outcome recorded (`verification.completed`, `verification.denied`) | Immediately on provider response |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before verification.completed** Start verification and independent OFAC checks. Verify actual provider response before completion.
- **Before verification.completed** Keep the opening prerequisite in place. Authenticate response and match before completion.
<!-- policy-api:end -->


**ALERTS/METRICS:**
* Target: zero accounts activated without an authenticated, matched verification and an OFAC clear.
* Alert on discrepancy cases open for more than 5 BD.
* Monitor provider error and timeout rates daily.

## BSA-04 — CDD, EDD & Beneficial Ownership {#bsa-04-cdd-edd-beneficial-ownership}

**WHY (Reg cite):** [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) requires risk-based ongoing customer due diligence. This means understanding the nature and purpose of each relationship, keeping risk profiles, and updating member information. [31 CFR §1010.230](https://www.ecfr.gov/current/title-31/section-1010.230) requires identifying and verifying the beneficial owners of legal-entity members: each owner of 25% or more, plus one control person.

**SYSTEM BEHAVIOR:**
* **At opening:** capture expected activity, source of funds and industry code, then assign `cdd.risk_tier`.
* **Legal entities:** the entity certifies its beneficial owners. Each owner is verified under [BSA-03](#bsa-03-customer-identification-program) and screened against OFAC before the business account activates.
* **Refresh:** profiles refresh on the tier cadence and on event-driven changes, such as an ownership change or unexplained activity.
* **EDD:** residual-risk triggers from [BSA-02](#bsa-02-enterprise-risk-assessment) open EDD. EDD captures:
  * source of wealth;
  * the category checklist;
  * a site visit where the checklist requires one (`edd.site_visit_report`);
  * approval by a designated senior Compliance approver (`edd.approver_id`).
* **Other playbooks:** PEP EDD is in [BSA-18](#bsa-18-pep-screening-edd). MSB, correspondent and private-banking EDD is in [BSA-17](#bsa-17-high-risk-categories).
* **Access:** CDD profile edits are limited to Onboarding Operations and Compliance. EDD approval is limited to designated senior Compliance approvers.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Business application submitted (`application.submitted`) | Control person (`cdd.control_person`) | BO certification; BO OFAC clear or hold (`cdd.bo.certified`, `ofac.cleared`, `ofac.hold.placed`) | Before business account activation |
| Tier-based CDD refresh falls due (`cdd.refresh.due`) | Current CDD profile, risk tier and activity since last review | Refreshed profile and EDD refresh (`cdd.profile.refreshed`, `edd.refresh.completed`) | Per risk tier (high: annually; medium: 24 months; low: 36 months); enforced by `cdd.refresh.due` |
| Member or entity data changes, including ownership (`entity.updated`) | Changed entity data and prior CDD profile | Refreshed profile (`cdd.profile.refreshed`) | Within 30 days of change |
| Residual-risk trigger fires (`risk.trigger_edd`) | Category checklist (`policy_evidence.checklist` `from edd`), source of wealth (`edd.source_of_wealth`) | EDD approval and completion; PEP EDD opened where applicable (`edd.category.approved`, `edd.completed`, `edd.pep.opened`) | EDD opened same business day; completed within 5 BD; enforced by `edd.refresh.due` |
| Identity verification completed (`verification.completed`) | Expected activity (`cdd_profile.expected_activity` `from cdd/expected_activity`), industry code (`policy_evidence.category_code` `from cdd`), source of funds (`cdd_profile.source_of_funds` `from cdd/source_of_funds`) | CDD profile created (`cdd.profile.created`) | At account opening |

**ALERTS/METRICS:**
* Target: 100% of legal-entity accounts with a certified BO record before activation.
* Alert on EDD open longer than 5 BD.
* Report the refresh-overdue count by tier each month.

## BSA-05 — OFAC Screening & Holds {#bsa-05-ofac-screening-holds}

**WHY (Reg cite):** [31 CFR Part 501](https://www.ecfr.gov/current/title-31/part-501) sets the reporting and recordkeeping duties:
* reports of blocked property and the annual report: [§501.603](https://www.ecfr.gov/current/title-31/section-501.603);
* reports of rejected transactions within 10 business days: [§501.604](https://www.ecfr.gov/current/title-31/section-501.604);
* records retained for 10 years, effective March 12, 2025: [§501.601](https://www.ecfr.gov/current/title-31/section-501.601).

Program regulations such as [31 CFR Part 594](https://www.ecfr.gov/current/title-31/part-594) prohibit dealings with blocked persons.

**SYSTEM BEHAVIOR:**
* **Who is screened:** members, signers and beneficial owners, at onboarding and against the current list version. The full base is rescreened on each list update.
* **Outgoing wires:** every payee and originator is screened before the wire can be approved. A potential match never goes through by default.
  * A potential match places a hold and the wire does not proceed.
  * An outgoing wire to a matched payee is rejected.
  * Property of a blocked person is blocked into a segregated, interest-bearing account.
  * Matching includes entities owned 50% or more, in aggregate, by blocked persons (OFAC's 50 Percent Rule).
* **Incoming credits:** a credit from a matched sender is held (`inbound_wire.held`). It is not credited (`inbound_wire.credited`) until a sanctions analyst clears it.
* **False positives:** cleared with documented rationale. Any OFAC hotline consultation is recorded.
* **Blocked funds:** released only under an OFAC license.
* **Access:** only sanctions analysts may clear a potential match. Only the BSA Officer may release blocked property against a license.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Potential match confirmed as a true match after analyst review | OFAC hotline record (`ofac.hotline_record`) | Property blocked or transaction rejected; OFAC report filed (`ofac.blocked`, `ofac.rejected`, `ofac.report.filed`) | Report to OFAC within 10 business days; enforced by `ofac.report.timer` |
| OFAC publishes a sanctions-list update | Updated list and the full member, signer and beneficial-owner base | Base rescreen completed (`ofac.rescreen.completed`) | Within 1 business day of list update |
| Annual blocked-property report falls due (`ofac.annual.report.due`) | Blocked property held as of June 30 (`ofac.blocked_property`) | Annual report filed (`ofac.annual_report.filed`) | September 30 annually; enforced by `ofac.annual.report.due` |
| Verification record created for applicant, signer or owner (`verification.created`) | Address (`entity.address`), date of birth (`entity.date_of_birth`), name (`policy_party.name` `from entity`), TIN (`policy_party.tax_id` `from entity`), list version (`policy_evidence.revision` `from ofac`) | Screening clear or hold (`ofac.cleared`, `ofac.hold.placed`) | Pre-account activation |
| Outgoing wire submitted (`wire_transfer.submitted`) | Beneficiary name (`policy_party.name` `from beneficiary`), beneficiary routing (`policy_party.routing_number` `from beneficiary`), originator name (`policy_party.name` `from originator`), originator routing (`policy_party.routing_number` `from originator`), amount (`policy_event.amount` `from wire_transfer`) | Hold, block or rejection on potential/true match (`ofac.blocked`, `ofac.hold.placed`, `ofac.rejected`) | Pre-execution |

**ALERTS/METRICS:**
* Alert on any potential match unresolved after 1 BD.
* Target: zero wires released or credits posted while a hold is open.
* Target: 100% of blocked and rejected reports filed within 10 BD.
* Track rescreen latency after each list update.

## BSA-06 — Transaction Monitoring & Case Management {#bsa-06-transaction-monitoring-case-management}

**WHY (Reg cite):** [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) requires ongoing monitoring to identify and report suspicious transactions. [31 CFR §1020.320](https://www.ecfr.gov/current/title-31/section-1020.320) requires reporting of suspicious activity, with the filing clock running from initial detection.

**SYSTEM BEHAVIOR:**
* **Alerts:** rules and models compare activity to the CDD profile. Each alert carries its typology and supporting detail (`bsa_alert.details`) and moves through `bsa_alert.status`.
* **Triage:** must be completed within the triage window.
* **Cases:** an escalated alert opens an investigation case (`case.type`), tracked through `case.status`. The SAR decision clock runs from initial detection.
* **Decisions:** no-file decisions are documented with the reason.
* **Vendor alerts:** critical alerts from [BSA-20](#bsa-20-prepaid-access-third-parties) enter the same queue.
* **Access:** alert and case records are restricted to BSA Operations investigators and the BSA Officer.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Triaged alert escalated for investigation | Member CDD profile (`cdd.profile`) | Investigation case and SAR decision clock (`case.opened`, `case.sar.decision.timer`) | Same business day as escalation decision |
| Rule or model generates an alert (`bsa_alert.created`) | Alert type (`policy_finding.alert_type` `from bsa_alert`), subject hash (`bsa_alert.entity_hash`), source event (`policy_event.source_id` `from bsa_alert`), lookback flag (`bsa_alert.requires_lookback`) | Triage clock started (`bsa_alert.triage.timer`) | Alert created immediately; triage within 2 BD; enforced by `bsa_alert.triage.timer` |
| Investigation completed (`case.investigation_complete`) | Case evidence (`case.evidence`), case narrative (`policy_finding.narrative` `from case`) | SAR filed or no-file decision (`sar.decision_no_file`, `sar.filed`) | 30 days from initial detection (suspect known); 60 days (no suspect); enforced by `case.sar.decision.timer` |

**ALERTS/METRICS:**
* Alert on alerts untriaged at 2 BD.
* Alert on cases reaching day 25 without a decision.
* Track alert-to-case and case-to-SAR conversion by rule for tuning.

## BSA-07 — SAR Filing & Confidentiality {#bsa-07-sar-filing-confidentiality}

**WHY (Reg cite):** The SAR rule, [31 CFR §1020.320](https://www.ecfr.gov/current/title-31/section-1020.320), sets three duties:
* file within 30 days of initial detection, or 60 days if no suspect is identified ([§1020.320(b)(3)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(b)(3)));
* retain SARs and supporting documents for 5 years ([§1020.320(d)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(d)));
* keep SARs confidential ([§1020.320(e)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(e)); [31 U.S.C. §5318(g)(2)](https://www.law.cornell.edu/uscode/text/31/5318)).

[12 CFR §748.1](https://www.ecfr.gov/current/title-12/section-748.1) applies the SAR duty to federally insured credit unions.

**SYSTEM BEHAVIOR:**
* **Decision record:** each filing decision is documented (`sar.decision_file`). SARs are e-filed through the BSA E-Filing System.
* **Continuing activity:** reviewed at 90 days, with the continuing SAR filed within 30 days of that review.
* **Urgent cases:** ongoing violations that need immediate attention also get an immediate call to law enforcement, in addition to the timely filing.
* **Who may see a SAR:** the BSA Officer, assigned investigators, and the Board through counts-only summaries in the monthly pack ([BSA-01](#bsa-01-governance-delegation)). A SAR is never disclosed to any person involved in the activity.
* **Subpoenas and other requests:** the credit union declines to produce a SAR or confirm one exists, and notifies FinCEN and NCUA of the request.
* **Access:** SAR records are write- and read-restricted to the BSA Officer and designated investigators.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| SAR retention period elapses | SAR retention timer (`policy_obligation.timer` `from sar`) | SAR and supporting file purged (`retention.purge.executed`) | 5 years from filing date |
| Investigation completed with decision to file (`case.investigation_complete`) | Case evidence (`case.evidence`), SAR narrative (`policy_finding.narrative` `from sar`), prior filing reference (`policy_evidence.filing_id` `from sar/prior`) | SAR filed; filing clock recorded (`sar.filed`, `sar.filing.timer`) | 30 days from initial detection (suspect known); 60 days (no suspect); enforced by `sar.filing.timer` |
| 90-day continuing-activity review falls due (`sar.continuing_timer`) | Activity since prior filing and the prior SAR | Continuing SAR filed (`sar.continuing.filed`) | Within 30 days of 90-day review; enforced by `sar.continuing_timer` |
| Subpoena or other request for a SAR received (`sar.disclosure_request.received`) | Request document and requester identity | Disclosure declined (`sar.disclosure.declined`) | Immediately upon receipt |

**ALERTS/METRICS:**
* Target: 100% of SARs filed within the regulatory deadline.
* Alert on any SAR record accessed by a role outside the permitted set. Target: zero.
* Alert on continuing reviews past 90 days.

## BSA-08 — CTR Filing & Exemptions {#bsa-08-ctr-filing-exemptions}

**WHY (Reg cite):** Cash transactions over $10,000 must be reported ([31 CFR §1010.311](https://www.ecfr.gov/current/title-31/section-1010.311)). Multiple transactions are aggregated under [§1010.313](https://www.ecfr.gov/current/title-31/section-1010.313). The report is due within 15 days ([§1010.306(a)(1)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(a)(1))). Exempt-person designation and annual review follow [31 CFR §1020.315](https://www.ecfr.gov/current/title-31/section-1020.315).

**SYSTEM BEHAVIOR:**
* **Aggregation:** the core sums cash-in and cash-out separately, per person, per business day, across all branches and channels. A total over $10,000 starts filing.
* **Exemption checks:** the exempt-person list is checked before filing.
* **Designation:**
  * Phase I listed entities and their subsidiaries, and Phase II non-listed businesses and payroll customers, are designated on a DOEP (FinCEN Form 110).
  * Banks and government entities are exempt without a DOEP.
  * Businesses engaged in ineligible activities are excluded.
* **Annual review:** eligibility is reviewed annually.
* **SAR duties continue:** exemption never suspends SAR monitoring.
* **Access:** exemption designation and revocation are restricted to the BSA Officer.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Member approved for Phase I or Phase II exemption | Exemption basis (`policy_decision.grounds` `from ctr`) | DOEP filed and exemption designated (`ctr.doep.filed`, `ctr.exemption.designated`) | Within 30 days of first exempt transaction |
| Annual exemption review falls due (`ctr.exemption.review.due`) | Exempt member's eligibility evidence and cash-activity history | Exemption reviewed (`ctr.exemption.reviewed`) | Annually; enforced by `ctr.exemption.review.timer` |
| Aggregated cash crosses the threshold (`ctr.threshold.reached`) | Cash-in total (`ctr.cash_in_total`), cash-out total (`ctr.cash_out_total`), name (`policy_party.name` `from entity`), TIN (`policy_party.tax_id` `from entity`) | CTR filed; filing clock recorded (`ctr.filed`, `ctr.filing.timer`) | 15 calendar days after transaction date; enforced by `ctr.filing.timer` |

**ALERTS/METRICS:**
* Alert at day 10 for any unfiled CTR. Target: zero late CTRs.
* Target: 100% of exemptions reviewed on schedule.
* Track the FinCEN rejection rate of filed CTRs.

## BSA-09 — Monetary Instruments Log {#bsa-09-monetary-instruments-log}

**WHY (Reg cite):** [31 CFR §1010.415](https://www.ecfr.gov/current/title-31/section-1010.415) requires verifying the purchaser's identity and keeping records for currency purchases of bank checks, drafts, cashier's checks, money orders and traveler's checks of $3,000–$10,000 inclusive.

**SYSTEM BEHAVIOR:**
* **At sale:** the system requires a verified purchaser identity, then captures:
  * purchaser name and identity number;
  * instrument type (`mi.instrument_type`);
  * serial number;
  * amount (`mi.amount`);
  * date and branch.
* **Aggregation:** same-day purchases known to the credit union are aggregated.
* **Refusal:** the sale is refused if identity cannot be verified.
* **Consolidation:** branch entries consolidate into the central log monthly.
* **Over $10,000:** currency purchases above $10,000 fall under [BSA-08](#bsa-08-ctr-filing-exemptions).
* **Access:** log entries are append-only. Corrections require BSA Operations.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Log-entry retention period elapses | Log entries past their retention date | Entries purged (`retention.purge.executed`) | 5 years from date of record |
| Monthly consolidation falls due (`mi.consolidation.timer`) | Branch log entries for the prior month | Central log updated (`mi.central_log.updated`) | By 15th of following month; enforced by `mi.consolidation.timer` |
| Instrument purchased with currency in range (`monetary_instrument.purchased`) | Purchaser name (`policy_party.name` `from entity`), amount (`policy_event.amount` `from mi_central_log`), instrument type (`policy_resource.instrument_type` `from mi_central_log`), purchaser ID number (`mi_central_log.purchaser_id_number`) | Log entry created (`mi.log_entry.created`) | At point of sale |

**ALERTS/METRICS:**
* Target: zero in-range sales without a log entry.
* Alert if consolidation is incomplete on the 15th.
* Track same-day aggregation hits as a structuring indicator feeding [BSA-06](#bsa-06-transaction-monitoring-case-management).

## BSA-10 — Travel Rule & Funds-Transfer Records {#bsa-10-travel-rule-funds-transfer-records}

**WHY (Reg cite):** For funds transfers of $3,000 or more:
* [31 CFR §1020.410(a)](https://www.ecfr.gov/current/title-31/section-1020.410) and [§1010.410(e)](https://www.ecfr.gov/current/title-31/section-1010.410) require records;
* [§1010.410(f)](https://www.ecfr.gov/current/title-31/section-1010.410#p-1010.410(f)) requires that originator and beneficiary information travel with the transmittal order.

**SYSTEM BEHAVIOR:**
* **Before release:** for outgoing transfers of $3,000 or more, `wire_transfer.originator` and `wire_transfer.beneficiary` must carry the required identifiers:
  * names and addresses;
  * account numbers;
  * the receiving financial institution.
* Release is blocked, and `wire_transfer.status` does not advance, until validation passes.
* **Incoming orders:** retained on receipt.
* **Intermediary role:** when acting as intermediary, the credit union passes through all information it received.
* **Retrieval:** records can be retrieved by originator or beneficiary name or account.
* **Exclusions:** EFTA-governed transfers, ACH, ATM and POS transfers are excluded.
* **Access:** only Payments Operations may edit wire party data before release.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Funds-transfer record retention elapses | Transfer records past their retention date | Records purged (`retention.purge.executed`) | 5 years from date of record |
| Incoming payment order of $3,000 or more received | Received payment order as transmitted | Payment order retained (`wire_transfer.record.retained`) | At receipt |
| Outgoing wire submitted (`wire_transfer.submitted`) | Beneficiary account (`beneficiary.account_number`), beneficiary bank (`beneficiary.bank_name`), beneficiary name (`policy_party.name` `from beneficiary`), beneficiary routing (`policy_party.routing_number` `from beneficiary`), originator name (`policy_party.name` `from originator`), originator reference (`originator.reference`), originator routing (`policy_party.routing_number` `from originator`), amount (`policy_event.amount` `from wire_transfer`) | Validated wire and retained record (`wire_transfer.created`, `wire_transfer.record.retained`) | Pre-release; wire blocked until all required fields validated |

**ALERTS/METRICS:**
* Target: zero wires of $3,000 or more released with missing Travel Rule fields.
* Alert on any incoming payment order without a retained record.

## BSA-11 — Information Sharing (314(a)/(b)) {#bsa-11-information-sharing}

**WHY (Reg cite):** [31 CFR §1010.520](https://www.ecfr.gov/current/title-31/section-1010.520) requires searching records and reporting matches to FinCEN within 14 days of a 314(a) request. [31 CFR §1010.540](https://www.ecfr.gov/current/title-31/section-1010.540) gives a safe harbor for voluntary 314(b) sharing. The safe harbor requires annual certification and confirming that the counterpart institution is registered.

**SYSTEM BEHAVIOR:**
* **Who receives requests:** the BSA Officer and Board-designated staff, through FinCEN's SISS.
* **Search scope,** unless the request specifies otherwise:
  * current accounts;
  * accounts maintained in the prior 12 months;
  * transactions in the prior 6 months.
* **Reporting:** only matches are reported. Search completion is tracked in `filing.status`.
* **Matches:** a match opens a review case. The request is never the sole basis for a SAR or an account decision, and its existence is not disclosed.
* **314(b):** certification is renewed annually, and a counterpart's registration is confirmed before any sharing.
* **Access:** 314 records are restricted to designated 314 contacts.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| 314(b) certification renewal falls due | Counterpart registration status (`fincen314a_data.counterpart_registration`) | 314(b) certification renewed with FinCEN and counterpart registrations confirmed | Annually |
| 314(a) search returns a match | Matched subject and related account history | Review case (`case.opened`) | Concurrent with 314(a) response |
| FinCEN 314(a) request received (`regulator.request.received`) | Request scope (`policy_resource.data_scope` `from fincen314a_data`) | Search record and match response (`filing.fincen_314a`) | 14 calendar days of request; enforced by `regulator.response.due_at` |

**ALERTS/METRICS:**
* Alert at day 10 for open 314(a) requests. Target: zero late responses.
* Alert 30 days before 314(b) certification lapses.

## BSA-12 — CMIR (Cross-Border Currency) {#bsa-12-cmir}

**WHY (Reg cite):** [31 CFR §1010.340](https://www.ecfr.gov/current/title-31/section-1010.340) requires reporting physical transport of currency or monetary instruments over $10,000 into or out of the United States, subject to the exemptions in [§1010.340(c)](https://www.ecfr.gov/current/title-31/section-1010.340#p-1010.340(c)). The timing is set by [§1010.306(b)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(b)).

**SYSTEM BEHAVIOR:**
* Shipments and receipts made on the credit union's own behalf are checked against the threshold and exemptions.
* Reportable items are filed on FinCEN Form 105, and the filing confirmation is stored.
* **Access:** CMIR filings are restricted to BSA Operations.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| CMIR record retention elapses | Filed CMIRs past their retention date | Records purged (`retention.purge.executed`) | 5 years from filing date |
| Reportable shipment or receipt identified (`cmir.reportable.identified`) | Amount (`policy_event.amount` `from cmir_data`), counterparty (`policy_party.other_party` `from cmir_data`), direction (`cmir_data.direction`), shipment manifest (`cmir_data.shipment_manifest`) | Form 105 filed; filing clock recorded (`cmir.filed`, `cmir.filing.timer`) | 15 days after receipt (or by mailing/shipping date if not accompanying a person); enforced by `cmir.filing.timer` |

**ALERTS/METRICS:**
* Target: zero reportable shipments without a filed Form 105.
* Alert at day 10 after receipt.

## BSA-13 — FBAR {#bsa-13-fbar}

**WHY (Reg cite):** [31 CFR §1010.350](https://www.ecfr.gov/current/title-31/section-1010.350) requires reporting foreign financial accounts whose aggregate value exceeds $10,000. [§1010.306(c)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(c)) makes the report due April 15, with an automatic extension to October 15.

**SYSTEM BEHAVIOR:**
* Compliance keeps an inventory of foreign accounts in which the credit union has a financial interest or signature authority.
* **Filing:** if the aggregate exceeded $10,000 at any time in the year, FinCEN Form 114 is e-filed through the BSA E-Filing System.
* **No reportable accounts:** a nil determination is recorded instead.
* **Access:** inventory edits are restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual FBAR deadline approaches (`fbar.filing.timer`) | Foreign-account records (`fbar_data.account_record`) | FBAR filed or nil determination (`fbar.filed`, `fbar.nil.determined`) | April 15 (auto-extension to October 15); enforced by `fbar.filing.timer` |
| Foreign account inventory updated (`fbar.inventory.updated`) | Account record (`fbar_data.account_record`), authority type (`fbar_data.authority_type`) | Account added to inventory (`fbar.account.added`) | At account identification |

**ALERTS/METRICS:**
* Alert 30 days before April 15 if no filing or nil determination exists.
* Target: zero late filings.

## BSA-14 — Escalation Pathway {#bsa-14-escalation-pathway}

**WHY (Reg cite):** [12 CFR §748.2](https://www.ecfr.gov/current/title-12/section-748.2) requires internal controls that assure ongoing compliance. [31 CFR §1020.320(b)(3)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(b)(3)) requires immediate notice to law enforcement for violations that need immediate attention. [12 CFR §748.1](https://www.ecfr.gov/current/title-12/section-748.1) sets NCUA reporting duties.

**SYSTEM BEHAVIOR:**
* **Raising:** any employee raises a breach or emerging issue from a single in-app escalation intake. The intake captures facts, severity and the reporter's regulatory assessment.
* **Routing:** immediate, to the BSA Officer and General Counsel.
* **Response:** acknowledgment and a published action plan follow on the clocks below. The plan includes any regulator notifications.
* **Separation from SAR work:** escalation does not replace the SAR workflow in [BSA-06](#bsa-06-transaction-monitoring-case-management). Cyber incidents route under the Information Security Policy.
* **Access:** only the BSA Officer and General Counsel may close an escalation.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Escalation acknowledged by BSA Officer or General Counsel (`escalation.acknowledged`) | Routed escalation record and assigned owner | Acknowledgment logged (`escalation.acknowledged`) | 1 business day of escalation creation; enforced by `escalation.ack_timer` |
| Action plan published (`escalation.action_plan.published`) | Acknowledged escalation, remediation steps and any regulator-notification decision | Action plan logged (`escalation.action_plan.published`) | 5 business days of acknowledgment; enforced by `escalation.plan.timer` |
| Employee raises an escalation (`escalation.created`) | Facts (`policy_finding.observed_condition` `from escalation`), regulatory assessment (`escalation.regulatory_assessment`), reporter (`policy_party.actor_id` `from escalation`), severity (`policy_finding.severity` `from escalation`) | Escalation routed (`escalation.routed`) | Immediately |

**ALERTS/METRICS:**
* Alert on escalations unacknowledged at 1 BD, or without a plan at 5 BD.
* Track escalation volume by severity and time to closure.

## BSA-15 — Training {#bsa-15-training}

**WHY (Reg cite):** [12 CFR §748.2(c)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)) requires training for appropriate personnel as a required element of the BSA program.

**SYSTEM BEHAVIOR:**
* **Assignment:** each person (`training.assignee_id`) receives the curriculum mapped to their role (`training.curriculum_id`). Progress is tracked in `training.completion_status` against `training.completion.due_at`.
* **New hires:** complete within 30 days of hire.
* **Annual refresh:** all staff complete by the policy anniversary.
* **Board and committee:** training is tracked separately, on its own curriculum and sessions.
* **BSA Officer:** completes external training annually.
* **Access:** curricula are maintained by Compliance. HR supplies hire data.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee hired (`employee.hired`) | Role (`employee.role`), hire date (`policy_party.hired_on` `from training`), role curriculum (`policy_evidence.curriculum` `from training/role`) | Training assignment and new-hire clock (`training.assignment.created`, `training.new_hire_timer`) | Assignment within 1 business day of hire |
| Annual training cycle opens (`training.annual_cycle.opened`) | Board curriculum (`policy_evidence.curriculum` `from training/board`), role curriculum (`policy_evidence.curriculum` `from training/role`) | Annual assignments and clock (`training.annual.assigned`, `training.annual_timer`) | At policy anniversary |
| Annual training falls due (`training.annual_due_at`) | Open assignments and Board calendar | Board session scheduled; completions recorded (`training.board_session.scheduled`, `training.completion.recorded`) | By policy anniversary; enforced by `training.annual_due_at` |
| New-hire training falls due (`training.newhire_due_at`) | Assessment score (`policy_decision.score` `from training`) | Completion recorded (`training.completion.recorded`) | 30 days of hire date; enforced by `training.newhire_due_at` |

**ALERTS/METRICS:**
* Alert on any assignment overdue by 1 day.
* Target: 100% of staff and directors complete annual training by the anniversary.
* Report completion to the Board monthly through [BSA-01](#bsa-01-governance-delegation).

## BSA-16 — Independent Testing {#bsa-16-independent-testing}

**WHY (Reg cite):** [12 CFR §748.2(c)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)) requires independent testing of BSA compliance by credit union personnel or an outside party.

**SYSTEM BEHAVIOR:**
* **Who tests:** a qualified party independent of the BSA function, every 12–18 months.
* **Scope:** mapped to controls [BSA-01](#bsa-01-governance-delegation) through [BSA-21](#bsa-21-bsa-record-retention) and [SC-02](#sc-02-record-retention-lifecycle-mechanics). It includes:
  * transaction testing;
  * SAR quality;
  * efficacy and tuning of vendor screening.
* **Reporting:** the report (`audit.report_id`) goes to the Board or Supervisory Committee.
* **Findings:** each finding becomes a deficiency with a severity (`deficiency.severity`), an owner (`deficiency.owner_id`) and a remediation plan clock (`deficiency.plan.timer`). It is tracked to closure.
* **Access:** testers have read-only access to BSA systems.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Testing cycle falls due (`audit.cycle_timer`) | Engagement scope (`policy_obligation.scope` `from audit`), program records (`audit.records`) | Engagement started; fieldwork completed (`audit.engagement.started`, `audit.fieldwork.completed`) | Every 12–18 months; enforced by `audit.cycle_timer` |
| Finding remediation falls due (`audit.remediation.due`) | Remediation evidence for the finding | Finding closed (`audit.finding.closed`) | Per finding-specific deadline; enforced by `audit.remediation.timer` |
| Test report issued (`audit.report.issued`) | Final report and management responses | Report issued; findings routed to Board (`audit.findings_routed_to_board`, `audit.report.issued`) | Within agreed engagement timeline |

**ALERTS/METRICS:**
* Alert 60 days before the 18-month limit.
* Alert on findings past their remediation date.
* Report open findings by severity to the Board.

## BSA-17 — High-Risk Categories (MSB, Correspondent, Private Banking) {#bsa-17-high-risk-categories}

**WHY (Reg cite):** [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) requires risk-based due diligence. [31 CFR §1022.380](https://www.ecfr.gov/current/title-31/section-1022.380) requires MSBs to register with FinCEN. [31 CFR §1010.610](https://www.ecfr.gov/current/title-31/section-1010.610) and [§1010.620](https://www.ecfr.gov/current/title-31/section-1010.620) impose due diligence on foreign correspondent and private banking accounts.

**SYSTEM BEHAVIOR:**
* **Before activation,** each high-risk-category applicant receives category EDD:
  * category checklist (`edd_file.category_checklist`);
  * MSB registration number (`edd_file.msb_registration_number`), verified against FinCEN's MSB registrant search and state licenses;
  * site visit (`edd_file.site_visit_report`);
  * source of wealth (`edd_file.source_of_wealth`);
  * senior approver (`edd_file.approver_id`).
* **Refresh:** category EDD refreshes at least annually.
* **Lapses:** a lapsed registration or license is reviewed promptly.
* **Access:** category EDD approval is restricted to senior Compliance approvers.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Lapsed MSB registration, lapsed state license or other checklist failure detected on an existing relationship | Registration and license status and the current EDD file | Category EDD review and relationship decision documented | Within 5 business days of detection |
| High-risk-category application submitted (`application.submitted`) | Approver (`policy_party.approver_id` `from edd`), category checklist (`policy_evidence.checklist` `from edd`), MSB registration (`edd.msb_registration_number`), site visit report (`policy_evidence.report` `from edd`), source of wealth (`edd.source_of_wealth`) | Category EDD approved and completed (`edd.category.approved`, `edd.completed`) | Before account activation |
| Annual category EDD refresh falls due (`edd.refresh.due`) | Current EDD file and activity since last refresh | EDD refreshed (`edd.refresh.completed`) | Annually; enforced by `edd.refresh.due` |

**ALERTS/METRICS:**
* Target: zero high-risk-category accounts active without approved EDD.
* Alert on refreshes past the anniversary.
* Alert on lapsed registrations unreviewed at 5 BD.

## BSA-18 — PEP Screening & EDD {#bsa-18-pep-screening-edd}

**WHY (Reg cite):** [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) requires risk-based CDD. [31 CFR §1010.620](https://www.ecfr.gov/current/title-31/section-1010.620) requires enhanced scrutiny of senior foreign political figures in private banking. The [FFIEC BSA/AML Examination Manual](https://bsaaml.ffiec.gov/manual) expects risk-based EDD for PEPs, with no categorical prohibition.

**SYSTEM BEHAVIOR:**
* **Screening:** applicants, beneficial owners and signers are screened against PEP datasets at onboarding and at each refresh. The result is held in `verification.pep`.
* **Hits:** route to EDD. EDD documents:
  * source of funds (`cdd.source_of_funds`) and source of wealth;
  * elevated approval;
  * adjusted monitoring thresholds.
* **High-risk PEPs:** EDD must be completed before activation.
* **Access:** PEP designation and clearance are restricted to senior Compliance approvers.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Subject designated a PEP (`pep.designated`) | PEP EDD file and approval | PEP EDD completed (`edd.pep.completed`) | Before account activation for high-risk PEPs |
| PEP dataset returns a hit (`pep.hit`) | Source of wealth (`edd.source_of_wealth`), PEP status (`policy_party.screening_status` `from pep/status`), subject role (`policy_party.role` `from pep/subject_role`) | PEP EDD opened with elevated approver (`edd.approver_id`, `edd.pep.opened`) | EDD opened same business day; completed before activation for high-risk PEPs |
| PEP refresh completed (`pep.refresh.completed`) | Refreshed PEP status and EDD file | Refresh logged (`pep.refresh.completed`) | Per risk tier; at minimum annually for confirmed PEPs |
| Verification record created (`verification.created`) | Address (`entity.address`), date of birth (`entity.date_of_birth`), name (`policy_party.name` `from entity`) | PEP screening hit where matched (`pep.hit`) | Pre-account activation |

**ALERTS/METRICS:**
* Target: zero high-risk PEPs activated before EDD completion.
* Alert on PEP hits not opened the same BD.
* Alert on confirmed-PEP refreshes past 12 months.

## BSA-19 — FinCEN Special Measures & GTOs {#bsa-19-special-measures-gtos}

**WHY (Reg cite):** Section 311 special measures are authorized by [31 U.S.C. §5318A](https://www.law.cornell.edu/uscode/text/31/5318A) and implemented in [31 CFR Part 1010, Subpart F](https://www.ecfr.gov/current/title-31/part-1010/subpart-F). Geographic Targeting Orders are issued under [31 U.S.C. §5326](https://www.law.cornell.edu/uscode/text/31/5326) and [31 CFR §1010.370](https://www.ecfr.gov/current/title-31/section-1010.370).

**SYSTEM BEHAVIOR:**
* **Ownership:** the BSA Officer owns intake of special-measure rules and orders and of GTOs that apply to the credit union or its sector.
* **Analysis:** each item is analyzed and circulated to affected business lines within 1 business day.
* **Implementation:** required recordkeeping or reporting is implemented by the order's deadline.
* **Retention:** compliance records are retained under [BSA-21](#bsa-21-bsa-record-retention).
* **Access:** intake analysis is restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| GTO or special-measure compliance record reaches retention end | Compliance records past their retention date | Records purged (`retention.purge.executed`) | 5 years from record creation; enforced by `record.retention.expires_at` |
| Analysis concludes implementation is required (`regulatory.change_required`) | Order requirements and affected processes | Compliance record created; implementation logged (`record.created`, `regulatory.change_implemented`) | By GTO-specified deadline |
| FinCEN special measure or GTO received (`regulatory.correspondence.received`) | Impact analysis (`policy_decision.change_analysis` `from regulatory`) | Change identified and circulated (`regulatory.change.identified`) | Within 1 business day of receipt; enforced by `regulatory.analysis.due_at` |

**ALERTS/METRICS:**
* Alert on any order not analyzed within 1 BD.
* Target: zero orders implemented after their deadline.

## BSA-20 — Prepaid Access & Third Parties {#bsa-20-prepaid-access-third-parties}

**WHY (Reg cite):** [12 CFR §748.2](https://www.ecfr.gov/current/title-12/section-748.2) and [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) leave the credit union responsible for its BSA program when vendors perform BSA functions or run prepaid access programs.

**SYSTEM BEHAVIOR:**
* **Flagging:** vendors performing BSA functions (screening, monitoring, prepaid program management) are flagged (`vendor.bsa_role_flag`).
* **Before go-live,** flagged vendors must have:
  * a due-diligence package;
  * a documented responsibility split;
  * contract clauses for data access, audit rights and sanctions compliance.
* **Prepaid programs:** carry system program limits on loads, aggregate value, cash access and geography.
* **Vendor alerts:** critical vendor monitoring alerts (`vendor.monitoring.alert`) flow in real time into [BSA-06](#bsa-06-transaction-monitoring-case-management).
* **Annual review:** screening and monitoring efficacy is reviewed annually.
* **Scope split:** general vendor lifecycle is governed by the Third-Party Risk Policy.
* **Access:** BSA-role flags are set by Compliance; Vendor Management may not clear them.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual vendor review falls due (`vendor.annual.review.due`) | Efficacy results (`vendor_review.efficacy_results`) | Vendor review completed (`vendor.review.completed`) | Annually; enforced by `vendor.annual.review.due` |
| Vendor raises a critical alert (`vendor.critical.alert`) | Alert details (`vendor_alert.alert_details`), impact scope (`policy_finding.impact_scope` `from vendor_alert`) | Vendor incident logged (`vendor.incident.logged`) | Real-time; triage within 1 business day |
| BSA-function vendor proposed (`vendor.proposed`) | BSA function scope (`policy_evidence.operating_scope` `from vendor/bsa`), responsibility split (`vendor.bsa_responsibility_split`), contract clauses (`vendor.contract_clauses`), due-diligence package (`vendor.dd_package`) | BSA role flagged; contract submitted; diligence completed (`vendor.bsa_role.flagged`, `vendor.contract.submitted`, `vendor.diligence.completed`) | Before vendor go-live |

**ALERTS/METRICS:**
* Target: zero BSA-function vendors live without completed diligence.
* Alert on critical vendor alerts untriaged at 1 BD.
* Track the screening false-negative rate found in testing.

## BSA-21 — BSA Record Retention {#bsa-21-bsa-record-retention}

**WHY (Reg cite):** Retention periods come from these rules:
* 5-year BSA baseline: [31 CFR §1010.430(d)](https://www.ecfr.gov/current/title-31/section-1010.430#p-1010.430(d));
* CIP records: [§1020.220(a)(3)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(3));
* beneficial-ownership records: [§1010.230](https://www.ecfr.gov/current/title-31/section-1010.230);
* SARs: [§1020.320(d)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(d));
* OFAC records (10 years): [31 CFR §501.601](https://www.ecfr.gov/current/title-31/section-501.601).

**SYSTEM BEHAVIOR:**
* Every BSA record carries a retention class (`record.retention_class`) and an anchor date. The clock is set at creation or at account closure, and the expiry is held in `record.retention.expires_at`.
* Records are stored in immutable, write-once storage, indexed to member and subject, and kept retrievable for examination.
* Legal holds, disposal and permanent-record protection are governed by [SC-02](#sc-02-record-retention-lifecycle-mechanics).
* **Access:** retention classes are write-restricted to Compliance.

| Record class | Retention | Clock anchor |
|---|---|---|
| CIP identifying information | 5 years | Account closure |
| CIP verification records | 5 years | Record made |
| Beneficial-ownership identification / verification | 5 years / 5 years | Account closure / record made |
| SAR and supporting documentation | 5 years | Filing date |
| CTR, DOEP | 5 years | Filing date |
| Monetary-instrument log | 5 years | Record date |
| Funds-transfer records | 5 years | Record date |
| CMIR, FBAR | 5 years | Filing date |
| 314(a)/(b) records; GTO and special-measure records | 5 years | Record creation |
| OFAC rejected transactions | 10 years | Transaction date |
| OFAC blocked property | Blocking period + 10 years | Date unblocked |
| Risk assessment, training, independent-testing records | 5 years | Record creation |

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| BSA record created | Record class and anchor date for the new record | Anchor recorded; retention clock set (`record.retention_anchor`, `record.retention_clock_set`) | At record creation |
| Member account closed (`account.closed`) | Member identity (`policy_party.party_id` `from member`) | Closure-anchored clocks set (`record.retention_clock_set`) | At account closure |

**ALERTS/METRICS:**
* Target: zero BSA records without a retention class.
* Target: 100% retrieval success in examiner and test pulls.
* Alert on any write to immutable storage outside the ingest path.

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

## Governance & Sign-Off {#governance}

* **Owner:** Patrick Wilson, Chief Compliance Officer (designated BSA Officer).
* **Approvals:** Patrick Wilson, Chief Compliance Officer. Board of Directors approval and interim-approval timing are set in [BSA-01](#bsa-01-governance-delegation).
* **Required participants:** Compliance, BSA Operations, Vendor Management, Payments Operations, HR, Internal Audit.
* **Review cadence:** see [BSA-01](#bsa-01-governance-delegation). Independent testing is in [BSA-16](#bsa-16-independent-testing).
* **Cross-references (out of scope here):**
  * Information Security Policy: system safeguards and cyber incident response.
  * Third-Party Risk Policy: general vendor onboarding and oversight.
  * Privacy Policy: member privacy and data handling.
  * Record Retention Policy: non-BSA schedules.
  * Electronic Payment Systems Policy: operational detection within payment rails.
* **Form 8300:** IRS/FinCEN Form 8300 does not apply. Equivalent cash reporting is handled by CTRs in [BSA-08](#bsa-08-ctr-filing-exemptions).

## Assumptions & Gaps {#assumptions}

**Vocabulary and event coverage**

* **Engineering vocabulary is provisional.** These codes used in this policy are not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `employee.role`, `escalation.regulatory_assessment`, `mi.amount`, `mi.instrument_type`, `pep.status`, `pep.subject_role`. No new object prefixes or actions were coined.
* **Uncoded rows.** Several locked EVENTS rows have no trigger code. Each is described in plain language and needs a registered trigger before automation:
  * BSA-02 Board report;
  * BSA-03 CIP discrepancy;
  * BSA-05 true-match determination and list update;
  * BSA-06 case escalation;
  * the retention-purge rows in BSA-07, 09, 10, 12 and 19;
  * BSA-08 exemption designation;
  * BSA-10 incoming payment order;
  * BSA-11 314(b) renewal and 314(a) match;
  * BSA-17 lapse detection;
  * BSA-21 record creation.
* **BSA-11 renewal output.** The 314(b) renewal row produces no coded output.
* **BSA-17 lapse row.** It is fully uncoded and was interpreted as "lapsed MSB registration, lapsed state license or other checklist failure on an existing relationship." Confirm this reading.
* **Incoming credits from matched senders.** Holding these pending analyst clearance is a stated requirement. It is described in BSA-05 SYSTEM BEHAVIOR but has no EVENTS row in the locked inventory. Add a row in the next revision.
* **Other missing rows.** The locked inventory has no rows for:
  * OFAC license management;
  * notifying FinCEN and NCUA after declining a SAR disclosure request;
  * immediate law-enforcement notice for ongoing violations;
  * the Board's monthly SAR summary as a separate artifact (today it is carried only as a count in the BSA-01 pack).

**Regulatory interpretations**

* **DOEP "annual renewal."** The notes ask for annual renewal of FinCEN Form 110. Current rules require a one-time DOEP filing plus an annual eligibility review, with no annual re-filing. BSA-08 implements the annual review.
* **CDD refresh cadence.** The cadence (high annually, medium 24 months, low 36 months) comes from the locked inventory. The notes were silent. Confirm against risk appetite.
* **Correspondent and private banking.** Pynthia is assumed not to offer foreign correspondent or private banking accounts today. BSA-17 applies if either is launched.
* **CMIR and FBAR.** No cross-border currency shipments or foreign accounts are assumed today.
* **314 retention.** A 5-year retention period for 314(a)/(b) records and for risk-assessment, training and testing records is an internal standard, not a regulatory mandate.
* **SAR rule citation.** The NCUA SAR requirement is cited at the section level of 12 CFR §748.1 because recent amendments for cyber-incident notification may have redesignated its paragraphs. Confirm the paragraph before the next review.
* **Charter.** Pynthia is assumed to be a federally insured credit union subject to 12 CFR §748.2. If state chartered, state BSA requirements must be added.
* **GTOs.** They historically target title insurers and MSBs. BSA-19 is assumed to be rarely triggered but is kept for sector-wide orders.

**Shared-control caveats**

* SC-02 is copied verbatim as a shared control. It cites 12 CFR Part 364, Appendix B, which is an FDIC rule. For a credit union the analogous safeguards standard is 12 CFR Part 748, Appendix A.
* SC-02 also links to the Record Retention Policy by relative path rather than an in-page fragment.
* Both points need correcting in the shared-control source, not locally.

**Governance**

* The owner is also the sole listed approver. 12 CFR §748.2 requires Board approval, which BSA-01 provides. A second management approver independent of the owner is recommended.
* Version 1.0 is assumed. Effective and next-review dates are TBD pending Board approval.
