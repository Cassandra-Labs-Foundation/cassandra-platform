---
title: BSA Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: v1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, BSA, AML, CFT, OFAC, CIP, CDD, SAR, CTR, Sanctions]
---

# BSA Policy

## General Policy Statement {#general-policy-statement}

Pynthia Credit Union maintains a risk-based, Board-approved, integrated BSA/AML/CFT/OFAC/CIP program. The program meets [12 CFR §748.2](https://www.ecfr.gov/current/title-12/section-748.2) and the applicable Treasury regulations in 31 CFR Chapter X and 31 CFR Part 501. It covers all members, accounts, transactions, channels and third parties. The program:

- verifies member identities;
- understands the nature and purpose of each relationship, including beneficial owners and politically exposed persons;
- monitors for suspicious activity and reports it on time;
- files required reports (CTR, SAR, CMIR, FBAR, OFAC);
- keeps required records;
- screens against sanctions lists;
- escalates breaches to the BSA Officer and General Counsel.

This policy consolidates the former AML/CFT, OFAC and Customer Due Diligence programs. Revenue interests never override BSA risk decisions.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Annual policy approval and BSA Officer designation | Board cycle opens → `governance.board_cycle.opened` | Annual | Board minutes; approved policy | [BSA-01](#bsa-01-governance-and-delegation) |
| Interim policy review | Material change flagged → `policy.material_change.flagged` | 30 days | Interim Board approval | [BSA-01](#bsa-01-governance-and-delegation) |
| Board BSA summary | Scheduler → `reporting.board_pack_due` | Monthly | Board pack (BSA, OFAC, SAR count, training) | [BSA-01](#bsa-01-governance-and-delegation) |
| Enterprise risk assessment | Scheduler → `risk.assessment.due_at` | 12–18 months | Risk catalog; inherent-to-residual scores | [BSA-02](#bsa-02-enterprise-bsaaml-risk-assessment) |
| CIP verification | Applicant submits → `application.submitted` | Before activation | Verification record; OFAC result | [BSA-03](#bsa-03-customer-identification-program) |
| Beneficial ownership | Legal-entity applicant submits → `application.submitted` | Before activation | BO certification; BO OFAC results | [BSA-04](#bsa-04-cdd-edd-and-beneficial-ownership) |
| EDD on risk trigger | Risk signal → `risk.trigger_edd` | Same BD open; 5 BD complete | EDD file | [BSA-04](#bsa-04-cdd-edd-and-beneficial-ownership) |
| OFAC blocked/rejected report | True match confirmed (no event code) | 10 business days | Report to OFAC | [BSA-05](#bsa-05-ofac-screening-and-holds) |
| OFAC annual blocked-property report | Scheduler → `ofac.annual.report.due` | September 30 | Annual report (as of June 30) | [BSA-05](#bsa-05-ofac-screening-and-holds) |
| Alert triage | Rule/model fires → `bsa_alert.created` | 2 BD | Triage outcome | [BSA-06](#bsa-06-transaction-monitoring-and-case-management) |
| SAR filing | Investigation complete → `case.investigation_complete` | 30 days (60 if no suspect) | SAR | [BSA-07](#bsa-07-sar-filing-and-confidentiality) |
| Continuing SAR | Scheduler → `sar.continuing_timer` | 30 days after 90-day review | Continuing SAR | [BSA-07](#bsa-07-sar-filing-and-confidentiality) |
| CTR filing | Cash aggregate >$10,000 → `ctr.threshold.reached` | 15 calendar days | CTR | [BSA-08](#bsa-08-ctr-filing-and-exemptions) |
| Exempt-person designation | Member designated exempt (no event code) | 30 days after first exempt transaction | FinCEN DOEP | [BSA-08](#bsa-08-ctr-filing-and-exemptions) |
| Monetary instrument log consolidation | Scheduler → `mi.consolidation.timer` | 15th of following month | Central MI log | [BSA-09](#bsa-09-monetary-instrument-logs) |
| Wire ≥$3,000 release | Wire submitted → `wire_transfer.submitted` | Pre-release | Travel Rule record | [BSA-10](#bsa-10-funds-transfer-recordkeeping-and-travel-rule) |
| 314(a) response | FinCEN request → `regulator.request.received` | 14 calendar days | SISS response | [BSA-11](#bsa-11-information-sharing-314a-and-314b) |
| CMIR | Reportable shipment → `cmir.reportable.identified` | 15 days after receipt / by ship date | FinCEN Form 105 | [BSA-12](#bsa-12-cmir-cross-border-currency-reporting) |
| FBAR | Scheduler → `fbar.filing.timer` | April 15 (auto-ext. October 15) | FinCEN Form 114 | [BSA-13](#bsa-13-fbar-foreign-account-reporting) |
| Breach escalation | Staff escalates → `escalation.created` | Ack 1 BD; plan 5 BD | Action plan | [BSA-14](#bsa-14-escalation-pathway) |
| New-hire training | Hire → `employee.hired` | 30 days of hire | Completion record | [BSA-15](#bsa-15-training) |
| Independent testing | Scheduler → `audit.cycle_timer` | 12–18 months | Audit report | [BSA-16](#bsa-16-independent-testing) |
| High-risk category EDD refresh | Scheduler → `edd.refresh.due` | Annually | Refreshed EDD file | [BSA-17](#bsa-17-high-risk-categories) |
| High-risk PEP EDD | Screening hit → `pep.hit` | Before activation | PEP EDD file | [BSA-18](#bsa-18-pep-screening-and-edd) |
| Special measure / GTO intake | Order received → `regulatory.correspondence.received` | 1 BD | Circulated analysis | [BSA-19](#bsa-19-fincen-special-measures-and-gtos) |
| Third-party annual review | Scheduler → `vendor.annual.review.due` | Annually | Vendor review | [BSA-20](#bsa-20-prepaid-access-and-third-parties) |
| Legal hold | Litigation/subpoena → `legal_hold.created` | Immediately | Hold placed; disposal suspended | [SC-02](#sc-02-record-retention-lifecycle-mechanics) |

---

## BSA-01 — Governance and Delegation {#bsa-01-governance-and-delegation}

**WHY (Reg cite):** [12 CFR §748.2(c)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)) requires a Board-approved written BSA compliance program with internal controls, independent testing, a designated individual responsible for daily compliance, and training. [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) makes that program the credit union's AML program.

**SYSTEM BEHAVIOR:**
- **Annual cycle.** Each annual `governance.board_cycle` opens Board review of the policy.
- **Board actions.** In that review the Board:
  - designates or re-confirms the BSA Officer (`policy_doc.bsa_officer_id`; currently the Chief Compliance Officer);
  - approves the role and segregation-of-duties RACI registry (`policy_doc.raci_registry`), covering Compliance, BSA Operations, Vendor Management, Payments Operations, HR and Internal Audit;
  - approves the policy version (`policy_doc.version`).
- **Interim review.** A material change to products, channels, partners, geography or regulation reopens Board approval within 30 days.
- **Monthly reporting.** The BSA Officer reports monthly to the Board. SAR information goes only to directors who are not suspects in the reported activity.
- **Access.** Write access to the policy version and RACI registry is restricted to the BSA Officer. The Board and Internal Audit have read access.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual Board governance cycle opens (`governance.board_cycle.opened`) | Designated BSA Officer (`policy_party.authority_id` `from governance`), RACI registry (`policy_evidence.register` `from governance`), draft policy (`policy_evidence.document_id` `from policy/draft`) | BSA Officer designation in Board minutes (`governance.bsa_officer.designated`); Board-approved policy (`governance.policy.approved`) | Annual; enforced by `governance.policy.review.due` |
| Material change to program scope or regulation flagged (`policy.material_change.flagged`) | Description of change (`policy_event.change_description` `from policy`), rationale (`policy_decision.change_reason` `from policy`) | Interim Board approval of revised policy (`governance.policy.approved`) | 30 days of material change |
| Monthly Board reporting comes due (`reporting.board_pack_due`) | BSA metrics (`policy_evidence.measurement` `from reporting/bsa`), OFAC metrics (`policy_evidence.measurement` `from reporting/ofac`), SAR count (`policy_event.count` `from reporting`), training metrics (`policy_evidence.measurement` `from reporting/training`) | Board BSA summary pack (`reporting.board_pack.submitted`) | Monthly; enforced by `reporting.board_pack_due` |

**ALERTS/METRICS:**
- Alert 30 days before the policy review date, and again if approval lapses (target: zero lapses).
- Target 100% of monthly Board packs submitted on time.
- Alert on any material change not approved within 30 days.

---

## BSA-02 — Enterprise BSA/AML Risk Assessment {#bsa-02-enterprise-bsaaml-risk-assessment}

**WHY (Reg cite):** [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) and [12 CFR §748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1)) require internal controls that are risk-based and tailored to the credit union's products, services, members and geographies. The [FFIEC BSA/AML Examination Manual](https://bsaaml.ffiec.gov/manual) sets the 12–18-month risk-assessment expectation.

**SYSTEM BEHAVIOR:**
- **Risk catalog.** BSA Operations maintains a product, partner, channel and geography risk catalog. It records geography factors (`risk_catalog_entry.geography_factors`) and an inherent score per entry (`risk_catalog_entry.inherent_score`).
- **Scoring.** Each assessment rolls catalog entries into an enterprise inherent score (`risk.inherent_score`). After control effectiveness is applied, it produces a residual rating (`risk.residual_rating`).
- **EDD triggers.** The residual results set the EDD trigger thresholds used in [BSA-04](#bsa-04-cdd-edd-and-beneficial-ownership).
- **OFAC coverage.** OFAC risk is assessed in the same cycle. No separate OFAC matrix is kept.
- **Cadence.** The assessment runs every 12–18 months, and within 30 days of any material change.
- **Board reporting.** Results go to the Board at its next meeting.
- **Access.** Catalog and scoring edits are restricted to BSA Operations, with BSA Officer sign-off.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Scheduled enterprise risk assessment comes due (`risk.assessment.due_at`) | Member risk tiers (`policy_party.risk_tier` `from cdd/risk_tier`), geography factors (`risk.geography_factors`), partner dependency (`risk_catalog_entry.partner_dependency`) | Completed assessment (`risk.assessment.completed`); new or updated catalog entries (`risk.catalog_entry.created`) | Every 12–18 months; enforced by `risk.assessment.due_at` |
| Material change to products, partners, channels or geography flagged (`policy.material_change.flagged`) | Description of change (`policy_event.change_description` `from policy`) | Updated assessment (`risk.assessment.completed`) | Within 30 days of material change |
| Assessment completed and ready for Board presentation | Completed inherent and residual results with mitigation summary | Board report delivered (`governance.board_report.delivered`) | At next scheduled Board meeting after assessment completion |

**ALERTS/METRICS:**
- Alert 60 days before the 18-month outer limit.
- Track the count of catalog entries whose residual rating worsened.
- Target zero products or channels launched without a catalog entry.

---

## BSA-03 — Customer Identification Program {#bsa-03-customer-identification-program}

**WHY (Reg cite):** [31 CFR §1020.220(a)(2)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(2)) requires the credit union to collect name, date of birth, address and TIN and to verify identity by documentary or non-documentary methods. [§1020.220(a)(3)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(3)) sets the CIP record retention periods. [§1020.220(a)(5)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(5)) requires notice to members. [12 CFR §748.2(b)(2)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(b)(2)) incorporates the CIP into the BSA program.

**SYSTEM BEHAVIOR:**
- **Required data.** Submission requires legal name, date of birth, address and TIN, or the non-U.S. identifiers allowed by rule.
- **Verification and screening.** Submission starts verification and an independent OFAC check.
- **Activation gate.** An account record may exist (`account.created`), but it is not activated until verification completes. Verification is complete only after the actual provider response has been authenticated and matched to the applicant. A `verification.status` value on its own, or a provider match whose verification is still pending, never authorizes activation.
- **Unresolved discrepancies.** Discrepancies open a case. The account stays inactive until the case is resolved.
- **TIN applied for.** Entities that have applied for a TIN may proceed only under the rule's "applied-for" exception.
- **Member notice.** The CIP notice is shown before opening.
- **Retention.** Identity data is kept 5 years after account closure. Verification records are kept 5 years after they are made.
- **Access.** Only trained CIP reviewers may clear a discrepancy. No one may override a failed verification to activate.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Applicant submits account application (`application.submitted`) | Address (`entity.address`), date of birth (`entity.date_of_birth`), legal name (`policy_party.name` `from entity`), TIN (`policy_party.tax_id` `from entity`), provider result (`policy_decision.check_result` `from verification`), verification method (`policy_decision.review_type` `from verification`) | Independent OFAC result, cleared or held (`ofac.cleared`, `ofac.hold.placed`); verification record opened (`verification.created`) | Before account activation |
| Identity provider returns its response (`verification.completed`) | Match status (`verification.match_status`), provider result (`policy_decision.check_result` `from verification`), trust level (`verification.trust_level`) | Verification completed or denied (`verification.completed`, `verification.denied`) | Immediately on provider response |
| Verification discrepancy or failure remains unresolved | Discrepancy details and record of verification attempts | Investigation case opened (`case.opened`) | Within reasonable time; account not activated until resolved |
| Member account closed (`account.closed`) | Member identity (`policy_party.party_id` `from member`) | CIP identity-record retention clock set (`record.retention_clock_set`) | At account closure; enforced by `record.retention.expires_at` |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before verification.completed** Start verification and independent OFAC checks. Verify actual provider response before completion.
- **Before verification.completed** Keep the opening prerequisite in place. Authenticate response and match before completion.
<!-- policy-api:end -->


**ALERTS/METRICS:**
- Target zero accounts activated without a completed, authenticated verification.
- Alert on discrepancy cases older than 5 BD.
- Track the manual-review rate and the false-reject rate.

---

## BSA-04 — CDD, EDD and Beneficial Ownership {#bsa-04-cdd-edd-and-beneficial-ownership}

**WHY (Reg cite):** [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) requires risk-based CDD: understanding the nature and purpose of relationships, building member risk profiles, and ongoing monitoring. [31 CFR §1010.230](https://www.ecfr.gov/current/title-31/section-1010.230) requires identifying and verifying each ≥25% owner and one control person of a legal-entity member.

**SYSTEM BEHAVIOR:**
- **At opening.** A CDD profile records expected activity, industry and source of funds. It assigns a risk tier (`cdd.risk_tier`).
- **Legal entities.** Every ≥25% owner and one control person are certified, verified under CIP methods and OFAC-screened before activation.
- **EDD triggers.** EDD opens the same business day a trigger fires. Triggers include the thresholds set in [BSA-02](#bsa-02-enterprise-bsaaml-risk-assessment), high-risk industries, high-risk geographies and PEP indicators.
- **EDD content.** EDD collects source of wealth and follows the high-risk playbook. It requires elevated approval (`edd.approver_id`) and a site visit where the playbook calls for one (`edd.site_visit_report`).
- **Refresh.** Profiles refresh by tier: high annually, medium every 24 months, low every 36 months. They also refresh within 30 days of an ownership or business change.
- **Access.** EDD approval is restricted to the BSA Officer or a delegate named in the RACI registry. Beneficial-ownership data is need-to-know.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Identity verification completes at onboarding (`verification.completed`) | Expected activity (`cdd_profile.expected_activity` `from cdd/expected_activity`), industry code (`policy_evidence.category_code` `from cdd`), source of funds (`cdd_profile.source_of_funds` `from cdd/source_of_funds`) | Member CDD profile with risk tier (`cdd.profile.created`) | At account opening |
| Legal-entity application submitted (`application.submitted`) | Control person, with each ≥25% owner named on the certification (`cdd.control_person`) | Beneficial-ownership certification (`cdd.bo.certified`); OFAC result for each owner (`ofac.cleared`, `ofac.hold.placed`) | Before business account activation |
| EDD trigger fires (`risk.trigger_edd`) | Category checklist (`policy_evidence.checklist` `from edd`), source of wealth (`edd.source_of_wealth`) | EDD opened (PEP path where applicable), approved and completed (`edd.pep.opened`, `edd.category.approved`, `edd.completed`) | EDD opened same business day; completed within 5 BD; enforced by `edd.refresh.due` |
| Scheduled CDD refresh comes due (`cdd.refresh.due`) | Current profile and refreshed activity, ownership and source-of-funds data | Refreshed profile; EDD refresh for high-risk members (`cdd.profile.refreshed`, `edd.refresh.completed`) | Per risk tier (high: annually; medium: 24 months; low: 36 months); enforced by `cdd.refresh.due` |
| Member or entity record changes (`entity.updated`) | Changed ownership, address or business data | Refreshed profile (`cdd.profile.refreshed`) | Within 30 days of change |

**ALERTS/METRICS:**
- Target zero business accounts activated without a BO certification.
- Alert on EDD files open longer than 5 BD.
- Track the refresh-compliance rate by tier; target ≥98%.

---

## BSA-05 — OFAC Screening and Holds {#bsa-05-ofac-screening-and-holds}

**WHY (Reg cite):** [31 CFR Part 501](https://www.ecfr.gov/current/title-31/part-501) and program regulations such as [31 CFR Part 594](https://www.ecfr.gov/current/title-31/part-594) prohibit dealings with blocked persons. [§501.603](https://www.ecfr.gov/current/title-31/section-501.603) requires blocked-property reports within 10 business days and an annual report by September 30. [§501.604](https://www.ecfr.gov/current/title-31/section-501.604) requires rejected-transaction reports within 10 business days. [§501.601](https://www.ecfr.gov/current/title-31/section-501.601) sets record retention.

**SYSTEM BEHAVIOR:**
- **Who is screened.** Members, signers, beneficial owners and payment counterparties are screened against current OFAC lists. Screening may be performed through the third-party screening provider.
- **When.** Screening runs at onboarding and before any wire executes. The whole population is rescreened within 1 business day of a list update.
- **Potential matches.** A potential match is held, never released by default.
- **True-match determination.** Analysts clear documented false positives. They may consult the OFAC hotline and record the call.
- **50% rule.** Any entity owned 50% or more, in aggregate, by blocked persons is treated as blocked.
- **True matches.** Confirmed matches are blocked or rejected according to the relevant program.
- **Blocked funds.** Blocked funds sit in a segregated interest-bearing account. They are released only under an OFAC license, and license terms are recorded on the case.
- **Records.** OFAC records are kept 10 years, effective March 12, 2025.
- **Access.** Only the BSA Officer or designated sanctions analysts may clear, block or reject. Releases need an OFAC license on file.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Verification record opened at onboarding (`verification.created`) | Address (`entity.address`), date of birth (`entity.date_of_birth`), name (`policy_party.name` `from entity`), TIN (`policy_party.tax_id` `from entity`), list version (`policy_evidence.revision` `from ofac`) | Screening cleared or hold placed (`ofac.cleared`, `ofac.hold.placed`) | Pre-account activation |
| Wire submitted for execution (`wire_transfer.submitted`) | Beneficiary name (`policy_party.name` `from beneficiary`), beneficiary routing (`policy_party.routing_number` `from beneficiary`), originator name (`policy_party.name` `from originator`), originator routing (`policy_party.routing_number` `from originator`), amount (`policy_event.amount` `from wire_transfer`) | Hold, block or reject decision (`ofac.hold.placed`, `ofac.blocked`, `ofac.rejected`) | Pre-execution |
| Potential match confirmed as a true match after review | OFAC hotline record (`ofac.hotline_record`) | Property blocked or transaction rejected; report filed with OFAC (`ofac.blocked`, `ofac.rejected`, `ofac.report.filed`) | Report to OFAC within 10 business days; enforced by `ofac.report.timer` |
| OFAC publishes a list update | Updated list version and the full screened population | Population rescreen (`ofac.rescreen.completed`) | Within 1 business day of list update |
| Annual blocked-property report comes due (`ofac.annual.report.due`) | Blocked property held as of June 30 (`ofac.blocked_property`) | Annual report to OFAC (`ofac.annual_report.filed`) | September 30 annually; enforced by `ofac.annual.report.due` |

**ALERTS/METRICS:**
- Target zero wires executed against an open hold.
- Alert on holds unresolved after 1 BD.
- Alert on reports approaching day 8 of the 10-business-day limit.
- Track the false-positive rate and rescreen latency.

---

## BSA-06 — Transaction Monitoring and Case Management {#bsa-06-transaction-monitoring-and-case-management}

**WHY (Reg cite):** [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) requires ongoing monitoring to identify and report suspicious transactions. [31 CFR §1020.320(b)(3)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(b)(3)) starts the SAR clock at initial detection.

**SYSTEM BEHAVIOR:**
- **Alert generation.** Rules and models generate alerts, each carrying the underlying details (`bsa_alert.details`).
- **Triage.** Triage compares each alert to the member's CDD profile within 2 business days. It then sets `bsa_alert.status` to closed with rationale or escalated.
- **Cases.** An escalated alert opens a case (`case.type` = AML) and starts the SAR decision clock. The case moves through `case.status` until the SAR or no-SAR decision is recorded with its reason.
- **Third-party alerts.** Critical alerts from third parties flow into this queue through [BSA-20](#bsa-20-prepaid-access-and-third-parties).
- **Access.** Case access requires the BSA Operations investigator role. Alert dispositions cannot be edited after closure.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Monitoring rule or model generates an alert (`bsa_alert.created`) | Alert type (`policy_finding.alert_type` `from bsa_alert`), subject hash (`bsa_alert.entity_hash`), source event (`policy_event.source_id` `from bsa_alert`), lookback flag (`bsa_alert.requires_lookback`) | Triage clock started (`bsa_alert.triage.timer`) | Alert created immediately; triage within 2 BD; enforced by `bsa_alert.triage.timer` |
| Triaged alert escalated for investigation | Member CDD profile (`cdd.profile`) | Case opened; SAR decision clock started (`case.opened`, `case.sar.decision.timer`) | Same business day as escalation decision |
| Investigation complete (`case.investigation_complete`) | Case evidence (`case.evidence`), case narrative (`policy_finding.narrative` `from case`) | Documented SAR or no-SAR decision (`sar.filed`, `sar.decision_no_file`) | 30 days from initial detection (suspect known); 60 days (no suspect); enforced by `case.sar.decision.timer` |

**ALERTS/METRICS:**
- Alert on alerts untriaged at 2 BD (target: zero).
- Track the alert-to-case and case-to-SAR conversion rates.
- Alert on any case reaching day 25 without a decision.

---

## BSA-07 — SAR Filing and Confidentiality {#bsa-07-sar-filing-and-confidentiality}

**WHY (Reg cite):** [31 CFR §1020.320(b)(3)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(b)(3)) sets the 30/60-day filing periods. [§1020.320(d)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(d)) requires 5-year retention of the SAR and supporting documentation. [§1020.320(e)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(e)) and [31 U.S.C. §5318(g)(2)](https://www.law.cornell.edu/uscode/text/31/5318) prohibit disclosure of a SAR or its existence.

**SYSTEM BEHAVIOR:**
- **Filing.** A file decision (`sar.decision_file`) leads to electronic filing within 30 days of initial detection, or 60 days if no suspect is identified.
- **Immediate notification.** Ongoing violations also require an immediate phone call to law enforcement.
- **Continuing activity.** Continuing activity is reviewed every 90 days and refiled within 30 days of that review.
- **Confidentiality.** Subpoenas or requests for a SAR are declined, and FinCEN and NCUA are notified. Information is never given to a subject.
- **Board reporting.** Board summaries omit subject identities where a director is involved.
- **Retention.** SARs and supporting documents are kept 5 years from filing. Disposal follows [SC-02](#sc-02-record-retention-lifecycle-mechanics).
- **Access.** SAR records are visible only to the BSA Officer, designated BSA Operations investigators and General Counsel.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Investigation complete with file decision (`case.investigation_complete`) | Case evidence (`case.evidence`), SAR narrative (`policy_finding.narrative` `from sar`), prior filing reference (`policy_evidence.filing_id` `from sar/prior`) | SAR filed; filing clock closed (`sar.filed`, `sar.filing.timer`) | 30 days from initial detection (suspect known); 60 days (no suspect); enforced by `sar.filing.timer` |
| 90-day continuing-activity review comes due (`sar.continuing_timer`) | Activity since the prior filing | Continuing SAR (`sar.continuing.filed`) | Within 30 days of 90-day review; enforced by `sar.continuing_timer` |
| Subpoena or other request for a SAR received (`sar.disclosure_request.received`) | Request document and requester identity | Declination with FinCEN and NCUA notification (`sar.disclosure.declined`) | Immediately upon receipt |
| SAR retention period ends | SAR retention timer (`policy_obligation.timer` `from sar`) | SAR and supporting records purged (`retention.purge.executed`) | 5 years from filing date |

**ALERTS/METRICS:**
- Target zero late SARs.
- Alert on continuing SARs past day 20 after the 90-day review.
- Target zero unauthorized SAR-record access events.
- Track the disclosure-request count.

---

## BSA-08 — CTR Filing and Exemptions {#bsa-08-ctr-filing-and-exemptions}

**WHY (Reg cite):** [31 CFR §1010.311](https://www.ecfr.gov/current/title-31/section-1010.311) requires a CTR for currency transactions over $10,000. [§1010.313](https://www.ecfr.gov/current/title-31/section-1010.313) requires aggregation. [§1010.306(a)(1)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(a)(1)) requires filing within 15 days. [31 CFR §1020.315](https://www.ecfr.gov/current/title-31/section-1020.315) governs Phase I and Phase II exemptions and annual review.

**SYSTEM BEHAVIOR:**
- **Aggregation.** Cash in and cash out are aggregated separately, per person, per business day, across all branches and channels.
- **Filing.** Crossing $10,000 triggers CTR e-filing within 15 calendar days.
- **Exemptions.** Phase I and Phase II exemptions require a FinCEN DOEP within 30 days after the first exempt transaction, plus a documented basis. Eligibility is reviewed annually. An ineligible member loses exempt status immediately.
- **Monitoring.** Exempt members remain subject to suspicious-activity monitoring under [BSA-06](#bsa-06-transaction-monitoring-and-case-management).
- **Access.** Only the BSA Officer may designate or revoke exemptions.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Aggregated cash for one person in one business day exceeds $10,000 (`ctr.threshold.reached`) | Cash-in total (`ctr.cash_in_total`), cash-out total (`ctr.cash_out_total`), name (`policy_party.name` `from entity`), TIN (`policy_party.tax_id` `from entity`) | CTR e-filed; filing clock closed (`ctr.filed`, `ctr.filing.timer`) | 15 calendar days after transaction date; enforced by `ctr.filing.timer` |
| Member designated for a Phase I or Phase II exemption | Exemption basis (`policy_decision.grounds` `from ctr`) | DOEP filed; exemption designated (`ctr.doep.filed`, `ctr.exemption.designated`) | Within 30 days of first exempt transaction |
| Annual exemption review comes due (`ctr.exemption.review.due`) | Exempt-person list and eligibility support | Eligibility review documented (`ctr.exemption.reviewed`) | Annually; enforced by `ctr.exemption.review.timer` |

**ALERTS/METRICS:**
- Alert on CTRs at day 12 without filing (target: zero late).
- Target zero overdue exemption reviews.
- Track CTR volume and exemption count for the Board pack.

---

## BSA-09 — Monetary Instrument Logs {#bsa-09-monetary-instrument-logs}

**WHY (Reg cite):** [31 CFR §1010.415](https://www.ecfr.gov/current/title-31/section-1010.415) requires verifying purchaser identity and keeping records of cash purchases of monetary instruments from $3,000 to $10,000 inclusive. [§1010.430](https://www.ecfr.gov/current/title-31/section-1010.430) requires 5-year retention.

**SYSTEM BEHAVIOR:**
- **Point of sale.** Cash purchases of cashier's checks or money orders from $3,000 to $10,000 require verified purchaser identity at the point of sale.
- **Aggregation.** Multiple same-day purchases totaling $3,000 or more are aggregated. So are fees that push the total over the threshold.
- **Log entry.** Each entry captures purchaser, instrument type (`mi.instrument_type`), amount (`mi.amount`) and serial numbers.
- **Consolidation.** Branch entries consolidate into the central log by the 15th of the following month.
- **Refusal.** Purchases are refused if identity cannot be verified.
- **Access.** Only branch staff can create entries. BSA Operations owns the central log.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Cash purchase of a monetary instrument from $3,000 to $10,000 (`monetary_instrument.purchased`) | Purchaser name (`policy_party.name` `from entity`), amount (`policy_event.amount` `from mi_central_log`), instrument type (`policy_resource.instrument_type` `from mi_central_log`), purchaser ID number (`mi_central_log.purchaser_id_number`) | Log entry (`mi.log_entry.created`) | At point of sale |
| Monthly consolidation comes due (`mi.consolidation.timer`) | Branch log entries for the prior month | Central MI log updated (`mi.central_log.updated`) | By 15th of following month; enforced by `mi.consolidation.timer` |
| MI log retention period ends | MI log records past retention | Records purged (`retention.purge.executed`) | 5 years from date of record |

**ALERTS/METRICS:**
- Alert if consolidation is incomplete on the 15th.
- Target 100% of entries with a verified ID number.
- Track the refused-sale count.

---

## BSA-10 — Funds Transfer Recordkeeping and Travel Rule {#bsa-10-funds-transfer-recordkeeping-and-travel-rule}

**WHY (Reg cite):** [31 CFR §1020.410(a)](https://www.ecfr.gov/current/title-31/section-1020.410#p-1020.410(a)) requires records for funds transfers of $3,000 or more. [31 CFR §1010.410(f)](https://www.ecfr.gov/current/title-31/section-1010.410#p-1010.410(f)) (the Travel Rule) requires that originator, beneficiary and institution information travel with the transmittal order. [§1010.430](https://www.ecfr.gov/current/title-31/section-1010.430) requires 5-year retention.

**SYSTEM BEHAVIOR:**
- **Outgoing wires.** For wires of $3,000 or more, the system validates originator data (`wire_transfer.originator`) and beneficiary data (`wire_transfer.beneficiary`). This covers name, account, address or reference, routing and amount.
- **Release gate.** `wire_transfer.status` cannot advance to submitted to the rail until every required field is present and the OFAC check in [BSA-05](#bsa-05-ofac-screening-and-holds) has cleared.
- **Incoming wires.** The payment order is retained at receipt.
- **Retrieval.** Records are retrievable by originator or beneficiary name or account.
- **Access.** Payments Operations can release wires only after validation. Field overrides are not permitted.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Outgoing wire of $3,000 or more submitted (`wire_transfer.submitted`) | Beneficiary account (`beneficiary.account_number`), beneficiary bank (`beneficiary.bank_name`), beneficiary name (`policy_party.name` `from beneficiary`), beneficiary routing (`policy_party.routing_number` `from beneficiary`), originator name (`policy_party.name` `from originator`), originator reference (`originator.reference`), originator routing (`policy_party.routing_number` `from originator`), amount (`policy_event.amount` `from wire_transfer`) | Wire record created and retained (`wire_transfer.created`, `wire_transfer.record.retained`) | Pre-release; wire blocked until all required fields validated |
| Incoming wire of $3,000 or more received as the beneficiary's institution | Payment order as received | Payment order retained (`wire_transfer.record.retained`) | At receipt |
| Wire record retention period ends | Wire records past retention | Records purged (`retention.purge.executed`) | 5 years from date of record |

**ALERTS/METRICS:**
- Target zero wires released with missing Travel Rule fields.
- Track the validation-rejection rate by field.

---

## BSA-11 — Information Sharing 314(a) and 314(b) {#bsa-11-information-sharing-314a-and-314b}

**WHY (Reg cite):** [31 CFR §1010.520(b)(3)](https://www.ecfr.gov/current/title-31/section-1010.520#p-1010.520(b)(3)) requires searching records and reporting matches to FinCEN within 14 days. [31 CFR §1010.540(b)](https://www.ecfr.gov/current/title-31/section-1010.540#p-1010.540(b)) conditions the 314(b) safe harbor on an annual notice to FinCEN and on verifying that the counterpart is also registered.

**SYSTEM BEHAVIOR:**
- **Intake.** The BSA Officer and designated contacts receive FinCEN SISS requests.
- **Search scope.** Unless the request says otherwise, the search covers:
  - current accounts;
  - accounts maintained in the prior 12 months;
  - transactions in the prior 6 months.
- **Response.** Matches are reported through SISS. The response is tracked through `filing.status`.
- **Match review.** A match opens a case for review. A 314(a) request alone is never the sole basis for filing a SAR or closing an account.
- **314(b) sharing.** Sharing happens only while the annual certification is current and the counterpart's registration has been verified.
- **Access.** Request content is restricted to designated 314 contacts.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| FinCEN 314(a) request received (`regulator.request.received`) | Request scope (`policy_resource.data_scope` `from fincen314a_data`) | 314(a) search result and SISS response (`filing.fincen_314a`) | 14 calendar days of request; enforced by `regulator.response.due_at` |
| 314(a) match confirmed | Matched subject and account or transaction details | Case opened for review (`case.opened`) | Concurrent with 314(a) response |
| 314(b) certification anniversary | Counterpart registration (`fincen314a_data.counterpart_registration`) | 314(b) certification renewed with FinCEN; counterpart registration verified | Annually |

**ALERTS/METRICS:**
- Alert at day 10 on any open 314(a) request (target: zero late responses).
- Alert 30 days before the 314(b) certification expires.

---

## BSA-12 — CMIR Cross-Border Currency Reporting {#bsa-12-cmir-cross-border-currency-reporting}

**WHY (Reg cite):** [31 CFR §1010.340](https://www.ecfr.gov/current/title-31/section-1010.340) requires reporting physical transport of more than $10,000 in currency or monetary instruments into or out of the U.S. [§1010.306(b)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(b)) sets the filing timing.

**SYSTEM BEHAVIOR:**
- **Identification.** BSA Operations identifies reportable shipments and receipts the credit union makes on its own behalf.
- **Exemption.** Currency moved by postal service or common carrier is exempt under §1010.340(c). So is currency moved through normal banking transfers.
- **Filing.** FinCEN Form 105 is filed within 15 days after receipt, or by the date of mailing or shipping when the currency does not accompany a person. The confirmation is stored with the record.
- **Access.** Filing is restricted to BSA Operations.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Reportable cross-border shipment or receipt identified (`cmir.reportable.identified`) | Amount (`policy_event.amount` `from cmir_data`), counterparty (`policy_party.other_party` `from cmir_data`), direction (`cmir_data.direction`), shipment manifest (`cmir_data.shipment_manifest`) | FinCEN Form 105 filed with confirmation; filing clock closed (`cmir.filed`, `cmir.filing.timer`) | 15 days after receipt (or by mailing/shipping date if not accompanying a person); enforced by `cmir.filing.timer` |
| CMIR record retention period ends | CMIR filings and confirmations past retention | Records purged (`retention.purge.executed`) | 5 years from filing date |

**ALERTS/METRICS:**
- Target zero late CMIRs.
- Track the reportable-event count; zero is the expected baseline.

---

## BSA-13 — FBAR Foreign Account Reporting {#bsa-13-fbar-foreign-account-reporting}

**WHY (Reg cite):** [31 CFR §1010.350](https://www.ecfr.gov/current/title-31/section-1010.350) requires reporting financial interest in, or signature authority over, foreign financial accounts that exceed $10,000 in aggregate. [§1010.306(c)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(c)) sets an April 15 due date with automatic extension to October 15. [§1010.420](https://www.ecfr.gov/current/title-31/section-1010.420) requires related records.

**SYSTEM BEHAVIOR:**
- **Inventory.** Finance and BSA Operations keep an inventory of foreign accounts, with authority type and maximum value.
- **Filing.** Before the April 15 deadline, the inventory drives an FBAR e-filing through the BSA E-Filing System. If no reportable accounts exist, a documented nil determination is recorded instead.
- **Access.** The inventory is editable only by Finance, with BSA Officer review.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Foreign account identified and added to inventory (`fbar.inventory.updated`) | Account record (`fbar_data.account_record`), authority type (`fbar_data.authority_type`) | Account added to FBAR inventory (`fbar.account.added`) | At account identification |
| Annual FBAR deadline approaches (`fbar.filing.timer`) | Account record (`fbar_data.account_record`) | FBAR e-filed, or nil determination documented (`fbar.filed`, `fbar.nil.determined`) | April 15 (auto-extension to October 15); enforced by `fbar.filing.timer` |

**ALERTS/METRICS:**
- Alert on March 15 if neither a filing nor a nil determination exists.
- Target zero filings after October 15.

---

## BSA-14 — Escalation Pathway {#bsa-14-escalation-pathway}

**WHY (Reg cite):** [12 CFR §748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1)) requires internal controls that ensure ongoing compliance. [31 CFR §1020.320(b)(3)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(b)(3)) requires immediate notification of law enforcement for violations that need immediate attention.

**SYSTEM BEHAVIOR:**
- **Raising an escalation.** Any staff member can raise a BSA breach or emerging issue in one step. It routes immediately to the BSA Officer and General Counsel.
- **Acknowledgment.** Receipt is acknowledged within 1 business day.
- **Action plan.** An action plan is published within 5 business days. It includes an assessment of regulator or law-enforcement notification. Suspected criminal activity also feeds [BSA-06](#bsa-06-transaction-monitoring-and-case-management).
- **Access.** Escalation records are visible only to the reporter, the BSA Officer and General Counsel. Reporters are protected from retaliation.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Staff raises a breach or emerging-issue escalation (`escalation.created`) | Facts (`policy_finding.observed_condition` `from escalation`), regulatory assessment (`escalation.regulatory_assessment`), reporter (`policy_party.actor_id` `from escalation`), severity (`policy_finding.severity` `from escalation`) | Escalation routed to BSA Officer and General Counsel (`escalation.routed`) | Immediately |
| BSA Officer or General Counsel acknowledges (`escalation.acknowledged`) | Escalation record and assigned owner | Acknowledgment logged (`escalation.acknowledged`) | 1 business day of escalation creation; enforced by `escalation.ack_timer` |
| Action plan published (`escalation.action_plan.published`) | Acknowledged escalation, remediation steps, notification assessment | Action plan, including regulator notifications where applicable (`escalation.action_plan.published`) | 5 business days of acknowledgment; enforced by `escalation.plan.timer` |

**ALERTS/METRICS:**
- Alert on unacknowledged escalations at 1 BD and on missing plans at 5 BD (target: zero).
- Track open escalations by severity.

---

## BSA-15 — Training {#bsa-15-training}

**WHY (Reg cite):** [12 CFR §748.2(c)(4)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(4)) requires training for appropriate personnel.

**SYSTEM BEHAVIOR:**
- **New hires.** On hire, HR-driven assignment links the employee (`training.assignee_id`) to the role curriculum (`training.curriculum_id`). The employee must complete it within 30 days (`training.completion.due_at`).
- **Annual cycle.** Annual refresher assignments open at the policy anniversary and are due by the next anniversary.
- **Board and committee.** Board and committee training is tracked separately, through its own curriculum and session.
- **Tracking.** Overdue status is driven by `training.completion_status`.
- **Access.** HR assigns training. Compliance owns curricula. Completion records cannot be edited after they are recorded.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee hired (`employee.hired`) | Role (`employee.role`), hire date (`policy_party.hired_on` `from training`), role curriculum (`policy_evidence.curriculum` `from training/role`) | Training assignment; new-hire clock started (`training.assignment.created`, `training.new_hire_timer`) | Assignment within 1 business day of hire |
| New-hire training deadline (`training.newhire_due_at`) | Assessment score (`policy_decision.score` `from training`) | Completion recorded (`training.completion.recorded`) | 30 days of hire date; enforced by `training.newhire_due_at` |
| Annual training cycle opens (`training.annual_cycle.opened`) | Board curriculum (`policy_evidence.curriculum` `from training/board`), role curriculum (`policy_evidence.curriculum` `from training/role`) | Annual assignments; annual clock started (`training.annual.assigned`, `training.annual_timer`) | At policy anniversary |
| Annual training deadline (`training.annual_due_at`) | Completion records for the annual cycle | Board session scheduled; completions recorded (`training.board_session.scheduled`, `training.completion.recorded`) | By policy anniversary; enforced by `training.annual_due_at` |

**ALERTS/METRICS:**
- Alert on overdue assignments at day 25 for new hires and 30 days before the anniversary.
- Target ≥98% on-time completion.
- Report Board completion separately.

---

## BSA-16 — Independent Testing {#bsa-16-independent-testing}

**WHY (Reg cite):** [12 CFR §748.2(c)(2)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(2)) requires independent testing of BSA compliance. The [FFIEC BSA/AML Examination Manual](https://bsaaml.ffiec.gov/manual) sets the 12–18-month cadence and scope expectations.

**SYSTEM BEHAVIOR:**
- **Engagement.** A qualified independent party tests the program every 12–18 months. The scope is mapped to controls BSA-01 through BSA-21 and SC-02. It specifically covers third-party AML screening vendors.
- **Report.** The report (`audit.report_id`) goes directly to the Board or Supervisory Committee.
- **Deficiencies.** Each finding becomes a deficiency with an owner (`deficiency.owner_id`), a severity (`deficiency.severity`) and a remediation-plan clock (`deficiency.plan.timer`). It is tracked to closure.
- **Access.** Testers report independently of the BSA Officer. Only Internal Audit can close findings.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Testing cycle comes due (`audit.cycle_timer`) | Engagement scope (`policy_obligation.scope` `from audit`), program records (`audit.records`) | Engagement started; fieldwork completed (`audit.engagement.started`, `audit.fieldwork.completed`) | Every 12–18 months; enforced by `audit.cycle_timer` |
| Final audit report issued (`audit.report.issued`) | Final rated report | Report issued; findings routed to Board (`audit.report.issued`, `audit.findings_routed_to_board`) | Within agreed engagement timeline |
| Finding remediation deadline (`audit.remediation.due`) | Remediation evidence for the finding | Finding closed (`audit.finding.closed`) | Per finding-specific deadline; enforced by `audit.remediation.timer` |

**ALERTS/METRICS:**
- Alert 60 days before the 18-month limit.
- Track overdue findings by severity; target zero high-severity findings past due.

---

## BSA-17 — High-Risk Categories {#bsa-17-high-risk-categories}

**WHY (Reg cite):** [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) requires risk-based due diligence. [31 CFR §1022.380](https://www.ecfr.gov/current/title-31/section-1022.380) requires MSB registration with FinCEN. [31 CFR §1010.610](https://www.ecfr.gov/current/title-31/section-1010.610) covers foreign correspondent accounts. [31 CFR §1010.620](https://www.ecfr.gov/current/title-31/section-1010.620) covers private banking accounts.

**SYSTEM BEHAVIOR:**
- **Category file.** Opening an MSB, correspondent or private-banking relationship requires a completed category file (`edd_file.category_checklist`) and the source of wealth (`edd_file.source_of_wealth`).
- **MSBs.** MSBs also need a verified FinCEN registration number (`edd_file.msb_registration_number`) and applicable state licenses.
- **Site visits.** Site visits are captured in `edd_file.site_visit_report` where the checklist requires them.
- **Approval.** Elevated approval is required (`edd_file.approver_id`).
- **Refresh.** EDD refreshes at least annually.
- **Lapses.** A lapsed registration or license is documented with a restrict-or-exit recommendation within 5 business days.
- **Access.** Category approval is restricted to the BSA Officer or a named delegate.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| High-risk category applicant submits (`application.submitted`) | Approver (`policy_party.approver_id` `from edd`), category checklist (`policy_evidence.checklist` `from edd`), MSB registration number (`edd.msb_registration_number`), site-visit report (`policy_evidence.report` `from edd`), source of wealth (`edd.source_of_wealth`) | Category EDD approved and completed (`edd.category.approved`, `edd.completed`) | Before account activation |
| Annual EDD refresh comes due (`edd.refresh.due`) | Updated category file, registration and licenses | EDD refreshed (`edd.refresh.completed`) | Annually; enforced by `edd.refresh.due` |
| MSB registration or state-license lapse detected | Registration/license status and current category file | Lapse documented with restrict-or-exit recommendation to the BSA Officer | Within 5 business days of detection |

**ALERTS/METRICS:**
- Target zero high-risk accounts activated without an approved category file.
- Alert 30 days before each registration renewal date.
- Track overdue annual refreshes.

---

## BSA-18 — PEP Screening and EDD {#bsa-18-pep-screening-and-edd}

**WHY (Reg cite):** [31 CFR §1010.620](https://www.ecfr.gov/current/title-31/section-1010.620) requires enhanced scrutiny of senior foreign political figures in private banking accounts. [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) requires risk-based CDD. The [FFIEC BSA/AML Examination Manual](https://bsaaml.ffiec.gov/manual) sets risk-based, non-prohibitive PEP EDD expectations.

**SYSTEM BEHAVIOR:**
- **Screening.** Applicants, beneficial owners and signers are screened against PEP datasets at onboarding (`verification.pep`) and at each refresh.
- **Hits.** A hit opens PEP EDD the same business day. EDD documents source of wealth and source of funds (`cdd.source_of_funds`), requires elevated approval, and raises monitoring sensitivity.
- **High-risk PEPs.** EDD must be complete before the account is activated.
- **No prohibition.** PEP status alone is not grounds for declining membership.
- **Access.** PEP EDD approval is restricted to the BSA Officer or a named delegate.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Verification record opened; PEP screen runs (`verification.created`) | Address (`entity.address`), date of birth (`entity.date_of_birth`), name (`policy_party.name` `from entity`) | PEP hit raised where matched (`pep.hit`) | Pre-account activation |
| PEP screening hit (`pep.hit`) | Source of wealth (`edd.source_of_wealth`), PEP status (`policy_party.screening_status` `from pep/status`), subject role (`policy_party.role` `from pep/subject_role`) | PEP EDD opened; elevated approver recorded (`edd.pep.opened`, `edd.approver_id`) | EDD opened same business day; completed before activation for high-risk PEPs |
| Confirmed PEP designated (`pep.designated`) | Completed PEP EDD file and elevated approval | PEP EDD completed (`edd.pep.completed`) | Before account activation for high-risk PEPs |
| PEP refresh completed (`pep.refresh.completed`) | Refreshed PEP status and EDD file | Refresh logged (`pep.refresh.completed`) | Per risk tier; at minimum annually for confirmed PEPs |

**ALERTS/METRICS:**
- Target zero high-risk PEP accounts activated without completed EDD.
- Alert on PEP refreshes past due.
- Track the PEP hit-to-confirmation rate.

---

## BSA-19 — FinCEN Special Measures and GTOs {#bsa-19-fincen-special-measures-and-gtos}

**WHY (Reg cite):** [31 U.S.C. §5318A](https://www.law.cornell.edu/uscode/text/31/5318A) (USA PATRIOT Act §311) authorizes special measures. [31 U.S.C. §5326](https://www.law.cornell.edu/uscode/text/31/5326) and [31 CFR §1010.370](https://www.ecfr.gov/current/title-31/section-1010.370) authorize Geographic Targeting Orders with order-specific recordkeeping and reporting.

**SYSTEM BEHAVIOR:**
- **Intake.** The BSA Officer owns intake of special measures and GTOs.
- **Circulation.** Each order is analyzed and circulated to affected business lines within 1 business day of receipt.
- **Implementation.** Required recordkeeping or reporting is in place by the deadline the order specifies.
- **Retention.** Compliance records are kept 5 years.
- **Access.** Only the BSA Officer records the analysis and implementation decision.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Special measure or GTO received (`regulatory.correspondence.received`) | Change analysis (`policy_decision.change_analysis` `from regulatory`) | Requirement identified and circulated (`regulatory.change.identified`) | Within 1 business day of receipt; enforced by `regulatory.analysis.due_at` |
| Order requires a change to recordkeeping or reporting (`regulatory.change_required`) | Assessed order requirements and affected business lines | Compliance records created; change implemented (`record.created`, `regulatory.change_implemented`) | By GTO-specified deadline |
| GTO or special-measure record reaches end of retention | Records past the 5-year period | Records purged (`retention.purge.executed`) | 5 years from record creation; enforced by `record.retention.expires_at` |

**ALERTS/METRICS:**
- Alert on orders uncirculated at 1 BD.
- Target zero implementations after the order deadline.

---

## BSA-20 — Prepaid Access and Third Parties {#bsa-20-prepaid-access-and-third-parties}

**WHY (Reg cite):** Under [12 CFR §748.2](https://www.ecfr.gov/current/title-12/section-748.2) and [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210), the credit union remains accountable for BSA functions performed by third parties. [31 CFR §1020.220(a)(6)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(6)) limits reliance on another institution's CIP. The [FFIEC BSA/AML Examination Manual](https://bsaaml.ffiec.gov/manual) covers prepaid access risk.

**SYSTEM BEHAVIOR:**
- **BSA-role flag.** Any vendor performing a BSA function, such as AML or OFAC screening, monitoring or a prepaid program, is flagged (`vendor.bsa_role_flag`).
- **Before go-live.** A flagged vendor must provide a due-diligence package, a documented BSA responsibility split, and contract clauses granting data access, audit rights and sanctions compliance.
- **Prepaid programs.** Prepaid programs are offered to members only. They carry system limits on load amount, reload frequency and cash redemption.
- **Critical alerts.** Vendor critical alerts (`vendor.monitoring.alert`) flow in real time into [BSA-06](#bsa-06-transaction-monitoring-and-case-management).
- **Annual review.** Each vendor is reviewed annually, including screening efficacy.
- **Access.** Vendor Management owns the record. BSA Officer sign-off is required for go-live.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Vendor proposed for a BSA function (`vendor.proposed`) | BSA function scope (`policy_evidence.operating_scope` `from vendor/bsa`), responsibility split (`vendor.bsa_responsibility_split`), contract clauses (`vendor.contract_clauses`), due-diligence package (`vendor.dd_package`) | BSA role flagged; contract submitted; diligence completed (`vendor.bsa_role.flagged`, `vendor.contract.submitted`, `vendor.diligence.completed`) | Before vendor go-live |
| Vendor raises a critical alert (`vendor.critical.alert`) | Alert details (`vendor_alert.alert_details`), impact scope (`policy_finding.impact_scope` `from vendor_alert`) | Incident logged into monitoring (`vendor.incident.logged`) | Real-time; triage within 1 business day |
| Annual vendor review comes due (`vendor.annual.review.due`) | Screening efficacy results (`vendor_review.efficacy_results`) | Annual review completed (`vendor.review.completed`) | Annually; enforced by `vendor.annual.review.due` |

**ALERTS/METRICS:**
- Target zero BSA-role vendors live without completed diligence.
- Alert on critical alerts untriaged at 1 BD.
- Target zero overdue annual reviews.

---

## BSA-21 — BSA Record Retention {#bsa-21-bsa-record-retention}

**WHY (Reg cite):** [31 CFR §1010.430](https://www.ecfr.gov/current/title-31/section-1010.430) sets a 5-year baseline for BSA records. Record-specific periods come from:
- [§1020.220(a)(3)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(3)) (CIP);
- [§1010.230(i)](https://www.ecfr.gov/current/title-31/section-1010.230#p-1010.230(i)) (beneficial ownership);
- [§1020.320(d)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(d)) (SAR);
- [§1010.420](https://www.ecfr.gov/current/title-31/section-1010.420) (foreign accounts);
- [31 CFR §501.601](https://www.ecfr.gov/current/title-31/section-501.601) (OFAC, 10 years).

**SYSTEM BEHAVIOR:**
- **Classification.** Each BSA record gets a retention class (`record.retention_class`) and an anchor date when it is created, or at account closure for closure-anchored classes. The anchor sets `record.retention.expires_at`.
- **Storage.** Records are stored immutably (write-once) and indexed to the member or case for examiner retrieval.
- **Retention periods by record class:**

  | Record class | Retention | Anchor |
  |---|---|---|
  | CIP identifying information; BO identification | 5 years | Account closure |
  | CIP and BO verification records | 5 years | Record made |
  | SAR and supporting documentation | 5 years | Filing date |
  | CTR, DOEP and exemption file | 5 years | Filing / review date |
  | MI log; funds-transfer records | 5 years | Record date |
  | CMIR, FBAR, 314(a)/(b), GTO, EDD, training and testing records | 5 years | Record / filing date |
  | OFAC blocked-property and rejected-transaction records | 10 years (blocked: while blocked plus 10 years after unblocking) | Transaction / unblock date |

- **Lifecycle.** Legal holds, disposal eligibility, destruction and permanent-record protection follow [SC-02](#sc-02-record-retention-lifecycle-mechanics).
- **Access.** Retention classes are assigned by system rule. Only the BSA Officer may change a class mapping.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| BSA record created (CTR, SAR, MI log entry, wire record, OFAC report, CMIR, FBAR, 314, EDD, training or testing record) | Record class and its anchor date | Retention anchor and clock set (`record.retention_anchor`, `record.retention_clock_set`) | At record creation |
| Member account closed (`account.closed`) | Member identity (`policy_party.party_id` `from member`) | Closure-anchored retention clocks set (`record.retention_clock_set`) | At account closure |

**ALERTS/METRICS:**
- Target zero BSA records without a retention class or clock.
- Target zero OFAC records mapped to a period shorter than 10 years.
- Track examiner retrieval success rate.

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

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer (designated BSA Officer).
- **Approvals:** Patrick Wilson, Chief Compliance Officer. The Board of Directors must also approve, as set out in [BSA-01](#bsa-01-governance-and-delegation).
- **Required participants:** Compliance, BSA Operations, Vendor Management, Payments Operations, HR, Internal Audit. Roles are defined in the RACI registry.
- **Review cadence:**
  - Annual Board approval.
  - Interim review within 30 days of a material change.
  - Monthly Board BSA summary.
  - Independent testing every 12–18 months ([BSA-16](#bsa-16-independent-testing)).
- **Cross-references (out of scope here):**
  - Information Security Policy: system safeguards and cyber incident response.
  - Third-Party Risk Policy: general vendor onboarding and oversight.
  - Privacy Policy.
  - Record Retention Policy: non-BSA schedules and the Schedule A authority for [SC-02](#sc-02-record-retention-lifecycle-mechanics).
  - Electronic Payment Systems Policy: rail-level detection.
- **Not applicable:** IRS/FinCEN Form 8300. CTR obligations under [31 CFR §1010.311](https://www.ecfr.gov/current/title-31/section-1010.311) govern cash reporting for the credit union instead.

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** These codes are not yet registered in `core-vocabulary.json`; they follow the agreed provisional spelling:
  - `escalation.regulatory_assessment`
  - `employee.role`
  - `mi.amount`
  - `mi.instrument_type`

  No new object prefixes or actions were coined.
- **Events with no trigger code.** Several existing obligations have no registered trigger event, and engineering must assign one:
  - BSA-02: Board presentation of the risk assessment.
  - BSA-03: unresolved verification discrepancy.
  - BSA-05: true-match confirmation and OFAC list update.
  - BSA-06: alert escalation.
  - BSA-08: exemption designation.
  - BSA-10: incoming wire receipt.
  - BSA-11: 314(b) anniversary and 314(a) match.
  - BSA-17: registration/license lapse.
  - BSA-21: BSA record creation.
  - Retention-expiry purges in BSA-07, BSA-09, BSA-10, BSA-12 and BSA-19.
- **Events with no output code.** The BSA-11 314(b) renewal and the BSA-17 lapse recommendation produce no registered output event.
- **Purge gating.** In BSA-07, BSA-09, BSA-10, BSA-12 and BSA-19, `retention.purge.executed` should be gated by the [SC-02](#sc-02-record-retention-lifecycle-mechanics) eligibility conditions. Engineering must confirm that purge cannot fire while a legal hold is active.
- **OFAC 10-year retention date.** The March 12, 2025 effective date comes from PATRICK_NOTES. It must be confirmed against the current text of 31 CFR §501.601.
- **DOEP "annual renewal."** 31 CFR §1020.315 requires a one-time FinCEN DOEP (former Form 110) plus an annual eligibility review, not annual refiling. This policy implements the annual review. Confirm that this satisfies Patrick's "annual renewal" intent.
- **Continuing SAR cadence.** The 90-day cadence (file within 30 days of the 90-day review) follows FinCEN guidance, not regulatory text.
- **Product assumptions.** The credit union is assumed not to offer foreign correspondent or private-banking accounts, and not to ship currency across the border itself. BSA-12 and BSA-17 apply if that changes. The FBAR nil path in BSA-13 is expected to be the norm.
- **Prepaid access.** The credit union is assumed not to be a "provider of prepaid access" under 31 CFR §1010.100. Prepaid programs run through a third-party program manager. This needs confirmation.
- **Alert triage SLA.** The 2-business-day triage SLA follows PATRICK_NOTES. It supersedes the 1-business-day figure in the legacy CDD reference policy.
- **PEPs and MSBs.** The legacy reference policy prohibited PEP and MSB relationships. This policy replaces that with risk-based EDD, per AUTHORITY_HINTS.
- **Travel Rule threshold.** The $3,000 threshold reflects current 31 CFR §1010.410(f). Proposed lower cross-border thresholds are not final.
- **Vendor identity.** The third-party AML/OFAC screening provider is not named in the inputs. BSA-20 and BSA-16 apply to it once it is identified.
- **FFIEC Manual link.** The FFIEC BSA/AML Manual is cited as supervisory guidance at `bsaaml.ffiec.gov`. Confirm that the link resolves in the published environment.
