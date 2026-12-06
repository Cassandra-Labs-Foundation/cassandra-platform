---
title: BSA Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer (BSA Officer)
version: v1.0
effective: 2026-12-02
next_review: 2027-12-02
approvers:
  - Patrick Wilson, Chief Compliance Officer
  - Board of Directors, Pynthia Credit Union
tags: [Compliance, BSA, AML, CFT, OFAC, CIP, CDD, SAR, CTR, Sanctions, PEP]
---

# BSA Policy

## General Policy Statement

Pynthia Credit Union (the "Credit Union") maintains one written, risk-based BSA/AML/CFT/OFAC/CIP program. The Board approves the program, and it meets [12 CFR §748.2](https://www.ecfr.gov/current/title-12/section-748.2) and Treasury's rules in 31 CFR Chapter X. The program covers all members, accounts, transactions, channels, and third parties. It identifies and verifies members and beneficial owners, and it learns the nature and purpose of each relationship. It applies enhanced due diligence where risk warrants, screens against sanctions and politically-exposed-person data, and monitors activity. It files required reports, keeps required records, and escalates breaches. This policy replaces the former separate AML/CFT, OFAC, and Customer Due Diligence policies. The Credit Union stays accountable for BSA functions that it outsources to vendors. Information security, general third-party oversight, privacy, non-BSA records schedules, and payment-rail fraud detection are out of scope; see [Governance & Sign-Off](#governance).

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Annual Board approval of policy | Board cycle opens → `governance.board_cycle.opened` | 12 months | Approved policy + minutes | [BSA-01](#bsa-01-governance-and-delegation) |
| Interim policy review on material change | Change flagged → `policy.material_change.flagged` | 30 days | Interim review record | [BSA-01](#bsa-01-governance-and-delegation) |
| Monthly BSA Board pack | Pack task due → `task.opened` | Monthly | CTR/SAR/OFAC/training metrics | [BSA-01](#bsa-01-governance-and-delegation) |
| Enterprise risk assessment refresh | Assessment due → `task.opened` | 12–18 months | Inherent/residual risk scores | [BSA-02](#bsa-02-enterprise-risk-assessment) |
| CIP verification | Application submitted → `member.application.submitted` | Before activation | Verification result | [BSA-03](#bsa-03-customer-identification-program) |
| Beneficial-owner certification | Owner added → `entity.owner.added` | Before account opening | BO certification | [BSA-04](#bsa-04-customer-due-diligence-and-beneficial-ownership) |
| Sanctions screen (onboarding / payment) | Entity or payment created → `entity.created` / `wire_transfer.created` | Before activation / release | Screen result | [BSA-05](#bsa-05-ofac-screening-and-holds) |
| OFAC blocked/rejected report | Block or reject → `ofac.blocked` / `ofac.rejected` | 10 business days | OFAC report | [BSA-05](#bsa-05-ofac-screening-and-holds) |
| OFAC annual blocked-property report | Annual task due → `task.opened` | Sept 30 (as of June 30) | Annual report | [BSA-05](#bsa-05-ofac-screening-and-holds) |
| Alert triage | Alert generated → `bsa_alert.created` | 2 business days | Triage outcome | [BSA-06](#bsa-06-transaction-monitoring-and-case-management) |
| SAR / no-SAR decision | Case investigation done → `case.investigation_complete` | 30 days from alert | Decision record | [BSA-06](#bsa-06-transaction-monitoring-and-case-management) |
| CTR filing | Cash aggregate > $10,000 → `ctr.threshold.reached` | 15 calendar days | FinCEN CTR | [BSA-07](#bsa-07-currency-transaction-reporting) |
| DOEP filing | Exemption designated → `ctr.exemption.designated` | 30 days after first exempt txn | FinCEN Form 110 | [BSA-07](#bsa-07-currency-transaction-reporting) |
| Exemption eligibility review | Review due → `task.opened` | 12 months | Review record | [BSA-07](#bsa-07-currency-transaction-reporting) |
| SAR filing | Decision to file → `sar.decision_file` | 30 days (60 if no suspect) | FinCEN SAR | [BSA-08](#bsa-08-sar-filing-and-confidentiality) |
| Continuing SAR | Prior SAR filed → `sar.filed` | 120 days from prior filing | Continuing SAR | [BSA-08](#bsa-08-sar-filing-and-confidentiality) |
| Monetary instrument log consolidation | Month closes → `task.opened` | 15th of following month | Central MI log | [BSA-09](#bsa-09-monetary-instrument-logs) |
| Travel Rule validation | Wire ≥ $3,000 created → `wire_transfer.created` | Before release | Validated transmittal order | [BSA-10](#bsa-10-funds-transfer-travel-rule) |
| 314(a) response | SISS request → `request.opened` | 14 days | Subject response | [BSA-11](#bsa-11-information-sharing) |
| 314(b) notice renewal | Annual task due → `task.opened` | 12 months | FinCEN 314(b) notice | [BSA-11](#bsa-11-information-sharing) |
| Escalation acknowledgement / action plan | Escalation raised → `escalation.created` | 1 BD / 5 BD | Ack + action plan | [BSA-12](#bsa-12-escalation-pathway) |
| New-hire / annual BSA training | Hire → `employee.hired`; cycle → `training.annual_cycle.opened` | 30 days / policy anniversary | Completion record | [BSA-13](#bsa-13-training) |
| Independent test | Cycle due → `audit.engagement.started` | 12–18 months | Test report | [BSA-14](#bsa-14-independent-testing) |
| High-risk category EDD refresh | Refresh due → `task.opened` | 12 months | EDD refresh | [BSA-15](#bsa-15-high-risk-customer-categories) |
| CMIR filing | Reportable shipment → `cmir.reportable.identified` | 15 days after receipt / by ship date | FinCEN Form 105 | [BSA-16](#bsa-16-cmir-cross-border-currency-reporting) |
| FBAR filing | Annual task due → `task.opened` | April 15 (auto-ext. Oct 15) | FinCEN Form 114 | [BSA-17](#bsa-17-fbar-foreign-account-reporting) |
| BSA vendor annual review | Review due → `task.opened` | 12 months | Vendor review + efficacy results | [BSA-18](#bsa-18-prepaid-access-and-third-party-programs) |
| PEP EDD | PEP designated → `pep.designated` | Before activation (high-risk PEP) | PEP EDD file | [BSA-19](#bsa-19-pep-screening-and-edd) |
| Special measure / GTO circulation | Order received → `regulatory.correspondence.received` | 1 business day | Internal alert | [BSA-20](#bsa-20-special-measures-and-geographic-targeting-orders) |

---

## BSA-01 — Governance and Delegation {#bsa-01-governance-and-delegation}

**WHY (Reg cite):** The Board must approve a written BSA compliance program and record the approval in its minutes, under [12 CFR §748.2(b)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(b)(1)). The program must designate the individual responsible for daily compliance, under [§748.2(c)(3)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(3)). Internal controls under [§748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1)) require segregation of duties.

**SYSTEM BEHAVIOR:** The Board designates the BSA Officer and gives that officer authority and resources. The Board approves this policy at least every 12 months. It also completes an interim review within 30 days of any material change to products, partners, regulation, or structure. A RACI registry assigns each BSA-xx control to Compliance, BSA Operations, Vendor Management, Payments Operations, HR, or Internal Audit. Any role grant that conflicts with that registry is blocked. A role conflict is one person holding both maker and checker on SAR decisions, exemptions, or OFAC releases. The BSA Officer delivers a monthly Board pack with CTR counts, SAR counts, OFAC hits and blocks, training metrics, and open findings. This pack is also how the Board receives SAR notification for [BSA-08](#bsa-08-sar-filing-and-confidentiality). Only the BSA Officer can publish policy versions. Only the Board can approve them.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Board designates or replaces BSA Officer (`governance.bsa_officer.designated`) | Officer identity (`governance.bsa_officer_id`), authority statement (`governance.authority_statement`) | Board resolution recorded (`governance.designation.recorded`) | At designation; vacancy filled at next Board meeting |
| Annual Board cycle opens (`governance.board_cycle.opened`) | Policy version (`policy.document_version`), change summary (`policy.change_summary`), RACI registry (`governance.raci_registry`) | Board approval with minutes reference (`policy.minutes_reference`) (`governance.policy.approved`); version published (`policy.version.published`) | 12 months (enforced by `governance.policy_review_due`) |
| Material change flagged (`policy.material_change.flagged`) | Change description (`org.material_change`), change summary (`policy.change_summary`) | Interim review record (`policy.review.completed`) | 30 days (internal; enforced by `governance.review_timer`) |
| Role grant conflicts with RACI segregation (`sod.conflict.detected`) | SoD matrix version (`sod.matrix_version`), RACI registry (`governance.raci_registry`) | Grant blocked (`sod.grant.blocked`) | Immediate |
| Monthly Board pack due (`task.opened`) | BSA metrics (`reporting.bsa_metrics`), OFAC metrics (`reporting.ofac_metrics`), SAR count (`reporting.sar_count`), training metrics (`reporting.training_metrics`) | Board pack delivered (`reporting.board_pack.submitted`) | Monthly (enforced by `reporting.board_pack_due`) |

**ALERTS/METRICS:** Alert at 30 days before policy approval lapses. The target is zero open SoD conflicts and zero months without a Board pack.

---

## BSA-02 — Enterprise Risk Assessment {#bsa-02-enterprise-risk-assessment}

**WHY (Reg cite):** Internal controls must match the Credit Union's risk under [12 CFR §748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1)). Ongoing customer due diligence must also be risk-based under [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210). Both depend on a documented, current risk assessment.

**SYSTEM BEHAVIOR:** Compliance keeps a risk catalog that covers every product, partner, channel, and geography. Each catalog entry has an inherent score, with partner dependency and geography factors recorded. Compliance rates controls to produce a residual rating. The assessment output sets the EDD triggers that [BSA-04](#bsa-04-customer-due-diligence-and-beneficial-ownership) and [BSA-15](#bsa-15-high-risk-customer-categories) consume, and the BSA OFAC risk view feeds [BSA-05](#bsa-05-ofac-screening-and-holds). The full assessment is refreshed every 12–18 months. A material strategy change forces an earlier refresh. A new product or partner cannot launch until its product-level assessment is complete. Only Compliance can edit the catalog and ratings.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| New product, partner, channel, or geography proposed (`product.change.proposed`) | Product terms (`product.terms`), partner dependency (`risk.partner_dependency`), geography factors (`risk.geography_factors`) | Catalog entry with inherent score (`risk.inherent_score`) (`risk.catalog_entry.created`); product assessment (`risk.product_assessment.completed`) | Before launch (enforced by `risk.product_assessment_due_at`) |
| Enterprise assessment due (`task.opened`) | Catalog scores (`risk.inherent_score`), candidate profiles (`risk.candidate_profile`), control ratings (`risk.assessment_results`) | Inherent rating (`risk.inherent_rating`) and residual rating (`risk.residual_rating`) with EDD trigger set (`risk.assessment.completed`) | 12–18 months (internal: 12; enforced by `risk.assessment_due_at`) |
| Material strategy change declared (`strategy.material_change.declared`) | Change description (`org.material_change`) | Targeted reassessment (`risk.assessment.completed`) | 60 days (internal) |
| Assessment approved by BSA Officer (`risk.assessment.completed`) | Residual rating (`risk.residual_rating`) | Assessment presented to Board (`risk.assessment.published`) | Next Board meeting |

**ALERTS/METRICS:** Alert at month 11 of the assessment cycle. The target is zero products live without a product assessment. The metric is the count of residual-high entries without an open mitigation.

---

## BSA-03 — Customer Identification Program {#bsa-03-customer-identification-program}

**WHY (Reg cite):** A CIP is required as part of the BSA program under [12 CFR §748.2(b)(2)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(b)(2)). The minimum identity data and verification steps are set by [31 CFR §1020.220(a)(2)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(2)). Customer notice is required by [§1020.220(a)(5)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(5)).

**SYSTEM BEHAVIOR:** No account can be activated until verification is approved. The Credit Union first collects legal name, DOB (individuals), residential or principal-business address, and TIN. A non-U.S. person may give a passport or other government ID number instead of a TIN. Verification uses documentary methods, non-documentary methods, or both. The CIP notice is delivered before the account opens. The entity stays `pending` until verification passes. If verification fails, the system offers an alternate path. If identity is still unresolved after 30 days, the application is declined and the case is referred to [BSA-06](#bsa-06-transaction-monitoring-and-case-management) for review. Three carve-outs apply:
- A legal entity that has applied for, but not received, a TIN may open only with a documented TIN application. It must then provide the TIN within the follow-up period.
- An existing member whose identity was verified before needs no re-verification.
- The Credit Union relies on another institution's CIP only under a §1020.220(a)(6) reliance contract.

No government list is currently designated for §1020.220(a)(4); sanctions screening runs in [BSA-05](#bsa-05-ofac-screening-and-holds). Only trained Onboarding reviewers can override a vendor result, and every override requires a second reviewer.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Membership application submitted (`member.application.submitted`) | Name (`entity.name`), DOB (`entity.date_of_birth`), address (`entity.address`), TIN (`entity.tin`), entity type (`entity.type`) | Pending entity (`entity.created`); CIP notice in account-opening package (`disclosure.template_id`) (`disclosure.account_opening.delivered`) | Before account opening |
| Verification initiated (`verification.created`) | Method (`verification.type`), provider (`verification.provider`), identity data (`entity.name`, `entity.tin`) | Provider identity result (`verification.provider_result_identity.verified`) | Before activation |
| Provider confirms identity (`verification.approved`) | Match status (`verification.match_status`), identity result (`provider_result.identity.verified`), document result (`provider_result.document.verified`) | Entity activated (`entity.activated`); account opened (`account.opened`) | Before first transaction |
| Verification fails (`verification.denied`) | Alternate path availability (`verification.alt_path_available`) | Alternate verification started (`verification.alt_path.started`), or decline with case referral (`case.opened`) | 30 days to resolve (internal) |

**ALERTS/METRICS:** The target is zero accounts active with verification not approved. Alert on pending entities older than 20 days. The metrics are manual-override rate and alternate-path conversion rate.

---

## BSA-04 — Customer Due Diligence and Beneficial Ownership {#bsa-04-customer-due-diligence-and-beneficial-ownership}

**WHY (Reg cite):** Risk-based ongoing CDD is required by [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210). That means understanding the nature and purpose of each relationship and keeping customer information current. The beneficial owners of legal-entity customers must be identified and verified under [31 CFR §1010.230(b)](https://www.ecfr.gov/current/title-31/section-1010.230#p-1010.230(b)). A beneficial owner is each person owning 25% or more, plus one control person, as defined in [§1010.230(d)](https://www.ecfr.gov/current/title-31/section-1010.230#p-1010.230(d)).

**SYSTEM BEHAVIOR:** At opening, every member gets a CDD profile with expected activity, source of funds, and industry code. The profile assigns a risk tier using the triggers from [BSA-02](#bsa-02-enterprise-risk-assessment). For a legal-entity member, the certifier names every person owning 25% or more plus one control person. Each beneficial owner then goes through the [BSA-03](#bsa-03-customer-identification-program) CIP and the [BSA-05](#bsa-05-ofac-screening-and-holds) screen before the account opens. Where no one owns 25% or more, only the control person is required. A trust owner is resolved to its trustee. Entities excluded under §1010.230(e) skip BO collection, and the exclusion basis is recorded. A high-risk tier or EDD trigger opens an EDD file using the high-risk playbook, which records source of wealth, a category checklist, and senior approval. A high-risk relationship cannot be activated until the EDD file is approved. Profiles refresh on a tier schedule (High 12 / Medium 24 / Low 36 months) and on events: an ownership change, an unexplained activity shift, or an [BSA-06](#bsa-06-transaction-monitoring-and-case-management) triage outcome. Only Compliance can write the risk tier. BO data is visible on a need-to-know basis.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Member entity created (`entity.created`) | Expected activity (`cdd.expected_activity`), source of funds (`cdd.source_of_funds`), industry code (`cdd.industry_code`) | CDD profile with risk tier (`cdd.risk_tier`) (`cdd.profile.created`) | Before activation |
| Beneficial owner or control person added (`entity.owner.added`) | Owner list (`entity.owners`), control person (`cdd.control_person`) | BO certification (`cdd.bo.certified`) | Before account opening |
| EDD trigger fires (`risk.trigger_edd`) | Risk tier (`cdd.risk_tier`), source of wealth (`edd.source_of_wealth`), playbook checklist (`edd.category_checklist`) | EDD file opened (`edd.opened`) | 1 business day (internal) |
| EDD file ready for decision (`edd.opened`) | Approver (`edd.approver_id`), source of wealth (`edd.source_of_wealth`) | Senior approval recorded (`edd.approver_id`); EDD completed (`edd.completed`) | Before activation (high-risk) |
| Tier-based refresh comes due (`task.opened`) | Risk tier (`cdd.risk_tier`), expected activity (`cdd.expected_activity`) | Refreshed profile (`cdd.profile.refreshed`) | High 12 / Med 24 / Low 36 months (enforced by `cdd.refresh_timer`) |
| Material member change detected (`entity.updated`) | Control person (`cdd.control_person`), expected activity (`cdd.expected_activity`) | Event-driven refresh (`cdd.profile.refreshed`) | 10 business days (internal) |

**ALERTS/METRICS:** Alert on overdue refresh tasks by tier. The target is zero legal-entity accounts without a BO certification and zero high-risk accounts active without an approved EDD file.

---

## BSA-05 — OFAC Screening and Holds {#bsa-05-ofac-screening-and-holds}

**WHY (Reg cite):** Blocked property must be reported within 10 business days, with an annual report by September 30, under [31 CFR §501.603](https://www.ecfr.gov/current/title-31/section-501.603). Rejected transactions must be reported within 10 business days under [§501.604](https://www.ecfr.gov/current/title-31/section-501.604). Property may be released only under a license per [§501.801](https://www.ecfr.gov/current/title-31/section-501.801).

**SYSTEM BEHAVIOR:**
- **Who and when.** The system screens members, beneficial owners, signers, and loan parties at onboarding. It screens counterparties on every wire and ACH (including IAT) before execution. It rescreens the full member base within 24 hours of each list update.
- **Ownership (50% rule).** When screening, the system aggregates blocked persons' ownership. An entity owned 50% or more, in total, by blocked persons is treated as blocked.
- **Potential matches.** A potential match places an immediate hold. A Sanctions Analyst clears it as a false positive (rationale required) or escalates it within 1 business day. Escalation includes an OFAC Hotline consultation, recorded as a hotline record.
- **Confirmed matches.** Blocked funds go to a segregated, interest-bearing blocked account. Prohibited transactions that do not involve blockable property are rejected.
- **Reporting and release.** Each block or reject is reported to OFAC. Blocked funds are released only against a license. Unblocking is also reported.
- **Access and retention.** Only Sanctions Analysts can clear a hold. Releasing blocked property requires the BSA Officer and a second approver. Record retention is in [BSA-21](#bsa-21-bsa-record-retention-schedule).

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Member, owner, or signer onboarded (`entity.created`) | Name (`entity.name`), owners (`entity.owners`), list version (`ofac.list_version`) | Screen result (`ofac.screened`) | Before activation |
| Wire or ACH initiated (`wire_transfer.created`, `ach_transfer.created`) | Originator (`wire_transfer.originator`, `ach_transfer.originator`), beneficiary (`wire_transfer.beneficiary`), counterparty (`ach_transfer.counterparty`) | Control decision (`control_result.decision`) (`ofac.screened`) | Before release |
| Potential match surfaced (`ofac.hold.placed`) | Match score (`ofac_result.match_score`), matched lists (`ofac_result.matched_lists`), hotline record (`ofac.hotline_record`) | False positive cleared with rationale (`ofac.cleared`) or escalated (`ofac.escalated`) | 1 business day (internal) |
| Match confirmed (`ofac.blocked`, `ofac.rejected`) | Blocked property (`ofac.blocked_property`), payment instructions (`ofac.payment_instructions`) | Initial report to OFAC (`filing.ofac`) (`ofac.report.filed`) | 10 business days (enforced by `ofac.report_timer`) |
| Annual blocked-property report due (`task.opened`) | Blocked property as of June 30 (`ofac.blocked_property`) | Annual report (`ofac.annual_report.filed`) | Sept 30 (enforced by `ofac.annual_report_due`) |
| OFAC list updated (`ofac.list.updated`) | New list version (`ofac.list_version`) | Full-base rescreen (`ofac.rescreen.completed`) | 24 hours (internal) |
| License received for blocked property (`ofac.hold.released`) | License reference (`ofac.license_id`), blocked property (`ofac.blocked_property`) | Unblocking report (`ofac.report.filed`) | 10 business days (enforced by `ofac.report_timer`) |

**ALERTS/METRICS:** The target is zero payments released with an open hold and zero OFAC reports past 10 business days. The metrics are false-positive rate and median hold-to-disposition time, with an alert when a disposition passes 1 business day.

---

## BSA-06 — Transaction Monitoring and Case Management {#bsa-06-transaction-monitoring-and-case-management}

**WHY (Reg cite):** Ongoing monitoring to identify and report suspicious transactions is required by [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210). Internal controls under [12 CFR §748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1)) feed SAR decisions governed by [31 CFR §1020.320(a)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(a)).

**SYSTEM BEHAVIOR:** Rules and models compare activity against each member's CDD profile and generate alerts. Critical alerts from BSA vendors also feed in, through [BSA-18](#bsa-18-prepaid-access-and-third-party-programs). Analysts triage each alert within 2 business days. Escalated alerts become cases with an owner, evidence, and a summary. A SAR or no-SAR decision must be made within 30 days of alert creation, and a no-SAR decision must state its rationale. The SAR filing clock in [BSA-08](#bsa-08-sar-filing-and-confidentiality) starts no later than the decision-to-file date. Matches from 314(a) open cases here, but a 314(a) match alone is never the sole basis for a decision. Rule or model changes need Compliance approval and an independent model review at least annually. Only the Investigations role can open, decide, or close cases.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Rule, model, or vendor feed generates alert (`bsa_alert.created`) | Alert type (`bsa_alert.alert_type`), details (`bsa_alert.details`), subject (`bsa_alert.entity_hash`) | Triage outcome (`bsa_alert.triage_outcome`) (`bsa_alert.triaged`) | 2 business days (enforced by `bsa_alert.triage_timer`) |
| Triage misses deadline (`bsa_alert.triage.overdue`) | Due time (`bsa_alert.triage.due_at`) | Escalation to BSA Officer (`escalation.created`) | Immediate |
| Alert escalated to investigation (`bsa_alert.triaged`) | Case link (`bsa_alert.case_id`), owner (`case.owner_id`) | Case opened (`case.opened`) | Same day as triage |
| Investigation completed (`case.investigation_complete`) | Case summary (`case.summary`), evidence (`case.evidence`) | Decision to file (`sar.decision_file`) or documented no-file (`sar.decision_no_file`) | 30 days from alert (internal; enforced by `case.sar_decision_timer`) |
| Decision deadline missed (`case.sar_decision.overdue`) | Case owner (`case.owner_id`) | Escalation to BSA Officer (`escalation.created`) | Immediate |
| Rule or model change submitted (`rule.change.submitted`) | Reviewer (`model.reviewer_id`) | Model review (`model.review.completed`) | Before deployment; at least annually (enforced by `model.review_due`) |

**ALERTS/METRICS:** The metrics are alert aging (alert at day 2), case aging (alert at day 25), alert-to-SAR conversion rate, and the share of no-file decisions with documented rationale (target 100%).

---

## BSA-07 — Currency Transaction Reporting {#bsa-07-currency-transaction-reporting}

**WHY (Reg cite):** A CTR is required for each currency transaction over $10,000 under [31 CFR §1010.311](https://www.ecfr.gov/current/title-31/section-1010.311). Multiple transactions are aggregated under [§1010.313](https://www.ecfr.gov/current/title-31/section-1010.313). CTRs must be filed within 15 days under [§1010.306(a)(1)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(a)(1)). Exemptions follow [§1020.315](https://www.ecfr.gov/current/title-31/section-1020.315).

**SYSTEM BEHAVIOR:**
- **Aggregation.** The system sums cash-in and cash-out separately for each person and business day across all channels. Directions are not netted.
- **Filing.** A CTR is e-filed when either total exceeds $10,000. A late CTR triggers escalation and backfiling.
- **Designating exemptions.** Phase I listed entities, their subsidiaries, and eligible Phase II non-listed or payroll customers may be exempted. A designation requires a DOEP (FinCEN Form 110) filed within 30 days of the first exempted transaction. Depository institutions and government entities are exempt without a DOEP.
- **Phase II eligibility.** The member must have at least 2 months of account history, or a documented risk-based exception. It must also have 5 or more reportable transactions per year, and be in no ineligible business line.
- **Annual review.** Each exemption's eligibility is reviewed every 12 months. FinCEN no longer requires a DOEP to be re-filed each year, so the annual action is a documented review, not a new filing.
- **Ineligibility and monitoring.** A member found ineligible loses exempt treatment immediately. Exempt members' activity still goes through [BSA-06](#bsa-06-transaction-monitoring-and-case-management).

Only BSA Operations can designate or revoke exemptions, and the BSA Officer approves each one.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Daily cash aggregate exceeds $10,000 (`ctr.threshold.reached`) | Cash-in total (`ctr.cash_in_total`), cash-out total (`ctr.cash_out_total`), name (`entity.name`), TIN (`entity.tin`), exemption basis (`ctr.exemption_basis`) | CTR e-filed with confirmation (`filing.filing_id`) (`ctr.filed`) | 15 calendar days (internal: 10; enforced by `ctr.filing_timer`) |
| CTR deadline missed (`ctr.filing.overdue`) | Filing record (`filing.ctr`) | Escalation (`escalation.created`); late CTR filed (`ctr.filed`) | Immediate on breach |
| Exemption designated (`ctr.exemption.designated`) | Exemption basis (`ctr.exemption_basis`), entity type (`entity.type`) | DOEP / FinCEN Form 110 (`ctr.doep.filed`) | 30 days after first exempted transaction |
| Annual eligibility review due (`task.opened`) | Exemption basis (`ctr.exemption_basis`), cash totals (`ctr.cash_in_total`, `ctr.cash_out_total`) | Documented review (`ctr.exemption.reviewed`) | 12 months (enforced by `ctr.exemption_review_timer`) |

**ALERTS/METRICS:** The target is zero CTRs past 15 days. Alert at day 10. The metrics are exemption-review completion (target 100%) and the count of exempt members failing the 5-transaction test.

---

## BSA-08 — SAR Filing and Confidentiality {#bsa-08-sar-filing-and-confidentiality}

**WHY (Reg cite):** SAR thresholds, the 30/60-day filing window, and confidentiality are set by [31 CFR §1020.320](https://www.ecfr.gov/current/title-31/section-1020.320): thresholds in [(a)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(a)), timing in [(b)(3)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(b)(3)), confidentiality in [(e)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(e)). The credit-union SAR filing and Board-notification duties are in [12 CFR §748.1(d)](https://www.ecfr.gov/current/title-12/section-748.1#p-748.1(d)).

**SYSTEM BEHAVIOR:**
- **Filing deadline.** A SAR is e-filed within 30 days of initial detection. If no suspect is identified, the deadline extends to 60 days.
- **Urgent cases.** For an ongoing violation, the BSA Officer calls law enforcement immediately, in addition to filing. For suspected terrorist financing, the officer also calls the FinCEN hotline.
- **Continuing activity.** Activity is reviewed every 90 days after a filing, and a continuing SAR is filed within 30 days after that review. This cadence comes from FinCEN guidance, not regulation.
- **Board notification.** The Board is notified monthly through the [BSA-01](#bsa-01-governance-and-delegation) pack. If a director or committee member is a subject, only non-implicated members receive details.
- **Disclosure requests.** Requests for a SAR, or for information revealing one, are declined unless they come from FinCEN, law enforcement, or NCUA. FinCEN and NCUA are notified of each declined request.
- **Access.** SAR existence and content are visible only to the SAR-restricted role (BSA Officer and designated investigators). No staff member may tell a subject that a SAR exists.

Retention is in [BSA-21](#bsa-21-bsa-record-retention-schedule).

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Decision to file recorded (`sar.decision_file`) | Case summary (`case.summary`), evidence (`case.evidence`), narrative (`sar.narrative`) | SAR e-filed with confirmation (`filing.sar`, `filing.filing_id`) (`sar.filed`) | 30 days from detection; 60 if no suspect (internal: 25 / 55; enforced by `sar.filing_timer`) |
| Prior SAR filed and activity continues (`sar.filed`) | Prior filing (`sar.prior_filing_id`), updated narrative (`sar.narrative`) | Continuing SAR (`sar.continuing.filed`) | 90-day review + 30 days = 120 days from prior filing (enforced by `sar.continuing_timer`) |
| Subpoena or request for a SAR received (`sar.disclosure_request.received`) | Requester (`disclosure_detail.requester`), request document (`disclosure_detail.request_doc`) | Request declined, with FinCEN notice recorded (`sar.disclosure.declined`); NCUA notified (`regulator.ncua.notified`) | Decline at response; notify within 2 business days (internal) |

**ALERTS/METRICS:** The target is zero SARs past deadline. Alert at day 25, or day 55 for no-suspect SARs. Alert when a continuing-SAR review passes day 90. Track the count of SAR-record accesses by users outside the restricted role (target zero).

---

## BSA-09 — Monetary Instrument Logs {#bsa-09-monetary-instrument-logs}

**WHY (Reg cite):** Cash purchases of bank checks, drafts, cashier's checks, money orders, or traveler's checks from $3,000 to $10,000 inclusive require purchaser verification and a log entry under [31 CFR §1010.415](https://www.ecfr.gov/current/title-31/section-1010.415).

**SYSTEM BEHAVIOR:** For each cash purchase in the band, the system records:
- purchaser identity (taken from the CIP record for a member);
- instrument type;
- serial number;
- amount;
- purchase date.

A non-member purchaser must show acceptable ID, and name, address, DOB, and SSN or alien ID are recorded. If the purchaser's identity cannot be verified, the sale is refused. Same-day purchases are aggregated when known, and a fee that brings the total to $3,000 or more counts toward the threshold. A cash purchase over $10,000 is routed to [BSA-07](#bsa-07-currency-transaction-reporting). Branch or channel entries are consolidated into the central log by the 15th of the following month; this is an internal standard, not a regulatory one. Only BSA Operations can edit log entries.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Cash purchase of $3,000–$10,000 (`monetary_instrument.purchased`) | Purchaser name (`entity.name`), address (`entity.address`), DOB (`entity.date_of_birth`), TIN (`entity.tin`), ID number (`mi_central_log.purchaser_id_number`), instrument type (`mi_central_log.instrument_type`), amount (`mi_central_log.amount`), serial (`monetary_instrument.serial_number`) | Log entry (`mi.log_entry.created`) | At time of sale |
| Month closes (`task.opened`) | Month's log entries (`mi_central_log.amount`, `mi_central_log.instrument_type`) | Central log updated (`mi.central_log.updated`) | 15th of following month (internal; enforced by `mi.consolidation_timer`) |
| Aggregate exceeds CTR band (`monetary_instrument.ctr_band`) | Cash totals (`ctr.cash_in_total`) | CTR handoff (`ctr.threshold.reached`) | Same business day |

**ALERTS/METRICS:** The target is zero in-band sales without a complete log entry. Alert on missed consolidation by the 15th. Track the share of entries with a serial number (target 100%).

---

## BSA-10 — Funds Transfer Travel Rule {#bsa-10-funds-transfer-travel-rule}

**WHY (Reg cite):** Funds transfers of $3,000 or more must be recorded under [31 CFR §1020.410(a)](https://www.ecfr.gov/current/title-31/section-1020.410#p-1020.410(a)). Originator, beneficiary, and institution information must travel with the transmittal order under [31 CFR §1010.410(f)](https://www.ecfr.gov/current/title-31/section-1010.410#p-1010.410(f)).

**SYSTEM BEHAVIOR:** For outgoing wires of $3,000 or more, the system validates the transmittal order before release. The order must include:
- originator name, address, and account number;
- amount and date;
- the beneficiary institution's identity;
- whatever beneficiary name, address, and account number the originator supplied.

A wire missing a required element is held. If it is not repaired, it is rejected. For incoming wires, the payment order is retained. When the Credit Union acts as an intermediary, it passes along whatever it received. ACH, ATM, and POS transfers governed by EFTA are excluded. Sanctions screening on the same wire runs in [BSA-05](#bsa-05-ofac-screening-and-holds). Only Payments Operations can repair wire data, and the release approver must be a different person.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Outgoing wire ≥ $3,000 created (`wire_transfer.created`) | Amount (`wire_transfer.amount`), originator name (`originator.name`), reference (`originator.reference`), routing (`originator.routing_number`), originator address (`entity.address`), beneficiary name (`beneficiary.name`), account (`beneficiary.account_number`), bank (`beneficiary.bank_name`), routing (`beneficiary.routing_number`) | Validated order submitted (`wire_transfer.submitted`) or rejected (`wire_transfer.rejected`) | Before release |
| Required element missing (`wire_transfer.record.missing`) | Originator (`wire_transfer.originator`), beneficiary (`wire_transfer.beneficiary`) | Hold, repair, and resubmit (`wire_transfer.submitted`) or reject (`wire_transfer.rejected`) | Before release |
| Wire completed, outgoing or incoming (`wire_transfer.completed`) | IMAD (`wire_transfer.imad`), purpose (`wire_transfer.purpose`) | Record retained (`wire_transfer.record.retained`) | At completion |

**ALERTS/METRICS:** The target is zero wires of $3,000 or more released with missing Travel Rule fields. The metric is the share of wires held for repair, with an alert at 2% or more in a week.

---

## BSA-11 — Information Sharing {#bsa-11-information-sharing}

**WHY (Reg cite):** FinCEN 314(a) requests must be searched and answered under [31 CFR §1010.520(b)(3)](https://www.ecfr.gov/current/title-31/section-1010.520#p-1010.520(b)(3)). Voluntary institution-to-institution sharing under 314(b) needs an annual notice to FinCEN and verification of the counterpart under [31 CFR §1010.540](https://www.ecfr.gov/current/title-31/section-1010.540).

**SYSTEM BEHAVIOR:**
- **Search.** The BSA Officer receives requests through SISS. Unless the request says otherwise, the system searches current accounts, accounts held in the prior 12 months, and transactions in the prior 6 months.
- **Response.** Matches are reported through SISS within 14 days. A negative response is not required. Each search is documented with the SISS verification or the subject response list.
- **Use of matches.** A match opens a case in [BSA-06](#bsa-06-transaction-monitoring-and-case-management). A 314(a) request alone never closes an account or triggers a SAR.
- **314(b).** The Credit Union shares only after confirming the counterpart is on FinCEN's current 314(b) list. The 314(b) notice is renewed annually.
- **Access.** Requests are confidential and visible only to the 314 role (BSA Officer and designees).

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| 314(a) SISS request received (`request.opened`) | Request scope and lookback (`fincen314a_data.request_scope`) | Search documented; matches reported (`filing.fincen_314a`) (`request.completed`) | 14 days (internal: 10) |
| 314(a) response deadline missed (`request.overdue`) | Request scope (`fincen314a_data.request_scope`) | Escalation (`escalation.created`) | Immediate |
| 314(a) match confirmed (`request.completed`) | Case owner (`case.owner_id`) | Case opened (`case.opened`) | 1 business day (internal) |
| 314(b) share proposed with another institution (`request.opened`) | Counterpart registration (`fincen314a_data.counterpart_registration`) | Counterpart verified; share logged (`request.completed`) | Before sharing |
| Annual 314(b) notice due (`task.opened`) | Current notice status (`fincen314a_data.counterpart_registration`) | Notice renewed (`governance.obligation.completed`) | 12 months |

**ALERTS/METRICS:** The target is zero 314(a) requests past 14 days. Alert at day 10. Track the count of 314(b) shares without counterpart verification (target zero) and alert 30 days before the notice lapses.

---

## BSA-12 — Escalation Pathway {#bsa-12-escalation-pathway}

**WHY (Reg cite):** The designated BSA individual must coordinate and monitor compliance under [12 CFR §748.2(c)(3)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(3)), within the internal controls required by [§748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1)). Ongoing violations need immediate law-enforcement notice under [31 CFR §1020.320(b)(3)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(b)(3)).

**SYSTEM BEHAVIOR:** Any employee or system can raise a breach or emerging issue with one click. The issue routes to the BSA Officer and General Counsel together. The issue is acknowledged within 1 business day, and an action plan follows within 5 business days. Every plan includes a regulatory assessment covering NCUA, FinCEN, OFAC, or law-enforcement notice. Notifications go out under the controlling control's deadline. For example, OFAC reports follow [BSA-05](#bsa-05-ofac-screening-and-holds) and SAR-related calls follow [BSA-08](#bsa-08-sar-filing-and-confidentiality). Missed deadlines from other BSA-xx controls auto-raise escalations here. Anyone can raise an escalation, but only the BSA Officer or General Counsel can acknowledge, plan, or close one.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Breach or issue raised (`escalation.created`) | Description (`escalation_detail.description`), facts (`escalation.facts`), severity (`escalation.severity`), reporter (`escalation.reporter_id`) | Routed to BSA Officer and General Counsel (`escalation.routed`) | Immediate |
| Escalation routed (`escalation.routed`) | Severity (`escalation.severity`) | Acknowledgement (`escalation.acknowledged`) | 1 business day (enforced by `escalation.ack_timer`) |
| Escalation acknowledged (`escalation.acknowledged`) | Regulatory assessment (`escalation_detail.regulatory_assessment`) | Action plan (`escalation.action_plan.published`) | 5 business days (enforced by `escalation.plan_timer`) |
| Regulatory notice required by plan (`escalation.action_plan.published`) | Regulatory assessment (`escalation_detail.regulatory_assessment`) | NCUA notified (`regulator.ncua.notified`) | Per the governing rule's deadline |
| Plan actions complete (`escalation.action_plan.published`) | Facts (`escalation.facts`) | Escalation closed (`escalation.closed`) | Per action plan |

**ALERTS/METRICS:** Measure acknowledgement and plan timeliness (target 100%). Alert on any escalation unacknowledged after 1 business day. Report open escalations by severity monthly.

---

## BSA-13 — Training {#bsa-13-training}

**WHY (Reg cite):** Training for appropriate personnel is a required program element under [12 CFR §748.2(c)(4)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(4)).

**SYSTEM BEHAVIOR:** HR events assign a role-based curriculum. Tellers, onboarding staff, payments staff, investigators, and vendor managers each get role-specific modules. Every role covers red flags, SAR confidentiality, and OFAC escalation. New hires must complete training within 30 days of hire. Everyone completes it annually by the policy anniversary. A role change triggers reassignment, and a material content change triggers a refresher. The Board and supervisory committee have a separate curriculum and completion track. The BSA Officer and staff attend at least one external BSA program each year. Only HR and Compliance can assign or waive training, and every waiver needs BSA Officer approval.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee hired (`employee.hired`) | Hire date (`training.hire_date`), role curriculum (`training.role_curriculum`) | Role curriculum assigned (`training.role.assigned`) | At hire |
| New-hire assignment open (`training.role.assigned`) | Completion status (`training.completion_status`) | Initial training completed (`training.initial.completed`) | 30 days from hire (enforced by `training.new_hire_timer`) |
| Annual cycle opens (`training.annual_cycle.opened`) | Curriculum (`training.curriculum_id`) | Annual completion (`training.completed`) | By policy anniversary (enforced by `training.annual_timer`) |
| Board or committee session scheduled (`training.board_session.scheduled`) | Board curriculum (`training.board_curriculum`) | Board completion (`training.board.completed`) | 12 months |
| Role changes (`employee.role.changed`) | New role curriculum (`training.role_curriculum`) | Reassignment (`training.role.assigned`) | 30 days (internal) |
| Material content change (`training.content_trigger.detected`) | Content version (`training.content_version`) | Refresher issued (`training.refresh.issued`) | 30 days (internal) |

**ALERTS/METRICS:** Track completion rates by role, new-hire cohort, and Board (target 100%). Alert at day 21 for new hires and 30 days before the anniversary for the annual cycle.

---

## BSA-14 — Independent Testing {#bsa-14-independent-testing}

**WHY (Reg cite):** Independent testing of BSA compliance is a required program element under [12 CFR §748.2(c)(2)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(2)).

**SYSTEM BEHAVIOR:** A qualified independent party tests the program every 12–18 months, either internal audit or an external firm. The party must not report to the BSA Officer and must attest to its independence. Scope maps one-to-one to BSA-01 through BSA-21 and [SC-02](#sc-02-record-retention-lifecycle-mechanics). It includes transaction testing, SAR quality, and an efficacy test of third-party screening and monitoring vendors (the stated focus area). Results go directly to the Board. Each finding has an owner, a management response, a corrective action, and verified closure. Aged findings escalate. Only Internal Audit can close a finding.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Test cycle begins (`audit.engagement.started`) | Scope mapped to controls (`audit.engagement_scope`), independence attestation (`auditor.independence_attestation`) | Test report (`audit.report_id`) (`audit.report.issued`) | 12–18 months (enforced by `audit.cycle_timer`) |
| Report issued (`audit.report.issued`) | Overall rating (`audit.overall_rating`), report (`audit.report_id`) | Results delivered to Board (`audit.results_delivered_to_board`) | Next Board meeting |
| Finding raised (`finding.opened`) | Severity (`finding.severity`), owner (`finding.owner`) | Corrective action logged (`finding.corrective_action`) (`finding.corrective_action.logged`) | 30 days (internal; enforced by `finding.response_due_at`) |
| Remediation evidence submitted (`finding.corrective_action.logged`) | Remediation evidence (`finding.remediation_evidence`) | Closure verified (`finding.closure.verified`); finding closed (`finding.closed`) | Per plan (enforced by `audit.remediation_timer`) |
| Finding passes aging threshold (`finding.aging_threshold.breached`) | Aging threshold (`finding.aging_threshold`) | Escalation to Board (`finding.escalated`) | Immediate |

**ALERTS/METRICS:** Alert at month 12 of the cycle. Report open findings by severity and age, and the share closed on time (target 90% or more).

---

## BSA-15 — High-Risk Customer Categories {#bsa-15-high-risk-customer-categories}

**WHY (Reg cite):** Risk-based EDD follows from [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210). MSBs must register with FinCEN and renew under [31 CFR §1022.380](https://www.ecfr.gov/current/title-31/section-1022.380). Correspondent and private banking due diligence applies, when offered, under [§1010.610](https://www.ecfr.gov/current/title-31/section-1010.610) and [§1010.620](https://www.ecfr.gov/current/title-31/section-1010.620).

**SYSTEM BEHAVIOR:** These categories always open an EDD file using a category checklist, with senior approval required before activation:
- MSBs;
- cash-intensive businesses;
- NGOs and charities;
- professional-service intermediaries;
- nonresident aliens;
- any foreign correspondent or private banking account.

For MSBs, the team confirms current FinCEN registration and required state licenses before activation. If the MSB is unregistered or unlicensed, the account is declined. The team performs a risk-based site visit for MSBs and cash-intensive businesses. Each EDD file is refreshed at least every 12 months. The Credit Union offers no foreign correspondent or private banking accounts today. Opening either requires prior Board approval of §1010.610/§1010.620 procedures. Only Senior Compliance can approve category EDD.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| High-risk category identified (`risk.trigger_edd`) | Industry code (`cdd.industry_code`), category checklist (`edd.category_checklist`) | EDD file opened (`edd.opened`) | Before activation |
| MSB registration and licensing checked (`edd.opened`) | FinCEN registration (`edd.msb_registration_number`), state license (`edd.state_license`) | Category approval (`edd.approver_id`) (`edd.category.approved`), or decline | Before activation |
| Site visit performed (`edd.site_visit.completed`) | Site visit report (`edd.site_visit_report`) | Site visit logged (`edd.site_visit.logged`) | Before approval (MSB / cash-intensive) |
| Annual refresh due (`task.opened`) | Category checklist (`edd.category_checklist`), registration (`edd.msb_registration_number`) | EDD refreshed (`edd.refresh.completed`) | 12 months (enforced by `edd.refresh_timer`) |

**ALERTS/METRICS:** The target is zero MSB accounts with lapsed FinCEN registration. Track overdue EDD refreshes (target zero) and alert at month 11.

---

## BSA-16 — CMIR Cross-Border Currency Reporting {#bsa-16-cmir-cross-border-currency-reporting}

**WHY (Reg cite):** Physical transport of currency or monetary instruments over $10,000 into or out of the U.S. must be reported under [31 CFR §1010.340](https://www.ecfr.gov/current/title-31/section-1010.340). Filing times are set by [§1010.306(b)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(b)).

**SYSTEM BEHAVIOR:** BSA Operations identifies any cross-border shipment or receipt of more than $10,000 made on the Credit Union's own behalf. It files FinCEN Form 105 and stores the filing confirmation. For a receipt, the form is due within 15 days. When the currency does not travel with a person, the form is due by the mailing or shipping date. Two cases need no filing: currency or instruments sent by postal service or common carrier under the §1010.340 bank exception, and funds moved by ordinary banking transfers. Only BSA Operations files CMIRs.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Reportable shipment or receipt identified (`cmir.reportable.identified`) | Amount (`cmir_data.amount`), direction (`cmir_data.direction`), counterparty (`cmir_data.counterparty`), manifest (`cmir_data.shipment_manifest`) | Form 105 filed with confirmation (`filing.cmir`, `filing.filing_id`) (`cmir.filed`) | Receipt: 15 days; shipment: by mailing/shipping date (enforced by `cmir.filing_timer`) |

**ALERTS/METRICS:** The target is zero CMIRs past deadline. Alert 5 days before a receipt deadline. Track the count of reportable events without a stored confirmation (target zero).

---

## BSA-17 — FBAR Foreign Account Reporting {#bsa-17-fbar-foreign-account-reporting}

**WHY (Reg cite):** A U.S. person with a financial interest in, or signature authority over, foreign accounts aggregating more than $10,000 must file an FBAR under [31 CFR §1010.350](https://www.ecfr.gov/current/title-31/section-1010.350). The due date is April 15 with an automatic extension to October 15 under [Pub. L. 114-41 §2006(b)(11)](https://www.congress.gov/bill/114th-congress/house-bill/3236).

**SYSTEM BEHAVIOR:** Compliance keeps an inventory of every foreign account the Credit Union owns or controls. Each year it either e-files FinCEN Form 114 through the BSA E-Filing System or records a documented nil determination. The plan is to file by April 15; the October 15 extension is a fallback, not the plan. Only Compliance can file or record the nil determination.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Foreign account opened or authority granted (`fbar.account.added`) | Account record (`fbar_data.account_record`), authority type (`fbar_data.authority_type`) | Inventory updated (`fbar.inventory.updated`) | 30 days (internal) |
| Annual filing due (`task.opened`) | Account records with maximum values (`fbar_data.account_record`) | Form 114 filed (`filing.fbar`) (`fbar.filed`) or nil determination (`fbar.nil.determined`) | April 15; auto-extension Oct 15 (enforced by `fbar.filing_timer`) |

**ALERTS/METRICS:** Alert on March 15 if no filing or nil determination exists. The target is zero FBARs filed after April 15.

---

## BSA-18 — Prepaid Access and Third-Party Programs {#bsa-18-prepaid-access-and-third-party-programs}

**WHY (Reg cite):** The Credit Union stays responsible for its BSA program when it outsources functions, under [12 CFR §748.2(b)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(b)(1)). Prepaid access programs are defined, and BSA roles assigned, in [31 CFR §1010.100(ww)](https://www.ecfr.gov/current/title-31/section-1010.100#p-1010.100(ww)).

**SYSTEM BEHAVIOR:** This control covers vendors that perform a BSA function, such as screening, monitoring, KYC, or prepaid program management. Before go-live, each such vendor needs:
- a BSA due-diligence package;
- a written split of BSA responsibilities;
- contract clauses for data access, audit rights, sanctions compliance, and real-time critical alerts.

Prepaid programs are sold only to members. They run with system limits on loads, reloads, cash access, and per-card values. Vendor critical alerts stream in real time into [BSA-06](#bsa-06-transaction-monitoring-and-case-management) monitoring. Each vendor is reviewed every year, including efficacy results that [BSA-14](#bsa-14-independent-testing) tests independently. General vendor lifecycle oversight is governed by the Third-Party Risk Policy. Vendor Management maintains vendor records, and Compliance approves anything with a BSA role.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Vendor flagged as performing a BSA function (`vendor.bsa_role.flagged`) | BSA scope (`vendor.bsa_function_scope`), responsibility split (`vendor.bsa_responsibility_split`), DD package (`vendor_review.dd_package`) | Due diligence approved (`vendor.due_diligence.approved`) | Before go-live |
| Contract submitted (`vendor.contract.submitted`) | Contract terms (`vendor_review.contract_terms`) | Required clauses verified (`vendor.contract_clauses.verified`) | Before signature |
| Prepaid program configured (`product.change.proposed`) | Program limits (`card.spend_controls`) | Limits enforced (`eps.card_control.applied`) | Before launch |
| Vendor raises critical alert (`vendor.critical.alert`) | Alert details (`vendor_alert.alert_details`), impact scope (`vendor_alert.impact_scope`) | Monitoring alert created (`bsa_alert.created`) | Real time (no batching) |
| Annual vendor review due (`task.opened`) | Efficacy results (`vendor_review.efficacy_results`), DD package (`vendor_review.dd_package`) | Review completed (`vendor.review.completed`) | 12 months (enforced by `vendor.annual_review_due`) |

**ALERTS/METRICS:** The target is zero BSA vendors live without verified clauses. Measure vendor-alert-to-monitoring latency (alert at more than 5 minutes) and track overdue annual reviews (target zero).

---

## BSA-19 — PEP Screening and EDD {#bsa-19-pep-screening-and-edd}

**WHY (Reg cite):** Risk-based CDD under [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210) requires that PEP risk be identified and managed. Senior foreign political figures holding private banking accounts require enhanced scrutiny under [31 CFR §1010.620(c)](https://www.ecfr.gov/current/title-31/section-1010.620#p-1010.620(c)). The interagency supervisory guidance does not ban PEP relationships outright.

**SYSTEM BEHAVIOR:** Applicants, beneficial owners, and signers are screened against PEP data at onboarding and at each refresh. A hit is confirmed or cleared within 1 business day. A confirmed PEP is designated, which raises the risk tier, adjusts monitoring, and opens a PEP EDD file. That file records source of wealth and funds, and approval comes from someone above the onboarding approver. A high-risk PEP cannot be activated until EDD is complete. PEP status is refreshed per risk tier. Only Senior Compliance can designate or clear a PEP.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Applicant, owner, or signer onboarded (`entity.created`) | Name (`entity.name`), owners (`entity.owners`) | PEP screen result (`pep.screened`) | Before activation |
| PEP hit surfaced (`pep.hit`) | Subject role (`pep_status.subject_role`), PEP status (`pep_status.status`) | Designation (`pep.designated`) or documented clearance (`pep_status.status`) | 1 business day (internal) |
| PEP designated (`pep.designated`) | Source of wealth (`edd.source_of_wealth`), source of funds (`cdd.source_of_funds`), approver (`edd.approver_id`) | PEP EDD opened (`edd.pep.opened`) and completed (`edd.pep.completed`); risk tier raised (`cdd.risk_tier`) | Before activation (high-risk PEP) |
| PEP refresh scheduled (`pep.refresh.scheduled`) | PEP status (`pep_status.status`) | Refresh completed (`pep.refresh.completed`) | Per risk tier (High: 12 months) |

**ALERTS/METRICS:** The target is zero high-risk PEPs active without a completed EDD file. Alert on PEP hits undispositioned after 1 business day.

---

## BSA-20 — Special Measures and Geographic Targeting Orders {#bsa-20-special-measures-and-geographic-targeting-orders}

**WHY (Reg cite):** FinCEN imposes special measures under [31 U.S.C. §5318A](https://www.law.cornell.edu/uscode/text/31/5318A) and [31 CFR Part 1010, Subpart F](https://www.ecfr.gov/current/title-31/subtitle-B/chapter-X/part-1010/subpart-F). It issues GTOs under [31 U.S.C. §5326](https://www.law.cornell.edu/uscode/text/31/5326) and [31 CFR §1010.370](https://www.ecfr.gov/current/title-31/section-1010.370).

**SYSTEM BEHAVIOR:** The BSA Officer owns intake of special measures and of any GTO aimed at the Credit Union or its sector. The officer assesses applicability and circulates each order to affected business lines within 1 business day. Any required prohibition, recordkeeping, or report must be in place by the order's deadline. Typical examples are blocking correspondent access or adding GTO fields to [BSA-07](#bsa-07-currency-transaction-reporting) CTRs. Compliance records go to [BSA-21](#bsa-21-bsa-record-retention-schedule). Only the BSA Officer can mark an order implemented.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Special measure or GTO received (`regulatory.correspondence.received`) | Order text (`regulatory.source_doc`) | Order logged with BSA Officer as owner (`regulatory.change.identified`) | On receipt |
| Order logged (`regulatory.change.identified`) | Applicability analysis (`regulatory.change_analysis`) | Circulated to affected lines (`comms.internal_alert.issued`) | 1 business day |
| Implementation required (`regulatory.change.identified`) | Required change (`regulatory.change_required`) | Implementation recorded (`regulatory.change_implemented`) | By order-specified deadline |

**ALERTS/METRICS:** The target is zero orders circulated after 1 business day and zero orders past their implementation date.

---

## BSA-21 — BSA Record Retention Schedule {#bsa-21-bsa-record-retention-schedule}

**WHY (Reg cite):** The baseline is a 5-year retention for BSA records under [31 CFR §1010.430(d)](https://www.ecfr.gov/current/title-31/section-1010.430#p-1010.430(d)). Record-specific periods come from [§1020.220(a)(3)(ii)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(3)(ii)) (CIP), [§1010.230(i)](https://www.ecfr.gov/current/title-31/section-1010.230#p-1010.230(i)) (beneficial ownership), [§1020.320(d)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(d)) (SAR), [§1010.306(a)(2)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(a)(2)) (CTR), [§1010.420](https://www.ecfr.gov/current/title-31/section-1010.420) (FBAR), and [31 CFR §501.601](https://www.ecfr.gov/current/title-31/section-501.601) (OFAC, 10 years).

**SYSTEM BEHAVIOR:** Every BSA record is classified when created. Records are stored in immutable (write-once), indexed, examiner-exportable storage. The retention clock is set using the anchor below. Legal holds, destruction, and permanent-record handling are governed exclusively by [SC-02](#sc-02-record-retention-lifecycle-mechanics). Only Compliance can change a record class or schedule.

| Record class | Retention | Clock anchor | Authority |
|---|---|---|---|
| CIP identifying information | 5 years | Account closure | §1020.220(a)(3)(ii)(A) |
| CIP verification records (documents, methods, discrepancy resolution) | 5 years | Record made | §1020.220(a)(3)(ii)(B) |
| Beneficial-owner identification / verification | 5 years / 5 years | Account closure / record made | §1010.230(i) |
| CTR copies | 5 years | Filing date | §1010.306(a)(2) |
| DOEP and exemption review files | 5 years | Filing / review date | §1010.430(d) |
| SAR copies and supporting documentation | 5 years | Filing date | §1020.320(d) |
| SAR no-file decision files | 5 years | Decision date | Internal standard |
| Monetary instrument log | 5 years | Purchase date | §1010.415, §1010.430(d) |
| Funds transfer and Travel Rule records | 5 years | Transfer date | §1020.410(a), §1010.430(d) |
| CMIR filings and confirmations | 5 years | Filing date | §1010.430(d) |
| FBAR filings and account records | 5 years | Due date | §1010.420 |
| 314(a)/(b) search and sharing records | 5 years | Response / share date | Internal standard |
| OFAC rejected-transaction records | 10 years | Transaction date | §501.601 |
| OFAC blocked-property records | Duration of block + 10 years | Unblocking date | §501.601 |
| GTO / special-measure compliance records | 5 years (or longer if the order specifies) | Order compliance date | §1010.370 order terms |
| Risk assessments, training, independent testing records | 5 years | Record made | Internal standard |

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| BSA record created (`record.created`) | Record type (`retention.record_type`), schedule (`retention.schedule`), storage medium (`record.storage_medium`) | Class assigned (`record.retention_class`); clock set (`record.retention_clock_set`) | At creation |
| Account closed (`account.closed`) | Anchor date (`retention.anchor_date`) for CIP identity and BO identification records | Clock re-anchored (`record.retention_clock_set`); expiry set (`retention.timer_set`) | At closure (expiry tracked by `record.retention_expires_at`) |
| OFAC blocked property released (`ofac.hold.released`) | Anchor date (`retention.anchor_date`) | 10-year clock set (`record.retention_clock_set`) | At unblocking (expiry tracked by `record.retention_expires_at`) |

**ALERTS/METRICS:** The target is zero BSA records without a retention class or clock. Track the count of records stored outside immutable storage (target zero) and examiner retrieval success (target 100%).

---

## SC-02 — Record-Retention Lifecycle Mechanics {#sc-02-record-retention-lifecycle-mechanics}

> **PENDING VERBATIM INSERTION — DO NOT PUBLISH UNTIL REPLACED.** The local override requires the "Embeddable block" from `shared-controls/record-retention-mechanics.md` to appear here verbatim, unchanged across all eight consuming policies. That file was not available when this document was generated. Rather than invent or paraphrase shared content, this section holds only the required heading line. See [Assumptions & Gaps](#assumptions).

---

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer, designated BSA Officer ([BSA-01](#bsa-01-governance-and-delegation)).
- **Approvals:** The Board of Directors approves the policy, as [§748.2(b)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(b)(1)) requires. The CCO recommends it. Board minutes record each approval.
- **Review cadence:** Annual Board approval, plus an interim review within 30 days of a material change. Independent testing runs every 12–18 months ([BSA-14](#bsa-14-independent-testing)).
- **Required participants:** Compliance, BSA Operations, Vendor Management, Payments Operations, HR, Internal Audit, General Counsel.
- **Supersedes:** The former AML/CFT Policy, OFAC Policy, and Customer Due Diligence Policy.
- **Cross-references (out of scope here):**
  - Information Security Policy: system safeguards and cyber incident response, including the NCUA 72-hour notice.
  - Third-Party Risk Policy: general vendor lifecycle.
  - Privacy Policy: member data handling.
  - Record Retention Policy: non-BSA schedules.
  - Electronic Payment Systems Policy: payment-rail fraud detection.
- **Form 8300:** Does not apply to the Credit Union as a financial institution. Cash reporting runs through [BSA-07](#bsa-07-currency-transaction-reporting).

## Assumptions & Gaps {#assumptions}

- **SC-02 block not inserted.** `shared-controls/record-retention-mechanics.md` was not available during generation. The SC-02 section holds only the required heading and a placeholder. Engineering or Compliance must paste the "Embeddable block" verbatim before publication. Until then, legal-hold, destruction, and permanent-record mechanics are undefined in this policy.
- **Engineering vocabulary is provisional.** These codes are not yet registered in `core-vocabulary.json`. Engineering must confirm them before the next review: `monetary_instrument.serial_number`, `ofac.license_id`, `edd.state_license`. No new object prefixes, actions, or task types were coined.
- **Board approval missing from approver list.** The input names only the CCO as approver. §748.2 requires Board approval, and the CCO is also the BSA Officer, which creates a self-approval and segregation concern. The Board has been added as approver; confirm.
- **DOEP "annual renewal."** Patrick's notes call for annual refiling of FinCEN Form 110. FinCEN eliminated periodic DOEP renewal. [BSA-07](#bsa-07-currency-transaction-reporting) therefore requires a documented annual eligibility review, not a new filing. Confirm this correction.
- **OFAC 10-year effective date.** Patrick's notes give March 12, 2025 for the 10-year recordkeeping change to §501.601. Our reading of OFAC's published rule is March 21, 2025. Confirm the date before relying on it for record anchoring.
- **OFAC references.** The hints cite Part 594, which is one sanctions program (Global Terrorism Sanctions). [BSA-05](#bsa-05-ofac-screening-and-holds) relies on Part 501's cross-program reporting and licensing rules. The 50% rule comes from OFAC guidance, not regulation.
- **SAR decision vs. filing clock.** Patrick asked for a SAR decision "within 30 days of detection." If detection means the SAR filing trigger, deciding on day 30 leaves no time to file. This policy sets the decision at 30 days from alert creation ([BSA-06](#bsa-06-transaction-monitoring-and-case-management)). The filing clock then starts no later than the decision-to-file date ([BSA-08](#bsa-08-sar-filing-and-confidentiality)). Confirm with counsel.
- **Guidance-based timelines.** These are supervisory practice, not regulation:
  - the 90-day continuing-SAR cadence;
  - the 14-day 314(a) response and its 12/6-month lookbacks (set in FinCEN's requests);
  - 12–18 month risk-assessment and testing cycles;
  - 15th-of-month MI consolidation.

  Monitor FinCEN's AML/CFT program rulemaking under AMLA 2020; if a final rule mandates a risk-assessment process, re-map [BSA-02](#bsa-02-enterprise-risk-assessment).
- **Internal SLAs assumed where notes were silent.** These defaults need confirmation:
  - CIP resolution: 30 days.
  - EDD and PEP disposition: 1 business day.
  - Event-driven CDD refresh: 10 business days.
  - CDD refresh by tier: High 12 / Medium 24 / Low 36 months.
  - Finding response: 30 days.
  - Full-base OFAC rescreen: 24 hours.
  - SAR disclosure-request notification: 2 business days.
- **Product inventory.** The policy assumes the Credit Union offers no foreign correspondent or private banking accounts, holds no foreign accounts (FBAR nil expected), and rarely ships currency cross-border (CMIR rare). Confirm against the product catalog.
- **BSA screening vendor.** An earlier OFAC draft named a KYC/sanctions vendor (Persona). The current vendor, its BSA responsibility split, and its efficacy-testing approach must be confirmed for [BSA-18](#bsa-18-prepaid-access-and-third-party-programs) and [BSA-14](#bsa-14-independent-testing).
- **Charter.** The policy assumes a federally insured credit union; whether it is federally or state chartered is not stated. State BSA or licensing overlays, if any, are not covered.
- **Dates.** The effective date is set to the generation date pending Board approval; next review is 12 months later.
