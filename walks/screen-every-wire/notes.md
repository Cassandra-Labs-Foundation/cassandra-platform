# What the walk establishes

This is a provisional specification, unverified live. I used the supplied January 2 request and `compliance/policies/bsa/prompt.md` §(e) for the decisions. I used the API contract and verifier at `5877a21f` for call shapes, credential lifecycle, demo data and receipt fields. No operator interview, real invoice or finished record was available.

## Where the judgment comes from

- Lorenzo required screening for all wires and continued rejection of matches. The BSA instruction puts screening before execution. The more specific answer on matches rules out leaving one in an analyst queue.
- The name requirement and refusal on failed or stale Treasury data were accepted terms. The owner did not specify a list age, how to word an error, or whether a failed fetch leaves a row.
- The builder inferred the people, a dated clear result on the wire before approval and release, and the ability to tell from the final record that the money stayed put. I made that concrete with a partner operator, dedicated bank BSA readback and independent operations approval. The same instruction is repeated with a bank staff preparer to cover the other entry path. The invoice, amounts, filing practice and expectation that a clear payment can finish normally are illustrative.
- My provisional API expectations are 201 submitted for a clear wire, 200 for approval and confirmation, 400 validation_error naming the missing name, 422 for a hit or 201 with a rejected record, 503 for unusable lists, and 409 on attempts to revive a rejected wire. The contract does not define all screening error types. The checks require a typed, relevant reason and use the documented error envelope. The exact status and message checks can fail even if funds are safe. The result must still distinguish a match from an outage or unrelated denial.
- A missing name includes whitespace. For missing names and unusable lists I allow no wire or a terminal rejection. A match requires a readable rejected wire. I assumed the bank can see the normalized query, timestamp, result, matches, reference and file metadata on the wire. The 30-second tolerance handles clock skew only. It sets no list-age rule.

## Limits of the checks

- Normal runs take exact names from live Treasury SDN.CSV and ALT.CSV. Failure to retrieve or parse a usable name fails fixture setup. It proves nothing about the core's network. The alias may also occur as a primary name. The receipt identifies the lists used, but a recent check time alone cannot establish publication freshness.
- The core has no documented caller control to force a Treasury outage or age a publication. During a separately observed real incident, select `WIRE_TREASURY_INCIDENT=unavailable` or `WIRE_TREASURY_INCIDENT=stale`. Each selects only that branch for both senders. It does not alter Treasury, the clock, a cache or the core. A healthy response fails that run. If both failures share a generic error, independent incident evidence is necessary to attribute the cause. Neither condition is covered by a normal run.
- The script observes clearance before each action and tries both actions on records already refused. It cannot independently prove the gates would catch a previously unscreened pending or approved wire, or a list expiring between calls. No such isolated fixture was supplied. It never writes a wire or changes its evidence through service access.
- All payment assertions use caller APIs, including the bank's dedicated read and the member account balance. The harness uses database service access to issue and revoke labeled credentials. No claim is made about a hidden ledger hold, later asynchronous activity, external settlement or filing in the fintech's own system. No client communications are sent.

## Placement and verification

Place `walk.md` and `check.test.ts` together under `walks/screen-every-wire/`. The read route at this revision is `GET /wire-transfers/{id}`. Writes use `/payments/wire`. The check is demo-locked by `brightProject()` and needs the flow environment (`DEMO_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, demo API target) and network access to Treasury as well as the demo. A restricted two-host scenario launcher excludes Treasury.

For an authorized future demo run, use `deno test --allow-env --allow-net --allow-read walks/screen-every-wire/check.test.ts` from the repository root. The clear paths confirm demo payments. The harness revokes the tokens in finally and leaves labeled demo records under the suite's additive isolation convention.

Deno lint and static type checking passed against the real helpers using a temporary directory with the intended import layout. No tests ran, no credentials were issued and no payment was attempted.
