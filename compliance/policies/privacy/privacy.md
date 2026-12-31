---
title: Privacy Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Privacy, NPPI, GLBA, Regulation P, FCRA, E-SIGN, COPPA, CPRA, Incident Response]
---

## General Policy Statement {#general-policy-statement}

Pynthia Credit Union collects, uses, shares, corrects, safeguards and disposes of nonpublic personal information (NPPI) only as law permits and members have been told. This policy covers all deposit, lending, payment and online products; all directors, officers, employees, temporary staff and vendors with access to NPPI; and information in any form. The posture is risk-based and closed by default: NPPI does not move until notice, member choice, legal basis and contract terms are in place. Where two or more laws govern the same data or activity, Pynthia applies the stricter requirement to every member, regardless of state of residence.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Initial privacy notice | Relationship record created → `entity.created` | At or before relationship starts | [§1016.4](https://www.ecfr.gov/current/title-12/section-1016.4) | [PR-01](#pr-01-privacy-notice-lifecycle) |
| Annual privacy notice | Annual clock reached → `privacy.annual.notice.due_at` | Every 12 months, unless exempt | [§1016.5](https://www.ecfr.gov/current/title-12/section-1016.5) | [PR-01](#pr-01-privacy-notice-lifecycle) |
| Revised privacy notice | Sharing practice changes → `privacy.notice.revised` | Prior to change taking effect | [§1016.8](https://www.ecfr.gov/current/title-12/section-1016.8) | [PR-01](#pr-01-privacy-notice-lifecycle) |
| Notice copy request | Member asks for a copy → `privacy.notice_copy.requested` | 10 calendar days | Program standard | [PR-01](#pr-01-privacy-notice-lifecycle), [PR-11](#pr-11-website-posting-and-e-sign-delivery) |
| Opt-out suppression | Opt-out received → `privacy.optout.received` | Immediate (same BD) | [§1016.7](https://www.ecfr.gov/current/title-12/section-1016.7) | [PR-02](#pr-02-opt-out-capture-and-honoring) |
| Opt-out propagation to vendors | Propagation clock reached → `privacy.optout.propagation.due_at` | 30 days from opt-out receipt | Program standard | [PR-02](#pr-02-opt-out-capture-and-honoring) |
| Disclosure to a third party | Disclosure requested → `disclosure.initiated` | Before data transfer | [§1016.13](https://www.ecfr.gov/current/title-12/section-1016.13), [§1016.14](https://www.ecfr.gov/current/title-12/section-1016.14), [§1016.15](https://www.ecfr.gov/current/title-12/section-1016.15) | [PR-03](#pr-03-permissible-disclosures-and-exceptions) |
| Government request for records | Legal process received → `legal.process.received` | Per RFPA, before production | [12 USC §3403](https://www.law.cornell.edu/uscode/text/12/3403) | [PR-04](#pr-04-member-access-and-authentication) |
| Correction propagation | Correction applied → `furnishing.correction.applied` | 30 days | [15 USC §1681s-2](https://www.law.cornell.edu/uscode/text/15/1681s-2) | [PR-05](#pr-05-data-accuracy-and-corrections) |
| Furnishing dispute | Dispute received → `furnishing.dispute.received` | Investigation within 30 days | [§1022.43](https://www.ecfr.gov/current/title-12/section-1022.43) | [PR-05](#pr-05-data-accuracy-and-corrections) |
| Access revocation | Employee separated → `employee.separated` | 24 hours | Program standard | [PR-06](#pr-06-employee-access-minimization-and-training) |
| Access review | Review clock reached → `access.review.due_at` | Quarterly | Program standard | [PR-06](#pr-06-employee-access-minimization-and-training) |
| New-hire privacy training | Employee hired → `employee.hired` | 30 days of hire | [Part 748, App. A](https://www.ecfr.gov/current/title-12/part-748) | [PR-06](#pr-06-employee-access-minimization-and-training) |
| Annual privacy training | Training clock reached → `training.annual_due_at` | Annually | [Part 748, App. A](https://www.ecfr.gov/current/title-12/part-748) | [PR-06](#pr-06-employee-access-minimization-and-training) |
| Vendor privacy clearance | Onboarding started → `vendor.onboarding.started` | Before first data transfer | [Part 748, App. A](https://www.ecfr.gov/current/title-12/part-748) | [PR-07](#pr-07-third-party-oversight-and-contracts) |
| Vendor annual review | Review clock reached → `vendor.annual.review.due_at` | Annually | [Part 748, App. A](https://www.ecfr.gov/current/title-12/part-748) | [PR-07](#pr-07-third-party-oversight-and-contracts) |
| NPPI destruction | Disposal carried out → `disposal.executed` | 90 days of retention expiry or hold release | [§717.83](https://www.ecfr.gov/current/title-12/section-717.83) | [PR-08](#pr-08-secure-disposal-of-nppi) |
| Privacy complaint | Complaint received → `complaint.privacy.received` | Log 1 BD; initial response 5 BD | Program standard | [PR-10](#pr-10-complaints-recordkeeping-and-board-reporting) |
| Board privacy report | Report clock reached → `privacy.board.report.due_at` | Annually | [Part 748, App. A](https://www.ecfr.gov/current/title-12/part-748) | [PR-10](#pr-10-complaints-recordkeeping-and-board-reporting) |
| Ad hoc Board report | Incident found material → `incident.material` | 5 BD of materiality determination | Program standard | [PR-10](#pr-10-complaints-recordkeeping-and-board-reporting) |
| E-SIGN consent | Consent flow started → `privacy.esign_consent.started` | Before first electronic delivery | [15 USC §7001](https://www.law.cornell.edu/uscode/text/15/7001) | [PR-11](#pr-11-website-posting-and-e-sign-delivery) |
| Access, delete, correct or limit request | Request received → `privacy.state_request.received` | 45 days (CPRA) | [Cal. Civ. Code §1798.130](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.130) | [PR-12](#pr-12-state-privacy-rights-as-universal-floor) |
| Universal opt-out signal | GPC signal read → `web.gpc_signal` | Immediate | [Cal. Civ. Code §1798.135](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.135) | [PR-12](#pr-12-state-privacy-rights-as-universal-floor) |
| De-identification method review | Review clock reached → `analytics.method.review.due_at` | Annually | Program standard | [PR-13](#pr-13-anonymization-and-aggregation) |
| Tag gating | Web session starts → `web.session.started` | Before any non-essential tag fires | Program standard | [PR-14](#pr-14-cookies-and-online-tracking) |
| Connection revoked by member | Revocation requested → `connection.revoke.requested` | Immediate | Program standard | [PR-15](#pr-15-third-party-app-and-account-connections) |
| Biometric purge | Purge clock reached → `verification.biometric.purge.due_at` | Applicable state biometric law | [Tex. Bus. & Com. Code §503.001](https://statutes.capitol.texas.gov/Docs/BC/htm/BC.503.htm) (example) | [PR-16](#pr-16-biometric-data-for-kyc) |
| Minor's data found | Under-13 data detected → `privacy.minor_data.detected` | Deletion within 5 BD | [16 CFR Part 312](https://www.ecfr.gov/current/title-16/part-312) | [PR-17](#pr-17-childrens-data) |
| Incident triage | Incident detected → `incident.detected` | 24 hours | Program standard | [PR-18](#pr-18-incident-detection-classification-and-sar-referral) |
| Incident classification | Incident classified → `incident.classified` | 72 hours of detection | Program standard | [PR-18](#pr-18-incident-detection-classification-and-sar-referral) |
| SAR referral | Criminal activity suspected → `incident.criminal_suspected` | 1 BD of classification | [§748.1](https://www.ecfr.gov/current/title-12/section-748.1) | [PR-18](#pr-18-incident-detection-classification-and-sar-referral) |
| NCUA notification | Reportable incident determined → `incident.reportability_determination` | 72 hours of determination | [§748.1](https://www.ecfr.gov/current/title-12/section-748.1) | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |
| Member breach notice | Member impact confirmed → `incident.member_impact.confirmed` | Without unreasonable delay | [Part 748, App. B](https://www.ecfr.gov/current/title-12/part-748) | [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification) |

## PR-01 — Privacy Notice Lifecycle {#pr-01-privacy-notice-lifecycle}

**WHY (Reg cite):** Regulation P requires an initial notice ([§1016.4](https://www.ecfr.gov/current/title-12/section-1016.4)), an annual notice unless exempt ([§1016.5](https://www.ecfr.gov/current/title-12/section-1016.5)), and a revised notice before new nonaffiliate sharing ([§1016.8](https://www.ecfr.gov/current/title-12/section-1016.8)). Content follows [§1016.6](https://www.ecfr.gov/current/title-12/section-1016.6) and delivery follows [§1016.9](https://www.ecfr.gov/current/title-12/section-1016.9).

**SYSTEM BEHAVIOR:** Each notice is delivered through a channel the member can reasonably be expected to receive, and the delivery record keeps the channel, timestamp and template identifier. Sharing outside the Regulation P exceptions stays blocked until the required notice is delivered and the member has had a reasonable opportunity to opt out. No annual notice is sent while the §1016.5(e) exemption is recorded as applying; the exemption is re-tested when sharing practices change. Without E-SIGN consent, the notice goes on paper. Notice templates and exemption status are write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Member or consumer relationship record created (`entity.created`) | Person or organization (`policy_party.party_id` `from entity`), delivery channel (`policy_event.channel` `from member`), e-consent status (`policy_decision.consent` `from privacy`), notice template (`policy_evidence.template_id` `from privacy`) | Initial privacy notice delivered (`privacy.notice.delivered`) | At or before relationship starts (internal: same day; enforced by `privacy.annual.notice.due_at` set at T+0) |
| Annual notice falls due (`privacy.annual.notice.due_at`) | Delivery channel (`policy_event.channel` `from member`), annual-notice exemption status (`policy_decision.authority_status` `from privacy`), notice template (`policy_evidence.template_id` `from privacy`) | Annual privacy notice delivered (`privacy.notice.delivered`) | Every 12 months (internal: 10 BD before due date; enforced by `privacy.annual.notice.due_at`) |
| Notice revised for a material change in sharing (`privacy.notice.revised`) | Delivery channel (`policy_event.channel` `from member`), revised template (`policy_evidence.template_id` `from privacy`), basis for the sharing change (`policy_decision.grounds` `from privacy`) | Revised privacy notice delivered (`privacy.notice.delivered`) | Prior to change taking effect (internal: 30 days advance; enforced by `privacy.annual.notice.due_at` reset) |
| Member asks for a copy of the notice (`privacy.notice_copy.requested`) | Requesting person (`policy_party.party_id` `from entity`), delivery channel (`policy_event.channel` `from member`) | Notice copy delivered (`privacy.notice_copy.delivered`) | 10 calendar days (internal: 5 BD; enforced by `privacy.notice_copy_due_at`) |

**ALERTS/METRICS:** Alert when an annual notice is within 10 BD of its due date and undelivered, or a copy request passes 5 BD. Target: zero relationships opened without an initial notice and zero sharing changes effective before the revised notice.

## PR-02 — Opt-Out Capture and Honoring {#pr-02-opt-out-capture-and-honoring}

**WHY (Reg cite):** [§1016.7](https://www.ecfr.gov/current/title-12/section-1016.7) requires a clear opt-out notice, reasonable means to opt out, and compliance as soon as reasonably practicable; [§1016.10](https://www.ecfr.gov/current/title-12/section-1016.10) bars nonaffiliate sharing without it. Affiliate marketing choices follow [§1022.21](https://www.ecfr.gov/current/title-12/section-1022.21), and Nevada sale opt-outs follow [NRS Chapter 603A](https://www.leg.state.nv.us/nrs/nrs-603a.html).

**SYSTEM BEHAVIOR:** At least two opt-out channels are always available. An opt-out suppresses the covered sharing and marketing as soon as it is received, then flows to each marketing vendor in the data map. It stays in force until the member revokes it in writing or electronically; ending the relationship does not clear it. An opt-out by one joint accountholder is honored under the terms stated in the notice. Sharing under the servicing and legal exceptions is not subject to opt-out. Suppression flags are write-restricted to Privacy Operations, and marketing staff have read-only access.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Opt-out received (`privacy.optout.received`) | Person opting out (`policy_party.party_id` `from entity`), opt-out channel (`policy_event.channel` `from privacy`), scope of the opt-out (`policy_resource.data_scope` `from privacy`) | Opt-out recorded and suppression applied (`privacy.optout.received`) | Immediate suppression (same BD); propagation task due within 30 days `privacy.optout.propagation.due_at` |
| Vendor propagation falls due (`privacy.optout.propagation.due_at`) | Person opting out (`policy_party.party_id` `from entity`), scope of the opt-out (`policy_resource.data_scope` `from privacy`), vendor data map (`vendor.data_map_id`) | Opt-out propagated to marketing vendors (`privacy.optout_propagated`) | 30 days from opt-out receipt `privacy.optout.propagation.due_at` |
| Member revokes an earlier opt-out (`privacy.optout.cleared`) | Member (`policy_party.party_id` `from entity`), written or electronic revocation (`policy_evidence.artifact_id` `from privacy`) | Opt-out cleared (`privacy.optout.cleared`) | Immediate (same BD) |
| Nevada sale opt-out received (`privacy.nv_optout.received`) | Person opting out (`policy_party.party_id` `from entity`), jurisdiction (`policy_party.jurisdiction` `from entity`) | Nevada opt-out enforced (`privacy.nv_optout_enforced`) | Immediate (same BD) |

**ALERTS/METRICS:** Alert when a propagation task is open at day 20 and page Privacy Operations at day 30. Target: zero marketing sends to suppressed members and zero opt-outs without a same-day suppression record.

## PR-03 — Permissible Disclosures and Exceptions {#pr-03-permissible-disclosures-and-exceptions}

**WHY (Reg cite):** Sharing without an opt-out is allowed only under the exceptions for service providers and joint marketing ([§1016.13](https://www.ecfr.gov/current/title-12/section-1016.13)), processing and servicing ([§1016.14](https://www.ecfr.gov/current/title-12/section-1016.14)), and legal or protective purposes ([§1016.15](https://www.ecfr.gov/current/title-12/section-1016.15)). [§1016.11](https://www.ecfr.gov/current/title-12/section-1016.11) limits reuse and redisclosure, and [§1016.12](https://www.ecfr.gov/current/title-12/section-1016.12) bars sharing account numbers for marketing.

**SYSTEM BEHAVIOR:** Every disclosure request is received and the transfer withheld until the authority for that disclosure is verified: the legal basis, the data scope, the recipient, and the GLBA confidentiality clause in that recipient's contract. A record marked "reviewed" or "approved" is not enough by itself to release data. If any element is missing, does not match, or exceeds the contract scope, sharing is blocked and the block is logged. Account numbers and access codes are never disclosed to a nonaffiliate for marketing. Disclosures compelled by legal process follow [PR-04](#pr-04-member-access-and-authentication). Legal-basis tags are write-restricted to Compliance and Legal.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Disclosure to a third party requested (`disclosure.initiated`) | Legal basis (`policy_decision.grounds` `from disclosure/legal`), data covered (`policy_resource.data_scope` `from vendor`), GLBA addendum (`policy_evidence.document_id` `from vendor/addendum`), recipient (`policy_party.party_id` `from vendor`) | Legal basis recorded once authority is verified (`disclosure.legal_basis.recorded`), or sharing blocked (`privacy.sharing.blocked`) | Before data transfer (real-time gate) |
| Sharing blocked for missing or mismatched authority (`privacy.sharing.blocked`) | Legal basis presented (`policy_decision.grounds` `from disclosure/legal`), data covered (`policy_resource.data_scope` `from vendor`) | Block record (`privacy.sharing.blocked`) | Immediate (real-time) |
| GLBA confidentiality clause verified (`vendor.glba_clause.verified`) | Vendor contract (`policy_evidence.document_id` `from vendor`), data covered (`policy_resource.data_scope` `from vendor`), GLBA addendum (`policy_evidence.document_id` `from vendor/addendum`) | Clause verification record (`vendor.glba_clause.verified`) | Before first data transfer |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before disclosure.legal_basis.recorded** Receive request and withhold transfer. Verify disclosure authority before transfer.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert on any outbound transfer with no matching legal-basis record. Target: zero untagged disclosures; report blocked disclosures monthly by reason and vendor.

## PR-04 — Member Access and Authentication {#pr-04-member-access-and-authentication}

**WHY (Reg cite):** [Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) calls for controls that prevent giving member information to unauthorized people, including by pretext. The Right to Financial Privacy Act limits federal government access to financial records ([12 USC §3402](https://www.law.cornell.edu/uscode/text/12/3402), [12 USC §3403](https://www.law.cornell.edu/uscode/text/12/3403)).

**SYSTEM BEHAVIOR:** Identity is verified before any member information is disclosed in person, by phone or online. If authentication fails, nothing is disclosed, including whether an account exists. An agent acting under a power of attorney must be identified, and the instrument validated, before disclosure; an invalid, expired or out-of-scope instrument is rejected. Legal process goes to Legal, which determines whether RFPA applies and holds production until the required notice, certification or exception is satisfied. Requests from state agencies and private litigants fall outside RFPA and follow the law governing that process. Requests for copies of the privacy notice are handled in [PR-01](#pr-01-privacy-notice-lifecycle). Legal-process files are restricted to Legal and Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Request for member information received (`access.request.received`) | Power-of-attorney document where an agent asks (`policy_evidence.artifact_id` `from access`), member (`policy_party.party_id` `from entity`) | Access granted after successful authentication (`access.granted`), or refused (`access.refused`) | Before any NPPI disclosed (real-time) |
| Agent presents a power of attorney (`access.poa.presented`) | Agent identity (`policy_party.identity` `from access`), power-of-attorney document (`policy_evidence.artifact_id` `from access`), member represented (`policy_party.party_id` `from entity`) | Presentation logged (`access.poa.presented`); rejection logged if invalid (`access.poa.rejected`) | Before agent disclosure (real-time) |
| Authentication fails and disclosure is refused (`access.refused`) | Member whose information was sought (`policy_party.party_id` `from entity`) | Refusal record (`access.refused`) | Immediate (real-time) |
| Subpoena, warrant or other government request received (`legal.process.received`) | Legal-process document (`policy_evidence.artifact_id` `from legal`), RFPA applicability (`legal.rfpa_applicable`) | Legal process logged and production held (`legal.process.received`) | Per RFPA notice requirements before production |

**ALERTS/METRICS:** Alert on repeated refusals against one member and on any legal process with no RFPA determination. Target: zero disclosures without a preceding grant and zero productions ahead of required RFPA steps.

## PR-05 — Data Accuracy and Corrections {#pr-05-data-accuracy-and-corrections}

**WHY (Reg cite):** Furnishers must keep accuracy policies ([§1022.42](https://www.ecfr.gov/current/title-12/section-1022.42)), investigate direct disputes ([§1022.43](https://www.ecfr.gov/current/title-12/section-1022.43)) and promptly correct what they furnished ([15 USC §1681s-2](https://www.law.cornell.edu/uscode/text/15/1681s-2)). Address discrepancies and identity-theft red flags fall under [§1022.82](https://www.ecfr.gov/current/title-12/section-1022.82) and [§717.90](https://www.ecfr.gov/current/title-12/section-717.90).

**SYSTEM BEHAVIOR:** A verified correction to master data is pushed to every internal system and, where applicable, to prior recipients, including each consumer reporting agency that received the item. A USPS/NCOA mismatch never updates an address automatically: it raises a red flag and the existing address stays in force until the flag is resolved. Disputes are investigated against source records, and the result is reported to the member. The dispute clock may run longer only where the FCRA itself extends it. Master-data edits are restricted to authorized Operations staff and require supporting evidence.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| USPS/NCOA address mismatch detected (`address.ncoa_mismatch.detected`) | Candidate address (`address.ncoa_candidate`), mismatch indicator (`address.ncoa_mismatch`), member (`policy_party.party_id` `from entity`) | Red flag raised (`redflag.detected`) | Before address update applied (real-time gate) |
| Correction applied to a furnished item (`furnishing.correction.applied`) | Correction evidence (`policy_evidence.artifact_id` `from correction`), member (`policy_party.party_id` `from entity`) | Furnishing correction logged (`furnishing.correction.applied`) and propagation clock set (`correction.propagation.due_at`) | Correction propagated within 30 days `correction.propagation.due_at` |
| Correction reaches all systems and applicable recipients (`correction.propagated`) | Correction evidence (`policy_evidence.artifact_id` `from correction`) | Propagation record (`correction.propagated`) | Within 30 days of correction identification `correction.propagation.due_at` |
| Direct dispute about furnished information received (`furnishing.dispute.received`) | Dispute basis (`policy_decision.grounds` `from dispute`), member (`policy_party.party_id` `from entity`), disputed account (`furnishing.disputed_account`) | Dispute logged (`furnishing.dispute.received`) and investigation clock set (`furnishing.dispute_due_at`) | Investigation within 30 days `furnishing.dispute_due_at` |

**ALERTS/METRICS:** Alert when a correction or dispute is open at day 20. Target: zero past 30 days and zero address updates applied over an open red flag; track repeat disputes on the same account.

## PR-06 — Employee Access Minimization and Training {#pr-06-employee-access-minimization-and-training}

**WHY (Reg cite):** [Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) calls for access controls limited to authorized individuals and for staff training to carry out the information security program. [§748.0](https://www.ecfr.gov/current/title-12/section-748.0) requires the program itself.

**SYSTEM BEHAVIOR:** Access to NPPI is role-based and limited to what the job requires. New hires receive only the entitlements of their role and an onboarding privacy course. A role change removes entitlements the new role does not need. Entitlements are recertified each quarter by the assigned reviewers, who do not certify their own access; unconfirmed access is removed. Separation removes all access, including remote and vendor-hosted systems. Temporary staff follow the same rules. Entitlement changes are restricted to Information Security/IT.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Employee hired (`employee.hired`) | Employee (`policy_party.party_id` `from employee`), hire date (`policy_party.hired_on` `from training_detail`), role (`policy_party.role` `from user`) | Role-based access provisioned (`access.provisioned`) and onboarding training clock set (`training.onboarding.due_at`) | Access provisioned same day; training completed within 30 days of hire `training.onboarding.due_at` |
| Quarterly access review falls due (`access.review.due_at`) | Last review time (`policy_event.observed_at` `from access`), reviewers (`access.reviewer_roster`), entitlements by role (`access.role_entitlements`) | Access review completed (`access_review.completed`) | Quarterly `access.review.due_at` |
| Employee separated (`employee.separated`) | Employee (`policy_party.party_id` `from employee`), role held (`policy_party.role` `from user`) | All access removed (`access.deprovisioned`) | Within 24 hours `access.deprovision.due_at` |
| Annual privacy training falls due (`training.annual_due_at`) | Role curriculum (`policy_evidence.curriculum` `from training/role`) | Training completed (`training.completed`) | Annually `training.annual_due_at` |

**ALERTS/METRICS:** Alert at 20 hours after separation if access remains, and 5 BD before a training or review deadline. Target: zero active accounts for separated staff, 100% training completion and 100% of reviews closed each quarter.

## PR-07 — Third-Party Oversight and Contracts {#pr-07-third-party-oversight-and-contracts}

**WHY (Reg cite):** [§1016.13](https://www.ecfr.gov/current/title-12/section-1016.13) requires a contract limiting a service provider's use of shared information. [Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) calls for due diligence in selecting service providers, contractual safeguards and ongoing monitoring.

**SYSTEM BEHAVIOR:** No NPPI reaches a vendor until due diligence, the GLBA addendum, the data map and the subprocessor flow-down attestation are each verified for that vendor and data scope. The addendum limits use to the contracted purpose, binds subprocessors to the same terms, and requires prompt incident notice and return or destruction of data at exit. Each vendor is monitored continuously and reviewed yearly; a new data element or subprocessor is treated as new scope and checked before that data moves. A vendor alert touching NPPI also enters [PR-18](#pr-18-incident-detection-classification-and-sar-referral). Privacy clearance is write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Vendor onboarding started (`vendor.onboarding.started`) | Data map (`vendor.data_map_id`), data covered (`policy_resource.data_scope` `from vendor`), due-diligence file (`policy_evidence.artifact_id` `from vendor`), GLBA addendum (`policy_evidence.document_id` `from vendor/addendum`), vendor (`policy_party.party_id` `from vendor`), subprocessor attestation (`policy_evidence.attestation` `from vendor`) | Due diligence approved (`vendor.due_diligence.approved`), GLBA clause verified (`vendor.glba_clause.verified`), privacy clearance recorded (`vendor.privacy.approved`) | Before first data transfer |
| Annual vendor review falls due (`vendor.annual.review.due_at`) | Data map (`vendor.data_map_id`), vendor (`policy_party.party_id` `from vendor`), monitoring alerts since last review (`policy_finding.alert` `from vendor`), subprocessor attestation (`policy_evidence.attestation` `from vendor`) | Vendor review completed (`vendor.review.completed`) | Annually `vendor.annual.review.due_at` |
| Monitoring alert received about a vendor (`vendor.monitoring.alert`) | Alert details (`vendor_alert.alert_details` `from vendor/alert_details`), vendor (`policy_party.party_id` `from vendor`), affected scope (`policy_finding.impact_scope` `from vendor/impact_scope`) | Vendor incident logged (`vendor.incident.logged`) | Within 1 BD of alert receipt |

**ALERTS/METRICS:** Alert 30 days before an annual review is due and when a monitoring alert has no logged incident after 1 BD. Target: zero vendors holding NPPI without a verified addendum and current data map.

## PR-08 — Secure Disposal of NPPI {#pr-08-secure-disposal-of-nppi}

**WHY (Reg cite):** [§717.83](https://www.ecfr.gov/current/title-12/section-717.83) requires proper disposal of consumer information by federal credit unions, and [16 CFR Part 682](https://www.ecfr.gov/current/title-16/part-682) sets the parallel FTC disposal standard. [Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) extends disposal safeguards to member information.

**SYSTEM BEHAVIOR:** When retention expires, disposal stays suspended while holds are checked. It is scheduled only after the record's class, retention expiry and freedom from any legal hold are verified for that same record; a review status alone never releases a record to disposal. A record under a current hold is held, and its clock stays paused until release is confirmed. If eligibility cannot be verified, the record is kept. Destruction must leave NPPI unreadable and unrecoverable: shredding or equivalent for paper, and sanitization or physical destruction for media and data. Vendor destruction requires the same certificate. Hold release is restricted to Legal, and disposal execution to Records staff.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Record retention expires (`record.retention.expires_at`) | Record (`policy_evidence.record_id` `from record`), legal-hold flag (`record.legal_hold_flag`), medium (`policy_evidence.medium` `from record`), record class (`policy_evidence.record_type` `from record/retention_class`) | Disposal held where a hold applies (`disposal.held`), or scheduled once eligibility is verified (`disposal.scheduled`) | Disposal task created within 1 BD of expiry |
| Legal hold confirmed clear (`legal_hold.clear.confirmed`) | Legal matter (`policy_evidence.matter_ref` `from legal_hold`), person who approved release (`policy_party.approved_by` `from legal_hold`), record (`policy_evidence.record_id` `from record`) | Disposal clock resumed (`disposal.clock.resumed`) and destruction deadline set (`record.destruction_due_at`) | Disposal task created within 1 BD of hold release |
| Disposal carried out (`disposal.executed`) | Batch manifest (`policy_evidence.manifest_id` `from disposal`), destruction method (`policy_resource.disposal_method` `from disposal`), record (`policy_evidence.record_id` `from record`) | Certificate of destruction retained (`disposal.certificate.recorded`) and record destruction logged (`record.destroyed`) | Within 90 days of retention expiry or hold release `record.destruction_due_at` |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before disposal.scheduled** Check holds and suspend disposal. Maintain immediate protection. Preserve holds and verify eligibility before scheduling. Continue only the same record’s current, verified legal hold. Disposal stays blocked.
<!-- policy-api:end -->


**ALERTS/METRICS:** Alert at day 60 and day 80 for eligible records not yet destroyed. Target: zero destructions under an active hold, zero without a certificate and zero past 90 days.

## PR-10 — Complaints, Recordkeeping and Board Reporting {#pr-10-complaints-recordkeeping-and-board-reporting}

**WHY (Reg cite):** [Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) calls for a report to the Board at least annually on the information security program, covering service providers, incidents and recommended changes. [§748.0](https://www.ecfr.gov/current/title-12/section-748.0) places the program under Board oversight.

**SYSTEM BEHAVIOR:** Privacy complaints from any channel go into one log, tied to the member and a root cause. Complaints, notices, opt-outs and privacy metrics are kept centrally so an examiner can trace any one of them. A complaint that describes possible unauthorized access is also handled as an incident under [PR-18](#pr-18-incident-detection-classification-and-sar-referral). The Board receives a yearly privacy report and a separate report for any material incident. No complaint response or general Board material reveals that a SAR was filed or considered. The log is write-restricted to Privacy Operations and Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Privacy complaint received (`complaint.privacy.received`) | Category (`policy_event.category` `from complaint`), channel (`policy_event.channel` `from complaint`), member (`policy_party.party_id` `from complaint`), complaint narrative (`policy_finding.narrative` `from complaint`) | Complaint logged (`complaint.logged`) and tagged as a privacy complaint (`complaint.privacy.received`) | Logged within 1 BD; initial response within 5 BD `complaint.initial.response.due_at` |
| Quarterly complaint trend review falls due (`complaint.trend.review.due`) | Root causes (`policy_finding.root_cause` `from complaint`), trend summary (`complaint.trend_summary`) | Trend report (`complaint.trend.reported`) | Quarterly |
| Incident determined to be material (`incident.material`) | Incident facts, member impact, containment status and planned remediation | Ad hoc Board report delivered (`privacy.board_adhoc.delivered`) | Within 5 BD of materiality determination |
| Annual Board privacy report falls due (`privacy.board.report.due_at`) | Complaint trend summary (`complaint.trend_summary`), privacy metrics package (`privacy.metrics_package_id`) | Board privacy report delivered (`privacy.board_report.delivered`) | Annually `privacy.board.report.due_at` |

**ALERTS/METRICS:** Alert on complaints unlogged after 1 BD or unanswered at day 4, and 30 days before the Board report is due. Target: 100% of initial responses within 5 BD and zero late Board reports.

## PR-11 — Website Posting and E-SIGN Delivery {#pr-11-website-posting-and-e-sign-delivery}

**WHY (Reg cite):** [§1016.9](https://www.ecfr.gov/current/title-12/section-1016.9) allows electronic delivery when the consumer agrees, and [15 USC §7001(c)](https://www.law.cornell.edu/uscode/text/15/7001) sets the disclosures, consent and access demonstration needed first. [28 CFR §36.303](https://www.ecfr.gov/current/title-28/section-36.303) requires effective communication with people with disabilities.

**SYSTEM BEHAVIOR:** The current notice is posted on the website in an accessible format, and the posted version matches the version being delivered. Electronic delivery starts only after the member has seen the E-SIGN disclosures, consented, and shown they can open the format used; the evidence is retained. If consent is incomplete, declined or withdrawn, notices go on paper at no penalty. Posting on the website alone does not count as delivery of an initial notice. Website notice content is write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Member starts the e-consent flow (`privacy.esign_consent.started`) | Member (`policy_party.party_id` `from entity`), consent evidence including proof of access (`member.esign_consent_evidence`), consent decision (`policy_decision.consent` `from privacy`) | Consent captured (`member.esign_consent.captured`) and retained in the privacy record (`privacy.esign_consent.recorded`) | Before first electronic delivery |
| New notice template published (`privacy.notice_template.published`) | Accessibility validation (`privacy.ada_validation_id`), notice template (`policy_evidence.template_id` `from privacy`) | Website notice updated (`privacy.website_notice.updated`) | Before revised notice takes effect |
| Notice copy requested online (`privacy.notice_copy.requested`) | Requesting person (`policy_party.party_id` `from entity`), e-consent status (`policy_decision.consent` `from privacy`) | Notice copy delivered (`privacy.notice_copy.delivered`) | 10 calendar days `privacy.notice_copy_due_at` |

**ALERTS/METRICS:** Alert when the posted version differs from the current template or the page is unavailable. Target: zero electronic deliveries without recorded consent and zero posted notices without accessibility validation.

## PR-12 — State Privacy Rights as Universal Floor {#pr-12-state-privacy-rights-as-universal-floor}

**WHY (Reg cite):** California grants rights to know, delete, correct and limit ([Cal. Civ. Code §1798.100](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.100), [§1798.130](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.130), [§1798.135](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.135)) and carves out GLBA data ([§1798.145](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.145)). Nevada and Vermont add limits ([NRS Chapter 603A](https://www.leg.state.nv.us/nrs/nrs-603a.html), [8 V.S.A. §10203](https://legislature.vermont.gov/statutes/section/08/200/10203)), and [§1016.17](https://www.ecfr.gov/current/title-12/section-1016.17) preserves more protective state law.

**SYSTEM BEHAVIOR:** GLBA NPPI and non-GLBA data, such as marketing telemetry, are classified and kept separate. For non-GLBA data, every member in every state may access, delete, correct, opt out of sale or sharing, and limit use of sensitive personal information. Pynthia collects only what the stated purpose needs, uses it only for that purpose, discloses how long it is kept, and deletes it afterwards. The requester's identity is verified before a request is fulfilled, and nobody is treated worse for making one. Opt-out signals need no identity check. Records that must be kept by law, or that are GLBA NPPI, are not deleted on request, and the response says why. Where Vermont law requires opt-in, the absence of opt-in is an absence of legal basis under [PR-03](#pr-03-permissible-disclosures-and-exceptions). Jurisdiction is recorded for evidence and deadline purposes, never to deny a right. Data-classification tags are write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Access, delete, correct or limit request received (`privacy.state_request.received`) | Requester (`policy_party.party_id` `from entity`), jurisdiction (`policy_party.jurisdiction` `from entity`), request type (`privacy.state_request_type`) | Request logged (`privacy.state_request.received`) and response clock set (`privacy.state_request_due_at`) | Fulfillment within applicable state deadline (45 days CPRA; enforced by `privacy.state_request_due_at`) |
| Request fulfilled (`privacy.state_request_fulfilled`) | The logged request, the verified requester, and the response or stated ground for refusal | Fulfillment record (`privacy.state_request_fulfilled`) | Within applicable state deadline `privacy.state_request_due_at` |
| Browser sends a Global Privacy Control signal (`web.gpc_signal`) | Signal value (`web.gpc_signal`), web session (`policy_event.session` `from web`), visitor jurisdiction (`policy_party.jurisdiction` `from web`) | Consent state changed to opted out (`web.consent.updated`) | Immediate (real-time) |
| Nevada sale opt-out received (`privacy.nv_optout.received`) | Person opting out (`policy_party.party_id` `from entity`), jurisdiction (`policy_party.jurisdiction` `from entity`) | Nevada opt-out enforced (`privacy.nv_optout_enforced`) | Immediate |

**ALERTS/METRICS:** Alert when a request is open at day 30 and escalate at day 40. Target: zero requests past deadline, zero requests refused on residence alone and zero GPC signals without a consent update.

## PR-13 — Anonymization and Aggregation {#pr-13-anonymization-and-aggregation}

**WHY (Reg cite):** [§1016.3](https://www.ecfr.gov/current/title-12/section-1016.3) excludes information that does not identify a consumer, such as aggregate or blind data, from personally identifiable financial information. [Cal. Civ. Code §1798.140](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.140) defines deidentified data and the commitments against re-identification.

**SYSTEM BEHAVIOR:** Analytics and R&D run only on data processed by a documented de-identification method. Cohorts below the set threshold are suppressed or combined. Re-identifying anyone, or joining the data to a source that would do so, is prohibited for staff and recipients alike. If the risk assessment shows re-identification is plausible or a cohort falls below threshold, a breach is recorded, use of the dataset stops, and it is treated as NPPI. De-identification methods and thresholds are write-restricted to Privacy Operations.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Dataset requested for analytics or R&D (`analytics.dataset.requested`) | Small-cohort threshold (`policy_obligation.threshold` `from analytics`), de-identification method (`analytics.deid_method_id`), source data covered (`policy_resource.data_scope` `from analytics`) | Request logged (`analytics.dataset.requested`) and dataset approved if it meets the standard (`analytics.dataset.approved`) | Before data access granted |
| Re-identification risk assessment shows a threshold failure (`analytics.reid_risk_assessment`) | Risk assessment (`policy_decision.assessment` `from analytics`) | Threshold breach recorded (`analytics.threshold.breached`) | Immediate |
| Annual method review falls due (`analytics.method.review.due_at`) | De-identification method (`analytics.deid_method_id`), risk assessment (`policy_decision.assessment` `from analytics`) | Method review completed (`analytics.method_review.completed`) | Annually `analytics.method.review.due_at` |

**ALERTS/METRICS:** Alert on any threshold breach and 30 days before a method review is due. Target: zero datasets in use without an approved method and zero re-identification events.

## PR-14 — Cookies and Online Tracking {#pr-14-cookies-and-online-tracking}

**WHY (Reg cite):** [Cal. Civ. Code §1798.135](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.135) governs opt-out links and preference signals for sale and sharing. [§1016.10](https://www.ecfr.gov/current/title-12/section-1016.10) also applies if a tag would send NPPI to a nonaffiliate.

**SYSTEM BEHAVIOR:** A cookie banner and preference center let visitors choose, and change, which non-essential tags run. Non-essential tags are held at session start until the consent state and any universal opt-out signal are read, and stay off where consent is required and absent. A universal opt-out signal is honored for every visitor and overrides an earlier acceptance; its handling is set in [PR-12](#pr-12-state-privacy-rights-as-universal-floor). Every tag is reviewed for its vendor and the data it collects before deployment and each quarter, and a rejected tag is removed. Tags that could capture NPPI are not allowed on authenticated pages. Tag deployment is restricted to approved tags.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Web session starts (`web.session.started`) | Consent state (`web.consent_state`), GPC signal (`web.gpc_signal`), visitor jurisdiction (`policy_party.jurisdiction` `from web`) | Consent state recorded (`web.consent.recorded`) and non-essential tags gated (`web.tags_gated`) | Before any non-essential tag fires (real-time) |
| Visitor changes a preference (`web.consent.updated`) | Visitor (`web.visitor_id`), visitor jurisdiction (`policy_party.jurisdiction` `from web`) | Updated consent applied and logged (`web.consent.updated`) | Immediate |
| New tag proposed (`web.tag_review.requested`) | Data collected by the tag (`policy_resource.data_scope` `from web`), tag vendor (`policy_party.party_id` `from web`) | Tag approved (`web.tag.approved`) or rejected (`web.tag.rejected`) | Before tag deployment |
| Quarterly review of deployed tags (`web.tag_review`) | Data collected by the tag (`policy_resource.data_scope` `from web`), tag vendor (`policy_party.party_id` `from web`) | Tag re-approved (`web.tag.approved`) or rejected (`web.tag.rejected`) | Quarterly |

**ALERTS/METRICS:** Alert when a tag fires without an approval record or before consent is read. Target: zero unapproved tags in production and zero non-essential tags firing after an opt-out.

## PR-15 — Third-Party App and Account Connections {#pr-15-third-party-app-and-account-connections}

**WHY (Reg cite):** [§1016.15](https://www.ecfr.gov/current/title-12/section-1016.15) permits disclosure with the consumer's consent, for as long as it is not revoked. [§1016.11](https://www.ecfr.gov/current/title-12/section-1016.11) limits reuse and redisclosure, and [Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) governs access controls.

**SYSTEM BEHAVIOR:** A member connects an outside app by consenting to a named recipient, stated data and a stated purpose. The token issued reaches only that scope. The member can revoke at any time, which suspends the connection and kills the token at once. Use beyond the consented scope suspends the connection automatically; it does not resume on the old consent. Recipients may not reuse data outside the consented purpose. Pynthia never asks members to share login credentials with an outside app. Token issuance is system-controlled and cannot be widened by staff.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Member consents to a connection (`connection.consent.granted`) | Outside app or recipient (`policy_party.party_id` `from connection`), member (`policy_party.party_id` `from entity`) | Consent logged (`connection.consent.granted`) and purpose-limited token issued (`connection.token.issued`) | Before any data access |
| Member asks to revoke (`connection.revoke.requested`) | Connection (`policy_resource.resource_id` `from connection`), member (`policy_party.party_id` `from entity`) | Connection suspended (`connection.suspended`) and token revoked (`connection.token.revoked`) | Immediate |
| Access beyond consented scope detected (`connection.scope_violation.detected`) | Access log entry (`policy_evidence.record_id` `from connection`), connection (`policy_resource.resource_id` `from connection`) | Violation logged (`connection.scope_violation.detected`) and connection suspended (`connection.suspended`) | Immediate (real-time) |

**ALERTS/METRICS:** Page on any scope violation, and alert on any data call made with a revoked token. Target: zero successful calls after revocation; track revocation latency and violations by app.

## PR-16 — Biometric Data for KYC {#pr-16-biometric-data-for-kyc}

**WHY (Reg cite):** Identity verification serves the customer identification rule ([31 CFR §1020.220](https://www.ecfr.gov/current/title-31/section-1020.220)), which does not require biometrics. State laws such as [Tex. Bus. & Com. Code §503.001](https://statutes.capitol.texas.gov/Docs/BC/htm/BC.503.htm) require notice, consent and timely destruction, and [Part 748, Appendix A](https://www.ecfr.gov/current/title-12/part-748) governs the vendor.

**SYSTEM BEHAVIOR:** A vendor may run face-match or liveness checks only under contract terms that limit use to verifying this member, prohibit sale and model training or reuse, and require purge. Vendor-side storage is preferred; Pynthia keeps the result, not the biometric template. Notice and consent come before collection. A person who declines is offered a non-biometric path where feasible, and declining is not a negative factor. The purge clock is set when the check completes, and purge is confirmed on the record. Biometric fields are restricted to the identity-verification team.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Biometric check offered (`verification.biometric.started`) | Applicant or member (`policy_party.party_id` `from entity`), availability of a non-biometric path (`verification.alt_path_available`) | Start logged (`verification.biometric.started`), then consent recorded (`verification.biometric_consent_id`) or refusal recorded (`verification.biometric.declined`) | Before biometric data collected |
| Biometric check completed (`verification.biometric.completed`) | Purge deadline (`policy_obligation.deadline_at` `from verification`), consent record (`verification.biometric_consent_id`), match result (`verification.match_status`) | Completion logged (`verification.biometric.completed`) and purge clock set (`verification.biometric.purge.due_at`) | Immediately on completion |
| Purge falls due (`verification.biometric.purge.due_at`) | Verification to purge (`policy_decision.verification_id` `from verification`) | Purge confirmed (`verification.biometric_purged`) | Per applicable state biometric law deadline `verification.biometric.purge.due_at` |

**ALERTS/METRICS:** Alert 5 BD before a purge deadline without confirmation. Target: zero biometric checks without consent and zero overdue purges; track decline rate and completion by the non-biometric path.

## PR-17 — Children's Data {#pr-17-childrens-data}

**WHY (Reg cite):** COPPA requires verifiable parental consent before knowingly collecting personal information online from a child under 13 ([16 CFR §312.3](https://www.ecfr.gov/current/title-16/section-312.3), [§312.5](https://www.ecfr.gov/current/title-16/section-312.5)) and limits retention ([§312.10](https://www.ecfr.gov/current/title-16/section-312.10)).

**SYSTEM BEHAVIOR:** Online services are not directed to children under 13. An age gate asks neutrally and stops a user under 13 before any personal information is collected. If a child's data is found anyway, Privacy Operations is notified at once, the data is deleted, and the way it entered is recorded so the gap can be closed. Data under legal hold is isolated rather than deleted until the hold clears. The age-gate ruleset is write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| User fails the age gate (`privacy.age_gate.blocked`) | Age-gate ruleset in force (`privacy.age_gate_ruleset_id`) | Block logged without personal data (`privacy.age_gate.blocked`) | Real-time (before any data collected) |
| Under-13 data discovered (`privacy.minor_data.detected`) | How the data was collected (`privacy.collection_vector`) | Detection logged and Privacy Operations notified (`privacy.minor_data.detected`) | Immediate notification; deletion within 5 BD (internal SLA) |
| Under-13 data deleted (`privacy.minor_data_deleted`) | The detection record and the list of systems holding the data | Deletion record (`privacy.minor_data_deleted`) | Within 5 BD of detection (internal SLA) |

**ALERTS/METRICS:** Alert at 3 BD if a detection has no deletion. Target: zero deletions past 5 BD; any repeat of the same collection path is escalated.

## PR-18 — Incident Detection, Classification and SAR Referral {#pr-18-incident-detection-classification-and-sar-referral}

**WHY (Reg cite):** [Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748) calls for a response program that assesses, contains and controls incidents involving member information. [§748.1](https://www.ecfr.gov/current/title-12/section-748.1) requires suspicious activity reporting, and state law adds its own breach clocks (e.g., [Cal. Civ. Code §1798.82](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.82)).

**SYSTEM BEHAVIOR:** Any suspected unauthorized access to member information is logged at once, contained and classified by data scope, member impact, materiality and suspected crime. Privacy and Legal join the response from the start. Classification feeds the reportability determination in [SC-01](#sc-01-ncua-reportable-cyber-incident-member-notification), which sets NCUA and member notice; work on that determination does not wait for the classification deadline. State breach law is overlaid by the residence of affected people, and the shortest applicable clock governs. Notice may be delayed at law enforcement's written request where the law allows. Suspected crime is referred to the BSA/AML Officer, who decides on filing under the BSA Policy. The existence of a SAR or referral is never disclosed in any notice. Classification and notification decisions are write-restricted to Compliance and Legal.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Possible privacy incident detected (`incident.detected`) | Description (`policy_finding.description` `from incident`), detection source (`policy_finding.source` `from incident`), initial scope (`incident.scope_initial`) | Detection logged (`incident.detected`) and incident record created (`incident.created`) | Immediate (triage due within 24 hours; enforced by `incident.triage.due_at`) |
| Incident classified (`incident.classified`) | Suspected-crime indicator (`incident.criminal_suspected`), data affected (`incident.data_scope`), materiality (`incident.material`), member impact (`policy_finding.description_of_impact` `from incident`) | Classification logged (`incident.classified`) and notification decision recorded (`notification.decision.recorded`) | Within 72 hours of detection (internal SLA) |
| Criminal activity suspected (`incident.criminal_suspected`) | Incident (`policy_finding.finding_id` `from incident`) | Referral to the BSA/AML Officer (`incident.sar_referred`) | Within 1 BD of classification |

**ALERTS/METRICS:** Alert at 20 hours without triage, 48 hours without classification, and when a state clock is within 5 BD. Target: 100% classified within 72 hours and 100% of suspected crimes referred within 1 BD; track time from detection to containment.

## SC-01 — NCUA Reportable Cyber-Incident & Member Notification {#sc-01-ncua-reportable-cyber-incident-member-notification}

**WHY (Reg cite):** [NCUA 12 CFR Part 748 §748.1(c)](https://www.ecfr.gov/current/title-12/part-748) requires credit unions to notify NCUA within 72 hours of determining a reportable cyber incident. [NCUA 12 CFR Part 748, Appendix B](https://www.ecfr.gov/current/title-12/part-748) requires a member notification program for unauthorized access to sensitive member information.

**SYSTEM BEHAVIOR:** Once a reportable cyber incident is determined, NCUA notification must be sent within 72 hours of that determination. Member notice is sent without unreasonable delay per Appendix B criteria once misuse of member information is determined likely (state breach-notice clocks apply in addition where stricter). The reportability determination and the NCUA-notification field are write-restricted to the CCO/Compliance-Legal. An incident determined non-reportable is documented with rationale and triggers no NCUA notice.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Reportable cyber incident determined (`incident.reportability_determination`) | Reportability rationale (`policy_decision.risk_reason` `from incident`), NCUA notice due (`policy_obligation.deadline_at` `from incident`) | NCUA notification sent (`incident.ncua.notified`) | 72 hours of determination (enforced by `incident.ncua.notice.due_at`) |
| Member impact confirmed (`incident.member_impact.confirmed`) | Member impact summary (`policy_finding.description_of_impact` `from incident`), notice template (`policy_evidence.template_id` `from incident`) | Member notices sent (`incident.member_notices.sent`) | Without unreasonable delay per Appendix B / applicable state clock (enforced by `incident.notification_due_at`) |

**ALERTS/METRICS:** Alert fires when `incident.ncua.notice.due_at` is within 12 hours without an `incident.ncua.notified` event; alert fires when member notice is overdue per `incident.notification_due_at`. Target: 100% of reportable incidents notified to NCUA within 72 hours; zero member-notice SLA breaches.

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer, who centralizes governance of these controls with the BSA/AML Officer.
- **Required participants:** Privacy Operations, Legal, Information Security/IT, and business owners.
- **Approver:** Patrick Wilson, Chief Compliance Officer.
- **Review cadence:** At least every 12 months, and sooner after a material change in law, sharing practices, products or vendors, or after a material incident.

| Related policy | What it governs instead of this one |
|---|---|
| Information Security Policy | Detailed security program controls and safeguards |
| Third-Party Risk Policy | Vendor onboarding, due diligence and lifecycle risk beyond privacy clauses |
| Record Retention Policy | Retention schedules, and destruction beyond NPPI disposal timing |
| BSA Policy | SAR filing mechanics and the BSA/AML program |
| Member Policy | Account servicing and disclosures beyond privacy notices |
| E-Commerce Policy | Electronic delivery channels and online product mechanics |

| Sign-off | Name and title | Signature | Date |
|---|---|---|---|
| Owner and approver | Patrick Wilson, Chief Compliance Officer | | |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** None — every code used in this policy is registered in `core-vocabulary.json`.
- **NCUA clock may start too late.** The shared control counts 72 hours from the reportability determination, and this policy allows up to 72 hours to classify. NCUA's rule counts from when the credit union reasonably believes a reportable cyber incident occurred. Used in full, the two periods could breach the rule. The shared text could not be changed here; Legal should confirm the clock start across all seven policies.
- **Opt-out propagation may be too slow for non-GLBA data.** The 30-day vendor standard is a program choice. California's rules set a shorter outer limit (15 business days) for sale and sharing opt-outs, and this policy adopts California as its floor. Confirm whether the deadline should be shortened in a separate policy revision.
- **Vermont scope.** The source notes treat Vermont as a limit on non-GLBA marketing data, but Vermont's financial privacy law reaches financial information itself and generally requires opt-in for nonaffiliate sharing. Applying the stricter rule to everyone would replace opt-out with opt-in for non-exception sharing. Legal must decide. The disclosure gate's existing row does not carry an opt-in check, so evidence of one is missing.
- **California and Nevada law are adopted as internal standards.** A not-for-profit credit union may not be a covered "business" in California, and Nevada exempts GLBA institutions. Confirm whether these laws apply directly or only by policy choice.
- **Universal opt-out signals.** The source notes say both "all members" and "CA users." This policy applies the stricter reading and honors the signal for every visitor.
- **Charter type.** The inputs do not say whether Pynthia is federally or state chartered. This decides whether NCUA Part 717 or the FTC disposal rule applies directly; the policy meets both.
- **Ten-day notice copies are a program standard.** Regulation P sets no 10-day period for copies. The same request appears in PR-01 and PR-11, with a 5-BD internal target only in PR-01; one request should produce one delivery.
- **Nevada opt-out is listed twice.** PR-02 and PR-12 both carry it with the same outcome. One enforcement record should satisfy both.
- **Contract clause for every disclosure.** Regulation P requires the use-limiting contract for service-provider and joint-marketing sharing. Requiring it for vendor sharing under the other exceptions is an internal standard.
- **Affiliates and joint marketing.** The inputs do not say whether Pynthia has affiliates or joint-marketing partners. Confirm this before the notice template is finalized.
- **Annual-notice exemption.** Whether Pynthia qualifies today has not been confirmed.
- **State breach and biometric deadlines are not supplied.** No table of state clocks was provided, so the policy says "applicable state deadline." Legal must maintain the values. The Texas and California citations are examples, not a full list.
- **Containment deadline.** The source notes require containment but give no time limit, so none is stated.
- **Three triggers name a data field, not an event.** These are the material-incident finding, the suspected-crime finding and the vendor monitoring alert. Engineering should confirm what starts each row.
- **Evidence missing from three rows.** The ad hoc Board report, state-request fulfillment and minor-data deletion have no coded inputs. They are described in plain language and need evidence fields.
- **Authentication result.** The member-access row records the outcome but has no input holding the authentication result itself.
- **Small-cohort threshold.** No number was provided. Privacy Operations must set one before datasets are approved.
- **Accessibility standard.** The source notes require an ADA-accessible notice but name no technical benchmark.
- **Open-banking rule.** Whether and when the CFPB's personal financial data rights rule (12 CFR Part 1033) applies to Pynthia needs Legal confirmation.
- **Alert thresholds.** Early-warning points in ALERTS/METRICS, other than those in the shared control, are proposed operating values.
- **PR-09 is unused.** The number is left vacant so existing control IDs stay stable.
- **Approval.** The only approver named is also the owner. Confirm whether the Board or a committee must approve this policy, given Part 748's Board oversight role.
- **Version and dates.** Version, effective date and next review date were not provided and must be confirmed at adoption.
- **State-law links.** eCFR and LII do not carry these state codes, so links go to the official state legislature sites.
