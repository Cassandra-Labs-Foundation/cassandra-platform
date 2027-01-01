---
title: Resolution Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: v1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Resolution, Conservatorship, Liquidation, Safe Mode, Account Freeze, Trustee Handover, Records Preservation]
---

# Resolution Policy

## General Policy Statement

Pynthia Credit Union keeps a minimal, testable resolution framework. Its purpose is to protect member funds and to give NCUA, or an appointed conservator or liquidating agent, a clean and reproducible operating environment. Under stress the Credit Union will:

- detect deterioration early;
- move into a controlled safe mode that slows outflows without cutting members off;
- freeze individual accounts or the whole institution when directed;
- hand over to a trustee or conservator with full records;
- restore read-only member services by the next business open wherever feasible.

The policy covers every product, channel, critical vendor and critical system listed in the scope registry. It integrates with the Business Continuity, Information Security and BSA/AML programs. It does not restate those programs.

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Material scope change | Product, channel, vendor or system change → `scope_registry.change.detected` | 5 BD | Updated registry entry with RTO/RPO | [RS-01](#rs-01-policy-scope-registry) |
| Registry publication | Registry version approved → `scope_registry.version.approved` | 24 h of approval | Published registry for control engines | [RS-01](#rs-01-policy-scope-registry) |
| Indicator evaluation | Evaluation schedule → `ewi.sweep.completed` | Hourly (business hours); daily (after hours) | Indicator values against thresholds | [RS-02](#rs-02-early-warning-indicators-and-resolution-posture) |
| Posture change | Threshold breached → `ewi.threshold.breached` | Within next evaluation cycle | New resolution posture | [RS-02](#rs-02-early-warning-indicators-and-resolution-posture) |
| CEO summary | Weekly cutoff → `ewi.ceo_summary.sent` | Weekly | Indicator history, trend, posture | [RS-02](#rs-02-early-warning-indicators-and-resolution-posture) |
| Safe-mode activation | Safe-mode trigger → `safe_mode.triggered` | 60 min of trigger | Cap profile applied in core | [RS-03](#rs-03-safe-mode-transaction-controls) |
| Safe-mode propagation | Core change → `safe_mode.activated` | 30 min of core change | Processor confirmations | [RS-03](#rs-03-safe-mode-transaction-controls) |
| Targeted account freeze | Freeze approved → `account_freeze.approved` | 30 min of approval | Debit block on named accounts | [RS-04](#rs-04-targeted-account-freeze) |
| Institution-wide freeze | Board emergency resolution or NCUA directive → `institution_freeze.ordered` | 60 min of triggering document | Global FROZEN state and activation evidence | [RS-05](#rs-05-institution-wide-freeze) |
| Public and member notice | Freeze active → `institution_freeze.activated` | 2 h of activation | Approved notice template | [RS-05](#rs-05-institution-wide-freeze) |
| Regulator confirmation | Notice published → `institution_freeze.notice.published` | Same business day | Confirmation to NCUA | [RS-05](#rs-05-institution-wide-freeze) |
| In-flight items | Freeze activation | Within 24 h of freeze activation | Reconciled and settled in-flight items | [RS-05](#rs-05-institution-wide-freeze) |
| Read-only member portal | Freeze active → `institution_freeze.activated` | By next local business open | Balances, statements, claims instructions, contact routing | [RS-06](#rs-06-next-business-day-member-availability) |
| Initial handover packet | NCUA appointment notice → `handover.appointment.received` | 4 h of appointment notice | Personnel roster, posture, registry version | [RS-07](#rs-07-trustee-and-conservator-handover) |
| Full handover packet | NCUA appointment notice → `handover.appointment.received` | 24 h of appointment notice | Records package with checksum chain | [RS-07](#rs-07-trustee-and-conservator-handover) |
| Records package start | Triggering event → `records_package.build.started` | 2 h of triggering event | Manifest and snapshot point | [RS-08](#rs-08-resolution-records-preservation) |
| Records package complete | Build finishes → `records_package.completed` | 24 h of triggering event | Signed, encrypted package | [RS-08](#rs-08-resolution-records-preservation) |
| Package rebuild | Verification fails → `records_package.verification.failed` | 4 h of failure detection | Rebuilt package | [RS-08](#rs-08-resolution-records-preservation) |
| Monthly snapshot | Snapshot schedule → `records_package.snapshot.completed` | Monthly | Retained snapshot | [RS-08](#rs-08-resolution-records-preservation) |
| Test report | Test concludes → `resolution_test.report.published` | 10 BD of test completion | After-action report | [RS-09](#rs-09-testing-and-validation) |
| High-risk remediation | AAR published → `resolution_test.finding.closed` | 30 days of AAR publication | Closed finding | [RS-09](#rs-09-testing-and-validation) |
| Exception decision | Exception requested → `resolution_exception.decided` | CCO decides within 5 BD | Exception register entry | [RS-10](#rs-10-governance-exceptions-and-review-cadence) |
| Exception expiry warning | Exception nearing expiry | 30 days before expiry | Warning to owner | [RS-10](#rs-10-governance-exceptions-and-review-cadence) |
| Quarterly operational review | Quarter close → `resolution_review.completed` | By day 20 of following month | Review record | [RS-10](#rs-10-governance-exceptions-and-review-cadence) |
| Policy update | Material change identified → `resolution_policy.updated` | 30 days of change identification | Revised policy | [RS-10](#rs-10-governance-exceptions-and-review-cadence) |

---

## RS-01 — Policy Scope Registry {#rs-01-policy-scope-registry}

**WHY (Reg cite):**
- Federally insured credit unions must meet NCUA's insurance criteria for sound operations ([12 CFR §741.3](https://www.ecfr.gov/current/title-12/section-741.3)).
- They must maintain a security program that protects member records and critical systems ([12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0)).
- A deterministic inventory of covered products and systems is the precondition for applying freezes, limits and exports consistently.

**SYSTEM BEHAVIOR:**
- The scope registry is machine-readable. It lists in-scope products, channels, critical vendors and critical systems, each with RTO and RPO targets.
- Safe mode ([RS-03](#rs-03-safe-mode-transaction-controls)), freezes ([RS-04](#rs-04-targeted-account-freeze), [RS-05](#rs-05-institution-wide-freeze)) and records exports ([RS-08](#rs-08-resolution-records-preservation)) read only the published, approved version. They never read a draft.
- A material change must be reflected within 5 business days. An approved version must reach control engines within 24 hours.
- Periodic attestation that the registry is current is tracked by `scope_registry.attestation.due`.
- A system, vendor or channel missing from the registry is out of the control engines' reach. It is logged as a finding under [RS-10](#rs-10-governance-exceptions-and-review-cadence), not silently included.
- Access: registry writes are restricted to Risk Engineering. Version approval is recorded by the registry approver.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Scheduled registry attestation comes due | Attestation due date (`policy_obligation.deadline_on` `from scope_registry`); registry version under attestation (`policy_evidence.revision` `from scope_registry`) | Owner attestation that the registry is current (`scope_registry.attested`) | Per attestation schedule |
| Material change to an in-scope product, channel, vendor or system detected (`scope_registry.change.detected`) | Registry approver (`policy_party.approver_id` `from scope_registry`); change description (`policy_event.change_description` `from scope_registry`); RPO target (`policy_resource.recovery_objectives` `from scope_registry/rpo`); RTO target (`policy_resource.recovery_objectives` `from scope_registry/rto`) | Updated registry entry (`scope_registry.entry.updated`) | 5 BD `scope_registry.update.due_at` |
| Registry version approved (`scope_registry.version.approved`) | Approver (`policy_party.approver_id` `from scope_registry`); approved version (`policy_evidence.revision` `from scope_registry`) | Registry published to control engines (`scope_registry.published`) | 24 h of approval `scope_registry.publish.due_at` |

**ALERTS/METRICS:**
- Target: zero open `scope_registry.change.detected` items past `scope_registry.update.due_at`, and zero approved versions unpublished past `scope_registry.publish.due_at`.
- Alert on any `task.overdue` tied to `scope_registry.attestation.due`.

---

## RS-02 — Early-Warning Indicators and Resolution Posture {#rs-02-early-warning-indicators-and-resolution-posture}

**WHY (Reg cite):**
- NCUA may take enforcement action and appoint a conservator when a credit union's condition deteriorates ([12 U.S.C. §1786(h)](https://www.law.cornell.edu/uscode/text/12/1786#h)).
- NCUA may place the credit union into liquidation ([12 U.S.C. §1787](https://www.law.cornell.edu/uscode/text/12/1787)).
- Insurance criteria require ongoing monitoring of financial condition ([12 CFR §741.3](https://www.ecfr.gov/current/title-12/section-741.3)).

**SYSTEM BEHAVIOR:**
- A ruleset evaluates liquidity, net-outflow, capital/PCA, payment-failure and CAMELS-proxy indicators. It runs hourly during business hours and daily after hours.
- The ruleset moves the institution between Normal, Prepared and Elevated posture.
- Threshold values and indicator definitions are owned by the Liquidity and Capitalization Policies; this control only consumes them.
- A two-consecutive-interval rule damps noise. A posture change requires both confirmation of the prior posture and evidence that the breach held across consecutive intervals. A single breached reading does not change posture by itself.
- A recovered indicator steps posture down on the same cycle rule.
- A weekly CEO summary reports indicator history, trend and current posture as of the weekly cutoff.
- Access: ruleset thresholds are write-restricted to Risk Engineering under CCO approval. Posture is read-only to all other functions.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A previously breached indicator returns inside its threshold | Indicator identifier (`ewi.indicator_id`); recovery flag (`ewi.threshold.recovered`); indicator value (`policy_resource.indicator` `from ewi`) | Posture stepped down (`resolution_posture.changed`) | Within next evaluation cycle |
| Weekly CEO summary cutoff (`ewi.ceo_summary.sent`) | Indicator history (`policy_evidence.history` `from ewi`); indicator trend (`policy_evidence.trend` `from ewi`); current posture (`resolution_posture.current`) | CEO summary delivered (`ewi.ceo_summary.sent`) | Weekly — enforced by `ewi.summary_due_at` |
| Scheduled indicator sweep runs (`ewi.sweep.completed`) | Evaluation schedule (`policy_evidence.schedule` `from ewi`); prior breach state (`ewi.prior_breach_state`); thresholds (`policy_evidence.thresholds` `from ewi`); indicator value (`policy_resource.indicator` `from ewi`) | Sweep record (`ewi.sweep.completed`); breach flag where the two-interval rule is met (`ewi.threshold.breached`) | Hourly (business hours); daily (after hours) — enforced by `ewi.sweep.due_at` |
| Indicator threshold breached (`ewi.threshold.breached`) | Indicator identifier (`ewi.indicator_id`); indicator value (`policy_resource.indicator` `from ewi`); current posture (`resolution_posture.current`) | Posture raised to Prepared or Elevated (`resolution_posture.changed`) | Within next evaluation cycle |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before ewi.ceo_summary.sent** Prepare weekly summary. Verify posture at weekly cutoff.
- **Before ewi.sweep.completed** Keep the opening prerequisite in place. Verify indicator and interval at sweep.
- **Before resolution_posture.changed** Investigate breach. Verify prior posture and consecutive intervals.
<!-- policy-api:end -->


**ALERTS/METRICS:**
- Target: zero missed sweeps against `ewi.sweep.due_at`, and zero CEO summaries late against `ewi.summary_due_at`.
- Track the count of `ewi.threshold.breached` events that did not produce a posture change (damped), and alert on any `resolution_posture.changed` to Elevated.

---

## RS-03 — Safe-Mode Transaction Controls {#rs-03-safe-mode-transaction-controls}

**WHY (Reg cite):**
- The security program must protect member assets and the integrity of operations ([12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0)).
- Safe-and-sound operation is a condition of insurance ([12 CFR §741.3](https://www.ecfr.gov/current/title-12/section-741.3)).
- Throttling outflows under stress preserves the estate that [12 U.S.C. §1787](https://www.law.cornell.edu/uscode/text/12/1787) protects for members.

**SYSTEM BEHAVIOR:**
- When triggered, safe mode applies a cap profile (`safe_mode.cap_profile_id`) within 60 minutes. The profile sets:
  - daily and per-transaction outbound caps;
  - channel allowlists;
  - onboarding controls.
- Read-only access stays available. Critical inbound credits (payroll, benefits) remain open.
- Processors listed in the published scope registry must confirm the change within 30 minutes of the core change.
- Each outbound transaction is decided synchronously against the cap profile and the running daily outflow total. A transaction that would exceed a cap is declined. It is not queued.
- Safe mode ends only on recorded deactivation authorization, evaluated against current posture.
- Access: the safe-mode trigger and the cap profile are write-restricted to the CCO and the CEO. Risk Engineering operates the toggle.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Safe mode active in core (`safe_mode.activated`) | Cap profile (`safe_mode.cap_profile_id`); published registry version identifying processors (`policy_evidence.revision` `from scope_registry`) | Processor confirmation of propagated caps (`safe_mode.processor.confirmed`) | 30 min of core change `safe_mode.propagation.due_at` |
| Deactivation authorized (`safe_mode.deactivation.authorized`) | Current posture (`resolution_posture.current`) | Safe mode lifted (`safe_mode.deactivated`) | Immediate upon authorization |
| Outbound transaction evaluated while in safe mode (`safe_mode.transaction.decided`) | Daily outflow total (`policy_resource.total` `from safe_mode`); transaction amount (`policy_event.amount` `from transaction`); transaction type (`transaction.type`) | Approve/decline decision (`safe_mode.transaction.decided`) | Real-time (synchronous) |
| Safe mode triggered (`safe_mode.triggered`) | Current posture (`resolution_posture.current`); cap profile (`safe_mode.cap_profile_id`); trigger basis (`policy_decision.grounds` `from safe_mode`) | Caps applied in core (`safe_mode.activated`) | 60 min of trigger `safe_mode.activation.due_at` |

**ALERTS/METRICS:**
- Alert when `safe_mode.activation.due_at` or `safe_mode.propagation.due_at` passes without `safe_mode.activated` or without every in-scope `safe_mode.processor.confirmed`.
- Report the p95 decision latency of `safe_mode.transaction.decided`, and the count of declined critical inbound credits (target zero).

---

## RS-04 — Targeted Account Freeze {#rs-04-targeted-account-freeze}

**WHY (Reg cite):**
- A conservator or liquidating agent must be able to preserve member and institution assets ([12 U.S.C. §1787(b)](https://www.law.cornell.edu/uscode/text/12/1787#b)).
- Freezes must be executed within the security program ([12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0)).
- Garnishment handling must respect protected federal benefit payments ([31 CFR Part 212](https://www.ecfr.gov/current/title-31/part-212)).

**SYSTEM BEHAVIOR:**
- Within 30 minutes of approval, a targeted freeze blocks debits on the named member accounts or entities. Each freeze carries its authorizing order and any legal-process reference.
- Regulator-approved credits post in real time.
- Where a garnishment, levy, joint-owner or fiduciary instrument conflicts with the freeze, the freeze is held. Precedence is resolved before any debit is released.
- Protected federal benefit deposits follow 31 CFR Part 212.
- Release happens only against a recorded release authority.
- Access: applying and releasing freezes is restricted to Deposit Operations acting on CCO-recorded approval. The BSA/AML Officer is notified of every freeze.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Account freeze approved (`account_freeze.approved`) | Legal-process reference (`policy_evidence.matter_ref` `from account_freeze`); authorizing order (`policy_evidence.order_ref` `from account_freeze`) | Debit block applied (`account_freeze.applied`) | 30 min of approval `account_freeze.application_due_at` |
| Credit presented to a frozen account (`account_freeze.credit.presented`) | The presented credit and its regulator-approved status | Credit posted (`account_freeze.credit.posted`) | Real-time |
| Conflicting garnishment, levy, joint-owner or fiduciary claim detected (`account_freeze.legal_conflict.detected`) | The conflicting legal instrument and the account ownership structure | Precedence determination (`account_freeze.precedence.resolved`) | Immediate; freeze held pending resolution |
| Freeze release approved (`account_freeze.release.approved`) | Release authority (`policy_decision.release_authority` `from account_freeze`) | Freeze lifted (`account_freeze.released`) | Immediate upon approval |

**ALERTS/METRICS:**
- Target: zero freezes applied after `account_freeze.application_due_at`.
- Alert on any `account_freeze.legal_conflict.detected` open past one business day, and on any debit posted to an account with an active freeze (target zero).

---

## RS-05 — Institution-Wide Freeze {#rs-05-institution-wide-freeze}

**WHY (Reg cite):**
- NCUA may appoint a conservator ([12 U.S.C. §1786(h)](https://www.law.cornell.edu/uscode/text/12/1786#h)) or place the credit union into liquidation ([12 U.S.C. §1787(a)](https://www.law.cornell.edu/uscode/text/12/1787#a)).
- An institution-wide freeze on Board emergency resolution or NCUA directive preserves assets for that process.

**SYSTEM BEHAVIOR:**
- The institution enters a global FROZEN state within 60 minutes of the triggering document. The trigger is a Board emergency resolution or an NCUA directive, captured as the order reference. Activation evidence is recorded.
- Public and member notice follows within 2 hours, using the approved template. The notice record is retained. Confirmation goes to NCUA the same business day.
- In-flight items are reconciled and settled within 24 hours of activation.
- Activation also starts the read-only member service in [RS-06](#rs-06-next-business-day-member-availability).
- Access: activation is restricted to the CEO and the CCO acting on the recorded order. Communications owns the notice template. The CCO owns regulator confirmation.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Items in flight at the moment of freeze | In-flight payment and settlement items across in-scope rails | In-flight items reconciled (`institution_freeze.inflight.reconciled`) and settled (`institution_freeze.inflight.settled`) | Within 24 h of freeze activation |
| Global freeze active (`institution_freeze.activated`) | Approved notice template (`policy_evidence.template_id` `from institution_freeze`) | Public/member notice (`institution_freeze.notice.published`); notice record (`institution_freeze.notice_record`) | 2 h of activation `institution_freeze.notice.due_at` |
| Notice published (`institution_freeze.notice.published`) | Published notice and the NCUA contact of record | Confirmation to NCUA (`institution_freeze.regulator.confirmed`) | Same business day |
| Board emergency resolution or NCUA directive received (`institution_freeze.ordered`) | Order reference (`policy_evidence.order_ref` `from institution_freeze`) | FROZEN state (`institution_freeze.activated`); activation evidence (`institution_freeze.activation_evidence`) | 60 min of triggering document `institution_freeze.activation.due_at` |

**ALERTS/METRICS:**
- Alert when `institution_freeze.activation.due_at` or `institution_freeze.notice.due_at` passes without the corresponding event.
- Target: zero unreconciled in-flight items at 24 hours, and zero freezes without `institution_freeze.regulator.confirmed` by close of business.

---

## RS-06 — Next-Business-Day Member Availability {#rs-06-next-business-day-member-availability}

**WHY (Reg cite):**
- Members' insured shares are paid and protected under [12 U.S.C. §1787(d)](https://www.law.cornell.edu/uscode/text/12/1787#d) and the share insurance rules in [12 CFR Part 745](https://www.ecfr.gov/current/title-12/part-745).
- Members need timely access to balances and claims instructions to exercise those rights. [12 CFR Part 741](https://www.ecfr.gov/current/title-12/part-741) conditions insurance on sound member-facing operations.

**SYSTEM BEHAVIOR:**
- After an institution-wide freeze, the member portal and API are available by the next local business open, read-only if necessary. They provide:
  - balance inquiry;
  - statement download;
  - claims instructions from the approved template;
  - contact routing.
- If the core is unavailable, the portal serves a snapshot.
- Snapshots and personalized content are served only to an authenticated member. Every access is logged in real time.
- The same next-business-open standard applies after a conservator or liquidating-agent appointment (`handover.appointment.received`, handled in [RS-07](#rs-07-trustee-and-conservator-handover)). Today the activation row is keyed to the freeze event only; see [Assumptions & Gaps](#assumptions).
- Access: portal mode changes are restricted to IT/DevOps under CCO direction. Communications owns the claims template.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Authenticated member requests claims instructions or contact routing | Approved claims-instructions template (`policy_evidence.template_id` `from member_portal`) | Access record (`member_portal.access.logged`) | Immediate upon authorization |
| Global freeze active (`institution_freeze.activated`) | Approved claims-instructions template (`policy_evidence.template_id` `from member_portal`); core availability status (`member_portal.core_unavailable`) | Read-only mode live (`member_portal.readonly.activated`); snapshot service enabled (`member_portal.snapshot_served`) | By next local business open `member_portal.readonly_due_at` |
| Member portal access (`member_portal.access.logged`) | Member identity (`policy_party.party_id` `from member`) | Access record (`member_portal.access.logged`) | Real-time |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before member_portal.access.logged** Keep the opening prerequisite in place. Authenticate member before serving snapshot.
<!-- policy-api:end -->


**ALERTS/METRICS:**
- Alert when `member_portal.readonly_due_at` passes without `member_portal.readonly.activated`.
- Track portal availability during frozen state (target ≥ 99.5% of business hours), and keep the count of unauthenticated snapshot responses at zero.

---

## RS-07 — Trustee and Conservator Handover {#rs-07-trustee-and-conservator-handover}

**WHY (Reg cite):**
- On appointment, the conservator ([12 U.S.C. §1786(h)](https://www.law.cornell.edu/uscode/text/12/1786#h)) or liquidating agent ([12 U.S.C. §1787(a)–(b)](https://www.law.cornell.edu/uscode/text/12/1787)) succeeds to the credit union's books, records and assets.
- Involuntary liquidation and payout proceed under [12 CFR Part 709](https://www.ecfr.gov/current/title-12/part-709).
- An emergency merger under [12 CFR Part 708b](https://www.ecfr.gov/current/title-12/part-708b) requires the same handover readiness.

**SYSTEM BEHAVIOR:**
- On receipt of an NCUA appointment notice, the appointment is registered immediately with its reference, authority status, and trustee contact and identity.
- Within 4 hours, an initial packet is delivered. It contains the personnel roster, current resolution posture and the published scope-registry version. Delivery depends on confirming that the posture is current.
- Trustee access is provisioned concurrently with the initial packet. It is scoped, credentialed and set to expire on a fixed date.
- Within 24 hours, a full packet is delivered. It contains the records package from [RS-08](#rs-08-resolution-records-preservation) with its checksum chain.
- Every trustee action is logged in real time.
- Access: trustee credentials are provisioned by IT/DevOps within the recorded access scope. No other privileged access is granted to the trustee without a new scope record.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Full handover packet assembled after appointment notice | Records package artifact (`policy_evidence.artifact_id` `from records_package`); checksum chain (`records_package.checksum_chain`) | Full packet delivered (`handover.full_packet.delivered`) | 24 h of appointment notice `handover.full_due_at` |
| Initial handover packet assembled after appointment notice | Personnel roster (`handover.personnel_roster`); current posture (`resolution_posture.current`); published registry version (`policy_evidence.revision` `from scope_registry`) | Initial packet delivered (`handover.initial_packet.delivered`) | 4 h of appointment notice `handover.initial_due_at` |
| Trustee access updated (`handover.access.updated`) | Access expiry date (`policy_obligation.deadline_on` `from handover`); access scope (`policy_resource.access_scope` `from handover`); access grant (`handover.trustee_access_grant_id`); trustee credential (`policy_party.credential_id` `from handover`) | Trustee access action record (`handover.trustee_action.logged`) | Concurrent with initial packet delivery |
| NCUA appointment notice received (`handover.appointment.received`) | Appointment reference (`handover.appointment_reference`); appointment status (`policy_decision.authority_status` `from handover`); trustee contact (`policy_party.contact` `from handover`); trustee identity (`policy_party.identity` `from handover`) | Appointment registered and handover clocks opened | Immediate |
| Trustee acts in a Credit Union system (`handover.trustee_action.logged`) | The trustee session and the action taken | Trustee action record (`handover.trustee_action.logged`) | Real-time |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before handover.initial_packet.delivered** Assemble handover packet. Verify current posture before packet delivery.
<!-- policy-api:end -->


**ALERTS/METRICS:**
- Alert when `handover.initial_due_at` or `handover.full_due_at` passes without delivery.
- Alert on any trustee access still active past its expiry date (target zero).
- Report time from `handover.appointment.received` to `handover.initial_packet.delivered`.

---

## RS-08 — Resolution Records Preservation {#rs-08-resolution-records-preservation}

**WHY (Reg cite):**
- Credit unions must maintain a vital records preservation program so that records can be reconstructed after a disaster or resolution event ([12 CFR §749.2](https://www.ecfr.gov/current/title-12/section-749.2); [Part 749](https://www.ecfr.gov/current/title-12/part-749)).
- The liquidating agent relies on those records for claims and payout ([12 CFR Part 709](https://www.ecfr.gov/current/title-12/part-709); [12 U.S.C. §1787(b)](https://www.law.cornell.edu/uscode/text/12/1787#b)).

**SYSTEM BEHAVIOR:**
- A resolution records package is started within 2 hours and completed within 24 hours of a triggering event. The triggering events are an institution-wide freeze or an appointment notice. The package contains:
  - member, share and loan ledgers;
  - ACH and card histories;
  - the general ledger;
  - governance minutes;
  - contracts;
  - BSA logs.
- Each package has a manifest, a snapshot point, signed checksums and an encrypted archive.
- Monthly snapshots are retained on schedule.
- A package that fails verification is rebuilt within 4 hours. A failed package is never delivered.
- Retention periods come from the Record Retention Policy. BSA log handling follows the BSA Policy.
- Access: package build and decryption keys are restricted to IT/DevOps and the CCO. Package contents are read-only once sealed.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Package build starts (`records_package.build.started`) | Package manifest (`policy_evidence.manifest_id` `from records_package`); snapshot point (`records_package.snapshot_as_of`) | Build start record (`records_package.build.started`) | 2 h of triggering event `records_package.start_due_at` |
| Package build finishes (`records_package.completed`) | Package artifact (`policy_evidence.artifact_id` `from records_package`); checksum chain (`records_package.checksum_chain`); manifest (`policy_evidence.manifest_id` `from records_package`); snapshot record (`policy_evidence.record_id` `from records_package`) | Sealed, encrypted package (`records_package.completed`) | 24 h of triggering event `records_package.complete_due_at` |
| Monthly snapshot runs (`records_package.snapshot.completed`) | Snapshot schedule (`policy_evidence.schedule` `from records_package`) | Retained snapshot (`records_package.snapshot.completed`) | Monthly — enforced by `records_package.snapshot_due` |
| Package fails verification (`records_package.verification.failed`) | Failure reason (`policy_finding.failure_reason` `from records_package`) | Failure record and rebuild start (`records_package.verification.failed`) | Immediate; rebuild must complete within 4 h of failure detection |

**ALERTS/METRICS:**
- Target: zero missed monthly snapshots against `records_package.snapshot_due`, and zero packages past `records_package.complete_due_at`.
- Alert on every `records_package.verification.failed`, and track rebuild time against the 4-hour limit.

---

## RS-09 — Testing and Validation {#rs-09-testing-and-validation}

**WHY (Reg cite):**
- The security program must be effective, which requires testing its response capabilities ([12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0)).
- Vital records must be recoverable ([12 CFR §749.2](https://www.ecfr.gov/current/title-12/section-749.2)).
- Examiners assess exercises and remediation against the [FFIEC IT Handbook — Business Continuity Management](https://ithandbook.ffiec.gov/it-booklets/business-continuity-management/).

**SYSTEM BEHAVIOR:**
- The annual test calendar includes:
  - semiannual failover drills covering safe mode and freezes;
  - quarterly restore tests of the records package;
  - an annual trustee tabletop covering handover.
- Each test names its plan, sandbox baseline and type.
- Findings are recorded at test conclusion with severity. The after-action report publishes within 10 business days. Findings open with a remediation due date when the report publishes.
- High-risk findings are closed within 30 days of publication.
- Internal Audit independently tests the effectiveness of these controls.
- Access: test results and findings are write-restricted to Risk Engineering. Closure evidence is reviewed by the CCO.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Test concludes (`resolution_test.completed`) | Finding identifiers (`policy_finding.finding_id` `from resolution_test`); finding severity (`policy_finding.severity` `from resolution_test`) | Test completion record (`resolution_test.completed`) | Immediate upon test conclusion |
| Finding remediated (`resolution_test.finding.closed`) | Remediation evidence for the finding | Closed finding (`resolution_test.finding.closed`) | 30 days of AAR publication `resolution_test.remediation.due_at` |
| Finding opened from the after-action report (`resolution_test.finding.opened`) | Remediation due date (`policy_obligation.deadline_at` `from resolution_test/remediation`) | Open finding (`resolution_test.finding.opened`) | Immediate upon AAR publication |
| After-action report published (`resolution_test.report.published`) | Remediation owner (`policy_party.owner` `from resolution_test`); report due date (`policy_obligation.deadline_at` `from resolution_test/report`) | Published report (`resolution_test.report.published`) | 10 BD of test completion `resolution_test.report.due_at` |
| Test scheduled (`resolution_test.scheduled`) | Test plan (`policy_evidence.plan_id` `from resolution_test`); sandbox baseline (`policy_resource.environment` `from resolution_test`); test type (`policy_decision.review_type` `from resolution_test`) | Scheduled test (`resolution_test.scheduled`) | Per annual test calendar |

**ALERTS/METRICS:**
- Target: 100% of calendar tests executed.
- Target: zero reports past `resolution_test.report.due_at`, and zero high-risk findings past `resolution_test.remediation.due_at`.
- Report finding aging by severity each quarter.

---

## RS-10 — Governance, Exceptions and Review Cadence {#rs-10-governance-exceptions-and-review-cadence}

**WHY (Reg cite):**
- Board-level oversight of safety and soundness is a condition of insurance ([12 CFR Part 741](https://www.ecfr.gov/current/title-12/part-741); [§741.3](https://www.ecfr.gov/current/title-12/section-741.3)).
- The security program must be kept current ([12 CFR §748.0](https://www.ecfr.gov/current/title-12/section-748.0)).
- BSA compliance procedures require the BSA Officer's participation ([12 CFR §748.2](https://www.ecfr.gov/current/title-12/section-748.2)).
- Federal credit union directors' duties are set out in [12 CFR §701.4](https://www.ecfr.gov/current/title-12/section-701.4).

**SYSTEM BEHAVIOR:**
- The CCO maintains a resolution RACI and an exception register.
- Each exception carries a description and a fixed expiry. The CCO decides requested exceptions within 5 business days. Owners are warned 30 days before expiry.
- A quarterly operational review is completed by day 20 of the month after quarter end. It covers:
  - posture history;
  - open exceptions;
  - current posture;
  - the published registry version.
- Quarterly sign-off depends on reconciling the posture history, not merely on the review being scheduled.
- The policy is updated within 30 days of any identified material change.
- Access: the exception register and policy text are write-restricted to the CCO. The Board, CEO, Risk Engineering, IT/DevOps, Communications and the BSA/AML Officer have read access.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Exception approaches expiry | Exception expiry (`policy_obligation.expires_at` `from resolution_exception`) | Expiry warning to the exception owner and CCO | 30 days before expiry |
| Exception requested and decided (`resolution_exception.decided`) | Exception description (`policy_finding.description` `from resolution_exception`); exception expiry (`policy_obligation.expires_at` `from resolution_exception`) | Exception decision in the register (`resolution_exception.decided`) | Immediate upon request; CCO must decide within 5 BD |
| Policy revised after a material change (`resolution_policy.updated`) | Change identification (`policy_finding.identified` `from resolution_policy`); change description (`policy_event.change_description` `from resolution_policy`) | Revised policy (`resolution_policy.updated`) | 30 days of change identification `resolution_policy.update.due_at` |
| Quarterly operational review completed (`resolution_review.completed`) | Indicator history (`policy_evidence.history` `from ewi`); exception descriptions (`policy_finding.description` `from resolution_exception`); exception expiries (`policy_obligation.expires_at` `from resolution_exception`); current posture (`resolution_posture.current`); published registry version (`policy_evidence.revision` `from scope_registry`) | Quarterly review record (`resolution_review.completed`) | By day 20 of following month `resolution_review.due` |
<!-- policy-api:start -->
**Action checks**

Keep the original deadlines, alerts and independent approval. Review status alone never authorizes action.

- **Before resolution_review.completed** Open quarterly review. Reconcile posture history before quarterly signoff.
<!-- policy-api:end -->


**ALERTS/METRICS:**
- Target: zero expired exceptions still in force.
- Target: zero reviews past `resolution_review.due`, and zero policy revisions past `resolution_policy.update.due_at`.
- Alert on any `task.overdue` in this control.

---

## Governance & Sign-Off {#governance}

- **Owner:** Patrick Wilson, Chief Compliance Officer. The Owner is accountable for every control in this policy.
- **Approvers:** Patrick Wilson, Chief Compliance Officer.
- **Required participants:** Board of Directors, CEO, Risk Engineering, IT/DevOps, Communications, BSA/AML Officer.
- **Independent assurance:** Internal Audit tests control effectiveness, as described in [RS-09](#rs-09-testing-and-validation).
- **Review cadence:**
  - Full policy review every 12 months.
  - Quarterly operational review and material-change updates under [RS-10](#rs-10-governance-exceptions-and-review-cadence).
- **Cross-references (out of scope here):**
  - Liquidity Policy: early-warning thresholds, contingency funding, "less than well-capitalized" liquidity triggers.
  - Capitalization Policy: PCA capital tiers.
  - Business Continuity Plan: going-concern disruptions.
  - Record Retention Policy: retention schedules.
  - BSA Policy: SAR/CTR preservation.
  - Third-Party Risk Policy: vendor continuity through receivership.

| Role | Name | Signature | Date |
|---|---|---|---|
| Owner | Patrick Wilson, Chief Compliance Officer | | |
| Approver | Patrick Wilson, Chief Compliance Officer | | |

## Assumptions & Gaps {#assumptions}

- **Engineering vocabulary is provisional.** `transaction.type` is not yet registered in `core-vocabulary.json`. It uses the agreed provisional spelling and must be confirmed by engineering before the next review. No new object prefixes or actions were coined.
- **Uncoded rows.** Several inherited EVENTS rows have no trigger, input or output codes. Engineering needs to register the missing evidence for each:
  - RS-01: attestation trigger.
  - RS-02: recovery trigger.
  - RS-04: presented-credit and legal-conflict inputs.
  - RS-05: in-flight trigger and inputs; regulator-confirmation inputs.
  - RS-06: member claims-access trigger.
  - RS-07: packet triggers, appointment-registration output, trustee-action inputs.
  - RS-09: closure-evidence input.
  - RS-10: expiry-warning trigger and output.
- **Charter type.** The Credit Union is assumed to be federally insured by NCUA, so 12 U.S.C. §1786/§1787 and Parts 709, 741, 745, 748 and 749 apply. If it is state-chartered, §701.4 applies only as an internal standard. The state supervisory authority's role in conservatorship and liquidation also needs to be added.
- **Scope overlap on early-warning indicators.** PATRICK_NOTES place pre-resolution early-warning indicators in the Liquidity Policy but also require control (b). RS-02 therefore consumes thresholds owned by the Liquidity and Capitalization Policies and owns only the posture mechanics.
- **Handover-triggered portal availability.** The requirement covers "a freeze or handover", but the only RS-06 activation row is keyed to an institution-wide freeze. A handover without a prior freeze has no activation row. Adding one requires a policy revision.
- **Institution-wide freeze release.** No EVENTS row governs lifting a global freeze, although the vocabulary supports that event. The release authority and timing need to be defined.
- **Safe-mode carve-outs.** Channel allowlists, onboarding controls and the inbound-credit carve-out (payroll, benefits) have no dedicated evidence in the inherited rows. Today they are enforced only through the cap profile.
- **Garnishment and fiduciary precedence.** Precedence rules for garnishments, levies, joint owners and fiduciaries depend on state law and 31 CFR Part 212. Legal must confirm the precedence matrix.
- **Triggering events for the records package.** RS-08 assumes the "triggering event" is an institution-wide freeze or an NCUA appointment notice.
- **Remediation severity.** The 30-day remediation deadline is applied to high-risk findings, as PATRICK_NOTES state. Deadlines for other severities are owner-set and undefined.
- **Quarterly review timing.** "Day 20 of following month" is read as the month after each calendar quarter end.
- **Single approver.** The Owner is also the sole Approver. Given the resolution powers involved, Board or Board-committee approval of this policy is recommended.
- **Part 748 numbering.** AUTHORITY_HINTS cite §748.0–§748.3. Only §748.0–§748.2 are cited here; confirm whether a §748.3 is intended.
- **Reference material.** The reference documents are a bank holding company resolution plan and the FDIC Resolutions Handbook. Only transferable practices were used: next-business-day reopening, custody of records at closing, and claims notice. FDIC and Dodd-Frank §165(d) authorities do not apply to the Credit Union and are not cited.
- **Dates.** The effective and next-review dates are TBD pending approval.
