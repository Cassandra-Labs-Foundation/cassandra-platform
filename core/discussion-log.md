# Core discussion log

Dated, append-only notes for the core API workstream (newest at the bottom).
Current state lives in core/README.md.

## 2026-11-10: gstack /qa-only run on transfers and retention holds (Claude Code)

Report-only functional QA against the live demo core (edge function `api`,
deployed from main 2f2c510), with labeled synthetic writes Lorenzo approved:
a throwaway partner, `cass_test_` tokens, small-cent transfers, and one legal
hold plus its release. 60 captured probes. The full report and evidence are in
gstack's project store for cassandra-platform (test-outcome 20261110T185050Z),
not in Git.

Confirmed (replayed) findings, none fixed yet:

1. **Cross-partner debit (High, dormant under D18).** POST /transfers looks the
   source account up by id only (`validateAccount` in
   core/supabase/functions/api/transfers.ts). With a second active partner on
   inst_local, that partner's token debited a ptnr_demo member account and the
   transfer settled; the owner then could not see it. Reads are confined
   (404). The deployment refuses tokens from other instances (401), and the D18
   guard in auth.ts refuses internal writes whenever an instance has two
   active partners, so this only matters if multi-partner instances ever exist.
2. **Re-placed legal hold silently stays released (High).** After a release,
   POST /retention/holds for the same matter and subject returns 201 "active",
   but the `core.legal_hold` row stays released. Likely cause (untested): the
   deterministic hold id plus `upsert … ignoreDuplicates` in retention.ts.
3. **POST /transfers spec drift (Medium).** core-api.yaml declares body
   {amount, beneficiary, counterparty, originator} and statuses 201/409/422.
   The handler takes source_account_id / destination_account_id /
   amount_cents, returns 400 for validation errors, and POST and GET return
   different shapes.
4. Low: a duplicate placement returns a placed_at that is not stored.
5. Open product question (SC-02): hold release accepts any cu_admin with a
   free-text `approved_by`; the approver is not bound to a cco/counsel role.

Passed: success plus ledger effect, every invalid-input rule (no money moved),
401s, read confinement, insufficient funds, idempotency (replay, 409 conflict,
per-partner scope, parallel duplicate key) and the overdraft race.
Not run: timeout, retry and partial-failure recovery (these need fault injection).

Fixture side effect: while the QA partner was active (about 18:43–18:47 UTC),
cu_admin/pynthia_ops writes on inst_local returned 403. Cleanup: all QA tokens
revoked, the partner offboarded, the hold released. Small QA balances and the
"PPR-QA test" transfers remain in the ledger, as approved.

## 2026-11-10: fixed the three QA defects (Claude Code)

Lorenzo asked to fix all three. TDD against the live demo core: each fix got
a flow in `core/verifier/flows/` that failed on the deployed core first, then
`scripts/flow.sh` deployed the `api` function and the flows passed.

1. **Cross-partner debit.** `validateAccount` in transfers.ts now looks each
   leg up through `scopeToPartner`, so a partner-confined caller gets 422
   `account_not_found` for another partner's account (debit or credit), with
   no transfer row and no ledger movement. Internal actors are unchanged. The
   flow re-owns a test account to a run-unique **offboarded** partner, so the
   instance never has two active partners (D18).
2. **Re-placed legal hold.** `postLegalHold` now looks up holds by matter +
   subject. An active one is replayed (200, Idempotent-Replayed, the stored
   placed_at), which also fixes the placed_at mismatch (finding 4). If every
   earlier hold is released, the new hold gets the next ordinal id
   (`hold_<matter>_<subject>_r2`, …) with fresh memberships and events. The
   first hold keeps the historical id, and the released row stays as history.
3. **POST /transfers spec drift.** core-api.yaml now declares the real body
   (source_account_id, destination_account_id, amount_cents, description;
   first three required) and the statuses the handler returns (201, 400
   ValidationError, 409, 422, 423, 502). The 201 is Transfer plus the request
   ids and control_results. The POST response now also carries `originator`
   and `beneficiary`, so it holds everything GET /transfers/{id} returns.
   A flow checks the spec against live answers.

Verification: `scripts/flow.sh --changed` ran every flow (a core-wide
change). Results: 178 passed and 3 failed. The failures were:
- my new ownership flow, hit by a transient Cloudflare 520 during setup (it
  passed on re-run);
- the spec flow's timestamp comparison (same instant, `Z` vs `+00:00`; the
  test now compares instants);
- the pre-existing aggregator step "every structuring flag that owes a
  lookback has a SAR candidate": 4 of 32 entities have none, even though the
  `aggregator-reporters` schedule ran successfully today. It is unrelated to
  this change and still open.

The artifact cascade was rebuilt and every local core-ci gate passed except
pgtap, which needs a local database and was not run. The schema-parity
baseline shrank by one (`card_authorization.blnk_status`, not from this
change).

The first (pre-fix) run of the re-hold flow left
rec_flow_ct_mwb8872h_756776 flagged as held with no live membership. That
was the bug's own effect on test data, and I cleared the flag. Not committed
or pushed yet.
