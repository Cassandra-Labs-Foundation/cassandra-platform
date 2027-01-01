---
title: Cash Policy (Table-First, Design-Overlay v3)
owner: Patrick Wilson, Chief Compliance Officer
version: 1.0
effective: TBD
next_review: TBD
approvers:
  - Patrick Wilson, Chief Compliance Officer
tags: [Compliance, Cash, Cash Control, Cash Management, Vault, Teller, ATM, ITM, Dual Control, Over/Short, Surprise Count, BSA/AML, Fidelity Bond]
---

# Cash Policy

## General Policy Statement

Pynthia Credit Union keeps physical currency safe, within limits, and tied to the general ledger every day. This policy merges the former Cash Control and Cash Management policies into one program. It covers every employee who handles cash and every location or channel where cash is received, disbursed, stored, shipped or reconciled: branches, the operations center, ATMs/ITMs, cash recyclers, petty cash and night depositories.

The program does four things:

- sets Board-approved enterprise and per-asset cash limits;
- enforces dual control and segregation of duties;
- reconciles cash to the GL daily;
- feeds exceptions and anomalies into the BSA/AML governance cadence.

The Board delegates day-to-day control to management. It keeps ultimate responsibility through limit approval, surprise counts, independent audits, and review of Supervisory Committee and regulatory examination results.

**Out of scope:**

- Share and deposit terms (Truth in Savings Policy, Member Policy).
- Investment of excess cash and liquidity management (Investment Policy, Liquidity Policy).
- BSA/AML program design, SAR/CTR filing and the Travel Rule (BSA Policy).
- Wire, ACH and electronic channels (Electronic Payment Systems Policy).
- Information-security controls for cash systems (Information Security Policy).
- Record-retention schedules beyond cash evidence (Record Retention Policy).

## Timing Matrix {#timing-matrix}

| Scenario | Trigger (human → event) | Deadline | Content Reference | Control |
|---|---|---:|---|---|
| Cash exception identified | Exception logged → `cash.exception.logged` | Same day as exception identified | Exception register entry with rationale and risk acceptance | [CA-01](#ca-01-governance-and-delegation) |
| Monthly cash KRI close | Month closes → `cash.kri_month.closed` | 15 calendar days after month end | KRI/KPI pack, over/short report | [CA-01](#ca-01-governance-and-delegation), [CA-07](#ca-07-over-short-monitoring), [CA-12](#ca-12-monitoring-reporting-and-recordkeeping) |
| Quarterly Board cash summary | Governance quarter closes → `cash.governance_quarter.closed` | 15 calendar days after quarter end | Exception register, KRIs, over/short summary | [CA-01](#ca-01-governance-and-delegation) |
| Annual policy and scope review | Board review opens → `policy.board_review.started` | Annual | Policy revision; scope attestation | [CA-01](#ca-01-governance-and-delegation), [CA-02](#ca-02-scope-and-applicability) |
| New cash asset, role or location | Coverage change detected → `scope_registry.change.detected` | Before go-live | Scope registry entry | [CA-02](#ca-02-scope-and-applicability) |
| Enterprise cash cap breached | Daily position exceeds cap → `cash.enterprise_limit.breached` | Same business day | Remediation record | [CA-03](#ca-03-enterprise-cash-limit) |
| Load against a per-asset limit | Load requested → `cash.load.requested` | Real-time | Load decision or block alert | [CA-04](#ca-04-location-and-device-cash-limits) |
| Cash custodian separates | Employee separated → `employee.separated` | Immediately (before last working hour) | Custody revocation | [CA-05](#ca-05-dual-control-keys-and-combinations) |
| Key/combination rotation | Rotation timer → `cash.custody.rotation_due_at` | ≤ 90 days from last rotation | Coverage attestation | [CA-05](#ca-05-dual-control-keys-and-combinations) |
| Daily reconciliation | Recon day closes → `cash.recon_day.closed` | Same business day | Reconciliation to GL | [CA-06](#ca-06-reconciliation-and-gl-controls) |
| Over/short recorded | Drawer or device off → `cash.overshort.recorded` | Same business day (posting); investigation within 1 business day | Posting and investigation | [CA-07](#ca-07-over-short-monitoring) |
| Night-drop seal mismatch | Seal mismatch → `cash.seal.mismatch` | Immediately | Incident record | [CA-08](#ca-08-atm-itm-night-drop-and-shipments) |
| Cash shipment received | Shipment received → `cash.shipment.received` | Same business day | Verification against courier receipt and GL | [CA-08](#ca-08-atm-itm-night-drop-and-shipments) |
| Surprise count cycle | Count due → `cash.surprise_count.due` | ≥ 1 per site per month | Count results | [CA-09](#ca-09-surprise-cash-counts-and-audits) |
| Seasonal limit deviation | Deviation requested → `cash.deviation.requested` | Before limit is exceeded | Board deviation decision | [CA-10](#ca-10-seasonal-deviations-and-exceptions) |
| New hire in a cash role | Employee hired → `employee.hired` | Within 30 days of hire | Training assignment | [CA-11](#ca-11-training-and-competency) |
| Examiner or AML tester export | Export requested → `exam.export.requested` | On demand (target: within 1 business day of request) | Evidence export package | [CA-12](#ca-12-monitoring-reporting-and-recordkeeping) |

---

## CA-01 — Governance and Delegation {#ca-01-governance-and-delegation}

**WHY (Reg cite):** The board of directors is responsible for the credit union's general direction and control ([12 U.S.C. §1761b](https://www.law.cornell.edu/uscode/text/12/1761b)). The AML program must be board-approved and include internal controls over cash activity ([31 U.S.C. §5318(h)](https://www.law.cornell.edu/uscode/text/31/5318#h); [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210); [12 CFR §748.2(c)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c))).

**SYSTEM BEHAVIOR:**
- **Board role.** The Board approves this policy and the cash limits schedule.
- **Exceptions.** Every cash exception is entered in the exception register on the day it is identified. Each entry carries its rationale and documented risk acceptance.
- **Monthly KRIs.** Cash balances against limits, the enterprise position and over/short amounts are published within 15 calendar days of month end. They feed the AML governance dashboard.
- **Quarterly Board summary.** The exception register, KRIs and over/short summary go to the Board within 15 calendar days of quarter end.
- **Annual review.** The review uses the exception summary and KRI trend. A revision takes effect only when the Board approves it and the new version is published. Draft revisions do not change any limit.
- **Access.** Exception register entries and policy revisions are write-restricted to Compliance. Operations and the BSA Officer have read access.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A cash exception is identified and logged (`cash.exception.logged`) | Exception rationale (`policy_decision.exception_reason` `from exception`), documented risk acceptance (`policy_decision.acceptance` `from exception`) | Exception register entry (`cash.exception_register`) | Same day as exception identified |
| The governance quarter closes (`cash.governance_quarter.closed`) | Exception register (`policy_evidence.register` `from cash`), cash KRIs (`cash.kri`), over/short monthly summary (`cash.overshort.monthly_summary`) | Quarterly cash summary delivered to the Board (`board.cash_summary.delivered`) | 15 calendar days after quarter end |
| The KRI month closes (`cash.kri_month.closed`) | Asset balances (`policy_resource.balance` `from cash`), enterprise position (`cash.enterprise_position`), over/short amounts (`policy_event.amount` `from cash/overshort`) | Monthly cash KRI pack (`cash.kri.published`) | 15 calendar days after month end `cash.kri.publish.due_at` |
| The annual Board review opens (`policy.board_review.started`) | Exception register summary (`policy_evidence.summary` `from cash`), KRI trend (`policy_evidence.trend` `from cash`), current policy version (`policy_evidence.revision` `from policy`) | Board approval and published revision (`policy.board.approved`, `policy.revision.published`) | Annual `policy.review.due_at` |

**ALERTS/METRICS:**
- Target zero exceptions logged later than the day identified.
- Target zero KRI packs or Board summaries past the 15-day deadline.
- `policy.review.due_at` raises an aging alert 30 days before the annual review date.

---

## CA-02 — Scope and Applicability {#ca-02-scope-and-applicability}

**WHY (Reg cite):** The written security program must cover every office and protect against robbery, burglary, larceny and embezzlement ([12 CFR §748.0(a)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(a)), [§748.0(b)(1)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)(1))). AML internal controls must reach every cash channel ([12 CFR §748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1))).

**SYSTEM BEHAVIOR:**
- **Registry contents.** The scope registry tags every covered employee role, activity and cash asset or location: vaults, drawers, ATMs/ITMs, recyclers, petty cash and night drops.
- **Before go-live.** Any new cash asset, location or role must appear in the registry before go-live.
- **Versions.** A registry version becomes effective the same day the Board approves it.
- **Small sites.** Where staffing cannot support full segregation of duties, the registry entry records the compensating review used at that site.
- **Annual attestation.** Coverage is attested each year during the policy review.
- **Access.** The scope registry is write-restricted to Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| The annual Board review opens (`policy.board_review.started`) | Current scope registry version (`policy_evidence.revision` `from scope_registry`) | Annual scope attestation (`scope_registry.attested`) | Annual `scope_registry.attestation.due` |
| A new or changed cash asset, location or role is detected (`scope_registry.change.detected`) | Cash asset identifier (`policy_resource.resource_id` `from cash`), cash location identifier (`policy_resource.resource_id` `from cash/location`) | Updated registry entry (`scope_registry.entry.updated`) | Before go-live |
| A registry version is published for approval (`scope_registry.published`) | Board resolution (`policy_decision.resolution_id` `from board`) | Approved registry version (`scope_registry.version.approved`) | Same day as Board approval |

**ALERTS/METRICS:**
- Target zero cash assets transacting without a registry entry.
- Target zero registry changes approved after go-live.
- Attestation completion tracked against `scope_registry.attestation.due`.

---

## CA-03 — Enterprise Cash Limit {#ca-03-enterprise-cash-limit}

**WHY (Reg cite):** The Board must keep fidelity bond coverage adequate to the credit union's exposures ([12 CFR §713.2](https://www.ecfr.gov/current/title-12/section-713.2); [§713.5](https://www.ecfr.gov/current/title-12/section-713.5)). The security program must limit loss from theft ([12 CFR §748.0(b)(1)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)(1))). Capping total cash holds the exposure inside those bounds.

**SYSTEM BEHAVIOR:**
- **Daily check.** At end of business, the enterprise cash position is compared with the Board-approved percentage of total assets taken from the GL.
- **Warning.** When the position passes the warning level, Treasury is notified the same business day to invest the excess. The investment itself is governed by the Investment Policy.
- **Breach.** A breach opens a same-business-day remediation timer, and the custodian of record is named.
- **Limit changes.** A change to the enterprise percentage takes effect only under a Board resolution dated before the effective date.
- **Carve-out.** A per-asset exception ticket (`cash.exception_ticket.id`) never raises the enterprise cap. Only a Board deviation under [CA-10](#ca-10-seasonal-deviations-and-exceptions) can raise it, and only for the whitelisted period.
- **Access.** The enterprise percentage is write-restricted to Compliance and may be set only from a Board resolution.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| The enterprise cap is breached (`cash.enterprise_limit.breached`) | Custodian of record (`policy_party.actor_id` `from cash/custodian`) | Remediation record and remediation timer (`cash.enterprise_limit.remediated`, `cash.enterprise_limit.remediation.due_at`) | Same business day |
| The position passes the warning level (`cash.enterprise_limit.warning`) | Excess over the cap (`policy_finding.excursion` `from cash`), remaining headroom (`policy_resource.available_margin` `from cash`) | Treasury notified to invest excess (`treasury.invest_excess.notified`) | Same business day |
| The daily enterprise position is posted (`cash.enterprise_position.posted`) | Board-approved cap percentage (`cash.enterprise_limit.pct`), enterprise position (`cash.enterprise_position`), total assets (`policy_resource.asset_total` `from gl`) | Breach or warning signal (`cash.enterprise_limit.breached`, `cash.enterprise_limit.warning`) | Daily (end of business) |
| The limits schedule is updated (`cash.limits_schedule.updated`) | Board resolution (`policy_decision.resolution_id` `from board`), cap percentage (`cash.enterprise_limit.pct`), schedule effective date (`cash.limits_schedule.effective`) | Board-approved enterprise limit takes effect in the limits schedule (no event code registered) | Before effective date |

**ALERTS/METRICS:**
- Days over cap (target zero).
- Breaches not remediated the same business day (target zero).
- Median time from warning to Treasury notification.
- Days without a posted daily position (target zero).

---

## CA-04 — Location and Device Cash Limits {#ca-04-location-and-device-cash-limits}

**WHY (Reg cite):** Per-asset limits and dual custody carry out the security program's anti-theft and anti-embezzlement objectives ([12 CFR §748.0(b)(1)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)(1))). They keep exposure per location within bonded coverage ([12 CFR §713.2](https://www.ecfr.gov/current/title-12/section-713.2)).

**SYSTEM BEHAVIOR:**
- **Limits.** Each cash asset (vault, teller drawer, ATM, ITM/VTM, recycler, petty cash) carries a limit in `cash.limits_schedule`.
- **Real-time check.** Every load is checked against the asset's balance and limit.
  - Without a valid exception ticket, a load above the limit is blocked and an alert is raised.
  - With a ticket, the load is decided and the overage is logged as a cash exception under [CA-01](#ca-01-governance-and-delegation).
- **Dual custody.** Vault, ATM, ITM and recycler operations run under `cash.dual_control` with two distinct custodians. The counter and the custodian can never be the same person.
- **Whitelist.** Whitelisted temporary limits activate on the schedule's effective date.
- **Carve-out.** Back-up vault balances count toward the branch's overall limit.
- **Access.** The limits schedule is write-restricted to Compliance from Board-approved values. Tellers and custodians cannot edit limits.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| Custodian proceeds with an over-limit load on an exception basis (no trigger code registered) | Custodian of record (`policy_party.actor_id` `from cash/custodian`), overage amount (`cash.load.overage`) | Overage logged as a cash exception (`cash.exception.logged`) | Real-time |
| A dual-control operation begins (`cash.dual_control.initiated`) | Counter (`policy_party.actor_id` `from cash/counter`), custodian (`policy_party.actor_id` `from cash/custodian`) | Completed dual-control record (`cash.dual_control.completed`) | Real-time (before funds move) |
| The limits schedule is updated (`cash.limits_schedule.updated`) | Schedule effective date (`cash.limits_schedule.effective`) | Whitelisted limits activated (`cash.limits_whitelist.activated`) | Before effective date |
| A load is requested against an asset (`cash.load.requested`) | Asset balance (`policy_resource.balance` `from cash`), asset identifier (`policy_resource.resource_id` `from cash`), asset limit (`policy_obligation.limit` `from cash`), exception ticket (`cash.exception_ticket.id`), load amount (`policy_event.amount` `from cash/load`) | Block alert or load decision (`cash.limit_block.alerted`, `cash.load.decided`) | Real-time |

**ALERTS/METRICS:**
- Count of blocked loads by asset.
- Over-limit loads without a ticket (target zero).
- Dual-control records with the same person in both roles (target zero).
- Check latency p95 under 2 seconds.

---

## CA-05 — Dual Control, Keys and Combinations {#ca-05-dual-control-keys-and-combinations}

**WHY (Reg cite):** The security program must protect offices against robbery, burglary, larceny and embezzlement ([12 CFR §748.0(b)(1)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)(1))). AML internal controls must prevent any single person from controlling cash movements end to end ([12 CFR §748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1))).

**SYSTEM BEHAVIOR:**
- **Dual control.** Vault access, shipments, ATM/ITM loads and night-drop retrieval all require dual control. Each completed dual-control event creates an evidence record.
- **Custodian registry.** Key and combination custodians are held in the coverage registry.
- **Rotation.** Custody rotates on any personnel change and at least every 90 days.
- **Separation.** When a custodian separates, custody is revoked immediately, before the last working hour.
- **Emergency key box.** Every opening of the key box (`cash.keybox`) is logged with a justification.
- **Carve-out.** If the main vault is accessed while the Head Teller is absent, every transaction runs under dual control. A dual-control audit is completed before the Head Teller regains sole control.
- **Access.** The custodian registry is write-restricted to Operations management. Compliance reviews it.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A custodian or coverage change is requested (`cash.coverage_change.requested`) | The requested custodian or coverage change (no input code registered) | Attestation timer and updated coverage (`cash.coverage.attestation.due_at`, `cash.coverage.updated`) | Before change takes effect |
| A custody rotation comes due (`cash.custody.rotation_due_at`) | Custodian coverage registry (`policy_evidence.register` `from cash/coverage`) | Coverage attestation (`cash.coverage.attested`) | ≤ 90 days from last rotation |
| A dual-control operation completes (`cash.dual_control.completed`) | The completed dual-control record (no input code registered) | Evidence record (`cash.evidence.created`) | Real-time |
| The emergency key box is opened (`cash.keybox.opened`) | Reason for opening (`policy_decision.justification` `from cash/keybox`) | Key box access log entry (`cash.keybox_access.logged`) | Real-time |
| A cash custodian separates (`employee.separated`) | Custodian coverage registry (`policy_evidence.register` `from cash/coverage`), employee identifier (`policy_party.party_id` `from employee`) | Coverage updated and custody revoked (`cash.coverage.updated`, `cash.custody.revoked`) | Immediately (before last working hour); enforced by `cash.custody.rotation_due_at` |

**ALERTS/METRICS:**
- Rotations past 90 days (target zero).
- Separations without same-day revocation (target zero).
- Key box openings per month by site.
- `task.overdue` count on rotation timers.

---

## CA-06 — Reconciliation and GL Controls {#ca-06-reconciliation-and-gl-controls}

**WHY (Reg cite):** The Supervisory Committee must make sure the books are accurate and properly controlled ([12 U.S.C. §1761d](https://www.law.cornell.edu/uscode/text/12/1761d); [12 CFR §715.3](https://www.ecfr.gov/current/title-12/section-715.3)). Daily tie-out detects embezzlement, as the security program requires ([12 CFR §748.0(b)(1)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)(1))).

**SYSTEM BEHAVIOR:**
- **Daily tie-out.** Teller, vault, ATM/ITM, recycler and petty-cash balances are reconciled to the GL every business day through `cash.recon`.
- **Variances.** A variance is posted to cash suspense the same business day, with research notes.
- **Aging.** Suspense items past the aging schedule escalate.
- **Clearing.** Cleared items close the same day they are resolved, and carry the correcting transaction reference.
- **Segregation.** Custody, posting and reconciliation are performed by three different people.
- **Carve-out.** A drawer or vault balance is never adjusted without a correction transaction.
- **Access.** Suspense posting is write-restricted to Accounting. Reconcilers cannot post.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A reconciliation variance is found (`cash.recon.variance_found`) | Research notes (`policy_finding.investigation_notes` `from cash/recon`), variance amount (`cash.recon.variance`) | Suspense posting (`gl.cash_suspense.posted`) | Same business day |
| The reconciliation day closes (`cash.recon_day.closed`) | Asset balances (`policy_resource.balance` `from cash`), variance amount (`cash.recon.variance`), GL balances (`policy_resource.balances` `from gl`) | Completed reconciliation and next reconciliation timer (`cash.recon.completed`, `cash.recon.due_at`) | Same business day |
| A suspense item passes its aging threshold (`gl.cash_suspense.aged`) | Aging clock (`policy_obligation.timer` `from gl`), suspense item (`policy_evidence.custody_item` `from gl`) | Escalated suspense item (`gl.cash_suspense.escalated`) | Per aging schedule `gl.cash_suspense.aging_timer` |
| A suspense item is cleared (`gl.cash_suspense.cleared`) | Correcting transaction reference (`policy_event.source_id` `from gl`) | Suspense item closed with correcting transaction reference (no event code registered) | Same day as resolution |

**ALERTS/METRICS:**
- Assets not reconciled by end of business (target zero).
- Suspense balance and item count by aging bucket.
- Escalated items open more than 30 days (target zero).
- Same-person custody/posting/reconciliation conflicts (target zero).

---

## CA-07 — Over/Short Monitoring {#ca-07-over-short-monitoring}

**WHY (Reg cite):** AML internal controls must surface suspicious cash patterns ([31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210); [12 CFR §748.2(c)(1)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(1))). Suspicious activity must be evaluated for SAR filing ([12 CFR §748.1(c)](https://www.ecfr.gov/current/title-12/section-748.1#p-748.1(c))).

**SYSTEM BEHAVIOR:**
- **Recording.** Every over/short is recorded by person and location and posted the same business day.
- **Investigation.** Each over/short is investigated and resolved within 1 business day of discovery.
- **Thresholds.** Cumulative amounts are measured gross, adding overs and shorts together. Crossing a threshold in the over/short thresholds register triggers a coaching record the same day.
- **Anomalies.** A recurring pattern opens an investigation and a BSA alert the same day. The SAR decision stays with the BSA Policy.
- **Monthly report.** An over/short report is issued within 15 calendar days of month end.
- **Carve-out.** Differences resolved within the investigation window are excluded from cumulative totals.
- **Access.** Thresholds are write-restricted to Compliance. Research notes are limited to the supervisor and the BSA Officer.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| The KRI month closes (`cash.kri_month.closed`) | Over/short monthly summary (`cash.overshort.monthly_summary`) | Monthly over/short report (`cash.overshort_report.issued`) | 15 calendar days after month end |
| An over/short is recorded (`cash.overshort.recorded`) | Custodian (`policy_party.actor_id` `from cash/custodian`), location (`policy_resource.resource_id` `from cash/location`), amount (`policy_event.amount` `from cash/overshort`) | Investigation timer and posting (`cash.overshort.investigation.due_at`, `cash.overshort.posted`) | Same business day (posting); investigation within 1 business day |
| An over/short is resolved (`cash.overshort.resolved`) | Research notes (`policy_finding.investigation_notes` `from cash/overshort`) | Resolution record (`cash.overshort.resolved`) | 1 business day from discovery |
| A cumulative threshold is crossed (`cash.overshort.threshold_crossed`) | Cumulative over/short (`cash.overshort.cumulative`), thresholds register (`policy_evidence.thresholds` `from cash`) | Coaching record (`hr.coaching.recorded`) | Same day as threshold breach |
| A recurring over/short pattern is detected (`cash.overshort_anomaly.detected`) | Observed pattern (`policy_finding.pattern` `from cash`) | BSA alert and investigation (`bsa_alert.created`, `cash.overshort_investigation.opened`) | Same day as pattern detection |

**ALERTS/METRICS:**
- Investigations open past 1 business day (target zero).
- Gross over/short per person and per location, tracked monthly.
- Anomaly-to-BSA-alert latency (target same day).

---

## CA-08 — ATM/ITM, Night-Drop and Shipments {#ca-08-atm-itm-night-drop-and-shipments}

**WHY (Reg cite):** Device servicing, night drops and shipments are the highest-risk points for theft and must be covered by the security program ([12 CFR §748.0(b)(1)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)(1))). Cross-border currency movements of more than $10,000 must be assessed for CMIR reporting ([31 CFR §1010.340](https://www.ecfr.gov/current/title-31/section-1010.340)).

**SYSTEM BEHAVIOR:**
- **Device servicing.** ATM/ITM loads and retrievals run under `cash.dual_control`. Each service carries the load amount and, where the load is above limit, an exception ticket.
- **Night drops.** On retrieval, the seal found is compared with the seal expected. A mismatch opens an incident immediately.
- **Shipments.** Inbound and outbound shipments are verified the same business day against the courier receipt and the GL in-transit entry.
- **CMIR screen.** Each verified shipment is screened for CMIR reportability. Domestic common-carrier shipments are usually exempt, but the screening result is still recorded.
- **Access.** Device service and shipment logs are write-restricted to the assigned custodians. Verification is performed by someone other than the person who dispatched or received the shipment.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A device load or retrieval begins under dual control (`cash.dual_control.initiated`) | Device identifier (`policy_resource.resource_id` `from cash`), exception ticket (`cash.exception_ticket.id`), load amount (`policy_event.amount` `from cash/load`) | Device service log and dual-control record (`cash.device_service.logged`, `cash.dual_control.completed`) | Real-time (before funds move) |
| A night drop is retrieved (`cash.nightdrop.retrieved`) | Expected seal (`cash.seal.expected`), seal found (`cash.seal.found`) | Verification or mismatch alert (`cash.nightdrop.verified`, `cash.seal.mismatch`) | Real-time |
| A seal mismatch is raised (`cash.seal.mismatch`) | Seal mismatch details from the retrieval record (no input code registered) | Incident opened (`incident.created`) | Immediately |
| A cash shipment is received (`cash.shipment.received`) | Shipment amount (`policy_event.amount` `from cash/shipment`), courier receipt (`policy_evidence.record_id` `from courier`) | Verification timer and verified shipment (`cash.shipment.verification.due_at`, `cash.shipment.verified`) | Same business day |
| A shipment is verified (`cash.shipment.verified`) | GL cash-in-transit entry (`policy_evidence.entry` `from gl`) | CMIR reportability determination (`cmir.reportable.identified`) | Same business day |

**ALERTS/METRICS:**
- Seal mismatches per month (target zero), each with an incident.
- Shipments unverified by end of business (target zero).
- Device services without a dual-control record (target zero).

---

## CA-09 — Surprise Cash Counts and Audits {#ca-09-surprise-cash-counts-and-audits}

**WHY (Reg cite):** The Supervisory Committee must make or arrange audits and verify that the books and assets are accurate ([12 U.S.C. §1761d](https://www.law.cornell.edu/uscode/text/12/1761d); [12 CFR §715.3](https://www.ecfr.gov/current/title-12/section-715.3); [§715.4](https://www.ecfr.gov/current/title-12/section-715.4)). The AML program requires independent testing ([12 CFR §748.2(c)(2)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(2))).

**SYSTEM BEHAVIOR:**
- **Frequency.** Surprise counts cover tellers, vaults and devices, at least once per site per month, on an unpredictable schedule.
- **Variances.** Each count is compared with the recorded balance. A variance opens an over/short investigation during the count, and the variance is resolved within 1 business day.
- **Reporting.** Results go to the Supervisory Committee monthly and roll into the quarterly Board summary.
- **Exports.** Results are exported on demand for independent audit and AML independent testing.
- **Carve-out.** The counter must be independent of the custodian whose cash is counted.
- **Access.** The count schedule is visible only to the Supervisory Committee and its Internal Audit designee.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A count variance is resolved (`cash.overshort.resolved`) | Count variance resolution (no input code registered) | Variance closure noted in count results (no event code registered) | 1 business day from count |
| A surprise count is completed (`cash.surprise_count.completed`) | Recorded balance (`policy_resource.balance` `from cash`), counted amount (`cash.asset.count`), count variance (`cash.surprise_count.variance`) | Over/short investigation (`cash.overshort_investigation.opened`) | Real-time (during count) |
| A surprise count comes due (`cash.surprise_count.due`) | Count schedule (`policy_evidence.schedule` `from cash`) | Scheduled count (`cash.surprise_count.due`) | ≥ 1 per site per month |
| An examiner or tester requests an export (`exam.export.requested`) | Export scope (`policy_obligation.scope` `from exam`) | Evidence package (`records_package.completed`) | On demand |
| Count results are delivered to the Supervisory Committee (`supervisory.count_results.delivered`) | Monthly count results (no input code registered) | Supervisory Committee receipt (no event code registered) | Monthly (with quarterly Board summary) |

**ALERTS/METRICS:**
- Sites without a count in the calendar month (target zero).
- Variances unresolved after 1 business day (target zero).
- Monthly Supervisory Committee deliveries (target 12 per year).

---

## CA-10 — Seasonal Deviations and Exceptions {#ca-10-seasonal-deviations-and-exceptions}

**WHY (Reg cite):** The Board must keep bond coverage adequate as exposures change, including seasonal increases in cash ([12 CFR §713.2](https://www.ecfr.gov/current/title-12/section-713.2); [§713.5](https://www.ecfr.gov/current/title-12/section-713.5)).

**SYSTEM BEHAVIOR:**
- **Request contents.** A deviation request states the reason, the duration, the revised limits and any bond or insurance adjustment.
- **Timing.** The Board decides the request before any limit is exceeded.
- **Approval.** An approved deviation updates the limits schedule and activates whitelisted temporary limits. Those limits sunset automatically on the end date and revert to the standing schedule.
- **Carve-outs.**
  - A deviation cannot be approved retroactively.
  - An overage without an approved deviation is logged as a cash exception the same day.
- **Access.** Deviation limits are write-restricted to Compliance and may be set only from a Board resolution.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A deviation is approved (`cash.deviation.approved`) | Board resolution (`policy_decision.resolution_id` `from board`), sunset date (`policy_obligation.expiration` `from cash`) | Updated schedule and whitelist (`cash.limits_schedule.updated`, `cash.limits_whitelist.activated`) | Before effective date |
| A deviation reaches its sunset date (`cash.deviation.expired`) | Whitelist entry (`policy_evidence.entry` `from cash`) | Temporary limits revert to the standing schedule (no event code registered) | Automatic on sunset date |
| A deviation is requested (`cash.deviation.requested`) | Deviation period (`policy_obligation.period` `from cash`), reason (`policy_decision.justification` `from cash`), bond adjustment (`policy_event.change` `from insurance`) | Board decision (`cash.deviation_board.decided`) | Before limit is exceeded |
| An overage is logged as an exception (`cash.exception.logged`) | Exception rationale (`policy_decision.exception_reason` `from exception`), documented risk acceptance (`policy_decision.acceptance` `from exception`) | Overage recorded as an unapproved deviation (no event code registered) | Same day as overage identified |

**ALERTS/METRICS:**
- Limits exceeded before a Board decision (target zero).
- Whitelist entries active past their sunset date (target zero).
- Deviations without a recorded bond adjustment decision (target zero).

---

## CA-11 — Training and Competency {#ca-11-training-and-competency}

**WHY (Reg cite):** The AML program must train appropriate personnel ([12 CFR §748.2(c)(4)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(4)); [31 CFR §1020.210](https://www.ecfr.gov/current/title-31/section-1020.210)). The security program depends on staff trained in robbery and emergency response ([12 CFR §748.0(b)(1)](https://www.ecfr.gov/current/title-12/section-748.0#p-748.0(b)(1))).

**SYSTEM BEHAVIOR:**
- **Assignment.** Hiring into a cash role assigns `training.role_curriculum`, due within 30 days of hire.
- **Content.** The curriculum covers handling accuracy, counterfeit detection, fraud schemes, robbery and emergency response, dual control, and device and shipment procedures.
- **Proficiency.** Initial completion records a proficiency score. A failed check assigns remedial training the same day.
- **Refresher.** An annual refresher is assigned each cycle.
- **Status.** Progress is tracked in `training.completion_status`.
- **Carve-out.** A trainee does not work a cash drawer alone before initial training is recorded complete.
- **Access.** Curricula are write-restricted to Training and Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| An employee is hired into a cash role (`employee.hired`) | Employee identifier (`policy_party.party_id` `from employee`), hire date (`policy_party.hired_on` `from training`), required curriculum (`policy_evidence.curriculum` `from training`), role (`policy_party.role` `from user`) | Training assignment and new-hire timer (`training.assignment.created`, `training.newhire_due_at`) | Within 30 days of hire |
| The annual training cycle opens (`training.annual_cycle.opened`) | Content version (`policy_evidence.revision` `from training`) | Annual assignment and timer (`training.annual.assigned`, `training.annual_due_at`) | Annual |
| Initial training is completed (`training.initial.completed`) | Proficiency score (`policy_decision.score` `from training`), module (`training.module_id`) | Completion record (`training.completion.recorded`) | Within 30 days of hire |
| A proficiency check is failed (`training.proficiency.failed`) | Failed proficiency result (no input code registered) | Remedial assignment (`training.remedial.assigned`) | Same day as failure |
| The annual refresher is completed (`training.refresher.completed`) | Refresher completion record (no input code registered) | Completion record (`training.completion.recorded`) | Annual |

**ALERTS/METRICS:**
- New hires past 30 days without completion (target zero).
- Annual completion rate (target 100% by cycle close).
- Remedial assignments open more than 30 days.

---

## CA-12 — Monitoring, Reporting and Recordkeeping {#ca-12-monitoring-reporting-and-recordkeeping}

**WHY (Reg cite):** Vital records must be preserved ([12 CFR §749.2](https://www.ecfr.gov/current/title-12/section-749.2); [12 CFR Part 749](https://www.ecfr.gov/current/title-12/part-749)). BSA records must be retained for five years ([31 CFR §1010.430](https://www.ecfr.gov/current/title-31/section-1010.430)). Independent testers need access to evidence ([12 CFR §748.2(c)(2)](https://www.ecfr.gov/current/title-12/section-748.2#p-748.2(c)(2))).

**SYSTEM BEHAVIOR:**
- **Evidence capture.** Each cash evidence record is classed under `record.retention_class` when it is created, and its retention clock starts at the same time. Evidence includes count sheets, dual-control logs, device load sheets, reconciliation packs and exception entries.
- **Exception log.** Exceptions are summarized the same day they are identified.
- **Monthly KPIs/KRIs.** These are published within 15 calendar days of month end and include training coverage.
- **Exports.** Examiner and AML independent-testing exports are produced on demand, with a target of 1 business day.
- **Disposal.** A record is destroyed at the end of its retention period only if it carries no legal hold flag.
- **Access.** Retention settings are write-restricted to Records Management. Exports are released by Compliance.

**EVENTS:**

| When | What's needed | Produced (and logged) | Within |
|---|---|---|---|
| A cash evidence record is created (`cash.evidence.created`) | Evidence type (`cash.evidence.type`) | Retention expiry and clock (`record.retention.expires_at`, `record.retention_clock_set`) | Real-time (at time of event) |
| A cash exception is logged (`cash.exception.logged`) | Logged exception (no input code registered) | Exception register summary (`cash.exception_register.summary`) | Same day as exception identified |
| The KRI month closes (`cash.kri_month.closed`) | Exception register (`policy_evidence.register` `from cash`), cash KRIs (`cash.kri`), over/short monthly summary (`cash.overshort.monthly_summary`), training coverage (`policy_resource.coverage` `from training`) | Publication timer and KPI/KRI pack (`cash.kri.publish.due_at`, `cash.kri.published`) | 15 calendar days after month end |
| An examiner or tester requests an export (`exam.export.requested`) | Export scope (`policy_obligation.scope` `from exam`) | Delivered export and evidence package (`exam.export.delivered`, `records_package.completed`) | On demand (target: within 1 business day of request) |
| A record's retention expires (`record.retention.expired`) | Legal hold flag (`record.legal_hold_flag`) | Record destroyed (`record.destroyed`) | Per retention schedule |

**ALERTS/METRICS:**
- Evidence records without a retention class (target zero).
- Exports past 1 business day.
- Destructions of records carrying a legal hold flag (target zero).
- Exception log attestation completion each month.

---

## Governance & Sign-Off {#governance}

| Item | Detail |
|---|---|
| Owner | Patrick Wilson, Chief Compliance Officer |
| Approvers | Patrick Wilson, Chief Compliance Officer; Board of Directors (policy adoption, limits schedule, seasonal deviations) |
| Required participants | Operations (custody, dual control, devices), Treasury/Finance (enterprise position, GL, suspense), BSA Officer (anomaly intake, AML dashboard), Supervisory Committee (surprise counts, audit) |
| Review cadence | Annual Board review; monthly KRIs; quarterly Board summary ([CA-01](#ca-01-governance-and-delegation)) |
| Supersedes | Former Cash Control Policy and Cash Management Policy |
| Cross-references | BSA Policy; Investment Policy; Liquidity Policy; Truth in Savings Policy; Member Policy; Electronic Payment Systems Policy; Information Security Policy; Record Retention Policy |

## Assumptions & Gaps {#assumptions}

**Engineering vocabulary**
- **Engineering vocabulary is provisional.** The following code used in this policy is not yet registered in `core-vocabulary.json` and must be confirmed by engineering before the next review: `cash.evidence.type`. No new object prefixes or actions were coined.
- **Uncoded events.** Several existing rows carry no trigger, input or output code. They are described in words until engineering registers codes:
  - CA-03: the limits schedule taking effect.
  - CA-04: an over-limit load override.
  - CA-05: coverage change inputs and the dual-control evidence input.
  - CA-06: suspense clearing output.
  - CA-08: seal-mismatch incident input.
  - CA-09: count variance closure and Supervisory Committee delivery.
  - CA-10: deviation sunset and unapproved-overage outputs.
  - CA-11: proficiency failure and refresher inputs.
  - CA-12: exception summary input.

**Limits and thresholds not yet set**
- **Enterprise cap not set.** The percentage of total assets for the enterprise cash cap is not provided. It is assumed to be set in the Board-approved limits schedule.
- **Per-asset limits not set.** Per-asset dollar limits are not provided. The reference policy's branch exposure limits ($10,000, $5,000 and $2,000 for personal bankers) come from a 2016 legacy bank document and were not adopted.
- **Over/short thresholds undefined.** Coaching and discipline thresholds are not defined. The reference scoring is a candidate for the thresholds register, pending Compliance and HR confirmation. It uses a $10 de minimis, $25 supervisor sign-off and a $500 cumulative trigger for performance evaluation.
- **Suspense aging schedule undefined.** The cash suspense aging schedule behind `gl.cash_suspense.aging_timer` is not defined.

**Process gaps**
- **Separation revocation backstop.** The existing CA-05 separation row names the 90-day rotation timer as its enforcement. That timer is only a backstop. A dedicated same-day revocation timer should be confirmed.
- **Small-site compensating reviews.** These are recorded in the scope registry entry. No separate event captures them.
- **Retention periods.** Cash-evidence retention periods are assumed to follow NCUA Part 749 Appendix A guidance, with five years for BSA-relevant records. Exact periods belong to the Record Retention Policy.

**Authority and charter**
- **Charter assumption.** Pynthia is assumed to be a federally insured federal credit union. If it is state-chartered, the FCUA board and Supervisory Committee duties apply through state law and 12 CFR Part 741.
- **Citation correction.** The authority hint cited 12 CFR §748.1 for the security program. The security program is §748.0. §748.1 covers reports, including SARs at §748.1(c). Both are cited where relevant.
- **Surprise-count frequency.** The monthly per-site frequency is an internal standard. 12 CFR Part 715 does not prescribe a monthly frequency.
- **CMIR scope.** Domestic armored-courier shipments are generally exempt from CMIR. The screening step records the determination only. CTR aggregation stays in the BSA Policy.

**Scope and governance**
- **Reference material excluded.** Cash management service agreements and annual review packets (ACH, wire, RDC, Positive Pay) in the reference material are member-facing electronic services. They are out of scope and were not carried forward.
- **Approver segregation.** The policy owner is also the only management approver. The Board's approval of the policy and the limits schedule provides the independent sign-off. Confirm whether a second management approver, such as the CFO, is wanted.
