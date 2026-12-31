# Codes the redrafted policies no longer cite

**Status: accepted for now, to be reviewed.** Lorenzo, 2026-12-31: "Let's accept them as gone for now, but write a note that we should review it later. I don't like this idea that the requirements are changing like this."

When 19 policies were redrafted on 2026-12-31, every published event row was kept, but the new prose, alerts and timing tables stopped citing the codes below. Each was cited by the old document of the control named beside it and by no event row. A cited code is something the policy asks the API to provide, so each line is a requirement that went away without anyone deciding it should.

To review: for each code, read the old text of the control (`git show 3f7029a8:compliance/policies/<slug>/<slug>.md`) and decide whether the requirement was real. If it was, it goes back into the policy. If it was a loose mention, it stays gone.

Counting each control separately, 145 citations were lost in 89 controls of 18 policies: the 70 codes below, some cited by more than one control, and the 69 citations in the second table.

Since 2026-12-31 the save gate refuses a draft that does this again: a control may not stop citing a code its published text cites unless a person lists the code in `policy-retired-codes.json` with a reason. See `core/policy-api.md`.

| Code | Cited before by |
|---|---|
| `access.authenticated` | privacy PR-04 |
| `access.poa.validated` | privacy PR-04 |
| `alco.ratio_review` | basel-ii-standardized-approach-framework BA-08 |
| `auditor.access_denial_detail` | audit AU-03 |
| `capital.buffer_eroded` | capitalization CP-04 |
| `collections.policy_bound` | collections CO-01 |
| `complaint.direct` | collections CO-06 |
| `complaint.privacy` | privacy PR-10 |
| `connection.consent` | privacy PR-15 |
| `control.owner_vacated` | internal-controls IC-01 |
| `destruction_log.mismatch` | privacy PR-08, record-retention RR-04 |
| `disclosure.change_in_terms.classified_nonadverse` | truth-in-savings TIS-03 |
| `dispute.rege_clock` | member MP-04 |
| `document.retention_schedule` | investment IP-15 |
| `ecommerce.session_authenticated` | e-commerce EC-03 |
| `employee.role.changed` | information-security IS-06, internal-controls IC-05, investment IP-16 |
| `eps.auth_failure_threshold.reached` | electronic-payment-systems EPS-05 |
| `eps.staffing.backup_map` | electronic-payment-systems EPS-09 |
| `eps.staffing.critical_roles` | electronic-payment-systems EPS-09 |
| `eps.test.signed_off` | electronic-payment-systems EPS-10 |
| `eps.training.guide_version` | electronic-payment-systems EPS-09 |
| `eps.training_fraud_comm` | electronic-payment-systems EPS-09 |
| `expulsion.board_report` | member MP-06 |
| `furnishing.idtheft_dispute` | collections CO-07 |
| `insurance.fidelity_bond.deficient` | reimbursement-insurance-indemnification RII-02 |
| `kri.data_stale` | enterprise-risk-management ERM-05 |
| `liquidity.cfp_trigger` | basel-ii-standardized-approach-framework BA-05 |
| `loan.classified_substandard` | collections CO-03 |
| `loan.delinquency_day_20` | collections CO-02 |
| `loan.io_capitalization` | collections CO-04 |
| `loan_pricing.hpml` | lending LP-10 |
| `member.closure_payout` | member MP-05 |
| `overdraft.daily_report_generated` | collections CO-10 |
| `overdraft.fee_assessed` | collections CO-10 |
| `overdraft.referral` | collections CO-10 |
| `policy.noncompliance` | investment IP-01 |
| `policy.review_due_soon` | investment IP-01 |
| `policy.review_warning_at` | compliance CM-09, investment IP-01 |
| `position.days_to_liquidate` | investment IP-06 |
| `position.policy_tagged` | investment IP-01 |
| `privacy.data_classification` | privacy PR-12 |
| `privacy.esign_access_confirmation` | privacy PR-11 |
| `privacy.optout.revoked` | privacy PR-02 |
| `privacy.optout_enforced` | privacy PR-02 |
| `product.initiated` | compliance CM-04, compliance CM-09 |
| `product_menu.steering_review` | lending LP-12 |
| `record.dispositioned` | record-retention RR-07 |
| `repo.margin_call` | investment IP-09 |
| `risk.impact_score` | enterprise-risk-management ERM-04 |
| `risk.last_assessed_at` | enterprise-risk-management ERM-04 |
| `risk.likelihood_score` | enterprise-risk-management ERM-04 |
| `risk.reassessed` | enterprise-risk-management ERM-04 |
| `risk.registered` | enterprise-risk-management ERM-04 |
| `risk_breach.excursion_size` | enterprise-risk-management ERM-06 |
| `risk_scale.exemption_id` | enterprise-risk-management ERM-03 |
| `trade.approval` | investment IP-02 |
| `trade.exception_raised` | investment IP-02, investment IP-11 |
| `trade.permissibility` | investment IP-03 |
| `trade.pretrade_checklist` | investment IP-11 |
| `transaction.approval_required` | internal-controls IC-03 |
| `vendor.clause_exception` | third-party-risk TR-05 |
| `vendor.clause_library_version` | third-party-risk TR-05 |
| `vendor.core_tag` | third-party-risk TR-06 |
| `vendor.destruction_certificate` | third-party-risk TR-09 |
| `vendor.governance_map` | third-party-risk TR-01 |
| `vendor.incident_history` | third-party-risk TR-11 |
| `vendor.inherent_risk` | third-party-risk TR-02 |
| `vendor.privacy.blocked` | privacy PR-07 |
| `vendor.provisional_engagement` | third-party-risk TR-03 |
| `vendor.remediation_plan_accepted` | third-party-risk TR-07 |

## Codes still cited somewhere, but no longer by a control that used to cite them

The same drift at a smaller scale, found by the independent agent that updated the walk: 69 citations of 66 codes. The walk's pin does not cover these, since it records code names only. They are owed the same review.

| Code | Control that no longer cites it |
|---|---|
| `access.review_attestation` | internal-controls IC-05 |
| `access.review_attestation` | privacy PR-06 |
| `account.balance` | truth-in-savings TIS-05 |
| `advertising.review.completed` | lending LP-12 |
| `capital.distribution_restriction` | capitalization CP-04 |
| `capital.icaap_cycle` | capitalization CP-10 |
| `capital.irr_measures` | basel-ii-standardized-approach-framework BA-07 |
| `capital.max_payout_ratio` | capitalization CP-09 |
| `capital.targets` | capitalization CP-03 |
| `change.emergency_justification` | internal-controls IC-05 |
| `control.framework.approved` | internal-controls IC-07 |
| `credit_config.change.requested` | lending LP-04 |
| `destruction_log.entry_id` | privacy PR-08 |
| `destruction_log.mismatch.detected` | information-security IS-18 |
| `disposal.certificate` | privacy PR-08 |
| `eps.service.activated` | electronic-payment-systems EPS-10 |
| `fee.overdraft` | truth-in-savings TIS-02 |
| `finding.opened` | compliance CM-05 |
| `finding.opened` | enterprise-risk-management ERM-04 |
| `governance.raci_registry` | compliance CM-03 |
| `incident.contained` | privacy PR-18 |
| `incident.created` | enterprise-risk-management ERM-04 |
| `indemnification.federal_screen.flagged` | reimbursement-insurance-indemnification RII-03 |
| `insider.credit_threshold_exceeded` | lending LP-14 |
| `insider.terms_parity` | lending LP-14 |
| `kri.status_evaluated` | enterprise-risk-management ERM-05 |
| `legal_hold.matter_ref` | record-retention RR-05 |
| `liquidity.report` | investment IP-06 |
| `lo_comp.plan_terms` | lending LP-10 |
| `loan.repayment_evidence` | collections CO-03 |
| `loan.well_secured.documented` | collections CO-02 |
| `member.contact_preferences` | member MP-03 |
| `member.identity_check_method` | privacy PR-04 |
| `monitoring.findings` | internal-controls IC-07 |
| `monitoring.sample_drawn` | internal-controls IC-07 |
| `policy.approver_id` | investment IP-18 |
| `policy.board.approval.due_at` | compliance CM-09 |
| `policy.board_approved_at` | investment IP-18 |
| `policy.change_summary` | investment IP-18 |
| `policy.document_id` | basel-ii-standardized-approach-framework BA-05 |
| `policy.draft_redline` | investment IP-18 |
| `position.stress_haircut` | investment IP-06 |
| `pricing.exception.decided` | lending LP-10 |
| `record.disposal_eligible` | reimbursement-insurance-indemnification RII-09 |
| `record.hold_status` | record-retention RR-05 |
| `record.legal_hold_flag` | record-retention RR-05 |
| `record.legal_hold_flag` | reimbursement-insurance-indemnification RII-09 |
| `record.retention_anchor` | record-retention RR-07 |
| `record.storage_medium` | record-retention RR-02 |
| `redflag.stepup.completed` | member MP-02 |
| `regulatory.change_implemented` | compliance CM-04 |
| `regulatory.correspondence.received` | compliance CM-02 |
| `risk.inherent_score` | enterprise-risk-management ERM-04 |
| `risk.remediation_evidence` | enterprise-risk-management ERM-04 |
| `rwa.ccf_map` | basel-ii-standardized-approach-framework BA-04 |
| `schedule_a.retention_period` | record-retention RR-11 |
| `service.reclassified_as_dispute` | member MP-04 |
| `siem.source_silent` | e-commerce EC-09 |
| `socialmedia.post.approved` | truth-in-savings TIS-07 |
| `sod.conflict.detected` | investment IP-14 |
| `training.completed` | compliance CM-05 |
| `training.completion_status` | record-retention RR-10 |
| `vendor.contract_blocked_raci` | third-party-risk TR-05 |
| `vendor.criticality_tier` | third-party-risk TR-02 |
| `vendor.dr_test_results` | third-party-risk TR-06 |
| `vendor.due_diligence_artifact_id` | third-party-risk TR-04 |
| `vendor.glba_clause` | privacy PR-03 |
| `vendor.onboarding.started` | information-security IS-11 |
| `vendor.risk_assessment` | third-party-risk TR-03 |

`vendor.annual.review.due_at` is newly cited by electronic-payment-systems EPS-08.
