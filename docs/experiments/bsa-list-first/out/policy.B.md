---
title: BSA Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer (BSA Officer)
version: 1.0
effective: 2027-01-01
next_review: 2028-01-01
approvers:
  - Patrick Wilson, Chief Compliance Officer
  - Board of Directors, Pynthia Credit Union
tags: [Compliance, BSA, AML, CFT, OFAC, CIP, CDD, Beneficial Ownership, SAR, CTR, PEP]
---

# BSA Policy

## General Policy Statement

Pynthia Credit Union is a federally insured credit union. It maintains one written, risk-based, Board-approved BSA/AML/CFT/OFAC program that meets 12 CFR §748.2, 31 CFR Chapter X, and the OFAC regulations in 31 CFR Chapter V. The program applies to all members, accounts, transactions, channels, and third parties. It replaces the separate AML/CFT, OFAC, and Customer Due Diligence programs.

The program works as follows:
- It verifies who members are and understands why they hold their relationships.
- It applies enhanced due diligence where risk warrants.
- It screens against sanctions and PEP data.
- It detects suspicious activity and reports suspicious and reportable activity on time.
- It keeps required records and escalates breaches.

Pynthia does not open an account or release a transaction while identity is unverified or a sanctions match is unresolved. Regulatory deadlines are hard limits, and internal SLAs are set earlier than those limits. "BD" means business day.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Board approval of program | Annual Board cycle opens → `governance.board_cycle.opened` | ≤ 12 months after prior approval | Board resolution recorded in minutes | [BSA-01](#bsa-01-governance-delegation) |
| Interim program review | Material change flagged → `policy.material_change.flagged` | 30 days | Interim review and approval | [BSA-01](#bsa-01-governance-delegation) |
| Enterprise risk assessment | Assessment task opens → `task.opened` | 12 months target; 18 months max | Board-reported risk assessment | [BSA-02](#bsa-02-enterprise-bsa-risk-assessment) |
| Identity verification | Application submitted → `member.application.submitted` | Before account activation | CIP record and verification result | [BSA-03](#bsa-03-customer-identification-program) |
| Beneficial ownership | Legal-entity onboarding → `entity.created` | Before account opening | BO certification | [BSA-04](#bsa-04-customer-due-diligence-edd-beneficial-ownership) |
| CDD refresh | Refresh task opens → `task.opened` | High 12 / Med 24 / Low 36 months | Refreshed CDD profile | [BSA-04](#bsa-04-customer-due-diligence-edd-beneficial-ownership) |
| PEP EDD | PEP confirmed → `pep.designated` | Before activation (high-risk PEP) | PEP EDD file with senior approval | [BSA-05](#bsa-05-pep-screening-edd) |
| High-risk category EDD refresh | Refresh task opens → `task.opened` | ≥ every 12 months | Category checklist and site visit | [BSA-06](#bsa-06-high-risk-member-categories) |
| Sanctions potential match | Screen returns potential match → `ofac.screened` | Immediate hold; adjudicate 1 BD | Adjudication record | [BSA-07](#bsa-07-ofac-screening-blocking-reporting) |
| Blocked or rejected report | Block or reject → `ofac.blocked` / `ofac.rejected` | 10 BD | OFAC ORS report | [BSA-07](#bsa-07-ofac-screening-blocking-reporting) |
| Unblocking or transfer report | Property released → `ofac.hold.released` | 10 BD | OFAC ORS report | [BSA-07](#bsa-07-ofac-screening-blocking-reporting) |
| Annual blocked property report | Annual report task opens → `task.opened` | Sept 30 (as of June 30) | Annual Report of Blocked Property | [BSA-07](#bsa-07-ofac-screening-blocking-reporting) |
| Alert triage | Rule or model fires → `bsa_alert.created` | 2 BD | Triage disposition | [BSA-08](#bsa-08-transaction-monitoring-case-management) |
| SAR or no-SAR decision | Alert generated → `bsa_alert.created` | 30 days | Decision memo | [BSA-08](#bsa-08-transaction-monitoring-case-management) |
| SAR filing | Determination to file → `sar.decision_file` | 30 days; 60 days max if no suspect | FinCEN SAR | [BSA-09](#bsa-09-sar-filing-confidentiality) |
| Continuing SAR | Prior SAR filed → `sar.filed` | 120 days after prior filing | Continuing SAR | [BSA-09](#bsa-09-sar-filing-confidentiality) |
| SAR subpoena or request | Request received → `sar.disclosure_request.received` | Decline immediately; notify FinCEN and NCUA in 2 BD | Declination record | [BSA-09](#bsa-09-sar-filing-confidentiality) |
| CTR | Aggregated cash > $10,000 → `ctr.threshold.reached` | 15 days | FinCEN CTR | [BSA-10](#bsa-10-ctr-filing-exemptions) |
| Designation of Exempt Person | Exemption designated → `ctr.exemption.designated` | 30 days after first exempted transaction | FinCEN DOEP | [BSA-10](#bsa-10-ctr-filing-exemptions) |
| Exemption eligibility review | Review task opens → `task.opened` | Annually | Exemption review file | [BSA-10](#bsa-10-ctr-filing-exemptions) |
| Monetary instrument log consolidation | Monthly task opens → `task.opened` | 15th of following month | Central log | [BSA-11](#bsa-11-monetary-instrument-log) |
| Wire Travel Rule | Wire ≥ $3,000 created → `wire_transfer.created` | Before release | Complete transmittal order | [BSA-12](#bsa-12-funds-transfer-records-travel-rule) |
| CMIR, outbound or accompanying | Reportable shipment → `cmir.reportable.identified` | At departure, mailing, or shipping | FinCEN Form 105 | [BSA-13](#bsa-13-cmir-cross-border-currency) |
| CMIR, receipt | Unreported inbound receipt → `cash.shipment.received` | 15 days after receipt | FinCEN Form 105 | [BSA-13](#bsa-13-cmir-cross-border-currency) |
| FBAR | Annual filing task opens → `task.opened` | April 15 (auto-extension Oct 15) | FinCEN Form 114 | [BSA-14](#bsa-14-fbar) |
| 314(a) request | Request posted → `regulator.request.received` | 14 days, or as request states | SISS match response | [BSA-15](#bsa-15-fincen-information-sharing) |
| 314(b) notice | Notice nearing expiry → `attestation.recorded` | Before 1-year expiry | FinCEN 314(b) notice | [BSA-15](#bsa-15-fincen-information-sharing) |
| Special measure or GTO | Order received → `regulatory.correspondence.received` | Circulate 1 BD; implement by order date | Impact analysis and implementation record | [BSA-16](#bsa-16-special-measures-gtos) |
| BSA vendor review | Review task opens → `task.opened` | 12 months | Vendor review and efficacy results | [BSA-17](#bsa-17-prepaid-access-third-parties) |
| Breach escalation | One-click report → `escalation.created` | Acknowledge 1 BD; action plan 5 BD | Action plan | [BSA-18](#bsa-18-escalation-pathway) |
| New-hire training | Hire → `employee.hired` | 30 days | Completion record | [BSA-19](#bsa-19-training) |
| Annual training | Cycle opens → `training.annual_cycle.opened` | Policy anniversary | Completion record | [BSA-19](#bsa-19-training) |
| Independent test | Test cycle opens → `audit.plan_cycle.opened` | 12 months target; 18 months max | Independent test report | [BSA-20](#bsa-20-independent-testing) |
| Retention clock | Record created or account closed → `record.created` / `account.closed` | At event | Retention class and anchor | [BSA-21](#bsa-21-bsa-record-retention) |

---

## BSA-01 — Governance & Delegation {#bsa-01-governance-delegation}

**WHY (Reg cite):** A federally insured credit union must keep administering a written BSA program that the Board approves and records in its minutes. The program must provide internal controls, independent testing, a designated individual responsible for daily compliance, and training. See [12 CFR §748.2(b)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(b)(1)) and [12 CFR §748.2(c)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)). That program also satisfies the AML-program requirement of [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210).

**SYSTEM BEHAVIOR:**
- **Board approval.** The Board approves this written program at least every 12 months, and the approval is recorded in Board minutes.
- **BSA Officer.** The Board designates the BSA Officer, currently the Chief Compliance Officer, and gives that person the authority and resources to administer the program.
- **RACI registry.** The registry assigns an accountable owner to every BSA-xx control. Required participants are Compliance, BSA Operations, Vendor Management, Payments Operations, HR, and Internal Audit.
- **Segregation of duties.** The registry enforces it: the analyst who dispositions an alert cannot approve the resulting SAR decision, and no one may approve their own CTR exemption or OFAC release.
- **Interim review.** A material change starts an interim review that must be completed and approved within 30 days. Material changes are:
  - a new product, channel, partner, or geography;
  - a change in law;
  - an exam or audit finding;
  - a change of BSA Officer.
- **Monthly Board pack.** The BSA Officer delivers a monthly Board pack. SAR content in the pack is governed by [BSA-09](#bsa-09-sar-filing-confidentiality).
- **Access.** Only the BSA Officer can edit the program document and RACI registry. The Board, the Supervisory Committee, and examiners have read access.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Annual Board approval cycle opens (`governance.board_cycle.opened`) | Program version (`policy.document_version`), change summary (`policy.change_summary`), authority statement (`governance.authority_statement`), RACI registry (`governance.raci_registry`) | Board resolution approving the program, recorded in minutes (`governance.policy.approved`, `board.minutes.recorded`); minutes reference stored (`policy.minutes_reference`, `policy.board_approved_at`) | ≤ 12 months after prior approval (enforced by `governance.policy_review_due`) |
| Board designates or replaces the BSA Officer (`governance.bsa_officer.designated`) | Officer identity (`governance.bsa_officer_id`), Board resolution (`board.resolution_id`) | Designation recorded and RACI updated (`governance.designation.recorded`, `compliance.role_register.updated`) | At each annual approval and before the next Board meeting after a vacancy |
| Material change identified (`policy.material_change.flagged`) | Change description (`policy.change_description`), materiality threshold (`policy.materiality_threshold`) | Interim review completed and Board-approved (`policy.review.completed`, `governance.policy.approved`) | 30 days (enforced by `policy.review_due_at`) |
| BSA role assigned or changed (`compliance.role.assigned`) | RACI registry (`governance.raci_registry`), SoD result (`sod.check_result`), user role (`user.role`) | RACI registry updated (`compliance.role_register.updated`); conflict blocked and logged (`sod.conflict.detected`) | Before the role's system access is granted |
| Monthly Board pack due (`task.opened`, `task.type` = `report`) | BSA metrics (`reporting.bsa_metrics`), OFAC metrics (`reporting.ofac_metrics`), training metrics (`reporting.training_metrics`) | Board pack delivered (`reporting.board_pack.submitted`) | Monthly (enforced by `reporting.board_pack_due`) |

**ALERTS/METRICS:**
- Alert at 30 days before program approval lapses. Target: zero lapses.
- Track interim reviews open longer than 30 days.
- Track SoD conflicts detected versus approved compensating controls.
- Target: 100% of monthly Board packs delivered on time.

---

## BSA-02 — Enterprise BSA Risk Assessment {#bsa-02-enterprise-bsa-risk-assessment}

**WHY (Reg cite):** Internal controls must be designed for the institution's money-laundering, terrorist-financing, and sanctions risk ([12 CFR §748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1))). The AML program must be risk-based ([31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210)). The risk assessment is the evidence that the controls fit the risk.

**SYSTEM BEHAVIOR:**
- **Risk catalog.** Compliance maintains a catalog of products, partners, channels, and geographies. Each entry carries:
  - an inherent score;
  - its mitigating controls (BSA-xx IDs);
  - a residual rating.
- **OFAC and products.** The OFAC risk assessment and the product and service analysis are part of the same document, not separate artifacts.
- **Cadence.** The full assessment is refreshed every 12 months, with a hard limit of 18 months, and reported to the Board.
- **New products and partners.** A product or partner cannot launch until its product risk assessment is complete.
- **Other material changes.** These trigger reassessment before the next Board meeting.
- **EDD trigger matrix.** The published assessment sets the residual-risk thresholds that drive EDD triggers in [BSA-04](#bsa-04-customer-due-diligence-edd-beneficial-ownership).
- **Access.** Only the BSA Officer can edit the catalog. Product owners can propose entries.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Scheduled assessment task opens (`task.opened`, `task.type` = `assessment`) | Inherent scores (`risk.inherent_score`), likelihood and impact (`risk.likelihood_score`, `risk.impact_score`), geography factors (`risk.geography_factors`), partner dependency (`risk.partner_dependency`) | Assessment with residual ratings (`risk.residual_rating`), reported to Board (`risk.assessment.completed`, `risk.assessment.published`) | 12 months target, 18 months max (enforced by `risk.assessment_due_at`) |
| New product, channel, or partner proposed (`product.change.proposed`) | Product terms (`product.terms`), data flows (`product.data_flows`), partner dependency (`risk.partner_dependency`) | Product risk assessment; launch gate cleared (`risk.product_assessment.completed`) | Before launch (enforced by `risk.product_assessment_due_at`) |
| Other material change declared (`strategy.material_change.declared`) | Candidate risk profile (`risk.candidate_profile`), geography factors (`risk.geography_factors`) | Reassessment (`risk.assessment.completed`) | Before next Board meeting (enforced by `risk.reassessment_due_at`) |
| Assessment published (`risk.assessment.published`) | Residual ratings (`risk.residual_rating`), member risk tiers (`cdd.risk_tier`) | EDD trigger matrix version published (`risk_scale.version.published`, `risk_scale.definition`) | Same BD as publication |

**ALERTS/METRICS:**
- Alert at 60 days before the 18-month limit.
- Target: zero launches without a completed product risk assessment.
- Track catalog entries with no mapped mitigating control. Target: zero.

---

## BSA-03 — Customer Identification Program {#bsa-03-customer-identification-program}

**WHY (Reg cite):** Every federally insured credit union must run a written CIP as part of its BSA program ([12 CFR §748.2(b)(2)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(b)(2))). The CIP requirements are:
- identifying information obtained before opening ([31 CFR §1020.220(a)(2)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(2)));
- risk-based verification ([§1020.220(a)(2)(ii)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(2)(ii)));
- recordkeeping ([§1020.220(a)(3)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(3)));
- government-list comparison ([§1020.220(a)(4)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(4)));
- notice ([§1020.220(a)(5)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(5)));
- optional reliance on another institution ([§1020.220(a)(6)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(6))).

**SYSTEM BEHAVIOR:**
- **Information required before opening.**
  - Individuals: legal name, date of birth, and address. The address is a residential or business street address; if the person has none, an APO/FPO box or the street address of next of kin or another contact.
  - Entities: legal name and principal place of business or local office address.
  - ID number for U.S. persons: TIN.
  - ID number for non-U.S. persons: TIN, passport number and country of issuance, alien ID number, or the number and country of another government-issued photo document.
  - A foreign business with no ID number provides alternative government-issued documentation certifying that it exists.
- **Verification methods.** Verification is documentary (unexpired government photo ID; formation documents for entities), non-documentary (consumer reporting agency, public database, references), or both.
- **When non-documentary methods are required.** They are required when:
  - the person cannot present unexpired photo ID;
  - staff are unfamiliar with the document;
  - the account is opened without documents;
  - the member is not present in person;
  - other factors raise risk.
- **Non-individuals.** If neither method verifies a non-individual, Pynthia obtains and verifies information on individuals with authority or control over the account, including signatories.
- **Activation gate.** The account stays `pending` and cannot be activated until verification passes. This includes a non-individual that has applied for but not received a TIN: it can be opened in a restricted state but not activated until the TIN is received.
- **Credit card exception.** For credit card accounts, identifying information may come from a third-party source before credit is extended.
- **Failed verification.** If Pynthia cannot form a reasonable belief that it knows the person's true identity, the account is not opened, or is closed, and the case is evaluated for a SAR under [BSA-08](#bsa-08-transaction-monitoring-case-management).
- **Existing members.** An existing member whose identity was previously verified and who is reasonably believed to be the same person is not re-verified.
- **Notice.** The CIP notice is shown before opening in every channel.
- **Government lists.** Section 326 list comparison is satisfied by the sanctions screening in [BSA-07](#bsa-07-ofac-screening-blocking-reporting), which runs before activation. Pynthia follows all Federal directives issued about such lists.
- **Reliance on another institution.** Reliance is permitted only if all of the following hold:
  - the reliance is reasonable;
  - the other institution is subject to an AML-program rule and a Federal functional regulator;
  - the other institution certifies annually by contract.
- **Other duties unaffected.** CIP does not relieve any other Chapter X obligation.
- **Access.** Only the BSA Officer and designated BSA analysts can override a provider "deny" result, and every override requires a written rationale.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Applicant submits an application (`member.application.submitted`) | Name (`entity.name`), DOB (`entity.date_of_birth`), address (`entity.address`), ID number (`entity.tin`), person/entity type (`entity.type`), jurisdiction (`entity.jurisdiction`) | Member record and verification request (`entity.created`, `verification.created`) | Before account opening |
| CIP notice presented (`disclosure.account_opening.delivered`) | Notice template (`disclosure.template_id`), channel (`account.opening_channel`) | Notice delivery record (`disclosure.account_opening.delivered`) | Before account opening |
| Provider returns a result (`verification.provider_result_identity.verified`) | Provider result (`verification.provider_result`), identity and document checks (`provider_result.identity.verified`, `provider_result.document.verified`), match status (`verification.match_status`), trust level (`verification.trust_level`) | Verification decision (`verification.approved` or `verification.denied`); account activated on pass (`account.opened`, `entity.activated`) | Before account activation |
| Non-documentary or alternate path needed (`verification.alt_path.started`) | Path availability (`verification.alt_path_available`), method (`verification.type`), control-person identity for entities (`cdd.control_person`) | Verification decision (`verification.approved` or `verification.denied`) | Before account activation |
| Identity cannot be verified (`verification.denied`) | Member ID (`entity.id`), match status (`verification.match_status`), account status (`account.status`) | Account not opened or closed (`account.closed`); SAR evaluation case (`case.opened`) | Before any funds are released |
| Annual certification due from relied-upon institution (`attestation.recorded`) | Contract (`vendor.contract_id`), certification request (`vendor.attestation_request`) | Reliance continued or suspended (`vendor.review.completed`) | Annually (enforced by `vendor.annual_review_due_at`) |

**ALERTS/METRICS:**
- Target: zero accounts activated with `verification.status` ≠ approved.
- Track the provider deny rate and the override rate. Every override must carry a rationale.
- Track restricted TIN-applied-for accounts older than 30 days.

---

## BSA-04 — Customer Due Diligence, EDD & Beneficial Ownership {#bsa-04-customer-due-diligence-edd-beneficial-ownership}

**WHY (Reg cite):** Pynthia must identify and verify the beneficial owners of legal-entity members at account opening ([31 CFR §1010.230](https://www.ecfr.gov/current/title-31/section-1010.230)). It must also run risk-based ongoing CDD ([31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210)). Ongoing CDD means understanding the nature and purpose of each relationship, building a risk profile, monitoring, and updating member and beneficial-owner information on a risk basis.

**SYSTEM BEHAVIOR:**
- **Profile at onboarding.** Each member gets a CDD profile before activation: expected activity, source of funds, industry code, and a risk tier from the [BSA-02](#bsa-02-enterprise-bsa-risk-assessment) matrix.
- **Beneficial owners.** For each new legal-entity account (corporation, LLC, other Secretary-of-State-filed entity, general partnership, or similar foreign entity), the person opening it certifies:
  - every individual owning 25% or more, directly or indirectly;
  - exactly one control person.
- **BO checks.** Each beneficial owner goes through CIP-equivalent verification, OFAC screening, and PEP screening before opening.
- **Ownership chains.** If a trust owns 25% or more, the trustee is recorded as the beneficial owner. If an entity owns 25% or more, the ownership chain is traced to the natural persons.
- **Exclusions and exemptions.** Legal-entity exclusions and product exemptions in §1010.230 are recorded with their basis. An exemption does not apply to a transaction account that pays or receives third-party payments, or where a cash refund is possible.
- **EDD.** An EDD trigger opens an EDD file with a category playbook, source of wealth, and senior approval.
  - At onboarding, EDD must be completed before activation.
  - For existing members, EDD is opened within 1 BD and completed within 10 BD.
- **Refreshes.** Profiles refresh on a schedule by tier. They also refresh on events: an ownership change, unexplained activity, or new adverse information.
- **Access.** Beneficial-ownership data is need-to-know. EDD approval is restricted to the BSA Officer or a delegated senior compliance officer.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Legal-entity application received (`entity.created`) | Owners ≥ 25% (`entity.owners`), control person (`cdd.control_person`), each BO's name, DOB, address, and ID number (`entity.name`, `entity.date_of_birth`, `entity.address`, `entity.tin`) | Certified BO record (`cdd.bo.certified`); BOs routed to OFAC and PEP screening (`ofac.screened`, `pep.screened`) | Before account opening |
| Identity verified (`verification.approved`) | Expected activity (`cdd.expected_activity`), source of funds (`cdd.source_of_funds`), industry code (`cdd.industry_code`) | Risk-rated CDD profile with tier (`cdd.profile.created`, `cdd.risk_tier`) | Before account activation |
| EDD trigger fires (`risk.trigger_edd`) | Risk tier (`cdd.risk_tier`), category playbook (`edd.category_checklist`), source of wealth (`edd.source_of_wealth`), approver (`edd.approver_id`) | EDD file opened and approved (`edd.opened`, `edd.completed`, `edd.approver_id`) | Onboarding: before activation. Existing member: open 1 BD, complete 10 BD |
| Scheduled refresh due (`task.opened`, `task.type` = `refresh`) | Current profile (`cdd.profile`), tier (`cdd.risk_tier`), owners (`entity.owners`) | Refreshed profile (`cdd.profile.refreshed`) | High 12 / Med 24 / Low 36 months (enforced by `cdd.refresh_timer`) |
| Ownership change or unexplained activity detected (`entity.owner.added`, `entity.updated`) | Owners (`entity.owners`), control person (`cdd.control_person`), expected activity (`cdd.expected_activity`) | BO re-certification and profile refresh (`cdd.bo.certified`, `cdd.profile.refreshed`) | 30 days |

**ALERTS/METRICS:**
- Target: zero legal-entity accounts opened without `cdd.bo.certified`.
- Track the percentage of refreshes completed on time by tier.
- Track EDD files older than 10 BD.
- Track the tier distribution month over month.

---

## BSA-05 — PEP Screening & EDD {#bsa-05-pep-screening-edd}

**WHY (Reg cite):** Risk-based CDD requires enhanced scrutiny of higher-risk relationships ([31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210)). Private banking accounts for senior foreign political figures require enhanced scrutiny designed to detect proceeds of foreign corruption ([31 CFR §1010.620(c)](https://www.ecfr.gov/current/title-31/section-1010.620#p-1010.620(c))). Consistent with FFIEC BSA/AML Examination Manual guidance, PEP status alone is not a prohibition.

**SYSTEM BEHAVIOR:**
- **Who is screened.** Applicants, beneficial owners, and authorized signers are screened against PEP data at onboarding and at each CDD or EDD refresh.
- **Hits.** A hit is adjudicated within 1 BD. A confirmed PEP is designated, and the relationship moves to EDD covering:
  - source of wealth and source of funds;
  - purpose and expected activity;
  - country corruption risk;
  - senior approval (BSA Officer).
- **Monitoring and refresh.** Confirmed PEPs move to the high-risk monitoring tier. EDD for a high-risk PEP must be complete before activation. PEP relationships are refreshed at least annually.
- **Not alone a reason to decline or file.** A PEP designation alone does not justify declining the member or filing a SAR.
- **Access.** Only BSA analysts can disposition PEP hits. Only the BSA Officer can approve PEP onboarding.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Party submitted for screening at onboarding or refresh (`pep.screened`) | Name (`entity.name`), DOB (`entity.date_of_birth`), jurisdiction (`entity.jurisdiction`), party role (`pep_status.subject_role`) | Screening result stored (`verification.pep`); potential match raised (`pep.hit`) | Before account activation |
| Potential PEP match (`pep.hit`) | PEP status data (`pep_status.status`), role (`pep_status.subject_role`) | Confirmed designation (`pep.designated`) or cleared; PEP EDD opened (`edd.pep.opened`) | 1 BD |
| PEP EDD opened (`edd.pep.opened`) | Source of wealth (`edd.source_of_wealth`), source of funds (`cdd.source_of_funds`), expected activity (`cdd.expected_activity`), approver (`edd.approver_id`) | Approved PEP EDD and high-risk tier applied (`edd.pep.completed`, `cdd.risk_tier`) | Before activation for high-risk PEPs; otherwise 10 BD |
| PEP refresh scheduled (`pep.refresh.scheduled`) | PEP status (`pep_status.status`), current profile (`cdd.profile`) | Refresh completed (`pep.refresh.completed`) | ≥ every 12 months (enforced by `edd.refresh_timer`) |

**ALERTS/METRICS:**
- Track PEP hits older than 1 BD.
- Target: zero high-risk PEPs active without `edd.pep.completed`.
- Track the PEP refresh on-time rate.
- Track the false-positive rate by screening source.

---

## BSA-06 — High-Risk Member Categories {#bsa-06-high-risk-member-categories}

**WHY (Reg cite):** MSBs must register with FinCEN and renew every two years ([31 CFR §1022.380](https://www.ecfr.gov/current/title-31/section-1022.380)). Foreign correspondent accounts require due diligence ([31 CFR §1010.610](https://www.ecfr.gov/current/title-31/section-1010.610)), as do private banking accounts ([31 CFR §1010.620](https://www.ecfr.gov/current/title-31/section-1010.620)). Correspondent accounts for foreign shell banks are prohibited ([31 CFR §1010.630](https://www.ecfr.gov/current/title-31/section-1010.630)).

**SYSTEM BEHAVIOR:**
- **Category assignment.** A member is placed in a high-risk category at onboarding or reclassification. Categories are MSB, cash-intensive business, NGO or charity, professional-service provider, foreign correspondent, and private banking (minimum $1,000,000 with a designated relationship manager).
- **Category checklist.** Each category has its own EDD checklist.
- **MSBs.** Before activation, Pynthia must verify:
  - FinCEN registration (or exemption), using FinCEN's MSB Registrant Search;
  - state licenses;
  - agent status.
  If registration or licensing fails, the account is not opened.
- **Site visits.** These are captured where the checklist requires them.
- **Refresh.** Category EDD is refreshed at least annually, including a re-check of MSB registration and licenses.
- **Correspondent and private banking.** Pynthia does not open foreign correspondent or private banking accounts until the Board approves category procedures that meet §§1010.610 and 1010.620.
- **Shell banks.** Correspondent accounts for foreign shell banks are never opened.
- **Access.** Only the BSA Officer can approve category onboarding.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Member placed in a high-risk category (`risk.category.assigned`) | Industry code (`cdd.industry_code`), category checklist (`edd.category_checklist`) | Category EDD file opened (`edd.opened`) | Before account activation |
| MSB due diligence performed (`edd.opened`) | FinCEN registration number (`edd.msb_registration_number`), state license and agent evidence (`edd.category_checklist`), approver (`edd.approver_id`) | Category approval (`edd.category.approved`) or decline (`verification.denied`) | Before account activation |
| Site visit performed (`edd.site_visit.completed`) | Site visit report (`edd.site_visit_report`) | Site visit logged to EDD file (`edd.site_visit.logged`) | Before activation where required; at each annual refresh |
| Annual category refresh due (`task.opened`, `task.type` = `refresh`) | Checklist (`edd.category_checklist`), registration number (`edd.msb_registration_number`) | Refreshed EDD (`edd.refresh.completed`) | ≥ every 12 months (enforced by `edd.refresh_timer`) |

**ALERTS/METRICS:**
- Alert at 30 days before any category refresh is due.
- Target: zero MSBs active with a lapsed FinCEN registration.
- Track the count of category members by category.

---

## BSA-07 — OFAC Screening, Blocking & Reporting {#bsa-07-ofac-screening-blocking-reporting}

**WHY (Reg cite):**
- Holders of blocked property must report it initially, annually, and on unblocking ([31 CFR §501.603](https://www.ecfr.gov/current/title-31/section-501.603)).
- Rejected transactions must be reported ([31 CFR §501.604](https://www.ecfr.gov/current/title-31/section-501.604)).
- Litigation affecting blocked property must be notified to OFAC ([31 CFR §501.605](https://www.ecfr.gov/current/title-31/section-501.605)).
- Program-specific blocking obligations apply, including the Global Terrorism Sanctions Regulations ([31 CFR Part 594](https://www.ecfr.gov/current/title-31/part-594)).
- CIP requires comparison against government lists ([31 CFR §1020.220(a)(4)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(4))).

**SYSTEM BEHAVIOR:**
- **What is screened, and when.** All of these are screened against current OFAC lists, with the list version recorded:
  - members, joint owners, beneficial owners, signers, and loan parties, at onboarding;
  - counterparties, wire and IAT parties, and payments, before execution.
- **50% rule.** Entities owned 50% or more, in aggregate, by blocked persons are treated as blocked.
- **List updates.** A list update triggers a rescreen of the member base within 1 BD.
- **Potential matches.** A potential match places an immediate hold and is adjudicated within 1 BD. False positives are cleared with a documented rationale. Confirmed or unresolvable matches are escalated, with a call to the OFAC hotline where needed.
- **Blocking.** Blocked funds move to a segregated, interest-bearing blocked account at a commercially reasonable rate. Only OFAC-authorized debits and normal service charges are allowed, and set-off is prohibited.
- **Rejecting.** Prohibited transactions that are not blockable are rejected.
- **Reporting.** Reports go electronically through the OFAC Reporting System, and Pynthia keeps a copy of every report.
  - Annual reports list each blocked asset held in an omnibus account separately.
  - A non-ORS filing method needs written OFAC approval.
- **Reporting responsibility.** Pynthia is responsible for reporting any blocked property it holds, transfers, or releases. This includes funds retained under §596.504(b). Another party's report does not excuse Pynthia's own report unless Pynthia actually knows that report was filed.
- **When no unblocking report is needed.**
  - Authorized service-charge debits.
  - Transfers between Pynthia's own blocked accounts.
  - Releases explicitly authorized by a license that requires no separate report.
  - Releases following removal of the person from the SDN List.
- **Licenses and litigation.** Licenses are stored with the blocked-property record. Litigation that may affect blocked property is reported to OFAC under §501.605.
- **Access.** Only BSA analysts can disposition holds. Only the BSA Officer can release blocked property.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Member, party, or payment presented (`member.application.submitted`, `loan_party.added`, `wire_transfer.created`, `ach_transfer.created`) | Name and address (`entity.name`, `entity.address`), jurisdiction (`entity.jurisdiction`), ownership (`entity.owners`), wire parties (`wire_transfer.originator`, `wire_transfer.beneficiary`), ACH parties (`ach_transfer.originator`, `ach_transfer.counterparty`), list version (`ofac.list_version`) | Screening result recorded (`ofac.screened`, `loan_party.ofac.screened`, `ach_transfer.control_results`); payment control result stored (`wire_transfer.control_results`) | Before activation; before execution |
| Screen returns a potential match (`ofac.screened`) | Match score (`ofac_result.match_score`), match status (`ofac_result.match_status`), matched lists (`ofac_result.matched_lists`) | Hold placed (`ofac.hold.placed`); cleared with rationale (`ofac.cleared`) or escalated (`ofac.escalated`) | Hold immediate; adjudication 1 BD |
| Match confirmed (`ofac.escalated`) | Hotline record (`ofac.hotline_record`), blocked property (`ofac.blocked_property`), payment instructions (`ofac.payment_instructions`), account type (`account.account_type`) | Property blocked into interest-bearing blocked account (`ofac.blocked`, `account.frozen`), or transaction rejected (`ofac.rejected`, `wire_transfer.rejected`) | Before any funds move |
| Property blocked or transaction rejected (`ofac.blocked`, `ofac.rejected`) | Blocked property (`ofac.blocked_property`), payment instructions (`ofac.payment_instructions`) | ORS report filed and copy retained (`ofac.report.filed`, `filing.ofac`, `filing.filing_id`) | 10 BD (enforced by `ofac.report_timer`) |
| Blocked property unblocked or transferred (`ofac.hold.released`) | License or order (`document.type`), blocked property (`ofac.blocked_property`) | Unblocking report filed unless exempt (`ofac.report.filed`) | 10 BD (enforced by `ofac.report_timer`) |
| Annual blocked property report due (`task.opened`, `task.type` = `report`) | All blocked property held at June 30 (`ofac.blocked_property`) | Annual Report of Blocked Property filed (`ofac.annual_report.filed`) | Sept 30 (enforced by `ofac.annual_report_due`) |
| OFAC list updated (`ofac.list.updated`) | New list version (`ofac.list_version`), member base (`entity.name`, `entity.owners`) | Member base rescreened (`ofac.rescreen.completed`) | 1 BD |

**ALERTS/METRICS:**
- Track holds older than 1 BD.
- Target: zero ORS reports later than 10 BD.
- Track the rescreen completion time after list publication.
- Track the false-positive rate.
- Alert at Sept 1 if the annual report is not yet filed.

---

## BSA-08 — Transaction Monitoring & Case Management {#bsa-08-transaction-monitoring-case-management}

**WHY (Reg cite):** Ongoing monitoring to identify and report suspicious transactions is part of the required AML program ([31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210)). It feeds the SAR obligation in [31 CFR §1020.320(a)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(a)).

**SYSTEM BEHAVIOR:**
- **Alert sources.** Rules and models compare activity to each member's CDD profile and generate alerts. Alerts also come from:
  - employee referrals;
  - law-enforcement inquiries;
  - 314(a) matches;
  - vendor feeds ([BSA-17](#bsa-17-prepaid-access-third-parties)).
- **Triage.** Every alert is triaged within 2 BD: closed with rationale or escalated to a case. A case gathers evidence and ends in a documented SAR or no-SAR decision within 30 days of the alert.
- **SAR clock.** A decision to file starts the filing clock in [BSA-09](#bsa-09-sar-filing-confidentiality). That decision is the point at which Pynthia knows or has reason to suspect.
- **No-SAR decisions.** These are retained with their rationale.
- **Rule changes.** Rule and threshold changes need an independent review before deployment.
- **Access.** Case files are restricted to the BSA Investigations role.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Rule or model fires (`bsa_alert.created`) | Alert type (`bsa_alert.alert_type`), alert details (`bsa_alert.details`), expected activity (`cdd.expected_activity`), risk tier (`cdd.risk_tier`) | Triage disposition (`bsa_alert.triaged`, `bsa_alert.triage_outcome`) | 2 BD (enforced by `bsa_alert.triage_timer`) |
| Alert escalated at triage (`bsa_alert.triaged`) | Case link (`bsa_alert.case_id`), case owner (`case.owner_id`) | Case opened (`case.opened`) | Same BD as triage |
| Investigation complete (`case.investigation_complete`) | Evidence (`case.evidence`), case summary (`case.summary`) | SAR or no-SAR decision with rationale (`sar.decision_file` or `sar.decision_no_file`) | 30 days from alert (enforced by `case.sar_decision_timer`) |
| Monitoring rule change submitted (`rule.change.submitted`) | Rule set (`control_result.rule_set`), independent reviewer (`model.reviewer_id`) | Approved change, effective after review (`model.review.completed`) | Before deployment |

**ALERTS/METRICS:**
- Track triage overdue events (`bsa_alert.triage.overdue`) and SAR decisions overdue (`case.sar_decision.overdue`). Both target zero.
- Track alert-to-case and case-to-SAR conversion rates.
- Track the case aging distribution.

---

## BSA-09 — SAR Filing & Confidentiality {#bsa-09-sar-filing-confidentiality}

**WHY (Reg cite):**
- Federally insured credit unions must report known or suspected crimes and suspicious transactions on FinCEN's SAR and notify the Board ([12 CFR §748.1(d)](https://www.ecfr.gov/current/title-12/section-748.1#p-748.1(d))).
- Reporting thresholds are in [31 CFR §1020.320(a)(2)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(a)(2)).
- Filing deadlines are in [§1020.320(b)(3)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(b)(3)).
- Exceptions are in [§1020.320(c)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(c)).
- Retention is in [§1020.320(d)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(d)).
- Confidentiality is in [§1020.320(e)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(e)) and [31 U.S.C. §5318(g)](https://www.law.cornell.edu/uscode/text/31/5318).

**SYSTEM BEHAVIOR:**
- **When Pynthia files.** Pynthia files a SAR, and may file voluntarily below these thresholds, for:
  - insider abuse involving any amount;
  - suspected crimes of $5,000 or more where a suspect is identified;
  - suspected crimes of $25,000 or more regardless of suspect;
  - transactions of $5,000 or more that involve illicit funds, are designed to evade the BSA, have no apparent lawful purpose, or use Pynthia to facilitate crime.
- **Filing deadline.** The SAR is filed within 30 calendar days of the determination. If no suspect is identified, filing may be delayed up to 30 more days, but never beyond 60 days.
- **Ongoing violations.** Violations needing immediate attention, such as ongoing money laundering or terrorist financing, are reported by phone to law enforcement immediately, in addition to the timely SAR.
- **No SAR needed.** A robbery or burglary already reported to law enforcement does not need a SAR.
- **Continuing activity.** Continuing activity is reviewed every 90 days and filed within 120 days of the prior SAR.
- **Confidentiality.** SARs and any information revealing their existence are confidential.
  - Visibility is limited to the BSA Officer, investigators, and the Board through the summary described below.
  - A subpoena or request for a SAR is declined, citing 31 CFR §1020.320(e) and 31 U.S.C. §5318(g)(2)(A)(i), and FinCEN and NCUA are notified.
- **Permitted disclosures.** Provided no person involved is notified, Pynthia may disclose:
  - to FinCEN, law enforcement, and BSA examiners;
  - the underlying facts and documents;
  - to another institution to prepare a joint SAR;
  - in employment references as permitted by 31 U.S.C. §5318(g)(2)(B).
- **Safe harbor.** Filers and disclosers are protected by the 31 U.S.C. §5318(g)(3) safe harbor.
- **Board summary.** The Board receives a monthly SAR summary. If a director or committee member is a suspect, only non-implicated directors are informed, or only counts are reported.
- **Access.** SAR records are restricted to the BSA Officer and the BSA Investigations role.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Determination to file (`sar.decision_file`) | Narrative (`sar.narrative`), evidence (`case.evidence`), case summary (`case.summary`) | SAR e-filed with BSA ID (`sar.filed`, `filing.sar`, `filing.filing_id`, `filing.filed_at`) | 30 days; up to 60 days only if no suspect (enforced by `sar.filing_timer`) |
| Violation needs immediate attention (`escalation.created`) | Case escalation details (`case.escalation`), facts (`escalation.facts`) | Telephone notice to law enforcement and NCUA logged (`escalation.routed`, `regulator.ncua.notified`) | Immediately (same day), plus timely SAR |
| Prior SAR filed on continuing activity (`sar.filed`) | Prior filing ID (`sar.prior_filing_id`), new evidence (`case.evidence`) | Continuing SAR (`sar.continuing.filed`) | 90-day review; file ≤ 120 days after prior SAR (enforced by `sar.continuing_timer`) |
| Subpoena or request to disclose a SAR (`sar.disclosure_request.received`) | Requester (`disclosure_detail.requester`), request document (`disclosure_detail.request_doc`) | Declination with citation; FinCEN and NCUA notified (`sar.disclosure.declined`, `regulator.ncua.notified`) | Decline immediately; notifications 2 BD |
| SAR filed (`sar.filed`) | SAR count and summary (`reporting.sar_count`) | Board notification (`board.notification.sent`) | Monthly (enforced by `board.notification_due_at`) |

**ALERTS/METRICS:**
- Track SARs filed past day 30 (with suspect) or day 60. Target: zero.
- Track continuing-SAR timers within 15 days of expiry.
- Track SAR records accessed by unauthorized roles. Target: zero.

---

## BSA-10 — CTR Filing & Exemptions {#bsa-10-ctr-filing-exemptions}

**WHY (Reg cite):**
- Each transaction in currency of more than $10,000 must be reported ([31 CFR §1010.311](https://www.ecfr.gov/current/title-31/section-1010.311)).
- Multiple transactions by or for one person in one business day are aggregated ([§1010.313](https://www.ecfr.gov/current/title-31/section-1010.313)).
- CTRs are filed within 15 days and retained for 5 years ([§1010.306(a)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(a))).
- Exempt-person designations follow [31 CFR §1020.315](https://www.ecfr.gov/current/title-31/section-1020.315).

**SYSTEM BEHAVIOR:**
- **Aggregation.** The core system aggregates cash-in and cash-out separately, per person, per business day, across all branches and channels. It flags totals over $10,000.
- **Filing.** CTRs are e-filed within 15 calendar days.
- **Exemptions.**
  - Phase I listed entities and their 51%-owned subsidiaries, and Phase II non-listed businesses and payroll customers, are exempted by filing a DOEP within 30 days after the first exempted transaction.
  - Banks and government entities are exempt without a DOEP.
  - Phase II eligibility requires a transaction account held for 2 months (or a documented risk-based exception), frequent reportable cash activity, and no more than 50% of gross revenue from ineligible activities.
- **Annual review.** Eligibility is reviewed annually. No annual DOEP refiling is required.
- **Revocation.** If a member becomes ineligible, the determination is documented and CTR filing resumes.
- **Ongoing monitoring.** Exempt members remain subject to suspicious-activity monitoring.
- **Missed CTRs.** A missed CTR is filed late on discovery, and a FinCEN backfiling determination is requested.
- **Access.** Exemption designations are restricted to the BSA Officer.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Aggregated cash > $10,000 for one person in one BD (`ctr.threshold.reached`) | Cash-in and cash-out totals (`ctr.cash_in_total`, `ctr.cash_out_total`), person identity (`entity.name`, `entity.address`, `entity.date_of_birth`, `entity.tin`) | CTR e-filed (`ctr.filed`, `filing.ctr`, `filing.filing_id`) | 15 calendar days (enforced by `ctr.filing_timer`) |
| Member designated exempt (`ctr.exemption.designated`) | Exemption basis (`ctr.exemption_basis`), entity type (`entity.type`) | DOEP filed (`ctr.doep.filed`) | 30 days after first exempted transaction |
| Annual eligibility review due (`task.opened`, `task.type` = `review`) | Exemption basis (`ctr.exemption_basis`), cash activity (`ctr.cash_in_total`, `ctr.cash_out_total`) | Review documented; exemption kept or revoked (`ctr.exemption.reviewed`) | Annually (enforced by `ctr.exemption_review_timer`) |
| CTR deadline missed (`ctr.filing.overdue`) | Filing record (`filing.ctr`), cash totals (`ctr.cash_in_total`) | Late CTR filed (`ctr.filed`); backfiling escalation (`escalation.created`) | Immediately on discovery |

**ALERTS/METRICS:**
- Track CTRs filed after day 15. Target: zero.
- Track DOEPs not filed by day 30.
- Track exemption reviews overdue.
- Track exempt members with no reportable activity in 12 months.

---

## BSA-11 — Monetary Instrument Log {#bsa-11-monetary-instrument-log}

**WHY (Reg cite):** Pynthia may not sell a bank check or draft, cashier's check, money order, or traveler's check for $3,000–$10,000 in currency unless it verifies the purchaser and records the purchase. Simultaneous purchases and same-day purchases are aggregated. Records are kept for 5 years. See [31 CFR §1010.415](https://www.ecfr.gov/current/title-31/section-1010.415).

**SYSTEM BEHAVIOR:**
- **Sale gate.** The teller system blocks the sale of any instrument bought with $3,000–$10,000 in currency until the log entry is complete.
- **Aggregation.** Simultaneous purchases totaling $3,000 or more count as one purchase. So do same-day purchases totaling $3,000 or more that any employee knows about. A fee that brings the cash total to $3,000 counts.
- **Members (depositors).** Staff verify accountholder status from a previously verified record or from an ID document that shows name and address. If the identity was never verified, the ID details (for example, issuing state and number) are recorded.
- **Non-members.** Staff verify name and address from such an ID document and record the ID details.
- **Above $10,000.** Purchases over $10,000 in currency go to [BSA-10](#bsa-10-ctr-filing-exemptions).
- **Consolidation.** Branch logs feed the central log monthly. The log is available to the Secretary on request.
- **Access.** Only BSA Operations can edit the central log.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Instrument bought with $3,000–$10,000 in currency, including aggregated same-day purchases (`monetary_instrument.purchased`) | Purchaser name and address (`entity.name`, `entity.address`), account number (`account_number.account_number`), ID details (`mi_central_log.purchaser_id_number`), instrument type (`mi_central_log.instrument_type`), serial number (`monetary_instrument.serial_number`), amount (`mi_central_log.amount`) | Log entry (`mi.log_entry.created`, `monetary_instrument.logged`) | At the time of sale; no sale without it |
| Cash purchase over $10,000 (`monetary_instrument.ctr_band`) | Amount (`mi_central_log.amount`), purchaser identity (`entity.name`) | Routed to CTR aggregation (`ctr.threshold.reached`) | Same BD |
| Monthly consolidation due (`task.opened`, `task.type` = `consolidation`) | Branch log entries (`mi_central_log.amount`, `mi_central_log.instrument_type`) | Central log updated (`mi.central_log.updated`) | By the 15th of the following month (enforced by `mi.consolidation_timer`) |

**ALERTS/METRICS:**
- Target: zero sales in the $3,000–$10,000 band without a log entry, checked by daily reconciliation of teller sales against the log.
- Track consolidation overdue after the 15th.

---

## BSA-12 — Funds Transfer Records & Travel Rule {#bsa-12-funds-transfer-records-travel-rule}

**WHY (Reg cite):**
- Funds transfers of $3,000 or more must be recorded ([31 CFR §1020.410(a)](https://www.ecfr.gov/current/title-31/section-1020.410#p-1020.410(a))).
- Transmittal orders must carry and pass on required information ([31 CFR §1010.410(f)](https://www.ecfr.gov/current/title-31/section-1010.410#p-1010.410(f))).
- Advice or instructions for transfers of more than $10,000 to or from outside the U.S. must be retained ([31 CFR §1010.410(b)–(c)](https://www.ecfr.gov/current/title-31/section-1010.410#p-1010.410(b))).

**SYSTEM BEHAVIOR:**
- **Outgoing transmittal orders of $3,000 or more** carry, and are recorded with:
  - the transmittor's name, account number, and address;
  - the amount and execution date;
  - the recipient institution;
  - recipient name, address, account number, and other identifiers, as received;
  - Pynthia's name and address or numeric identifier.
- **Release gate.** Payments Operations cannot release a wire while any required field is missing.
- **Intermediary role.** When Pynthia acts as intermediary, it passes on everything it received.
- **Incoming wires.** A copy of each incoming payment order of $3,000 or more is retained.
- **Non-established customers.** For a wire ordered by a non-established customer, Pynthia records the orderer's identity, ID document, and TIN, or records that there is none.
- **Cross-border instructions.** Instructions received or given for transfers of more than $10,000 to or from outside the U.S. are retained, including canceled ones where such a record is normally made.
- **Requests for transmittor information.** Pynthia answers another institution's request for transmittor information within a reasonable time and treats information it receives on request as part of the related transmittal order.
- **Exemptions.** Transfers exempt under §1020.410(a)(6) are not subject to these requirements.
- **Access.** Only Payments Operations can edit wire records, and only after an override approved by the BSA Officer.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Outgoing wire ≥ $3,000 created (`wire_transfer.created`) | Transmittor (`originator.name`, `entity.address`, `account_number.account_number`), amount (`wire_transfer.amount`), date (`wire_transfer.created_at`), recipient (`beneficiary.name`, `beneficiary.account_number`, `beneficiary.bank_name`, `beneficiary.routing_number`), instructions (`wire_transfer.purpose`) | Complete transmittal order released (`wire_transfer.submitted`), or blocked as incomplete (`wire_transfer.record.missing`) | Before release |
| Incoming wire ≥ $3,000 received (`wire_transfer.completed`) | Originator data (`wire_transfer.originator`), message ID (`wire_transfer.imad`) | Payment order retained (`wire_transfer.record.retained`) | On receipt |
| Request for transmittor information from another institution or agency (`request.opened`) | Originator data (`wire_transfer.originator`), message ID (`wire_transfer.imad`) | Information provided (`request.completed`) | 5 BD |

**ALERTS/METRICS:**
- Track the count of `wire_transfer.record.missing` by channel. Target: zero releases with missing fields.
- Track the percentage of wires ≥ $3,000 with a retained record.

---

## BSA-13 — CMIR (Cross-Border Currency) {#bsa-13-cmir-cross-border-currency}

**WHY (Reg cite):**
- Physically moving more than $10,000 in currency or monetary instruments at one time into or out of the U.S., or receiving such an unreported amount, must be reported ([31 CFR §1010.340(a)–(b)](https://www.ecfr.gov/current/title-31/section-1010.340#p-1010.340(a))), subject to the exceptions in [§1010.340(c)](https://www.ecfr.gov/current/title-31/section-1010.340#p-1010.340(c)).
- Filing times are in [§1010.306(b)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(b)).

**SYSTEM BEHAVIOR:**
- **Who files.** Pynthia files FinCEN Form 105 when it transports, mails, or ships more than $10,000 at one time across the U.S. border, or causes that to happen. It also files when it receives more than $10,000 from abroad for which no report was filed.
- **When.**
  - Transport, mailing, or shipping: at the time of entry, departure, mailing, or shipping.
  - Receipt: within 15 days after receipt.
- **No report needed** for:
  - shipments Pynthia sends or receives through the postal service or a common carrier;
  - funds transfers through normal banking procedures with no physical movement.
- **One report per shipment.** One complete and truthful report covers a shipment. Pynthia remains liable if no such report is actually filed.
- **Records.** Filing confirmations are stored.
- **Access.** Only the BSA Officer can file.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Reportable outbound or inbound physical movement identified (`cmir.reportable.identified`) | Amount (`cmir_data.amount`), direction (`cmir_data.direction`), counterparty (`cmir_data.counterparty`), manifest (`cmir_data.shipment_manifest`) | Form 105 filed and confirmation stored (`cmir.filed`, `filing.cmir`, `filing.filing_id`) | At entry, departure, mailing, or shipping (enforced by `cmir.filing_timer`) |
| Unreported shipment from abroad received (`cash.shipment.received`) | Amount (`cmir_data.amount`), sender (`cmir_data.counterparty`), form of instruments (`cmir_data.shipment_manifest`) | Form 105 filed and confirmation stored (`cmir.filed`, `filing.filing_id`) | 15 days after receipt (enforced by `cmir.filing_timer`) |

**ALERTS/METRICS:**
- Target: zero inbound receipts without a CMIR decision by day 10.
- Reconcile cross-border shipments to filings quarterly.

---

## BSA-14 — FBAR {#bsa-14-fbar}

**WHY (Reg cite):** A U.S. person with a financial interest in, or signature authority over, foreign financial accounts must report them annually ([31 CFR §1010.350](https://www.ecfr.gov/current/title-31/section-1010.350); [31 U.S.C. §5314](https://www.law.cornell.edu/uscode/text/31/5314); filing under [§1010.306(c)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(c))). Account records are kept under [§1010.420](https://www.ecfr.gov/current/title-31/section-1010.420).

**SYSTEM BEHAVIOR:**
- **Inventory.** Treasury maintains an inventory of every foreign financial account in which Pynthia has a financial interest or signature authority.
- **Filing.** When the aggregate value exceeds $10,000 in the prior calendar year, Pynthia e-files FinCEN Form 114 through the BSA E-Filing System by April 15. The automatic extension to October 15 is a backstop, not the plan. Otherwise a nil determination is recorded.
- **Not reportable:**
  - correspondent or nostro accounts used solely for bank-to-bank settlement;
  - accounts at U.S. military banking facilities.
- **25 or more accounts.** Pynthia reports the count and basic information, and gives account detail on request.
- **Consolidated reporting.** A consolidated report may cover entities that Pynthia owns more than 50%.
- **Employees.** Pynthia employees with signature authority over Pynthia's accounts but no financial interest do not file personally.
- **Access.** Only Treasury can edit the inventory. Only the BSA Officer can file.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Pynthia opens or gains authority over a foreign account (`fbar.account.added`) | Account record (`fbar_data.account_record`), authority type (`fbar_data.authority_type`) | Inventory updated (`fbar.inventory.updated`) | Before month-end |
| Annual FBAR determination due (`task.opened`, `task.type` = `filing`) | Maximum values and account records (`fbar_data.account_record`) | FBAR e-filed (`fbar.filed`, `filing.fbar`) or nil determination (`fbar.nil.determined`) | April 15; automatic extension to Oct 15 (enforced by `fbar.filing_timer`) |

**ALERTS/METRICS:**
- Alert on March 15 if neither a filing nor a nil determination exists.
- Target: zero filings that rely on the extension.

---

## BSA-15 — FinCEN Information Sharing {#bsa-15-fincen-information-sharing}

**WHY (Reg cite):** Section 314(a) requires searching records and reporting matches to FinCEN, with use and confidentiality limits ([31 CFR §1010.520(b)](https://www.ecfr.gov/current/title-31/section-1010.520#p-1010.520(b))). Section 314(b) permits voluntary sharing with safe-harbor conditions ([31 CFR §1010.540(b)](https://www.ecfr.gov/current/title-31/section-1010.540#p-1010.540(b))) and requires SAR filing when shared information raises suspicion ([§1010.540(c)](https://www.ecfr.gov/current/title-31/section-1010.540#p-1010.540(c))).

**SYSTEM BEHAVIOR:**
- **Point of contact.** The BSA Officer is the designated contact. Contact changes are sent to FinCEN promptly.
- **314(a) search.** On each request, BSA Operations promptly searches:
  - current accounts;
  - accounts maintained in the prior 12 months;
  - transactions and funds transfers in the prior 6 months;
  unless the request sets a different scope. Processed checks are not searched for payees.
- **314(a) response.** Matches are reported through SISS within 14 days or as the request states. The search verification document or subject response list is retained.
- **314(a) limits on use.** FinCEN information is used only to:
  - report to FinCEN;
  - decide whether to open or keep an account or engage in a transaction;
  - meet other Chapter X duties.
  It is never the sole basis for a SAR.
- **314(a) confidentiality.** The existence of a request is never disclosed except to FinCEN, the requesting agency, or as needed to comply. Requests are protected under GLBA §501 safeguards. A request does not by itself require closing accounts or reporting future activity, and it is not a §326 list. Responses fall within the RFPA and GLBA exceptions.
- **314(b) notice.** Pynthia shares only while its 314(b) notice is current. The notice is renewed annually.
- **314(b) counterpart and use.** Before sharing, staff verify the counterpart's notice. Shared information is used only to identify and report money laundering or terrorism, make account decisions, or meet Chapter X duties, and is protected under GLBA §501 safeguards. Failing any of these conditions forfeits the safe harbor.
- **Combining 314(a) and 314(b).** Pynthia may share information about a 314(a) subject under 314(b), but never that FinCEN asked about them.
- **Suspicion.** Shared information that raises suspicion opens a case under [BSA-08](#bsa-08-transaction-monitoring-case-management). Terrorist or ongoing activity also triggers an immediate phone notice under [BSA-09](#bsa-09-sar-filing-confidentiality).
- **Access.** 314 records are restricted to users the Board approves.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| 314(a) request posted in SISS (`regulator.request.received`) | Request scope (`fincen314a_data.request_scope`), request details (`regulator.request_detail`) | Search completed; matches reported; verification document retained (`regulator.response.sent`, `filing.fincen_314a`) | 14 days, or as request states (enforced by `regulator.response_due_at`) |
| Point-of-contact details change (`governance.designation.recorded`) | Officer (`governance.bsa_officer_id`), contact details (`regulator.contacts`) | FinCEN contact updated (`regulator.contacts.verified`) | 5 BD |
| 314(b) notice nearing its 1-year expiry (`attestation.recorded`) | Current notice date (`regulator.contacts`) | Renewed 314(b) notice submitted (`attestation.recorded`) | Before expiry; sharing stops at expiry |
| Request to share with another institution under 314(b) (`request.opened`) | Counterpart registration (`fincen314a_data.counterpart_registration`) | Counterpart verified; share or decline logged (`request.completed`) | Before any information is shared |

**ALERTS/METRICS:**
- Track 314(a) responses with less than 3 days left.
- Alert 30 days before the 314(b) notice expires.
- Target: zero shares without counterpart verification.

---

## BSA-16 — Special Measures & GTOs {#bsa-16-special-measures-gtos}

**WHY (Reg cite):** Treasury may impose special measures on jurisdictions, institutions, or transactions of primary money-laundering concern ([31 U.S.C. §5318A](https://www.law.cornell.edu/uscode/text/31/5318A); [31 CFR Part 1010, Subpart F](https://www.ecfr.gov/current/title-31/part-1010/subpart-F)). FinCEN may issue Geographic Targeting Orders ([31 U.S.C. §5326](https://www.law.cornell.edu/uscode/text/31/5326); [31 CFR §1010.370](https://www.ecfr.gov/current/title-31/section-1010.370)). Records an order requires must be kept for the period it sets ([§1010.410(d)](https://www.ecfr.gov/current/title-31/section-1010.410#p-1010.410(d))).

**SYSTEM BEHAVIOR:**
- **Intake.** The BSA Officer owns intake of special measures and GTOs aimed at Pynthia or its sector.
- **Circulation.** Each order is logged, analyzed, and circulated to the affected business lines within 1 BD of receipt.
- **Implementation.** Required recordkeeping, reporting, screening, or prohibitions are implemented by the order's effective date. Screening for prohibited jurisdictions and institutions feeds [BSA-07](#bsa-07-ofac-screening-blocking-reporting) and [BSA-08](#bsa-08-transaction-monitoring-case-management).
- **Records.** Order records are retained under [BSA-21](#bsa-21-bsa-record-retention).
- **Access.** Only the BSA Officer can close an implementation.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Special measure or GTO received (`regulatory.correspondence.received`) | Source order (`regulatory.source_doc`) | Intake logged and assigned to BSA Officer (`regulatory.change.identified`) | Same BD |
| Order logged (`regulatory.change.identified`) | Impact analysis (`regulatory.change_analysis`), change required (`regulatory.change_required`) | Analysis circulated to affected lines (`regulatory.change_analysis.logged`) | 1 BD from receipt (enforced by `regulatory.analysis_due_at`) |
| Analysis circulated (`regulatory.change_analysis.logged`) | Rule or procedure changes (`control_result.rule_set`) | Implementation complete (`regulatory.change_implemented`) | By the order's effective date |

**ALERTS/METRICS:**
- Track orders not circulated within 1 BD.
- Track implementations open within 5 days of the effective date.
- Target: 100% of GTO-required reports filed on time.

---

## BSA-17 — Prepaid Access & Third Parties {#bsa-17-prepaid-access-third-parties}

**WHY (Reg cite):** Pynthia remains accountable for BSA functions that vendors perform, so its internal controls must cover them ([12 CFR §748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1)); [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210)).

**SYSTEM BEHAVIOR:**
- **Scope.** This control covers any vendor that performs CIP, screening, monitoring, or prepaid-program functions. The responsibility split is recorded.
- **Before go-live.** The vendor must have:
  - a due-diligence package covering its AML program, independent test results, system integrity, and screening efficacy;
  - contract clauses giving Pynthia data access for monitoring, audit rights, sanctions compliance, and member confidentiality.
- **Prepaid program limits.** Limits are enforced in the system before launch:
  - load amount and frequency caps;
  - cash access limits;
  - per-member card counts;
  - ATM and POS thresholds;
  - geographic and merchant restrictions.
  Prepaid cards are offered only to members.
- **Real-time alerts.** Critical vendor alerts flow into transaction monitoring in real time.
- **Annual review.** Each vendor is reviewed annually, including the efficacy test results that feed [BSA-20](#bsa-20-independent-testing).
- **Access.** Vendor Management maintains vendor records. The BSA Officer approves any vendor with a BSA role.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Vendor flagged as performing a BSA function (`vendor.bsa_role.flagged`) | Function scope (`vendor.bsa_function_scope`), responsibility split (`vendor.bsa_responsibility_split`), DD package (`vendor_review.dd_package`) | Due diligence approved (`vendor.due_diligence.approved`) | Before go-live |
| Contract submitted (`vendor.contract.submitted`) | Contract terms (`vendor_review.contract_terms`), contract ID (`vendor.contract_id`) | Required clauses verified (`vendor.contract_clauses.verified`) | Before signature |
| Prepaid program limits configured (`eps.card_control.changed`) | Spend controls (`card.spend_controls`) | Limits active (`eps.card_control.applied`) | Before program launch |
| Vendor raises a critical alert (`vendor.critical.alert`) | Alert details (`vendor_alert.alert_details`), impact scope (`vendor_alert.impact_scope`) | Monitoring alert created (`bsa_alert.created`) | Real time; triaged per BSA-08 |
| Annual vendor review due (`task.opened`, `task.type` = `review`) | Efficacy results (`vendor_review.efficacy_results`), SOC report (`vendor.soc_report`) | Review completed (`vendor.review.completed`) | 12 months (enforced by `vendor.annual_review_due_at`) |

**ALERTS/METRICS:**
- Track feed latency from vendor alert to `bsa_alert.created`.
- Track vendor reviews past 12 months. Target: zero.
- Track screening efficacy (missed-match test rate) per vendor.

---

## BSA-18 — Escalation Pathway {#bsa-18-escalation-pathway}

**WHY (Reg cite):** Internal controls and a designated compliance officer must ensure that compliance failures reach someone with authority ([12 CFR §748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1)), [(c)(3)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(3))). Violations needing immediate attention must be reported to authorities immediately ([31 CFR §1020.320(b)(3)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(b)(3))).

**SYSTEM BEHAVIOR:**
- **Reporting.** Any employee can report a BSA, OFAC, or CIP breach or an emerging issue with one click. The report routes immediately to the BSA Officer and General Counsel.
- **Timelines.** The BSA Officer acknowledges within 1 BD and publishes an action plan within 5 BD.
- **Contents of the action plan.**
  - root cause;
  - remediation steps;
  - lookback scope;
  - an assessment of whether NCUA, FinCEN, or OFAC must be notified (for example, CTR backfiling or a voluntary self-disclosure).
- **Required notifications** are made and logged.
- **Access.** Only the BSA Officer and General Counsel can view and close escalations.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee submits an escalation (`escalation.created`) | Reporter (`escalation.reporter_id`), severity (`escalation.severity`), facts (`escalation.facts`), description (`escalation_detail.description`) | Routed to BSA Officer and General Counsel (`escalation.routed`) | Immediately |
| Escalation routed (`escalation.routed`) | Severity (`escalation.severity`) | Acknowledgement (`escalation.acknowledged`) | 1 BD (enforced by `escalation.ack_timer`) |
| Escalation acknowledged (`escalation.acknowledged`) | Regulatory assessment (`escalation_detail.regulatory_assessment`) | Action plan published (`escalation.action_plan.published`) | 5 BD (enforced by `escalation.plan_timer`) |
| Action plan requires regulator notice (`escalation.action_plan.published`) | Regulatory assessment (`escalation_detail.regulatory_assessment`) | NCUA or other regulator notified (`regulator.ncua.notified`) | Per the governing rule |
| Remediation verified (`escalation.action_plan.published`) | Facts and remediation evidence (`escalation.facts`) | Escalation closed (`escalation.closed`) | Per action plan |

**ALERTS/METRICS:**
- Track acknowledgements past 1 BD and plans past 5 BD. Target: zero.
- Track open escalations by severity and age.

---

## BSA-19 — Training {#bsa-19-training}

**WHY (Reg cite):** The program must provide training for appropriate personnel ([12 CFR §748.2(c)(4)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(4))).

**SYSTEM BEHAVIOR:**
- **Assignment.** HR's hire and role-change events assign role-based BSA/OFAC/CIP curricula, including red flags for elder financial exploitation and human trafficking.
- **New hires.** Training must be completed within 30 days of hire.
- **All staff.** Training is repeated annually by the policy anniversary.
- **BSA Officer and staff.** They also complete external training annually.
- **Board and committee members.** They complete a separate curriculum annually, tracked separately.
- **Overdue training.** It escalates to the employee's manager and to the BSA Officer.
- **Access.** HR and Compliance maintain training records. Only Compliance can edit the curricula.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee hired (`employee.hired`) | Hire date (`training.hire_date`), role (`user.role`), role curriculum (`training.role_curriculum`) | Curriculum assigned and completed (`training.role.assigned`, `training.initial.completed`) | 30 days (enforced by `training.newhire_due_at`) |
| Employee changes role (`employee.role.changed`) | New role (`user.role`), role curriculum (`training.role_curriculum`) | Delta curriculum assigned (`training.role.assigned`) | 30 days |
| Annual cycle opens (`training.annual_cycle.opened`) | Assignees (`training.assignee_id`), curriculum version (`curriculum.curriculum_version`) | Training assigned and completed (`training.annual.assigned`, `training.completed`) | Policy anniversary (enforced by `training.annual_due_at`) |
| Board session scheduled (`training.board_session.scheduled`) | Board curriculum (`training.board_curriculum`) | Board and committee completion (`training.board.completed`) | Annually |

**ALERTS/METRICS:**
- Track completion percentage by role.
- Track overdue assignments (`task.overdue`). Target: zero overdue past 15 days.
- Track Board completion separately.

---

## BSA-20 — Independent Testing {#bsa-20-independent-testing}

**WHY (Reg cite):** The program must provide independent testing for compliance ([12 CFR §748.2(c)(2)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(2))).

**SYSTEM BEHAVIOR:**
- **Who tests, and how often.** A qualified party that is independent of the BSA function tests the program every 12–18 months.
- **Scope.** Scope is mapped to control IDs BSA-01 through BSA-21 and SC-02. It includes:
  - transaction testing;
  - SAR quality;
  - monitoring-system and MIS integrity;
  - vendor screening efficacy;
  - status of prior findings.
- **Reporting.** Results go to the Board and the Supervisory Committee.
- **Findings.** Each finding has an owner and a management response due within 30 days. Findings close only after validation evidence is reviewed.
- **Access.** Testers have read-only access to BSA systems. Finding closure requires Internal Audit validation.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Test cycle opens (`audit.plan_cycle.opened`) | Scope mapped to control IDs (`audit.engagement_scope`), independence attestation (`auditor.independence_attestation`) | Engagement started (`audit.engagement.started`) | 12 months target, 18 months max from prior report (enforced by `audit.cycle_timer`) |
| Report issued (`audit.report.issued`) | Finding severity (`finding.severity`) | Findings logged; results delivered to Board and Supervisory Committee (`finding.opened`, `audit.results_delivered_to_board`) | Next Board meeting |
| Finding opened (`finding.opened`) | Owner (`finding.owner`), corrective action (`finding.corrective_action`) | Management response (`finding.management_response.recorded`) | 30 days (enforced by `finding.response_due_at`) |
| Remediation submitted (`finding.corrective_action.logged`) | Remediation and closure evidence (`finding.remediation_evidence`, `finding.closure_evidence`) | Closure validated (`finding.closure.verified`, `finding.closed`) | Agreed remediation date (enforced by `audit.remediation_timer`) |

**ALERTS/METRICS:**
- Alert at 60 days before the 18-month limit.
- Track open findings past their remediation date, by severity.
- Track repeat findings. Target: zero.

---

## BSA-21 — BSA Record Retention {#bsa-21-bsa-record-retention}

**WHY (Reg cite):**
- BSA records are retained for 5 years and must be accessible within a reasonable time ([31 CFR §1010.430](https://www.ecfr.gov/current/title-31/section-1010.430)).
- Class-specific periods are set in:
  - [§1020.220(a)(3)](https://www.ecfr.gov/current/title-31/section-1020.220#p-1020.220(a)(3)) (CIP);
  - [§1010.230(i)](https://www.ecfr.gov/current/title-31/section-1010.230#p-1010.230(i)) (beneficial ownership);
  - [§1010.306(a)(2)](https://www.ecfr.gov/current/title-31/section-1010.306#p-1010.306(a)(2)) (CTR);
  - [§1020.320(d)](https://www.ecfr.gov/current/title-31/section-1020.320#p-1020.320(d)) (SAR);
  - [§1010.415](https://www.ecfr.gov/current/title-31/section-1010.415) (monetary instruments);
  - [§1010.410](https://www.ecfr.gov/current/title-31/section-1010.410) and [§1020.410(a)](https://www.ecfr.gov/current/title-31/section-1020.410#p-1020.410(a)) (credit and transfers);
  - [§1010.420](https://www.ecfr.gov/current/title-31/section-1010.420) (FBAR);
  - [31 CFR §501.601](https://www.ecfr.gov/current/title-31/section-501.601) (OFAC, 10 years).

**SYSTEM BEHAVIOR:**
- **Immutable storage.** Every BSA record is written to immutable (WORM) storage, indexed to the member, account, and filing ID, and retrievable within a reasonable time.
- **Availability.** Records are available on request to FinCEN, NCUA, law enforcement, and, for OFAC records, to OFAC.
- **Written records.** If an ordinary-course record does not exist for a transaction that requires one, staff prepare a written record.
- **Check and instrument copies.** Copies capture front and back. The back is not copied if it is blank or standardized.
- **Retention clock.** Each record gets a retention class and anchor date when it is created. Event-anchored classes are re-anchored when the anchoring event occurs.
- **Disposition.** Legal holds, disposition, and destruction are governed solely by [SC-02](#sc-02-record-retention-lifecycle-mechanics).
- **Access.** Only Records Management can edit retention classes, and only with BSA Officer approval.

| Record class | Retain | Clock anchor | Authority |
|---|---|---|---|
| CIP and beneficial-owner identifying information | 5 years | Account closure (credit card: closure or dormancy) | §1020.220(a)(3); §1010.230(i) |
| CIP and BO verification records: document descriptions, methods and results, discrepancy resolutions | 5 years | Record made | §1020.220(a)(3); §1010.230(i) |
| SAR copy and supporting documentation, identified as such | 5 years | Filing date | §1020.320(d) |
| SAR and no-SAR decision files | 5 years | Decision date | §1010.430 |
| CTR copies | 5 years | Report date | §1010.306(a)(2) |
| DOEP filings and exemption reviews | 5 years | Filing or review date | §1010.430 |
| Monetary instrument log | 5 years | Purchase date | §1010.415 |
| Funds transfer records ≥ $3,000, including incoming payment orders | 5 years | Transfer date | §1020.410(a) |
| Instructions for transfers > $10,000 to or from outside the U.S. | 5 years | Instruction date | §1010.410(b)–(c) |
| Extensions of credit > $10,000 not secured by real property: borrower name and address, amount, purpose, date | 5 years | Extension date | §1010.410(a) |
| Check and instrument copies (front and back) | 5 years | Item date | §1010.430 |
| CMIR and FBAR filing copies; FBAR account records | 5 years | Filing date | §1010.306; §1010.420 |
| 314(a) search verifications and subject response lists; 314(b) notices and counterpart verifications | 5 years | Response or notice date | §1010.430 |
| Records required by a GTO or §1010.370 order | Period the order sets (≤ 5 years); 5 years if unstated | Order-defined | §1010.410(d) |
| OFAC transaction records (licensed, unlicensed, rejected) and ORS report copies | 10 years | Transaction or report date | §501.601 |
| OFAC blocked property records | While blocked + 10 years | Unblock date | §501.601 |
| Program records: Board approvals, risk assessments, training, independent tests, vendor reviews, escalations | 5 years | Record date | §1010.430 |

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| BSA record created (`record.created`) | Record type (`retention_spec.record_type`), schedule (`retention_spec.schedule`), retention class (`record.retention_class`), storage medium (`record.storage_medium`) | Retention class and clock set (`record.retention_clock_set`, `retention.timer_set`) | At creation (expiry stored in `record.retention_expires_at`) |
| Account closed (`account.closed`) | Account (`account.id`), anchor date (`retention_spec.anchor_date`) | CIP and BO identification records re-anchored to closure date (`record.retention_anchor`) | Same BD as closure |
| OFAC blocked property unblocked (`ofac.hold.released`) | Record (`record.id`), anchor date (`retention_spec.anchor_date`) | Blocked-property record re-anchored to unblock date (`record.retention_anchor`) | Same BD as release |

**ALERTS/METRICS:**
- Track BSA records with no retention class (`record_class.unmatched`). Target: zero.
- Track closed accounts not re-anchored within 1 BD.
- Track the success rate of quarterly retrieval sample tests.

---

## SC-02 — Record-Retention Lifecycle Mechanics {#sc-02-record-retention-lifecycle-mechanics}

{% hint style="danger" %}
**Embed pending — do not publish.** The SC-02 embeddable block in `shared-controls/record-retention-mechanics.md` was not available when this document was generated. Before Board submission, replace everything from this heading through this notice with that block, verbatim and in full (the block includes its own heading line). Do not draft a local substitute. SC-02 must be byte-identical across all consuming policies.
{% endhint %}

---

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer, designated BSA Officer.
- **Approvals:** Board of Directors (required by 12 CFR §748.2(b)(1), recorded in minutes) on the recommendation of the Chief Compliance Officer.
- **Review cadence:** At least every 12 months, with interim review on material change, as set in [BSA-01](#bsa-01-governance-delegation).
- **Required participants:** Compliance, BSA Operations, Vendor Management, Payments Operations, HR, and Internal Audit, as assigned in the RACI registry.
- **Supersedes:** The prior AML/CFT, OFAC, and Customer Due Diligence programs.
- **Cross-references (out of scope here):**
  - Information Security Policy: system safeguards and cyber incident response.
  - Third-Party Risk Policy: general vendor onboarding and oversight. BSA-specific vendor duties stay in [BSA-17](#bsa-17-prepaid-access-third-parties).
  - Privacy Policy: member privacy and data handling.
  - Record Retention Policy: non-BSA records.
  - Electronic Payment Systems Policy: operational fraud detection in payment rails.
  - IRS/FinCEN Form 8300 does not apply. CTRs under [BSA-10](#bsa-10-ctr-filing-exemptions) govern cash reporting.

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** The following code used in this policy is not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `monetary_instrument.serial_number`. No new object prefixes or actions were coined.
- **SC-02 body not embedded.** The shared-control file was not available when this document was generated. Only the required heading line appears, followed by a do-not-publish notice. The verbatim block must be inserted before Board submission.
- **Board approval added to approvers.** The input listed only the Chief Compliance Officer. 12 CFR §748.2 requires Board approval recorded in minutes, so the Board was added.
- **Dates and charter.**
  - The effective date (2027-01-01) and version (1.0) are placeholders pending the Board meeting.
  - The charter is assumed to be a federally insured credit union, either federal or state.
- **Internal SLAs set where the notes were silent:**
  - PEP and OFAC hit adjudication: 1 BD.
  - Sanctions-list rescreen: 1 BD.
  - EDD for existing members: open 1 BD, complete 10 BD.
  - Event-driven CDD refresh: 30 days.
  - CDD refresh by tier: High 12 / Medium 24 / Low 36 months.
  - SAR-subpoena notice to FinCEN and NCUA: 2 BD.
  - 314(a) contact update: 5 BD.
  - Wire information requests: 5 BD.
  - Role-change training: 30 days.
  - Non-product reassessment: before the next Board meeting.
  The Chief Compliance Officer should confirm or adjust each of these.
- **FBAR due date.** The regulatory text in §1010.306(c) still shows June 30. The statutory due date is April 15, with an automatic extension to October 15. This policy commits to April 15, which satisfies both.
- **"Annual renewal" of FinCEN Form 110 was not adopted.** Current rules require a one-time DOEP plus an annual eligibility review, not an annual refiling. Confirm this reading.
- **Product footprint.** Pynthia is assumed not to offer foreign correspondent accounts or private banking accounts (≥ $1M), and not to sell monetary instruments or originate wires for non-members. BSA-06 blocks these until Board-approved procedures exist. Confirm current offerings.
- **Section 326 government list.** No Treasury-designated §326 list currently exists. OFAC screening in BSA-07 is treated as satisfying list comparison and Federal directives.
- **Identity and screening vendor.** The prior OFAC draft says identity verification and sanctions screening rely on Persona. This is assumed to be the primary CIP, OFAC, and PEP provider under BSA-17. Confirm the vendor and any secondary providers.
- **Board committee.** Independent-test results are assumed to go to both the Board and the Supervisory Committee. Confirm committee charters.
- **Retention periods marked §1010.430.** The 5-year periods for decision files, 314 records, and program records apply the general BSA baseline because no class-specific rule exists. Counsel should confirm.
