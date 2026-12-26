# Checks and limits

Independent provisional walk by Codex wire_walk, 2026-12-25 UTC, against the contract and regression at 6ead2e8. No live run by the walk author.

## Existing scripted checks

Use the [accepted return flow](../../core/verifier/flows/wires.test.ts#L503) unchanged on the deployed demo with labeled partner and operations credentials. After diagnosing the original failures, run `scripts/flow.sh --no-deploy -f 'wires: completed wire'` on a fresh case. The flow checks the member balance, invalid transitions, saved reason, required entries and events, and the replay headers for both requests. Also run `scripts/flow.sh --no-deploy -f 'wires: return request REJECTED'` for the [separate refusal case](../../core/verifier/flows/wires.test.ts#L577). The $1,500 stays sent, leaving $48,500, both reasons and no reversal entry.

## Additional evidence needed

- The flow does not establish the clearing precondition. Record activity from another demo wire using the same clearing account and its signed balance before acceptance. Reproduce the incident condition with a negative balance large enough that the outbound payment leaves it negative. Keep unrelated activity intact. A run with a funded clearing account alone leaves this regression unverified.
- Match settled ledger movements by original wire and return references, account IDs, amount and direction. Include linked child records when identifying the posted movement. Check pending debits, complete event and bookkeeping counts, and the settled balance again after replay. A shared account’s total balance can change for unrelated reasons. A lookup of one expected event ID cannot exclude a second posting.
- The [incident record](../../core/verifier/scenarios/README.md#post-push-fail-at-6ead2e8-2026-12-25-utc) reports two pending claims and a negative clearing balance. That observation alone does not establish the cause. Preserve both originals. Trace the upstream outcome and reconcile each claim before any recovery attempt. If a posting is uncertain, stop and investigate. A fresh passing case does not settle either original claim.
- The case assumes an accepted decision as input. It grants no overdraft authority and verifies no external Fedwire settlement, bank decision authenticity, staff screen, concurrent duplicate handling or Bright payment authority. No scenario credit. Keep identifiers and evidence private.

## Instance and reference checks added after review of 352d278

Run [scope.test.ts](scope.test.ts) from the project root with the usual demo environment already exported. Keep the output in the private evidence folder.

```sh
deno test --allow-net --allow-env --allow-read --filter "wire scope" walks/wire-return/scope.test.ts
deno test --allow-net --allow-env --allow-read --filter "wire uppercase" walks/wire-return/scope.test.ts
```

The [flow harness](../../core/verifier/flows/helpers.ts) issues real test credentials and revokes them on exit. The access test uses a newly settled $100 demo payment. As in the [transfer ownership test](../../core/verifier/flows/transfers.test.ts#L651), the script temporarily changes ownership of fresh test rows. A separate active test partner has its own instance identifier. The source account and wire move together for the checks, then return to the original owner in cleanup. Confirm that the temporary partner was removed. The test stops at the first incorrect response. If a refusal fails, inspect the logged test ID, saved claim, ownership and ledger before doing anything further.

The [declared routes](../../core/verifier/access/access.json#L2563) admit partner calls without a separate actor restriction at 352d278. The test preserves existing local staff write behavior on these routes for credentials with write permission. It requires the same missing-wire response for a request outside the instance as for an unknown wire. The local staff cases exercise filing and declining. The partner accepts, and every seat attempts both decisions from outside the owning instance. The test covers ownership within one deployed demo service. It does not sign in to a second deployment or grant authority to real bank staff.

On the older deployment the uppercase check logs a newly pending claim and stops when the completion evidence uses the uppercase reference. After deployment, set `WIRE_UPPERCASE_ID` to that exact logged wire ID in canonical lowercase and run only the uppercase check. It requires this walk’s test issuer, purpose, amount, balance, pending status, original uppercase evidence and no reservation. It reads that evidence again after the refund and replay. Unset the variable and run a fresh uppercase confirmation separately to verify canonical evidence for new writes. Never substitute either historical $2,000 incident ID.

The separate [concurrent partial settlement check](../../core/verifier/flows/wires.test.ts#L739) at 352d278 covers two simultaneous partner acceptances on a different case. The checks here do not cover interrupted writes, overlapping ownership changes or two physical deployments.
