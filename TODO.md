# TODO — what's missing, and what to work on next

> Hand-written backlog, compiled 2026-08-09 from a full docs + codebase audit.
> Live numbers belong to [STATE.md](STATE.md) — where a count appears here it is
> a snapshot from that date; trust the artifacts
> (`control-tests-live.json`, `crosswalk.json`, `core/verifier/worklist.md`)
> over this prose. This file is in `check_doc_claims.py`'s checked set, so a
> path or gated number that goes stale turns the doc gate red.

## 1. Quick wins (mechanical, do first) — DONE 2026-08-09

- [x] Commit the orphaned parquet sweep: `analytics/archive/` has one untracked
      file covering event sequences 1694520–1705198 (10,679 events). Git is the
      stated cold archive of record and is currently missing that range.
- [x] Fix the drill doc path: `drill/run.ts` still writes `DRILL.md` at the repo
      root, but the doc moved to [docs/drill.md](docs/drill.md) — every re-run
      leaves the real doc stale. Also add a `drill.json` step to
      `scripts/rebuild_artifacts.sh`; it is the only artifact outside the cascade.
- [x] `core/architecture-decisions.md` hygiene: mojibake (double-encoded UTF-8)
      throughout, the v1.1 row missing from its own revision table, and six
      Appendix-B documents that don't exist in this repo.
- [x] Add `doc-gate.yml` to the CI workflow table in
      [docs/architecture/containers.md](docs/architecture/containers.md).
- [x] Fix stale prose inside generated-artifact *inputs*: `crosswalk-mappings.json`
      OQ-07 ("BSA-21 is the only reachable control" — the generated tables now
      say otherwise) and OQ-10 ("there is no CTR filing" — `core.ctr_filing`
      exists); `control-scope.json`'s header count of judgment calls is six low.
- [x] Delete the root `supabase/` CLI scratch (untracked `.temp/` leftovers) so
      nobody runs the Supabase CLI at the wrong level.

## 2. Fake-vs-real defects — the live-tier backlog — DONE 2026-08-10

Cleared in full: the live tier stands at 225 green / 0 red in scope, zero
fake-vs-real defects (down from 46). The causes decomposed into six
mechanical classes — fixtures that never reached the real database,
recorder-copy mutations, wrong select lists, invented enum vocabulary,
uuid-vs-text id mismatches, and live-state accumulation on converged rows —
fixed across two commits (see git log 2026-08-09..10). The related schema
debt (the ten `todo()` columns) went with it: migration 20260809000100
renamed the dotted first-cut columns, and the coverage suite regenerates
with zero gaps. Refresh the baseline any time with
`gh workflow run live-control-tier.yml -f mode=refresh` — never run the
full tier from a laptop.

## 3. Decisions only a human can make — DECIDED 2026-08-11, **RE-REVIEW 2026-08-12**

All seven were put to Lorenzo on 2026-08-11 and decided in one sitting. Lorenzo
flagged on 2026-08-11 that one sitting was not enough evaluation, so the whole
section is reopened for review on 2026-08-12 alongside §6's FBO question.

The `[x]` boxes below stay checked on purpose: each decision was *executed*, and
unchecking would imply the code was reverted, which it was not. What re-review
changes is whether the decision stands — so the thing to know per item is what
reversing it now would cost. Ordered cheapest to dearest:

1. **Free — posture only, nothing built on them.** Lending stays parked; D5
   Phase-2 and D24 stay deferred; OQ-02's STUB reclassification (dashboard
   metadata; the verdict never moved). Reversing these costs a decision and no
   rework.
2. **Free today, expensive soon — chart of accounts.** `ACCOUNT_TYPE_MAP` was
   approved to unblock double-entry `bookkeeping_entry`, per-product
   `account_code_5300`, and a GL-backed trial balance — *none of which is built
   yet*. This is the one where re-review is genuinely time-sensitive: it is
   free to change until that engineering starts and awkward afterwards. Look
   at it first.
3. **Costly — the two id renames.** OQ-01 (CG-CTR-01 → CG-LGTXN-01) and OQ-11
   (CP-01…CP-12 → CA-01…CA-12) are executed across the corpus, and OQ-11 also
   moved `control-scope.json` uids and added a gating script. Reversing means
   another sweep plus a *third* generation of historical ids in
   `control_result`, since the old ids were deliberately preserved as evidence.
   The cost grows with every emission, so revisit now or not at all.
4. **Shipped API contract — OQ-12.** `entity_id` required on `POST /accounts`
   touched spec, handler, and the idempotency hash. Relaxing the field again is
   backwards-compatible for callers, but the idempotency-hash change is real
   behaviour, and the 3 quarantined NULL rows encode the refusal to fabricate
   owners. Reversal is possible but is a migration-and-contract exercise, not
   an edit.

What each decision was, and where its execution stands:

- [x] Lending: **stays parked.** The narrow-bank exception in `api/index.ts`
      is the standing record; the §4 proposed paths and the verifier's 25
      `no_api_inducer` targets are parked-by-design, not blocked.
- [x] Chart of accounts: **`ACCOUNT_TYPE_MAP` approved as written**
      (`ui/src/lib/ncua5300.js`). The engineering it unblocks — double-entry
      `bookkeeping_entry`, per-product `account_code_5300` stamping, a GL
      trial balance feeding the 5300 — is now an ordinary backlog item (§7's
      successor work), no longer decision-gated.

      **Re-review 2026-08-16 — the vocabulary is now constrained, the mapping
      is still open.** The re-review turned up why the mapping was hard to
      sign: `account_type` was unconstrained free text and `api/accounts.ts`
      substitutes the literal `'checking'` when a caller names no product, so
      all 1,917 live accounts ($55,455,245) read `checking` with no way to
      tell a stated product from an unstated one. Approving `checking → 902`
      meant approving *a default value* as a filing position.

      Migration 20260816000100 closes the vocabulary (spec enum + CHECK +
      a 400 at the handler): `checking` (legacy), `share_draft`, `share`,
      `money_market`, `share_certificate`, `ira`, `keogh`. The `savings` and
      `certificate` aliases are deliberately excluded — two spellings of one
      NCUA line is the ambiguity being removed — which makes those two entries
      in `ACCOUNT_TYPE_MAP` unreachable; prune them when the map is signed off.
      Existing rows are untouched, so this decides nothing about them.

      **DECIDED 2026-08-21 — the vocabulary is charter-neutral, and question 1
      dissolved rather than being answered.** Lorenzo's call: `checking`
      generalises better than `share_draft`, because this core should be able
      to run a bank as well as a credit union. That reframes what the
      2026-08-16 constraint got wrong — `checking` and `share_draft` are not
      two spellings of one NCUA line, they are two CHARTERS' names for one
      product, and the line it files on depends on who is filing (a bank's
      transaction deposits go to FFIEC Call Report Schedule RC-E, which has no
      line 902 in it at all). Migration 20260719002700 had already refused the
      same mistake for the permissible-instrument list: that list is data, not
      code, because a differently chartered institution operates under a
      different one.

      Executed in migration 20260821000100 + spec + `api/accounts.ts`:

      - Six canonical products, charter-neutral: `checking`, `savings`,
        `money_market`, `certificate`, `ira`, `keogh`. The credit-union
        spellings `share_draft` / `share` / `share_certificate` are accepted on
        the wire and normalised on write, so an institution integrates in its
        own vocabulary while storage holds one spelling per product. IRA and
        Keogh have no alias — they are tax constructs, not charter constructs.
      - `account_type` is **required** on `POST /accounts` (question 2, the
        OQ-12 treatment). The default was the actual hole: a CHECK constraint
        cannot see an omission.
      - Question 1 needed no answer. With the default gone, `checking` is a
        product somebody chose rather than the residue of one nobody named, and
        `ACCOUNT_TYPE_MAP` prunes to one entry per product.
      - The rows this was agonised over were never real: **every** account,
        entity and bookkeeping entry in the live database belongs to
        `ptnr_demo` or `ptnr_drill`. This core has never opened a member
        account, so unlike OQ-12's 3 quarantined NULL `entity_id` rows there
        was no history to refuse to fabricate.

      Still open, and now the only thing left of this item:
      1. **The 5300 map is charter-blind and lives in the browser.**
         `ACCOUNT_TYPE_MAP` in `ui/src/lib/ncua5300.js` is one charter's
         answer; nothing server-side maps a product to a filing line at all.
         A second charter needs the map keyed by charter and moved into
         effective-dated data — a map in a UI bundle cannot be effective-dated,
         cannot vary by institution, and cannot be read by the reporter that
         runs nightly. Blocked on the institution-parameters sign-off, which
         does not yet say what charter this institution holds.
      2. Re-stamp the 1,628 historical `account_code_5300 = "018"` rows, or
         leave them as quarantined history the way OQ-12 left the 3 NULL
         `entity_id` rows? **Neither, until the stamp is fixed:**
         `api/transfers.ts` hardcodes `"018"` on every bookkeeping entry ever
         written, so there is no per-product logic to have got wrong and
         re-stamping history changes nothing about the next entry.

- [x] **The FBO position was on the wrong side of the balance sheet — FIXED
      2026-08-16.** Line 730B (Total Cash on Deposit, an ASSET) was sourced
      from `aggregator.fbo_position`, justified as "the standard treatment for
      an FBO/program-bank model" — which describes a *non-chartered* fintech
      pooling customer money at a real bank. Pynthia holds the charter, so a
      program's FBO balance is money we **owe**, never cash we hold elsewhere.

      Lorenzo's call was to treat it as a liability. Implementing that turned
      up why it cannot simply move to line 880: **the liability is already
      reported.** `core.partner.instance_id` ties each fintech program to its
      aggregator instance (`ptnr_demo` ↔ `inst_local`), and that program's
      end-user accounts are in `core.account` — 1,907 of them, $55,415,245 —
      already bucketed onto the share lines. The FBO position is the same
      deposits aggregated by a different consumer, so filing it anywhere would
      **double count**.

      So it is no longer a form line at all. 730B is unsourced (its `needs`
      names real settlement/correspondent balances, which the core has none
      of), and `buildFiling` returns the figure as `fboReconciliation` — a
      control total tying the program-level view against the share lines.
      Sourced lines went 8 → 7 of 33. Verified in the running UI: the banner
      reads −$198,650.00 against $55,455,245.00, a gap of −$55,653,895.00,
      which is the whole of the unmodelled inbound funding and disappears when
      an inbound rail emits.

- [x] **Partner program end users ARE members — ANSWERED 2026-08-16**, and
      their balances are tracked *through* the program's FBO account. Two
      consequences, both shipped:

      **Line 880 is zero, so line 018 computes.** Every `core.account` has a
      `partner_id` (NOT NULL) and every program's end users are members, so
      every deposit the core holds is a member share and non-member deposits
      are zero rather than unknown. That unblocks TOTAL SHARES AND DEPOSITS —
      the code every `bookkeeping_entry` is stamped with — which now derives
      at **$55,455,245.00** instead of rendering blank. Sourced lines 7 → 9
      of 33, verified in the running UI.

      The zero is **asserted, not evidenced**, and carries a `provisional`
      note saying so: `core.membership` holds 2 rows and joins to no account,
      so the core cannot corroborate it. The day a non-member deposit product
      exists this silently stops being true — nothing will go red.

      **The tie-out became an invariant.** "Tracked through the FBO account"
      means the position and that program's member shares are two views of one
      number, so `aggregator.member_share_cents(instance)` (migration
      20260816000200) supplies the other half and `GET /reports/5300` returns
      both together with their difference.

      This also fixed a real defect in the reconciliation shipped hours
      earlier: it summed the share lines *client-side*, but the browser sees
      whatever accounts its actor may list — for an ops actor, every partner.
      So one instance's position was being compared against every program's
      balances, folding `ptnr_drill`'s $40,000 into `inst_local`'s gap. The
      scoped figures are $55,415,245 of member shares against −$198,650,
      a gap of −$55,613,895 (not the −$55,653,895 first reported).

      **Deployed and verified 2026-08-16.** `GET /reports/5300` returns
      `member_share_cents` 5541524500 and
      `fbo_reconciliation_diff_cents` −5561389500, matching the database, and
      the UI banner renders the tie-out against the live core.
- [x] D5 Phase-2 delegated auth and the D24 admin console: **stay deferred.**
      `core/architecture-decisions.md` remains the record; this backlog stops
      carrying them.
- [x] OQ-01: **renamed.** CG-CTR-01 → CG-LGTXN-01 everywhere it is emitted or
      asserted; historical `control_result` rows keep the old id as evidence.
- [x] OQ-02: **CG-OFAC-01 reclassified as STUB** — dashboard row carries
      `stub: true` and a title saying the screen is a token match with no SDN
      list; verdict stays `related`. Real list integration remains §8.
- [x] OQ-11: **cash renumbers.** CP-01…CP-12 → CA-01…CA-12 in the corpus,
      `control-scope.json` uids updated, and
      `scripts/check_control_collisions.py` now gates the cascade so the next
      silent prefix drift goes red.
- [x] OQ-12: **entity_id required on POST /accounts** (spec + handler +
      idempotency hash). The 3 pre-decision NULL rows (of 1,944 accounts) stay
      NULL as quarantined history — fabricating owners was explicitly refused.
- [ ] Institution parameters (OQ-14/OQ-15 and the rest of the NULL set):
      **proposal drafted for Patrick** — see
      [docs/institution-parameters-proposal.md](docs/institution-parameters-proposal.md).
      Blocks until Patrick signs; then the values are UPDATEs, not code.
- [x] Crosswalk claims review: **DONE 2026-08-11** — all 10 mappings (14
      claims) confirmed as written via
      [docs/crosswalk-review-packet.md](docs/crosswalk-review-packet.md);
      every claim now carries `reviewed_by: lorenzo` and the coverage
      verdicts are load-bearing for the first time.

## 4. API surface not yet built — engineering half DONE 2026-08-10

What could move without a product decision, moved:

- [x] Card issuance routed: `POST /cards` and `POST /members/{id}/card-reissue`
      graduated from `x-proposed-paths` to routed, self-gated internal
      operations (the handlers already existed).
- [x] The proposed surface is documented:
      [docs/proposed-surface.md](docs/proposed-surface.md) is generated in the
      cascade from `x-proposed-paths` — operations by resource, with schema
      existence and the verifier's demand signals joined in.
- [x] The verifier's inducer mapping was measured, not guessed: of the old
      153 `no_api_inducer` entries, 108 were scoped-out obligations the
      enumerator never checked against `control-scope.json`, and 22 more were
      request-driven rules whose routed handler emits the whole reaction
      (the enumerator now derives the inducer from output provenance and
      cites it). `core/verifier/worklist.md` now carries 25 `no_api_inducer`
      targets — the credit-origination surface parked by the narrow-bank
      decision, plus IP-15 — instead of contradicting the drill.
- [x] Response-contract stubs are counted in [STATE.md](STATE.md)
      ("operations with stub response contracts") so the number can't drift
      in prose again. Verdict after assessment: do NOT machine-author them —
      nothing consumes response schemas today (the verifier's contract
      targets, the UI types and the SQL generator all read other things), and
      a generated contract nobody validates would be a second, subtly-wrong
      truth next to the honest "the handler is the contract" pointer. The
      channel, when the black-box tests in `core/verifier/TEST-CATALOG.md`
      start consuming contracts, is `core-api-loop/migrate/contracts-overlay.yaml`
      (request + response together, per reviewed slice). Note: `x-provisional`
      is unrelated — it is provenance metadata on event-derived schema fields
      and gates nothing.

What stays, and why — all product-gated, all decisions in section 3's court:
the remaining proposed paths (dominated by resources the verifier's
state-machine targets wait on: loans, cases, filings, findings, risks,
trades), the lending/collections/fair-lending routing itself, D5 Phase-2
delegated auth (`/auth/token`), and the D24 credit-union admin console.

## 5. Test debt — DONE 2026-08-10 (one deliberate remainder)

- [x] The black-box contract suite exists and runs: `core/verifier/contract/`
      — 30 of the catalogue's tests written and PASSING against the deployed
      core, 2 more written and `[~]` because they exposed real contract gaps
      (keyless mutation is accepted; the demo key is deliberately an internal
      actor). `contract-tests.yml` runs the suite weekly and on dispatch;
      `core/verifier/TEST-CATALOG.md` is the per-test ledger, including why
      each unwritten group waits (proposed endpoints, a partner-scoped
      credential, the aggregator layer, a webhook sink). Getting here also
      surfaced and fixed a production defect: the deployed function's Blnk
      key was stale, so account opening had been broken on the deployed API.
- [x] All six untested API modules have test files (53 tests; the full
      hermetic suite is 999). The writing surfaced four real defects in
      `eps_controls.ts`/`ops_security.ts` — flagged as a follow-up task, the
      worst being an auth-lockout counter that counts cumulative-ever
      failures instead of consecutive ones.
- [x] The drill's four documented blind spots (FKs, UNIQUEs, immutability
      triggers, NOT NULL partner_id) are now behaviorally tested:
      `core/supabase/tests/04_constraint_behavior.test.sql` (22 behavioral checks,
      executed against the full real migration chain) and a `pgtap` job in
      `core-ci.yml` — the first time ANY pgTAP runs in CI. Known remainder:
      the GENERATED pgTAP files (00–03) fail against the current schema
      (their seed rows predate NOT NULL partner_id and the uuid/text id
      changes) — flagged as a follow-up to fix `gen_tests.py` and widen the
      CI job beyond 04.
- [x] `/sandbox/simulate` has no missing rails: ACH, wire and card lifecycles
      are all simulated; book transfers settle synchronously by design; and
      the 501 for anything else is a typed index of what exists (now pinned
      by a contract test).
- [x] The 25 `spec_ahead` properties were re-assessed: five now have routed
      surfaces (`ACCTNUM-LUHN`, the four state machines) and moved to
      `ready` — three of them already have passing contract tests. The other
      20 genuinely wait on unbuilt surface (aggregator, rate limiting,
      `/events`, webhook sink) — see `core/verifier/worklist.md`.

## 6. Ledger / Blnk integration (orphaned live TODO)

`blnk-webhook/TODO.md` is referenced by no doc index and holds the cutover
work. **The switch-on is DONE 2026-08-11** — see that file's header for what
was actually true versus what this section long claimed. Still open there:
balance-mirror refresh on `transaction.applied`, pulling MATCHED
reconciliation results into `core.bookkeeping_entry`, the monitor→control-id
map for `control_result` rows, Blnk key scoping, secret rotation, a lag
metric, and cold-start backfill. The two blueprint flags that were never
closed are below — the direction model is now decided, with the live data
correction and the inbound code still open:

- [x] **The FBO position direction model — DECIDED and SHIPPED 2026-08-15.**
      Lorenzo adopted the balance model, negative reported position included.

      *What an FBO position is here.* Pynthia is a chartered narrow bank: the
      deposits are on our own balance sheet, not held at some upstream bank.
      The FBO accounts belong to the **fintechs integrating with us** — one per
      fintech, holding that program's end-user money. `aggregator.fbo_position`
      is already keyed that way (`instance_id` primary key, and `instance_id`
      is the verified JWT claim), so per-fintech was structural from the start.
      An earlier draft of this section described the pooled-account model of a
      *non*-chartered fintech; it was wrong about the whole direction of the
      relationship, and the numbers it quoted came from the wrong stream.

      *What was wrong in the code.* `fbo_read` computes `available = position −
      held reserves` and `accept_origination` does `position_cents −
      amount_cents`: both say position is a balance that spending reduces.
      `run_payment_hub` disagreed — `position_cents + amount_cents` for every
      money code, all four of which are outbound settlements. Sending money
      raised the balance. The live `inst_local` position of **+$1,927,341** is
      exactly that: a sum of outflows.

      *Why a sign flip alone was not the fix.* Re-measured against
      `aggregator.event` — the stream the hub actually reads, and **not** the
      one this section originally cited (those figures were `core.event`; the
      two streams have no bridge, `aggregator.event` is written only by
      `ingestEvents` from a fintech's own JWT):
      1. `transfer.settled` is an on-us book transfer (spec Decision 8) and
         nets to zero inside one fintech's FBO — a category error, not a sign
         error. Largest contributor at 313 events, $1,456,341.
      2. `ach_transfer.returned` and `wire_transfer.returned` carry
         `amount_cents` but had no FBO effect, hiding $273,000 of reversals.
      3. **There is still no inbound funding code** in `x-events`. Nothing
         credits an FBO, so the corrected position runs negative.

      *What shipped.* Direction is declared once in the spec (`x-fbo:
      outbound | inbound | internal` on the `x-events` entry) and mirrored into
      `aggregator.fbo_delta` (migration 20260815000100, applied live) and
      `agg_fbo_events` in [aggregator_views.sql](analytics/aggregator_views.sql);
      `scripts/check_money_codes.py` fails on drift between any of the three,
      and on any `x-money` code that declares no direction.

      Direction is a **second axis**, deliberately not folded into
      `is_money_code` — that allowlist is shared with `run_bsa_approver`, where
      it drives CTR and structuring detection. Dropping `transfer.settled` from
      it (as this section previously proposed) would have blinded CTR to on-us
      transfers, and adding the return codes would have minted CTR alerts for
      reversals. `x-money` keeps meaning "money moved, BSA cares"; `x-fbo`
      means "and this is how the position moves".

      **SUPERSEDED 2026-08-17 — the accumulator is gone.** The direction model
      was a correct fix to the wrong layer: a forward-only consumer applying a
      hand-maintained sign table can be made right, but it cannot be made
      *re-derivable*, which is why correcting it needed a parquet
      reconstruction rather than a replay. Migration 20260817000100 makes the
      position a roll-up of member balances instead, so `fbo_delta`,
      `run_payment_hub`, the payment_hub cursor, `agg_fbo_events`, the `x-fbo`
      spec axis and `05_fbo_direction.test.sql` are all removed. The history
      below stays because the failure mode is the lesson.

- [x] **Corrected positions applied 2026-08-15** — `inst_local`
      **+$1,927,341.23 → −$198,650.00**. The hub is forward-only and §7's
      pruning had already emptied `aggregator.event` (0 rows at cursor
      1705305), so the wrong positions could not be replayed away;
      a recompute script rebuilt them from the parquet archive instead. It was
      removed on 2026-08-17 along with the accumulator it existed to repair.

      It proves itself before writing. A position is not purely event-derived
      (`accept_origination` also debits it on capture), so the script computes
      `Σ(signed events) − Σ(captured reserves)` under BOTH models and labels
      each row: `new` (matches the corrected model), `old` (matches the
      pre-correction one — wrong but fully accounted for, safe to move), or
      `no` (matches neither; never written). `inst_local` reconciled to the
      cent. `inst_chaos_test` and `inst_saga_test` were fixture-seeded with
      non-event provenance and were tracked in a ratchet file; both now read 0
      through the roll-up, which is what they always should have been.

      *Consequence, deliberately accepted at the time:* a negative position
      meant `originate` refused every origination for that instance
      (`insufficient_available`) and the 5300's `fbo_position_cents` ran
      negative. **No longer true as of 2026-08-17** — under the roll-up the
      position is the sum of member balances, which for `inst_local` is
      **+$55,415,245.00**, and originations are admitted again. The unmodelled
      inbound hole did not close; it stopped being the position's problem,
      because the position no longer reconstructs balances from flows it may
      not have seen.

- [x] **The pruning gap is closed by a standing check, not by pruning less.**
      Pruning is not defective — the events are safe in git-committed parquet.
      What was missing is that nothing *noticed* when the hub's position
      diverged from what the archive says it should be, which is exactly how
      the sign error survived: it was wrong in the only copy anyone read.
      `fbo_recompute.sh --check` now runs daily in
      `aggregator-reporters.yml`, immediately after the prune (if it still
      reconciles once the hot rows are gone, the archive really is serving as
      the record) and goes red on any unbaselined divergence. It never
      writes — `--apply` stays a by-hand action.

- [x] **Inbound funding registered — ANSWERED 2026-08-15.** Lorenzo: a
      fintech's FBO is funded by the fintech itself and by ACH pulls against
      its end users' external accounts. Two codes, because BSA cares about
      exactly one of them (migration 20260815000200, applied live):

      - `ach_pull.settled` — an end-user ACH pull settles and credits the FBO.
        `x-money: true` **and** `x-fbo: inbound`: this is an end-user
        transaction and the BSA approver must see it for CTR and structuring.
        Until now the aggregator's transaction monitoring was outbound-only.
      - `fbo_funding.settled` — the fintech funds its own FBO from treasury.
        `x-fbo: inbound` only. **Judgment call worth confirming:** keeping it
        out of `x-money` keeps program-level top-ups out of the CTR branch,
        which would otherwise alert on every large funding and bury the real
        hits. It is a movement between institutions, not one by or for a
        member. Say so if you want it monitored anyway — it is a one-line
        change plus a migration. Rail-agnostic on purpose: wire vs ACH credit
        was not specified, and encoding a guess in a code name is how the
        naming debt in §10 started.

      Neither is emitted yet — no inbound rail is built — but registering
      ahead of emission is the direction the repo's rules run, and it means the
      first inbound event credits the right instance instead of being dropped
      by a consumer that never heard of it. The position stops being
      outflow-only by construction the moment a rail lands.

- [ ] **Two smaller things found while shipping the above:**
      - `transfer.settled` is `internal` only because a transfer between two
        *different* fintechs' FBOs is unrepresentable today: the payload
        carries `source_account_id`/`destination_account_id`, but the
        aggregator has no account → instance mapping and attributes an event
        to the single instance on its JWT. Correct for every transfer the
        model can currently express; wrong the moment cross-program transfers
        are real.
      - `aggregator.fbo_position`'s own comment claims it is "built ONLY from
        processed events", which `accept_origination` has always contradicted.
        Worth confirming an accepted origination does not ALSO settle into an
        outbound event later — that would debit the position twice. Immaterial
        today (one accepted origination, $50 on `inst_local`), not immaterial
        at volume.

## 7. Reporting & analytics — engineering half DONE 2026-08-11

- [x] The scheduled reporters DO run in CI — this item was stale on arrival:
      the `SUPABASE_DB_URL` secret was set 2026-08-06 (before this backlog was
      compiled) and `aggregator-reporters.yml` has run green daily since,
      archiving parquet and writing BSA-lookback + 5300 evidence rows.
- [x] The money-code allowlist is single-sourced behind a red gate: the four
      money codes are declared in the spec (`x-money: true` in `x-events`),
      and `scripts/check_money_codes.py` (in the rebuild cascade) fails when
      `aggregator.is_money_code` or the DuckDB spanning view drifts from that
      set — a new money rail now goes loudly red instead of silently
      invisible. §6's direction question was settled on 2026-08-15 by adding a
      SECOND declared axis (`x-fbo`) rather than by editing this set: `x-money`
      still means "money moved, BSA cares", and the same gate now also pins
      `aggregator.fbo_delta` and `agg_fbo_events` to the spec.
- [x] The BSA thresholds are single-sourced: `aggregator.parameter`
      (migration 20260811000100) holds `ctr_threshold_cents`,
      `structuring_hot_window_hours`, `structuring_lookback_days` — values
      unchanged — and both `run_bsa_approver` and `analytics/bsa_reporter.sh`
      read them, so the approver and the reporter cannot disagree. Changing
      one is now an UPDATE with §3 sign-off, not a code hunt.
- [x] Physical pruning exists: `aggregator.prune_archived` (same migration)
      deletes hot rows only when the git-committed parquet, the archive
      watermark, AND every consumer cursor have passed them, and never rows
      younger than 72h (the approver's structuring branch re-reads a 24h
      entity window). `analytics/prune.sh` bounds by CONTIGUOUS committed
      coverage — a missed parquet commit (it happened: f28afe7) stops the
      prune at the gap instead of eating it. Runs in the workflow strictly
      after the parquet push. UPDATE stays refused forever; the append-only
      trigger gained exactly one door and it only opens from inside
      `prune_archived`.

What stays, and why: the 5300 reporter's five columns are honest evidence of
a scheduled aggregation, but mapping them onto the nine-schedule form needs
the chart of accounts, and that is a §3 decision, not plumbing —
`ui/src/lib/ncua5300.js` is the worked statement of exactly which lines are
blocked on it, and blueprint §521 records the mapping as waiting on a person.
Same for `account_code_5300 = "018"`: every bookkeeping entry is stamped with
a COMPUTED NCUA total no filer can post to, and re-stamping by account type
would silently bake in the provisional `ACCOUNT_TYPE_MAP` that ncua5300.js
explicitly refuses to apply without sign-off. Both now live in §3's
chart-of-accounts item rather than masquerading as §7 engineering.

## 8. Stubs standing in for real integrations

- [ ] OFAC screening matches the literal token "SDN" (`api/bsa_program.ts`) and
      `sdn_list_version` is always NULL — no sanctions list, no
      re-verification, no 50%-rule derivation.
- [ ] KYC providers (Alloy/Socure/Middesk) are deterministic simulations
      behind the real adapter in `api/kyc.ts`.
- [ ] Roughly thirty red or scoped-out obligations wait on external feeds: an
      HR feed alone flips nine (handoff Group A), plus SIEM, backups, pentest,
      TLS scanning, and vendor attestations (Group B) — see
      [docs/history/2026-07-19-handoff.md](docs/history/2026-07-19-handoff.md).
- [ ] The dashboard data route is still public — the re-locking recipe sits
      unapplied in `api/dashboard.ts`, and `ALLOW_DEMO_KEY` defaults to enabled
      unless explicitly set to `"false"`.
- [ ] Retention clocks exist for two of nine record classes — a wire transfer
      starts no retention clock (OQ-10); CTR exemptions are stored but never
      evaluated (OQ-13).

## 9. UI

The proxy is GET-only, so every write is a disabled button: teller
deposit/withdrawal, member edit, and the entire MSR servicing list (cards,
checks, stop-pays, wires). Only the 14 `x-ui-surface` paths are
browser-reachable — no UI for cards, wire/ACH lists, BSA cases, filings, or
findings. The teller drawer is the last mock fixture in `ui/src/lib/mock.js`
because no core endpoint exists for it.

- [ ] **A charter-neutral staff console — started 2026-12-05.** The 2026-08-21
      decision made the core's product vocabulary charter-neutral so the core
      can run a bank as well as a credit union (§3). The console never
      followed: it still says "member", "share draft" and "Member Services"
      everywhere, and its only regulatory report is the NCUA 5300. Next step:
      one console with a **charter setting** (`credit_union` | `bank`) that
      chooses the words staff see, the product names, and which charter-only
      pages exist (the 5300 for a credit union; an FFIEC Call Report for a
      bank). Generally applicable to any institution running the
      core; no institution-specific branding or data lives here.
      Done in the console since (2026-12-05): the FFIEC 051 Call Report for a
      bank, a business-banking view (entities, owners, accounts) and deposit
      insurance per depositor, computed in the browser.
      Still open: the charter belongs to the institution's parameters
      server-side (see §3, the 5300 map item), not a UI setting. The core
      needs the two operations the console now waits on, both declared under
      `x-proposed-paths`: `GET/POST /entities/{id}/roles` (+ revoke), who may
      act for an entity, and `GET /deposit-insurance/coverage`, which also
      needs an independent-activity review for businesses and trust
      beneficiaries on record before it can determine those rows.

## 10. Compliance corpus & pipeline hygiene

- [ ] 257 "Assumptions & Gaps" bullets across the generated policies,
      aggregated nowhere — dominated by board parameters deferred to documents
      that don't exist (cash limits schedule, investment appendices, the SOD
      matrix, EDD thresholds).
- [ ] 494 over-listed provisional vocab codes (only 23 genuinely resolve
      nowhere) — regeneration debt with no automated check. Plus the standing
      backlogs: `vocab-nonconforming.txt` (111 entries),
      `vocab-nonconforming-timers.txt` (112), and `vocab-field-normalize.txt`
      (302 lines that nothing consumes).
- [ ] Shared-control propagation is enforced by convention only — regenerating
      any of SC-01's seven host policies re-diverges the wording; no
      byte-identity checker exists in `scripts/` or CI.
- [ ] `schema-parity-baseline.json`: 486 findings, none ever burned down (240
      columns missing from the spec, 201 unspecced tables).
- [ ] `charitable-donation-accounts` is disabled in the policies manifest yet
      ships a live catalogue and a monitoring page; the six `CG-*` runtime gate
      rows render with no evidence attached.
- [ ] [STATUS.md](STATUS.md) is the single worst doc: months stale, rows for
      three of the 27 policies, and excluded from the doc gate so nothing will
      ever catch it.
- [ ] `scripts/code_format.py` and `scripts/check_vocab_refs.py` run in no
      workflow — their backlogs can grow silently. The pre-push doc gate is
      opt-in per clone (`git config core.hooksPath .githooks`).

## 11. Core runtime & data-access debt — added 2026-08-11

From a scaling review of the TypeScript core, prompted by the question of
whether to migrate to Go. The answer was no: none of what follows is a
language problem, and a rewrite would reproduce the first two verbatim. All
three are prerequisites for any future runtime change rather than
alternatives to one — doing them makes a later port cheaper, not redundant.
Ordered by correctness-per-hour.

- [ ] **Turn on typed database access.** `createDb()` in `api/lib.ts` returns
      a bare `SupabaseClient` with no `Database` generic, and the repo has no
      generated types file at all — so every one of the ~918 `.from(...)`
      call sites resolves to `any`, guarded only by eight hand-written
      `*Row` interfaces across ~44.6k lines. A renamed column compiles clean
      and fails in production. `check_schema_parity.py` catches
      spec-vs-storage drift; nothing catches storage-vs-handler drift. Fix:
      generate the types, switch to `createClient<Database>()`, and add the
      generation step to `scripts/rebuild_artifacts.sh` so they cannot go
      stale — the same "an artifact is only canonical if something goes red
      when it lies" rule the rest of the cascade already follows. Expect real
      drift to light up on the first compile.

- [ ] **Give the money path real transaction boundaries.** There is no
      `BEGIN`/`COMMIT` anywhere under `api/`. `runGate` in `api/transfers.ts`
      issues its history query, its `control_result` inserts, the resource
      status update and its alerts as independent PostgREST round trips, and
      card capture calls Blnk over HTTP *before* updating the row — a failure
      in that window leaves Blnk and Postgres disagreeing, with correctness
      resting entirely on `blnk-reconcile/sweeps.ts` catching it after the
      fact. The drift rate scales with concurrency, so this gets worse with
      growth rather than staying flat. The fix pattern is already in-tree and
      unused by `api/`: the aggregator pushes atomic operations into Postgres
      functions (`rpc("originate", ...)` in `aggregator/handler.ts`). Decide
      per money operation whether it becomes a stored procedure or moves to a
      direct Postgres connection with a real transaction. Doing the latter
      also collapses the per-request round trips — supabase-js speaks
      PostgREST over HTTP, so every DB call is a network hop (`api/cda.ts`
      awaits 64, `api/cash_ops.ts` 56), and request latency is round-trip
      count × network latency regardless of runtime. Related, worth auditing
      in the same pass: only 11 handlers call `claimIdempotency` against 415
      mutating operations in the spec — establish how much of that gap is
      deliberate before Blnk's at-least-once webhook delivery makes it
      matter.

- [ ] **Move long-running work off Edge Functions.** Deno isolates are
      request/response shaped, but `blnk-reconcile/sweeps.ts` and the drill
      runner are batch jobs wearing a request costume. This is the runtime's
      first real wall — ahead of any throughput limit, since a narrow bank's
      API volume is well within V8's range — and the fix is a container, not
      a language. No action needed until the sweeps start timing out or the
      drill outgrows its window; flagged here so the trigger is recognized
      when it arrives rather than diagnosed as "TypeScript is too slow."

## 12. E2E flows in CI — deferred 2026-10-03

- [ ] **Run `core/verifier/flows/` automatically.** The flows are run by hand
      for now, against the deployed core, with `scripts/flow.sh`. Turned off
      in CI on purpose so it doesn't slow the replacement of the stubbed
      handler tests. When picked up, the agreed target is every push and PR on
      a local stack (`supabase start` + a Blnk container, seeded partner and
      key), plus a nightly run against the deployed core. Until then, a push
      runs only the stubbed tests and gates — nothing exercises real
      behaviour unless someone runs the flows.

## 13. Proven rules — follow-ups from 2026-12-02

- [ ] **Test the scoped-out controls.** STATE.md counts the controls that are
      scoped out of per-control testing. Lorenzo, 2026-12-02: acceptable for
      now, do more tests later. Lending is scoped out on purpose (the narrow
      bank exclusion); the rest have not been reviewed one by one. First step
      when picked up: list them from `control-scope.json` with the reason each
      is out, and decide which reasons still hold.
- [ ] **Write the gate's limits into the policy.** The daily sending limit and
      the alert line used by the money movement gate appear in `x-gates` and
      nowhere in the policy text, so the spec is where they are first stated.
      Needs a `prompt.md` change and a regeneration, reviewed by Patrick.
- [ ] **Two policy questions for Patrick**, recorded as known gaps in
      `x-gates`: should a large movement that is refused still open an alert,
      and should a movement refused for funds leave the alert it already
      opened.
- [ ] **Model the opaque inputs.** Safe mode and freezes are single yes/no
      inputs to the money movement gate; `safeModeGate` and `freezeGate` are
      not declared in `x-gates`.
- [x] **Generate the explorer's pages instead of tracing them by hand.** Done
      2026-12-02: `docs/architecture/ladder.html` renders every control, gate
      rule, object and table from `system.json`.
- [ ] **After committing the 2026-12-02 work:** set `snapshot.revision` in
      `docs/architecture/model.json` to the pushed commit, so the traced views'
      source links land on the reviewed lines.
- [ ] **Ladder explorer follow-ups.** Add a browser test (Playwright is not
      installed locally); derive which operations of a money-flow module call
      the gate; decide whether the ladder replaces `index.html` as the
      published entry point.
- [ ] **Hand-wired routes in the access run.** `access_diff.ts` covers the
      generated route table only; the routes wired by hand in `index.ts` are
      still covered by source-text analysis.
- [ ] **Unmerged legal-hold work.** Four migrations dated 2026-11-19 are
      applied to the live core and exist only on commits that are not on main
      (worktree `cassandra-platform-core-fixes`). `supabase db push` refuses to
      run from main until they land. Decide: merge that line into main.

## 14. The compliance compiler — prompt to proven rules (started 2026-12-02)

The aim: the prompt is the only hand-written input, and everything flows one
way: prompt → policy document → requirements → rules → code. BSA and the money
gate are the first slice; state and method in [core/verifier/gates/README.md](core/verifier/gates/README.md).

**Rule (Lorenzo, 2026-12-02): an agent never edits a `prompt.md`.** It may
propose wording for a person to paste in. On 2026-12-02 an agent added
sentences to the BSA prompt without asking; that was reverted the same night
and every result below that depended on them is marked.

- [ ] **Lorenzo / Chief Compliance Officer to decide: should the BSA prompt
      state the gate's alert rules?** The gate runs three $10,000 alert checks
      that no prompt sentence asks for. Proposed wording, NOT in the prompt:
      section (e): "No money moves out of an account whose owner is under an
      open OFAC hold, on any payment rail, until the BSA Officer releases the
      hold." Section (f): "any single movement over $10,000 opens an alert; any
      movement that takes one account's same-day outbound total over $10,000
      opens an alert; and any book transfer that takes the receiving account's
      same-day inflow over $10,000 opens an alert. An alert does not stop the
      movement." With that wording the compiler produced four requirements and
      the solver proved all four; with the real prompt it produces one.
- [ ] **The one real BSA requirement rests on a loose reading.** Compiled from
      the policy, its source is "On a potential match, the system places an
      automatic hold (`ofac.hold.placed`) and routes to a Sanctions Analyst",
      read as "a sanctions hold refuses the movement". Proven, but the sentence
      says a hold is placed, not that money stops. A person should confirm.
- [x] **First real compile: DONE 2026-12-02** through the signed-in `claude`
      command-line tool (`scripts/compile.sh bsa --via cli`, about 50 seconds,
      claude-opus-5-5), run against the prompt WITH the agent-added sentences
      (since reverted). Four requirements, all proven. Lowering the alert line
      in the prompt to $5,000 turned it red twice over (stale file caught, then
      the recompile rejected: "the policy states 500000, the gate uses
      1000000"); restoring it turned it green.
- [ ] **First CI run of the recompile.** After regenerating a policy that
      already has a requirements file, `regenerate-policy.yml` recompiles it
      through the SDK with `ANTHROPIC_API_KEY` and adds it to the pull request.
      That step, the SDK path and the changed `doc-gate.yml` have never run.
      Also unchecked: whether the artifact rebuild (which runs the proof) fires
      on a pull request opened by the regeneration job.
- [ ] **The compile is not repeatable word for word.** Two runs on the same
      prompt gave the same four requirements but 9 and then 8 "cannot express"
      entries, with different wording. Decide: pin it (compile once, keep the
      file until the prompt changes, which the hash stamp already enforces) or
      require two runs to agree.
- [ ] **The model read the two day-total rules narrowly.** It compiled "takes
      the total over $10,000" as crossing the line (`prior_out <=
      reporting_line and ...`), so a movement on a day already over the line is
      not required to alert. The rules happen to alert there too. Say in the
      prompt which reading is meant.
- [x] **Compile from the policy document: DONE 2026-12-02** (Lorenzo: "try
      reading the policy"). Replaces the same day's prompt-only compile. The
      file is stamped against `<slug>.md`, every source quote must come from
      the policy, and `--check-policy` is gone because the requirements now
      quote the policy itself. Result for BSA, through the `claude` tool: still
      one requirement (the sanctions hold), ten obligations the gate cannot
      express, and the same five checks with NO POLICY. So the gap is not
      which document is read: neither the prompt nor the policy states the
      $10,000 movement alerts, the daily limit or the funds check.
- [ ] **Nothing checks the policy against the prompt.** The policy's writer can
      add a sentence from its own knowledge (the 10-business-day OFAC report
      deadline is one) and it becomes a requirement like any other. A check
      that every policy commitment traces to the prompt or to cited law is
      not built; the parked regulation-text work is one route.
- [ ] **Ten BSA obligations the gate cannot express.** Screening the
      counterparty, the 50% rule, blocked-funds handling, cash reports, cash
      structuring, the Travel Rule hold on wires of $3,000 or more, dual
      approval. Each names the fact the gate lacks. Decide which become gate
      inputs.
- [ ] **Generate the rules, not only check them.** Today the rules in
      `x-gates` are hand-written and the solver proves they meet the compiled
      requirements. The next step is to propose rules from the requirements.
- [ ] **Read-back check on a requirement.** The solver proves the rules meet
      the requirement as written in the gate's vocabulary. Nothing but the
      verbatim source quote checks that the requirement says what the sentence
      means. Add a second, independent model reading that must agree.
- [ ] **Daily sending limit and funds check have no policy behind them.**
      `check_gates.py` reports both as NO POLICY. The $25,000 limit belongs in
      the electronic-payments prompt (it is not a BSA matter); the funds check
      in the deposit or overdraft prompt. Then compile those policies.
- [ ] **Hand claims dropped with the six crosswalk rows** (they need a sentence
      in a prompt to come back as proven requirements): inbound structuring
      partly discharging BSA-07; the sanctions hold relating to LP-11; the
      large-movement alert relating to BSA-08 (cash reports, now listed under
      "the gate cannot express"). The rows' free-text "gaps" notes are gone too.
- [ ] **Remaining hand rows:** CG-CASH-01, CG-DUAL-01, CG-GOV-01, CG-LEND-01
      stay in `crosswalk-mappings.json` until their gates are declared in
      `x-gates`. Then the file can be deleted.
- [ ] **Not-modelled requirements have no check.** Four BSA statements are
      recorded as outside the gate's vocabulary (alert does not stop the
      movement, triage in two business days, screening all parties, cash
      reports). Each needs its own proof or live flow.

### Obligations from regulation text — PARKED, explore later (Lorenzo, 2026-12-02)

**Parked.** Lorenzo, 2026-12-02: "I don't want us to get too distracted from this. Can you mark this
as a thing to explore later?" Do not extend it or wire it into any gate until he reopens it. The
first trial below stays as a starting point. The items are what to pick up then, not current work.

`scripts/extract_obligations.py` and `compliance/regulations/` (see its README). First trial: three
sections and 21 obligations, of which `bsa.md` states five. Uncommitted; ran only through the `claude` tool.

- [ ] **Applicability file.** A person marks an obligation "does not apply, because …" so casino and
      Postal Service exceptions stop counting as gaps. Needs a decision on who writes it and where.
- [ ] **Level of detail.** Report-form contents (11 of 14 items in 501.604) show as missing from the
      policy. Decide whether a policy must state them or may point to a procedure.
- [ ] **Policy sentences nobody asked for.** `bsa.md` states the 10-business-day OFAC deadline that the
      prompt does not. The reverse check (every policy statement cites a prompt sentence or an
      obligation) is not built.
- [ ] **A section that binds a movement.** Run a blocking section (for example the Part 594 prohibition
      cited by BSA-05) so the solver step is exercised on extracted text.
- [ ] **Repeatability and a second reading**, as for the requirements compile.
- [ ] **Gate.** `extract_obligations.py validate` is in no hook or workflow yet.
- [ ] **Refresh.** Refetch pinned text on a schedule and show what changed.

## 15. Spec held to the architecture decisions (started 2026-12-05)

Gate: `scripts/check_spec_architecture.py --check` against `architecture-baseline.json`
(shrink-only). Background: `core/discussion-log.md`, 2026-12-05.

- [x] First CI run of the gate: green on `adffc93`, 2026-12-05.
- [ ] Write request and response shapes for the operations in the baseline that lack them, and
      bank each batch with `--update`. This is the bulk of the baseline.
- [ ] `fbo_position` and `inbound_payment` (decision D19) have no schema.
- [ ] The shapes rule has no way to say "this write takes no input" (`POST /sandbox/reset` is in
      the baseline for that reason). Decide a marker, or give such operations a named empty schema.
- [ ] The shapes rule checks that a shape names fields, not that it matches what the handler
      accepts and returns. The live flows in `core/verifier/flows/` are where that would be checked.
- [ ] Planned endpoints in the baseline: build each, or decide it is no longer required and
      remove it from the checklist (Lorenzo's call).
- [ ] Write `requires` lines for the three decisions marked `todo` (D13, D20, D22), and review the
      eleven marked `none`, in `core/architecture-decisions.md`. The checklist is
      generated from that document since 2026-12-05 (`scripts/gen_architecture_checklist.py`).
- [ ] The loop's scorer is still infeasible on today's spec (budgets are 0). Decide budgets, or
      wait for the baseline to shrink.
- Endpoint to event to control (2026-12-05): `scripts/gen_endpoint_events.py` stamps `x-emits` on each
  operation. Done the same day: the loop's scorer reads it (`prepare/endpoint_backing_oracle.py`), so deleting
  an endpoint a control depends on is a violation. `demand.json` refreshed too. Next: decide whether the frozen list should also hold the 87
  canonical-spelling codes from the control rules, save the delete-an-endpoint trial as a test, then shape moves and a baseline. Self-contained runs exist
  (`core/core-api-loop/run_isolated.py`). Old spellings in the policies were renamed by `scripts/rename_policy_codes.py`
  (unregistered 345 -> 28, shared-controls included). Still to do: run that pass after every policy regeneration in CI (or gate
  on `--check`), and decide the 28 codes the spec truly lacks.
  Also look at the 25 write endpoints that emit no event (`python3 scripts/gen_endpoint_events.py --report`).

- [x] Request shapes read from handler code and held to the flows (2026-12-05; local only,
  see `core/discussion-log.md`). `scripts/gen_request_shapes.py`, `scripts/check_request_shapes.py`.
- [x] Response shapes the same way (2026-12-05; local only). `scripts/gen_response_shapes.py`,
  `scripts/check_response_shapes.py`.
- [ ] Read the three handlers written inline in `api/index.ts` and `POST /sandbox/simulate`.
- [ ] Decide whether a POST that takes no body is a contract gap (24 sweeps and the like).
- [ ] `GET /accounts` and `GET /control-results` keep hand-written response shapes the reader
  could not confirm.
- [ ] A check for fields a shape lists that the endpoint never returns.
- [ ] Field types for generated shapes.
- [ ] `reason` on the two `/retention/holds` writes is documented but never read: fix handler or comment.
- [ ] 65 write endpoints no flow sends a body to: their request shapes are unchecked.

## 16. Policy generation from the shared API — follow-ups (started 2026-12-28)

Released as `d0d5dd9` and `12a7c05` on 2026-12-28. Background: `core/discussion-log.md`, same date.
Review reports: `~/Lorenzo/qa-evidence/Cassandra/cassandra-platform/2026-12-28-review-d0d5dd9/report.md`
and `.../2026-12-28-review-12a7c05/report.md`. No item below has an owner yet.

- [x] The coverage report and the catalogue are held to each other on every rebuild:
      `scripts/check_demand_parity.py`, with a self-test, in `scripts/rebuild_artifacts.sh`.
- [x] A coverage report run while `core-vocabulary.json` is behind the spec names the rebuild
      command instead of stopping on a bare parse error.
- [ ] A staged member draft whose MP-02 approval status was changed to `pending` installs with
      `core/core-api-loop/regenerate.py apply member --from`, and `regenerate_policy.py member --check`
      accepts it. The reviewer rated this Blocker, uncommon. It was already so before `d0d5dd9`.
      Likely cause, not confirmed: MP-01 has an action check in `x-policy-api` and MP-02 has none.
- [ ] `core/core-api-loop/regenerate.py prep member` writes a usable prompt and exits 1.
- [ ] After `apply member --from`, the vocabulary report names a temporary file that is already
      deleted, and the list of codes is cut off mid-code (`scripts/check_vocab_refs.py` has the full list).
- [ ] Step 8 of the generation walk pins fingerprints of the `9e428bb` codes and gaps, so a policy
      that cites a new code, or a spec change that closes a gap, fails the walk until someone
      puts in a new value. The walk's writer decides whether to keep that or compare sets.
- [x] Independent look at the check added for step 10 (fresh Claude agent, 2026-12-28): nothing
      weakened or removed. It found the step compared codes by count, matched the error loosely
      and overstated two notes; all three tightened the same day.
- [ ] Renaming a shared field in `x-policy-api` has no command that carries the published policies
      over: `regenerate_policy.py --all` stops on the previous name. Once the vocabulary is rebuilt,
      the coverage report stops on a plain "Unknown policy field" error for policies still using it.
- [ ] `core/core-api-loop/prepare/demand.json` is refreshed by hand (last on 2026-12-28). Nothing
      goes red when it falls behind the live policies.
- [ ] No workflow runs the generation walk itself. It is run by hand before a push.
- [x] Dead entries in `x-policy-api` fail the rebuild: `scripts/check_policy_api.py`, which tests
      itself after it passes, in `scripts/rebuild_artifacts.sh` (2026-12-31, after a review found that a
      `producers` row for a policy that does not exist and an action check for a control that
      does not exist passed every gate).
- [ ] Role names and field names inside `x-policy-api` `writes` are checked against nothing. The
      writers, layouts and roles appear nowhere else in the spec, the handlers or the migrations.
      Lorenzo to decide: declare the roles somewhere a gate can read, or mark the section as
      describing the prototype.
- [ ] Wording in a `stages` entry becomes text in an adopted policy with no `prompt.md` change, and
      `regenerate_policy.py --all` restamps the policy's requirements hash, so
      `compile_requirements.py --validate` passes without a recompile. Shown on 2026-12-31 by
      changing one BSA stage's `reason`. Lorenzo to decide whether that is allowed.
- [ ] A fresh draft from `prompt.md` is rejected when it drops or changes a published event row,
      and `core/policy-api.md` sends an approved revision to hand edits of the policy document.
      That reverses the prompt-first order in `CLAUDE.md`. Read from the code, not run. Lorenzo
      to decide which order stands.
- [ ] The explorer's Pipeline page is at its height budget: with 35 rebuild steps it measures the
      same as it did with 34 only because of which steps share a row. The next step added to
      `scripts/rebuild_artifacts.sh` is likely to fail the pages check again (it did on 2026-12-31).
- [ ] `CLAUDE.md` has no section for `x-policy-api`. Write it once the two decisions above are made.
- [ ] No model has drafted a policy since `x-policy-api` landed (last workflow run 2026-11-19), and
      `meta-prompt.md` does not mention the API or the published rows. Proposed wording, the pilot
      and four decisions for Lorenzo: `core/policy-regeneration-proposal.md` (2026-12-31).
- [ ] The compiler binds only the EVENTS input cells. Shared fields are still named the old way
      845 times elsewhere in the 26 policies with a `prompt.md`, and API names written in prose
      are turned back. Lorenzo to decide whether that stays (same proposal).
- [ ] The draft prompt lists the writers but not `producers`, so the model is never told which
      writer records which row. Held until the writers are declared somewhere a gate can read.
- [ ] A regeneration pull request gets none of this repo's checks (seen on number 29: GitBook and
      Vercel only). The rebuild first sees a redrafted policy after the merge, on main.
- [ ] Pull request 29 (liquidity, 2026-11-19) is still open and predates the API bindings.
- [ ] The design notes, about 440,000 characters and nearly identical across policies, sit in the
      uncached part of each drafting call. Only `meta-prompt.md` is cached.
- [ ] Pilot on capitalization, 2026-12-31 (two local drafts, neither installed): both kept all 29
      published rows and passed every gate in the rebuild. Lorenzo to accept one or neither
      before any batch. Result table: `core/policy-regeneration-proposal.md`.
- [ ] Only 1 of the 26 prompts names an effective date, so a redraft resets or blanks version,
      effective date and review date. Both pilot drafts did. Decide where those come from.
- [ ] A redraft drops numbers the earlier draft assumed and the prompt does not state (in
      capitalization: the 9.5% buffer target and the 50-basis-point early-warning line).
- [ ] The generation walk fails on any real redraft at its pinned fingerprint (step 8): both pilot
      drafts stopped citing two codes that today's prose cites. Same item as the pinned
      fingerprints above, now seen on a real case.
- [x] The generation walk was red on the redrafts. Fixed 2026-12-31 (uncommitted): its lookups find
      member's rows by event code, an independent agent re-pinned the cited-code list (70 codes
      accepted as gone, see below) and the ordered catalogue (same obligations, new order), and three
      examples in `meta-prompt.md` that named real shared fields were reworded on Lorenzo's
      instruction. The walk passes.
- [ ] **Review the 70 codes the redrafted policies stopped citing.** Accepted as gone for now by
      Lorenzo on 2026-12-31 ("I don't like this idea that the requirements are changing like
      this"). List, with the control that cited each: `core/policy-regeneration-dropped-codes.md`.
      For each, decide whether the old prose stated a real requirement; if so it goes back.
- [x] A redraft could drop cited codes unnoticed. Fixed 2026-12-31 (uncommitted): the save gate
      refuses a draft whose control stops citing a code its published text cites, unless a person
      lists it in `policy-retired-codes.json`; the drafting inputs list those codes per control.
      It compares codes, not meaning.
- [x] All 25 enabled policies are redrafted against the policy API. bsa, the last one, was merged
      2027-01-02 as pull request 36 (main at `7c640629`) on Lorenzo's "Merge anyway", after he was
      shown that it keeps every row and changes the prose in 140 places. Pull request 30 is closed
      as superseded. The item below is the history of how the 25 got there. What is still open
      from the bsa merge (last entry of 2027-01-02 in `core/discussion-log.md`):
- [ ] **For Lorenzo and his BSA Officer:** is refusing, and not holding for an analyst, a matched
      incoming credit the right treatment when the destination account is frozen, closed or
      otherwise not eligible, or when the sanctions lists cannot be fetched? Lorenzo chose "keep
      refusing" on 2027-01-02 (after first typing "Hold for analyst"), so the gate is unchanged and
      the policy now says such a credit "is not credited until a sanctions analyst clears it".
- [ ] The merged bsa text drops, weakens or reassigns 64 things the published policy had (the SAR
      committee, second approval for high-value or international wires, the BSA-17 prohibited
      list, annual renewal of the exempt-person designation, "Do Not Re-Open", screening of ACH,
      monetary instruments and loan disbursements, and more). Listed with both versions quoted
      in `~/Lorenzo/qa-evidence/Cassandra/cassandra-platform/2027-01-02-bsa-pr36/prose-comparison.md`.
      Anything that should come back has to go into the bsa prompt, which a person edits.
- [ ] Seven claims in the architecture explorer's traced BSA-06 path were reworded to match the
      new bsa text (`docs/architecture/discussion-log.md`, 2027-01-02). They need a second reader.
- [ ] The bsa requirements compile no longer ties the gate's $10,000 reporting line to the
      policy's figure: the latest compile lists that sentence as a cash obligation the gates
      cannot express. Same cause as "The compile is not repeatable" above.
- [ ] `walks/bsa-timers/walk.md` quotes three sentences of the old BSA-06; one ("the BSA Officer
      has write access to SAR decisions") is gone from the policy. Two comments in
      `core/supabase/functions/api/bsa.ts` cite the old text too (the Investigations role, the
      SAR committee). Not edited.
- [ ] bsa's front matter dates are TBD, and BSA-05's incoming-credit obligation has no events row
      (the policy's own note says to add one in the next revision).
- [ ] Pull requests 28 (an older architecture re-trace) and 29 (liquidity, November, superseded)
      are still open.
- [x] 19 of the 25 enabled policies redrafted 2026-12-31 with the new wording applied to
      `meta-prompt.md`; on main since 2027-01-01 (`03b5a127`, hosted runs green). On Lorenzo's
      instruction the 16 rows the redrafts added were removed and dates set to TBD by hand, and
      two lines now tell the next draft to add no rows and write no dates (untried on a model
      draft). Five of the six large policies (business-continuity-plan, cash, fair-lending,
      liquidity, resolution) were redrafted by the workflow and merged 2027-01-01 (`20dd04f3`).
      Still open: bsa, pull request 30. Worked out 2027-01-01 (last entries of that date in
      `core/discussion-log.md`): its requirements file went from 1 requirement to 6 and five are
      not met (one on the inbound funding gate, four on the wire payee gate; the proof stops at
      the first gate, so only one showed); vocabulary drift is fixed in commit `8d72567c` on the
      local branch, not pushed because the pre-push hook refuses any tree with the new `bsa.md`;
      the generation walk differs in row order only; the architecture review is a real review
      (the redraft drops the SAR committee and renames a role the traced claims cite). Needs
      Lorenzo's call on requirement versus gate rule for both gates, and on the prose the
      redraft dropped. Decided 2027-01-02: the compiler learns "held" (done, uncommitted);
      every wire is screened (built, reviewed READY by Codex on `e092fcf8`, Lorenzo said
      "Land it"; pushed to main as `bf571429`; on 2027-01-02 the `api` function was deployed
      (version 171) and `20270102000000_screen_every_wire.sql` applied to the live core. The
      walk `walks/screen-every-wire/check.test.ts` on the live core passes 6 of 10 checks: the
      four "no payee name" checks fail because the 400 lacks the full error shape, though the
      wire is refused and no row is made. Lorenzo chose "Full error shape": built on the branch
      `claude/screen-all-wires-f6fa71` for every endpoint's validation 400, reviewed READY by
      Codex on `87a943b2`, and on his "Land it" pushed to main as `fc9fcca2` and deployed
      (`api` version 172, no migration). Verified live: the walk passes 10 of 10 on the live
      core. Left: the unscreened wires from before the change, which can no longer move
      forward, and four old migration records on the live core that main lacks. Last entry of
      2027-01-02 in
      `core/discussion-log.md`); a matched wire payee stays rejected, so the
      policy's "is held" sentence must change: wording for section (e) of the bsa prompt is
      proposed in `core/discussion-log.md`, same date, for a person to paste, followed by a
      new bsa draft.
      `core/policy-regeneration-proposal.md`, `core/discussion-log.md` 2027-01-01.
- [ ] The save gate does not check the "Engineering vocabulary is provisional" bullet. Three
      redrafts on 2027-01-01 (compliance, internal-controls, liquidity) left unregistered codes out
      of it and were fixed by hand; bsa's draft did the same and was fixed by hand too (`ca822d76`). Proposed: refuse a draft that cites
      an unregistered code the bullet does not list. Not built.
- [ ] Vercel reports "Account is blocked" on every commit since at least 2026-12-31, so the staff
      console is not redeployed. Not caused by the policy work; needs Lorenzo.
- [x] Fourteen prompts tell the model to copy a shared-control block verbatim from a file the
      drafting pipeline never put in the prompt: 10 batch drafts with a rewritten block passed the
      whole rebuild. Fixed 2026-12-31 (uncommitted): the block is in the drafting inputs and a
      draft whose copy differs is refused (`scripts/policy_inventory.py`).
- [ ] Published documents are still not checked for shared-control drift in the rebuild. Today
      privacy's SC-01 differs from `shared-controls/ncua-incident-notification.md` in two places
      (a state-clock clause and the notice-template input), and its published row differs to match.
      Decide which is right, then add the check to the rebuild.
- [ ] `shared-controls/incident-declaration.md` wraps its block in a code fence; the other two do
      not. Harmless to the check, untidy.
- [ ] third-party-risk's drafting prompt carries a reference image as one long base64 line.
- [x] The existing-rows table shown to the model omitted a trigger's status ("with status
      `approved`"), which the MP-01 action check requires. Fixed 2026-12-31 (uncommitted): the
      table shows it. Only two published rows carry one, both in member; the save gate still
      checks it only where an action check needs it (MP-01, not MP-03).
- [x] `scripts/build_dashboard.py` stopped with a Python error when a control heading had no
      `{#anchor}`. Fixed 2026-12-31 (uncommitted): it names the heading, and the save gate refuses
      such a draft first. `meta-prompt.md` still shows headings both ways; one line of proposed
      wording covers it.
