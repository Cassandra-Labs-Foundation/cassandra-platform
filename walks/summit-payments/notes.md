# Summit Bio payments: contract, assumptions and gaps

Written on 2026-12-25 by a fresh Claude agent that is not the builder (written by fallback: Claude, not Codex), from the client's Word source, the coordinator's brief and the code at bad2748. Provisional. **No check here has ever run.** Only type checks, lint and syntax checks were done. No demo call, sign-in or browser was used.

## Proposed contract

Every name below is provisional. The builder may change a path, field or label with this author's agreement, but not what is checked.

**Payment grant.** Same shapes as sweep access, stored and decided separately.

| Call | Who | Body | Answer |
|---|---|---|---|
| `POST /accounts/{id}/payment-mandates` | bank | `signed_at`, `content_text`, `signers[{person_entity_id, role, auth_user_id}]` | 201 `id` |
| `POST /payment-mandates/{id}/claims` | partner plus the signer's `X-Client-Authorization` at aal2 | `person_entity_id`, `role` | 201 `id`, `status: pending` |
| `POST /payment-access/{claim}/approve` | bank | `reason` | 200 |
| `GET /accounts/{id}/payment-access` | bank | | `account_id`, `entity_id`, `mandate`, `claims[]` as for sweep access, plus `scope` on each claim |
| `POST /client-sessions` (exists) | partner plus the signer's proof | `entity_id` and a new optional `scope` | 201 `token` and session. Without `scope` it opens a sweep session as today |

- Scopes: `wire_prepare` for the administrator, `wire_approve` for the approver. `GET /client-sessions/current` returns `scope` and `account_id`. A session lasts at most 15 minutes.
- One MFA sign-in can open one sweep session and one payment session. A refused request does not use it up.
- `wire_prepare` allows prepare, cancel and reading the account's wires. `wire_approve` allows approve or decline and the same reads. Neither can run a sweep, read the grant file or list accounts.
- Once the grants are active, TFE's app and staff cannot prepare a wire for Summit. The existing prepare, approve, confirm, cancel and read paths keep their bodies. `prepared_by_person` and `limit_cents` are saved as for Bright.

**Reservation.**

- `GET /wire-transfers/{id}` adds `reservation`: `run_id`, `status` (`held` or `released`), `operating_cents`, `placements[{program_bank, amount_cents}]`, `reserved_at`, `released_at`. The payment sessions and the bank get the same values.
- `GET /accounts/{id}/sweep` adds `reserved_cents`, `available_cents` and `reserved_cents` on each placement. Existing balances do not change until release.
- Evidence rows for the service role, read only: `core.wire_reservation` with `wire_id`, `run_id`, `program_bank` (null for operating), `amount_cents`, `transaction_id` (the ledger hold), `reserved_at`, `released_at`, `provenance`. One row per source. Rows are kept after release. A list the API builds on the fly is not evidence.
- A request beyond the unreserved money answers 422 `insufficient_funds` and saves no open reservation.

**Bank screen.**

- Wire page: region "Funding sources" with "Reserved" or "Released", the run ID, labeled values "From operating", "From program banks" and "Total", and a table "Program banks used". The page must also show Delta's screening result, which it does not show today.
- Sweep panel: labeled values "Reserved for wires" and "Available", a link to the wire, and "$240,000.00 reserved" on each reserved row. Keep exactly one cell per row that reads "$240,000.00", because the placements walk looks for it.

## Questions for Lorenzo and the bank

1. **Which money pays?** The source says $240,000 returns from each of five banks and operating stays at $240,000, so operating gives nothing. The coordinator's brief says the reservation draws on operating and placements, which gives $240,000 plus four banks. The check accepts both, as long as whole placements add up exactly. With the second, a fifth placement must still return to refill operating, or original position 13 cannot pass.
2. **Which banks?** The source leaves it open: "System and agreements need to identify if sweep relationship is first in last out or equivalent share." An equal share would take $50,000 from all 24 and contradict "from each of five". The check only requires that the banks are named and that the same ones come back. It cannot say they are the *right* ones until the signed terms state the order.
3. May the same bank officer record the resolution and approve the claims? The check allows it, as sweep access does.
4. Should Dan be able to withdraw his own wire alone, and Lily not? Assumed yes.
5. May a bank exception ever lift the limit on a wire funded by the sweep? The check uses one on the second request only, to show that the money check still refuses. DR-77 never gets one.
6. After a freeze is lifted, does a session opened before it resume? Left open. The check accepts either.
7. Do deposits stay at the program banks until release, or return when Dan prepares? Assumed until release. The source returns them after Lily approves.

8. Step 9 follows Lorenzo's rule, relayed by the coordinator on 2026-12-25: the bank gets a safe exit that never pays out. Still assumed: one bank reviewer is enough. Decided since: what the bank writes when it stops or declines a wire is for bank and operations staff only. The client and the partner read that the bank stopped it, and any reason they wrote themselves.

## Gaps

- Step 9 and [undo.ts](undo.ts) were written by the builder of the fix, not by an independent author.
- The interrupted release can pay before the freeze lands. The check then says so and stops, and needs a new call.
- The console shows what the core answers in `staff_actions`: approve again, decline or cancel after a failed approval, and "Undo and return the money" on a release that stopped part way. No walk opens these screens on the real service. They were rendered at 1440 and 390 px from the real handlers' answers. The Approvals list does not show an interrupted release: staff find it on the wire's own page.
- A lost answer to the operating hold cannot be staged on the real service either. It was reproduced on the same private Postgres and stand-in, on the way in and on every way out.
- An approval that fails because another reservation runs too long cannot be staged on the real service without a test hook, so no walk covers it. It was reproduced on a private Postgres with a local stand-in for the ledger.

- **Approval and everything after it.** Delta is a new payee, so approval needs a real call placed and filed by operations. None exists. The checks require the core to answer `callback_required` to Lily's approval and to Dan's send. Release, returns, Delta's receipt, reconciliation and month end are untested here. The scored scenario checks release and returns with [release.ts](release.ts) once a real call exists.
- Two requests at the same moment, a crash between reserving and saving, an end-of-day sweep while a wire is waiting, a return after the network's cutoff, a failed program bank, and a declined wire are untested.
- The bank's own screen for reviewing payment claims is not checked. Both grants are approved through the API.
- Dan's and Lily's own screens do not exist, so all their steps are API calls with real MFA.
- The signed sweep terms say no return has been built yet. They need new wording before a real release.
- Nothing here shows a real program bank, external payment or insurance coverage.

## Running it

- Each test has its own business and its own 15-minute sessions. Every session, test login and staff token is ended in a `finally` block, and every order on the account is closed first.
- The limit is two minutes for each test. Earlier placement runs took 1m52s to 2m13s, mostly waiting for MFA codes, so payment grants run while the sweep posts and the bank officer signs in early. Expect about two minutes for `check.ts`. Each test prints its seconds. If it goes over, cut waiting in the login helper, not checks.
- Before the feature exists, both API tests must fail with "The core has no separate payment grant for an existing customer". Any other first failure is a fault in the walk.
- The scored scenario keeps its own DR-77 order reserved, because the staff positions read it afterwards. That business is new in each run.
